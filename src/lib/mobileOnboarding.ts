import {accountRpc} from './accountAccess';
import {canSuggestInstall} from './homeScreenInstall';

export const ONBOARDING_VERSION=1;
export type MobilePlatform='iphone'|'android';
export type OnboardingDecision='snooze'|'dismiss'|'complete';
export interface OnboardingPreference {userId:string;version:number;eligible:boolean;completed:boolean;dismissed:boolean;snoozedUntil:string|null}
export type InstallPromptDecision = Exclude<OnboardingDecision,'complete'>;
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
export function detectMobile(ua:string,platform='',touches=0):{platform:MobilePlatform; supported:boolean; chromeIOS:boolean} {
 const ios=/iPhone|iPad|iPod/.test(ua)||(platform==='MacIntel'&&touches>1);
 const android=/Android/.test(ua);
 const embedded=/; wv\)|FBAN|FBAV|Instagram|Line\/|GSA\//i.test(ua);
 const supported=!embedded&&(ios&&/Safari|CriOS|FxiOS|EdgiOS/.test(ua)||android&&/Chrome|Firefox|SamsungBrowser|EdgA/.test(ua));
 return {platform:android?'android':'iphone',supported,chromeIOS:ios&&/CriOS/.test(ua)};
}
export function isStandalone() {
 return window.matchMedia?.('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
}
export function isFreshOnboardingEntry(e:{standalone:boolean;path:string;search:string;hash:string;navigation?:string;discarded:boolean;redirect:boolean}) {
 return !e.standalone&&!e.discarded&&!e.redirect&&['navigate','reload'].includes(e.navigation??'')
  &&['/','/auth'].includes(e.path)&&['','?launch=home'].includes(e.search)&&!e.hash;
}
// One document-entry decision; routes, focus, token refresh and snooze expiry cannot re-arm it.
const checked=new Set<string>();
const receiptKey=(userId:string)=>`ptown:onboarding-entry:${ONBOARDING_VERSION}:${userId}`;
const choiceKey=(userId:string)=>`ptown:install-prompt-choice:${ONBOARDING_VERSION}:${userId}`;
const navigationType=()=> (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type;
let explicitEntry=false;
let entryAt=Date.now();
function captureEntry(explicitLogin=false) { try {
 return !document.hidden&&isFreshOnboardingEntry({standalone:isStandalone(),path:location.pathname,
  search:location.search,hash:location.hash,navigation:explicitLogin?'navigate':navigationType(),
  discarded:!!(document as Document&{wasDiscarded?:boolean}).wasDiscarded,redirect:!!sessionStorage.getItem('redirectAfterAuth')});
} catch { return false; /* Manual Help remains available. */ } }
let entryEligible=captureEntry(),signedOut=false;
let pushReady=import.meta.env.VITE_ASYNC_PUSH_ENABLED!=='true';
const listeners=new Set<()=>void>();
export const subscribeOnboardingEntry=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
export const onboardingEntryOpen=()=>entryEligible&&pushReady;
const notifyEntry=()=>listeners.forEach(fn=>fn());
export function resolveOnboardingPushEntry(destination:string|null) {
 if(destination)entryEligible=false;
 pushReady=true;notifyEntry();
}
export function claimOnboardingEntry(userId:string) {
 if(!entryEligible||checked.has(userId)||!canSuggestInstall())return false;
 try {
  const choice=localStorage.getItem(choiceKey(userId));
  if(choice==='dismissed'||(choice&&Number(choice)>entryAt))return false;
 } catch { /* The account preference still applies when browser storage is unavailable. */ }
 // A build-refresh before the first presentation must remain eligible. Storage
 // also suppresses raw reloads after presentation until there is a timed choice.
 try {if(!explicitEntry&&navigationType()==='reload'&&sessionStorage.getItem(receiptKey(userId)))return false;} catch { /* In-memory dedupe still applies. */ }
 return true;
}
export function consumeOnboardingEntry(userId:string) {
 checked.add(userId);
 try {sessionStorage.setItem(receiptKey(userId),'presented');} catch { /* Storage may be disabled. */ }
}
export function allowsInstallPrompt(preference:OnboardingPreference) {
 // Completion suppresses unsolicited onboarding; browser signals alone establish installation.
 return preference.eligible&&!preference.completed&&!preference.dismissed&&
  (!preference.snoozedUntil||Date.parse(preference.snoozedUntil)<=entryAt);
}
export function rememberInstallPromptChoice(userId:string,decision:InstallPromptDecision) {
 try {
  localStorage.setItem(choiceKey(userId),decision==='dismiss'?'dismissed':String(Date.now()+SNOOZE_MS));
  sessionStorage.removeItem(receiptKey(userId));
 } catch { /* In-memory admission and the account preference still protect this choice. */ }
}
export function confirmInstallPromptSnooze(userId:string,snoozedUntil:string) {
 const deadline=Date.parse(snoozedUntil);
 if(!Number.isFinite(deadline))return;
 try {
  if(localStorage.getItem(choiceKey(userId))!=='dismissed')localStorage.setItem(choiceKey(userId),String(deadline));
 } catch { /* The server still holds the confirmed deadline. */ }
}
export function cancelOnboardingEntry(){entryEligible=false;notifyEntry();}
export function onboardingAuthEvent(event:string) {
 if(event==='SIGNED_OUT'){signedOut=true;checked.clear();cancelOnboardingEntry();}
 if(event==='SIGNED_IN'&&signedOut){signedOut=false;explicitEntry=true;entryAt=Date.now();entryEligible=captureEntry(true);pushReady=import.meta.env.VITE_ASYNC_PUSH_ENABLED!=='true';notifyEntry();}
}
if(typeof window!=='undefined') {
 window.addEventListener('pagehide',cancelOnboardingEntry);
 window.addEventListener('popstate',cancelOnboardingEntry);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelOnboardingEntry();});
}
export async function onboardingPreference(userId:string,action:'read'|'present'|OnboardingDecision='read',requestId?:string) {
 return accountRpc<OnboardingPreference>('mobile_onboarding_preference',{p_action:action,p_version:ONBOARDING_VERSION,p_request_id:requestId??null,p_user_id:userId});
}
