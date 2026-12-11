// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('./accountAccess',()=>({accountRpc:vi.fn()}));
const chrome='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/130.0 Mobile/15E148 Safari/604.1';
let navigation='reload',standalone=false;
beforeEach(()=>{
 vi.resetModules();localStorage.clear();sessionStorage.clear();navigation='reload';standalone=false;
 history.replaceState({},'','/auth');
 Object.defineProperty(navigator,'userAgent',{configurable:true,value:chrome});
 Object.defineProperty(document,'hidden',{configurable:true,value:false});
 Object.defineProperty(performance,'getEntriesByType',{configurable:true,value:()=>[{type:navigation}]});
 vi.stubGlobal('matchMedia',()=>({matches:standalone}));
});
afterEach(()=>vi.restoreAllMocks());
it('admits iPhone Chrome after build refresh and first login without a preceding logout',async()=>{
 const entry=await import('./mobileOnboarding');entry.onboardingAuthEvent('INITIAL_SESSION');entry.onboardingAuthEvent('SIGNED_IN');
 expect(entry.claimOnboardingEntry('a')).toBe(true);
});
it('suppresses only an actually presented tutorial on a same-tab reload',async()=>{
 let entry=await import('./mobileOnboarding');expect(entry.claimOnboardingEntry('a')).toBe(true);expect(entry.claimOnboardingEntry('a')).toBe(true);
 entry.consumeOnboardingEntry('a');expect(entry.claimOnboardingEntry('a')).toBe(false);
 vi.resetModules();entry=await import('./mobileOnboarding');expect(entry.claimOnboardingEntry('a')).toBe(false);expect(entry.claimOnboardingEntry('b')).toBe(true);
});
it('does not let a desktop-first login consume later mobile eligibility',async()=>{
 Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Windows Chrome/130 Safari/537'});
 const desktop=await import('./mobileOnboarding');expect(desktop.claimOnboardingEntry('a')).toBe(false);expect(sessionStorage.length).toBe(0);
 Object.defineProperty(navigator,'userAgent',{configurable:true,value:chrome});vi.resetModules();
 const mobile=await import('./mobileOnboarding');mobile.onboardingAuthEvent('INITIAL_SESSION');expect(mobile.claimOnboardingEntry('a')).toBe(true);
});
it('retains standalone and recovered-route exclusions after a refresh',async()=>{
 standalone=true;let entry=await import('./mobileOnboarding');expect(entry.claimOnboardingEntry('a')).toBe(false);
 standalone=false;history.replaceState({},'','/game/existing');vi.resetModules();entry=await import('./mobileOnboarding');expect(entry.claimOnboardingEntry('a')).toBe(false);
});
it('does not rearm on foreground sign-in callbacks or route returns',async()=>{
 const entry=await import('./mobileOnboarding');entry.cancelOnboardingEntry();entry.onboardingAuthEvent('SIGNED_IN');expect(entry.claimOnboardingEntry('a')).toBe(false);
});
it('allows a fresh navigate entry after a same-tab presentation',async()=>{
 let entry=await import('./mobileOnboarding');entry.consumeOnboardingEntry('a');navigation='navigate';vi.resetModules();entry=await import('./mobileOnboarding');expect(entry.claimOnboardingEntry('a')).toBe(true);
});
it('snoozes through rapid reload and is eligible only on a visit at or after seven days',async()=>{
 const start=Date.parse('2026-12-11T15:00:00Z');
 const deadline=start+7*86400000;
 const clock=vi.spyOn(Date,'now').mockReturnValue(start);
 let entry=await import('./mobileOnboarding');
 entry.consumeOnboardingEntry('a');
 entry.rememberInstallPromptChoice('a','snooze');
 clock.mockReturnValue(deadline-1);
 vi.resetModules();entry=await import('./mobileOnboarding');
 expect(entry.claimOnboardingEntry('a')).toBe(false);
 expect(entry.claimOnboardingEntry('b')).toBe(true);
 clock.mockReturnValue(deadline);
 expect(entry.claimOnboardingEntry('a')).toBe(false); // No change within this visit.
 vi.resetModules();entry=await import('./mobileOnboarding');
 expect(entry.claimOnboardingEntry('a')).toBe(true); // Even if this is a reload of the old tab.
 clock.mockReturnValue(deadline+1);
 navigation='navigate';
 vi.resetModules();entry=await import('./mobileOnboarding');
 expect(entry.claimOnboardingEntry('a')).toBe(true);
});
it('honors server snoozes at the time of entry and never treats tutorial completion as install evidence',async()=>{
 const deadline=Date.parse('2026-12-18T15:00:00Z');
 const clock=vi.spyOn(Date,'now').mockReturnValue(deadline-1);
 const prefs={userId:'a',version:1,completed:false,dismissed:false,eligible:true,snoozedUntil:new Date(deadline).toISOString()};
 let entry=await import('./mobileOnboarding');
 clock.mockReturnValue(deadline);
 expect(entry.allowsInstallPrompt(prefs)).toBe(false);
 vi.resetModules();entry=await import('./mobileOnboarding');
 expect(entry.allowsInstallPrompt(prefs)).toBe(true);
 expect(entry.allowsInstallPrompt({...prefs,completed:true})).toBe(false);
 expect(entry.allowsInstallPrompt({...prefs,dismissed:true})).toBe(false);
 expect((await import('./homeScreenInstall')).canOfferInstall()).toBe(true);
});
it('keeps a permanent local dismissal across visits for that account alone',async()=>{
 let entry=await import('./mobileOnboarding');
 entry.consumeOnboardingEntry('a');
 entry.rememberInstallPromptChoice('a','dismiss');
 navigation='navigate';
 vi.resetModules();entry=await import('./mobileOnboarding');
 expect(entry.claimOnboardingEntry('a')).toBe(false);
 expect(entry.claimOnboardingEntry('b')).toBe(true);
});
it('closes entry admission when a pending notification has a handoff destination',async()=>{
 const entry=await import('./mobileOnboarding');
 entry.resolveOnboardingPushEntry(null);
 expect(entry.onboardingEntryOpen()).toBe(true);
 entry.resolveOnboardingPushEntry('/?adminPlayer=example');
 expect(entry.onboardingEntryOpen()).toBe(false);
 expect(entry.claimOnboardingEntry('a')).toBe(false);
});
