import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {Download,Ellipsis,History,LogIn,LogOut} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator,DropdownMenuSub,DropdownMenuSubContent,DropdownMenuSubTrigger,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {useAccountAccess} from '@/lib/accountAccessContext';
import {allowsInstallPrompt,claimOnboardingEntry,confirmInstallPromptSnooze,consumeOnboardingEntry,onboardingEntryOpen,onboardingPreference,rememberInstallPromptChoice,subscribeOnboardingEntry,type InstallPromptDecision,type OnboardingPreference} from '@/lib/mobileOnboarding';
import {canOfferInstall,canSuggestInstall,installOrShowInstructions,subscribeToInstallAvailability} from '@/lib/homeScreenInstall';
import {supabase} from '@/integrations/supabase/client';
import {MobileOnboardingTutorial} from './MobileOnboardingTutorial';
import {HomeScreenInstallGuide} from './HomeScreenInstallGuide';
import {LobbyInstallPrompt} from './LobbyInstallPrompt';
import {NotificationInbox} from './delayed/NotificationBell';
import {AudioDiagnostics} from './AudioDiagnostics';

interface Props {
 userId:string|null;ready:boolean;blocked:boolean;onDefaults?:()=>void;installPromptTarget?:HTMLElement|null;
 onOpenSettings:()=>void;onRules:()=>void;onHistory:()=>void;onLogin:()=>void;onLogout:()=>void;
}
export function LobbyOnboarding({userId,ready,blocked,onOpenSettings,onRules,onHistory,onLogin,onLogout,onDefaults,installPromptTarget}:Props) {
 const account=useAccountAccess();
 const entryOpen=useSyncExternalStore(subscribeOnboardingEntry,onboardingEntryOpen);
 const [tutorialOpen,setTutorialOpen]=useState(false);
 const [automaticOwner,setAutomaticOwner]=useState<string|null>(null);
 const [menuOpen,setMenuOpen]=useState(false);
 const [audioOpen,setAudioOpen]=useState(false);
 const [notificationsOpen,setNotificationsOpen]=useState(false);
 const [installPhase,setInstallPhase]=useState<'requesting'|'guide'|null>(null);
 const offerInstall=useSyncExternalStore(subscribeToInstallAvailability,canOfferInstall);
 const suggestInstall=useSyncExternalStore(subscribeToInstallAvailability,canSuggestInstall);
 const menuTrigger=useRef<HTMLButtonElement>(null);
 const identity=useRef(userId);identity.current=userId;
 const pending=useRef<{userId:string;promise:Promise<OnboardingPreference>}|null>(null);
 const availableLobby=!!userId&&ready&&!blocked&&!tutorialOpen&&!audioOpen&&!notificationsOpen&&entryOpen&&
  account?.access.userId===userId&&account.access.enabled&&!account.reminderOpen;
 const safe=!!installPromptTarget&&availableLobby&&!menuOpen&&installPhase===null&&suggestInstall;
 const lobbyStillAvailable=useRef(availableLobby);
 lobbyStillAvailable.current=availableLobby;
 useEffect(()=>{
  if(pending.current?.userId!==userId)pending.current=null;
  setTutorialOpen(false);
 },[userId]);
 useEffect(()=>{
  if(!safe||!userId||!claimOnboardingEntry(userId))return;
  let alive=true;
  // Retain one read through temporary startup blockers; consume only when shown.
  if(pending.current?.userId!==userId)pending.current={userId,promise:onboardingPreference(userId)};
  void pending.current.promise.then(p=>{
   if(alive&&identity.current===userId&&p.userId===userId&&allowsInstallPrompt(p)&&claimOnboardingEntry(userId)){
    consumeOnboardingEntry(userId);setAutomaticOwner(userId);
   }
  }).catch(()=>{/* A failed read can be tried on the next entry; Help stays available. */});
  return()=>{alive=false;};
 },[safe,userId]);
 useEffect(()=>{if(!offerInstall&&installPhase==='guide')setInstallPhase(null);},[offerInstall,installPhase]);
 useEffect(()=>{
  if(!availableLobby||!suggestInstall||automaticOwner!==userId)setAutomaticOwner(null);
 },[availableLobby,suggestInstall,automaticOwner,userId]);
 const save=async(owner:string,decision:InstallPromptDecision,requestId:string)=>{
  try {
   const session=await supabase.auth.getSession();
   if(session.data.session?.user.id!==owner)return;
   const preference=await onboardingPreference(owner,decision,requestId);
   if(decision==='snooze'&&preference.userId===owner&&preference.snoozedUntil){
    confirmInstallPromptSnooze(owner,preference.snoozedUntil);
   }
  } catch {
   if(identity.current===owner)toast.error('Your install preference could not sync to your account.',{action:{label:'Retry',onClick:()=>void save(owner,decision,requestId)}});
  }
 };
 const returnToLobbyMenu=()=>menuTrigger.current?.focus();
 const install=async(fromPrompt=false)=>{
  const owner=userId;
  setAutomaticOwner(null);
  setInstallPhase('requesting');
  const showGuide=await installOrShowInstructions();
  setInstallPhase(showGuide&&identity.current===owner&&(!fromPrompt||lobbyStillAvailable.current)?'guide':null);
 };
 const decide=(decision:InstallPromptDecision)=>{
  if(!userId)return;
  setAutomaticOwner(null);
  rememberInstallPromptChoice(userId,decision);
  returnToLobbyMenu();
  void save(userId,decision,crypto.randomUUID());
 };
 return <>
  <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
   <DropdownMenuTrigger asChild><Button ref={menuTrigger} variant="outline" size="sm" className="h-8 w-8 shrink-0 p-0" title="More options" aria-label="More options"><Ellipsis className="h-4 w-4"/></Button></DropdownMenuTrigger>
   <DropdownMenuContent align="end" collisionPadding={12}>
    {userId&&<DropdownMenuItem onSelect={()=>setNotificationsOpen(true)}>Notifications</DropdownMenuItem>}
    {onDefaults&&<DropdownMenuItem onSelect={onDefaults}>Defaults</DropdownMenuItem>}
    <DropdownMenuItem disabled={!userId} onSelect={onOpenSettings}>Notification settings</DropdownMenuItem>
    <DropdownMenuItem disabled={!userId} onSelect={onHistory}><History className="mr-2 h-4 w-4"/>History</DropdownMenuItem>
    <DropdownMenuSub><DropdownMenuSubTrigger>Help</DropdownMenuSubTrigger><DropdownMenuSubContent collisionPadding={12}>
     {offerInstall&&<DropdownMenuItem onSelect={()=>void install()}><Download className="mr-2 h-4 w-4"/>Install</DropdownMenuItem>}
     <DropdownMenuItem onSelect={()=>{if(userId)consumeOnboardingEntry(userId);setTutorialOpen(true);setMenuOpen(false);}}>Mobile setup tutorial</DropdownMenuItem>
     <DropdownMenuItem onSelect={()=>{onRules();setMenuOpen(false);}}>Game Rules</DropdownMenuItem>
     <DropdownMenuItem disabled={!userId} onSelect={()=>{setAudioOpen(true);setMenuOpen(false);}}>Audio diagnostics</DropdownMenuItem>
    </DropdownMenuSubContent></DropdownMenuSub>
    <DropdownMenuSeparator/>
    <DropdownMenuItem onSelect={userId?onLogout:onLogin}>{userId?<LogOut className="mr-2 h-4 w-4"/>:<LogIn className="mr-2 h-4 w-4"/>}{userId?'Logout':'Login'}</DropdownMenuItem>
   </DropdownMenuContent>
  </DropdownMenu>
  {installPromptTarget&&safe&&automaticOwner===userId&&createPortal(
   <LobbyInstallPrompt onAccept={()=>{returnToLobbyMenu();void install(true);}} onDecide={decide}/>,installPromptTarget)}
  {installPhase==='guide'&&offerInstall&&<HomeScreenInstallGuide onClose={()=>setInstallPhase(null)} restoreFocus={returnToLobbyMenu}/>}
  {tutorialOpen&&!account?.reminderOpen&&<MobileOnboardingTutorial onClose={()=>setTutorialOpen(false)} onOpenSettings={()=>{setTutorialOpen(false);onOpenSettings();}}/>}
  <NotificationInbox open={notificationsOpen} onOpenChange={setNotificationsOpen}/>
  {audioOpen&&<AudioDiagnostics onClose={()=>setAudioOpen(false)}/>}
 </>;
}
