// @vitest-environment jsdom
vi.mock('@/lib/pageSession',()=>({syncPageSession:vi.fn(async()=>undefined)}));
vi.mock('@/pages/KidsArcade',()=>({default:()=> <div>Restricted Kids Arcade</div>}));
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,useLocation} from 'react-router-dom';
const fake=vi.hoisted(()=>({rpc:vi.fn(),session:vi.fn(),auth:undefined as any,realtime:undefined as any,subscribe:vi.fn(),signOut:vi.fn()}));
vi.mock('@/lib/accountAccess',()=>({accountRpc:fake.rpc,sendVerification:vi.fn().mockResolvedValue(undefined),emailDeliveryMessage:(status:string)=>status==='failed'?'Email failed. Resend verification email.':'Check your inbox.'}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:fake.session,signOut:fake.signOut,onAuthStateChange:(fn:any)=>{fake.auth=fn;return {data:{subscription:{unsubscribe:vi.fn()}}};}},channel:()=>({on:(_a:any,_b:any,fn:any)=>{fake.realtime=fn;return {subscribe:fake.subscribe};}}),removeChannel:vi.fn()}}));
import {AccountAccessGate} from './AccountAccessGate';
import {launchSplash} from '@/lib/launchSplash';
const enabled={userId:'owner',enabled:true,kid:false,status:'enabled',revision:1,email:'owner@example.invalid',verified:false,admin:false};
const session=()=>({user:{id:'owner'},expires_at:Math.floor(Date.now()/1000)+3600});
beforeEach(()=>{vi.resetAllMocks();launchSplash.eligible=false;launchSplash.consumed=false;fake.session.mockResolvedValue({data:{session:session()}});fake.rpc.mockResolvedValue(enabled);});
afterEach(cleanup);
it('rechecks a kid update that arrives before the first access snapshot resolves',async()=>{
 let finish:(value:any)=>void=()=>{};
 fake.rpc.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockResolvedValue({...enabled,kid:true,revision:2});
 mount();await waitFor(()=>expect(fake.realtime).toBeTypeOf('function'));
 await act(async()=>fake.realtime({new:{kid:true,enabled:true,revision:2}}));
 await act(async()=>finish(enabled));
 expect(await screen.findByText('Restricted Kids Arcade')).toBeTruthy();
 expect(screen.queryByText('Playable content')).toBeNull();
});
const mount=()=>render(<MemoryRouter><AccountAccessGate><div>Playable content</div></AccountAccessGate></MemoryRouter>);
it.each([['/',true],['/auth',true],['/auth',false],['/auth?reset=true',true],['/delayed/match',true]] as const)('retains the native handoff only for an eligible signed-out home destination: %s %s',async(path,eligible)=>{
 launchSplash.eligible=eligible;fake.session.mockResolvedValue({data:{session:null}});
 const release=vi.fn();window.addEventListener('ptown:launch-cover-ready',release);
 try{
  render(<MemoryRouter initialEntries={[path]}><AccountAccessGate><div>Login destination</div></AccountAccessGate></MemoryRouter>);
  await waitFor(()=>expect(fake.session).toHaveBeenCalled());await act(async()=>{});
  expect(screen.getByText('Login destination')).toBeTruthy();expect(fake.rpc).not.toHaveBeenCalled();
  if(eligible&&(path==='/'||path==='/auth'))expect(release).not.toHaveBeenCalled();else expect(release).toHaveBeenCalled();
 }finally{window.removeEventListener('ptown:launch-cover-ready',release);}
});
it('shows pending approval and withholds gameplay while authenticated',async()=>{
 fake.rpc.mockResolvedValue({...enabled,enabled:false,kid:false,status:'pending'});mount();
 expect(await screen.findByText('Account Pending Admin Approval')).toBeTruthy();expect(screen.queryByText('Playable content')).toBeNull();
});
it('permits unverified play and dismisses the reminder until the next login',async()=>{
 mount();expect(await screen.findByText('Your email is not verified')).toBeTruthy();
 expect(screen.getByText('Playable content')).toBeTruthy();fireEvent.click(screen.getByText('Continue playing'));
 await act(async()=>fake.auth('TOKEN_REFRESHED',session()));
 expect(screen.queryByText('Your email is not verified')).toBeNull();
 await act(async()=>fake.auth('SIGNED_OUT',null));
 await act(async()=>fake.auth('SIGNED_IN',session()));
 expect(await screen.findByText('Your email is not verified')).toBeTruthy();
});
it('boots on a newer suspension event and rejects a stale enabled response',async()=>{
 mount();await screen.findByText('Playable content');
 await act(async()=>fake.realtime({new:{enabled:false,kid:false,ever_enabled:true,revision:2}}));
 expect(await screen.findByText('Account Suspended — Contact Administrator.')).toBeTruthy();
 expect(screen.queryByText('Playable content')).toBeNull();
 fake.rpc.mockResolvedValue({...enabled,revision:3});
 await act(async()=>window.dispatchEvent(new Event('focus')));
 expect(await screen.findByText('Playable content')).toBeTruthy();
});
it('preserves a mounted game through a transient refresh failure',async()=>{
 mount();await screen.findByText('Playable content');fake.rpc.mockRejectedValue(Error('offline'));
 await act(async()=>window.dispatchEvent(new Event('focus')));
 expect(screen.getByText('Playable content')).toBeTruthy();
});

it('keeps enabled gameplay accessible when dispatch fails and offers resend',async()=>{
 fake.rpc.mockResolvedValue({...enabled,emailDelivery:'failed'});mount();
 expect(await screen.findByText('Playable content')).toBeTruthy();expect(await screen.findByRole('alert')).toBeTruthy();
 expect(screen.getByRole('button',{name:'Resend verification email'})).toBeTruthy();
});

it('times out a stalled check, retries in place and ignores its late result',async()=>{
 vi.useFakeTimers();let finish:(value:any)=>void=()=>{};
 fake.rpc.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockResolvedValue({...enabled,verified:true});
 function Destination(){const loc=useLocation();return <span>{loc.pathname+loc.search}</span>;}
 render(<MemoryRouter initialEntries={['/delayed/match-id?review=child-id']}><AccountAccessGate><Destination/></AccountAccessGate></MemoryRouter>);
 await act(async()=>{await Promise.resolve();await Promise.resolve();});
 expect(screen.getByText('Checking account access…')).toBeTruthy();
 await act(async()=>{await vi.advanceTimersByTimeAsync(10001);});
 expect(screen.getByRole('button',{name:'Retry'})).toBeTruthy();expect(screen.queryByText('/delayed/match-id?review=child-id')).toBeNull();
 await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Retry'})));
 expect(screen.getByText('/delayed/match-id?review=child-id')).toBeTruthy();
 await act(async()=>finish({...enabled,enabled:false,kid:false,status:'suspended',revision:99}));
 expect(screen.getByText('/delayed/match-id?review=child-id')).toBeTruthy();vi.useRealTimers();
});
it('retries stalled session restoration without reloading or admitting an unchecked account',async()=>{
 vi.useFakeTimers();fake.session.mockImplementationOnce(()=>new Promise(()=>{})).mockResolvedValue({data:{session:session()}});fake.rpc.mockResolvedValue({...enabled,enabled:false,kid:false,status:'suspended'});mount();
 await act(async()=>{await vi.advanceTimersByTimeAsync(10001);});
 await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Retry'})));
 expect(screen.getByText('Account Suspended — Contact Administrator.')).toBeTruthy();expect(screen.queryByText('Playable content')).toBeNull();vi.useRealTimers();
});
