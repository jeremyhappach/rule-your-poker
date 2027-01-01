// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,useLocation,useNavigate} from 'react-router-dom';
const mock=vi.hoisted(()=>({homes:[] as any[],rpc:vi.fn(),changed:()=>{},fail:false}));
const badge=vi.hoisted(()=>({sync:vi.fn(),value:undefined as {basis:'actionable-matches/1';count:number;version:number}|undefined}));
vi.mock('@/lib/webPush/appBadge',async importOriginal=>({...await importOriginal<typeof import('@/lib/webPush/appBadge')>(),syncAppBadge:badge.sync}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mock.rpc,channel:()=>{const c={on:(_a:any,_b:any,cb:()=>void)=>{mock.changed=cb;return c;},subscribe:()=>c};return c;},removeChannel(){}}}));
vi.mock('@/components/delayed/AsyncHistory',()=>({AsyncHistory:()=>null}));
vi.mock('@/components/delayed/NotificationBell',()=>({NotificationBell:()=>null}));
vi.mock('@/components/delayed/PlayingNow',()=>({PlayingNow:()=>null}));
import {AsyncActivityProvider,useAsyncActivity} from './AsyncActivity';
import {LobbyBanner} from '@/components/midnight/LobbyBanner';
import {MatchList} from '@/pages/Delayed';
import {delayedRpc} from '@/lib/delayed/client';
import {matchLobbyStatus} from '@/lib/delayed/lobbyPresentation';
import {invalidateAsyncActivity} from '@/lib/delayed/activityUpdates';
const child=(extra={})=>({id:'child',game:'run21',ordinal:1,actor:'other',playable:false,terminal:false,viewed:true,expiresAt:new Date(Date.now()+3600000).toISOString(),...extra});
const home=(id:string,extra={})=>({id,status:'active',revision:1,organizer:'me',opponent:'other',held:false,players:[{id:'me',name:'Me'},{id:'other',name:id}],lineup:[child()],serverAt:Date.now(),receipt:null,...extra});
let serverVersion=1000;
beforeEach(()=>{serverVersion=1000;badge.sync.mockReset();badge.value=undefined;mock.fail=false;mock.homes=[];mock.rpc.mockReset();mock.rpc.mockImplementation(async(name,args)=>{
 if(name==='delayed_finale_ack'){if(mock.fail)return {error:{message:'Lost ACK'}};mock.homes=mock.homes.filter(h=>h.id!==args.p_match);}
 return {data:{serverAt:Date.now(),matches:mock.homes,badge:badge.value??{basis:'actionable-matches/1',count:mock.homes.filter(h=>matchLobbyStatus(h,'me',Date.now()).actionable).length,version:++serverVersion}},error:null};
});});afterEach(cleanup);
function Fixture({userId='me'}:{userId?:string}){return <MemoryRouter initialEntries={['/delayed']}><AsyncActivityProvider userId={userId}><LobbyBanner/><MatchList userId={userId}/></AsyncActivityProvider></MemoryRouter>;}
it.each(['invited','active','settled'])('shows the mixed four-game %s card in saved order without a detail request',async status=>{
 const lineup=['shootin-stick','darts','hill-country','hill-country'].map((game,i)=>
  child({game,ordinal:i+1,id:'entry-'+i,terminal:status==='settled',...(i===2?{displayGame:'frolf'}:{})}));
 mock.homes=[home('mixed',{status,realMoney:true,lineup,completed:status==='settled'?4:0,
  attention:{invitation:false,turnChildIds:[],reviewCount:0,finale:status==='settled'}})];
 render(<Fixture/>);
 expect((await screen.findByLabelText('Match game mix')).textContent).toBe('Shootin’ Stick, Bullseye, P-Town Frolf, P-Town Links');
 if(status==='invited')expect(screen.getByText('Pending acceptance')).toBeTruthy();
 expect(mock.rpc.mock.calls.map(([name])=>name)).toEqual(['delayed_lobby']);
});
it.each(['me','different-user'])('admits prepared lobby cards only for their account (%s)',async seedUser=>{
 mock.rpc.mockImplementation(()=>new Promise(()=>{}));
 const prepared={userId:seedUser,matchId:'match',home:home('match'),lobby:{matches:[home('prepared')],serverAt:Date.now(),badge:{basis:'actionable-matches/1',count:0,version:1}}};
 render(<MemoryRouter initialEntries={[{pathname:'/delayed',state:{asyncPrepared:prepared}}]}><AsyncActivityProvider userId='me'><MatchList userId='me'/></AsyncActivityProvider></MemoryRouter>);
 expect(!!screen.queryByText('vs. prepared')).toBe(seedUser==='me');
 expect(!!screen.queryByText('Loading matches…')).toBe(seedUser!=='me');
});
it('keeps all tabs visible without claiming zero while the first response is pending',async()=>{
 let release!:(v:any)=>void;mock.rpc.mockImplementation(()=>new Promise(resolve=>release=resolve));render(<Fixture/>);await act(async()=>{});
 for(const name of ['Live','Async','Arcade'])expect(screen.getByRole('link',{name})).toBeTruthy();
 expect(screen.getByRole('tab',{name:'Active'})).toBeTruthy();
 expect(screen.getByRole('status').textContent).toMatch(/Loading matches/);
 expect(screen.queryByText('No active async matches.')).toBeNull();
 expect(document.querySelector('.midnight-match')).toBeNull();
 await act(async()=>release({data:{serverAt:Date.now(),matches:[],badge:{basis:'actionable-matches/1',count:2,version:100}},error:null}));
 expect(screen.getByRole('link',{name:'Async (2)'}).getAttribute('data-activity')).toBe('true');
});
it('does not turn a failed read into an empty list or hide navigation, and supports retry',async()=>{
 mock.rpc.mockRejectedValueOnce(Error('offline'));
 render(<Fixture/>);
 await screen.findByRole('alert');
 expect(screen.getByRole('link',{name:'Async'})).toBeTruthy();
 expect(screen.queryByText('No active async matches.')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Retry'}));
 await screen.findByText('No active async matches.');
 expect(screen.getByRole('tab',{name:'Active (0)'})).toBeTruthy();
 expect(screen.queryByRole('alert')).toBeNull();
});
it('shares a pending Live read with Async without queuing a duplicate or showing false empty',async()=>{
 function Visit(){return useLocation().pathname==='/delayed'?<MatchList userId="me"/>:null;}
 let release!:(value:any)=>void;
 mock.rpc.mockImplementationOnce(()=>new Promise(r=>{release=r;}));
 render(<MemoryRouter><AsyncActivityProvider userId="me"><LobbyBanner/><Visit/></AsyncActivityProvider></MemoryRouter>);
 await act(async()=>{});
 fireEvent.click(screen.getByRole('link',{name:'Async'}));
 expect(screen.getByRole('status').textContent).toMatch(/Loading matches/);
 expect(screen.queryByText('No active async matches.')).toBeNull();
 await act(async()=>release({data:{serverAt:Date.now(),matches:[home('pending')],badge:{basis:'actionable-matches/1',count:0,version:3000}}}));
 expect(screen.getByText('vs. pending')).toBeTruthy();
 expect(mock.rpc.mock.calls.map(([name])=>name)).toEqual(['delayed_lobby']);
});
it('shows the live lobby snapshot immediately on a direct tab switch and revalidates',async()=>{
 function Visit(){return useLocation().pathname==='/delayed'?<MatchList userId="me"/>:null;}
 mock.homes=[home('current')];
 render(<MemoryRouter><AsyncActivityProvider userId="me"><LobbyBanner/><Visit/></AsyncActivityProvider></MemoryRouter>);
 await act(async()=>{});
 let release!:(value:any)=>void;
 mock.rpc.mockImplementationOnce(()=>new Promise(r=>{release=r;}));
 fireEvent.click(screen.getByRole('link',{name:'Async'}));
 expect(screen.getByText('vs. current')).toBeTruthy();
 await act(async()=>{});
 await act(async()=>release({data:{serverAt:Date.now(),matches:[],badge:{basis:'actionable-matches/1',count:0,version:3000}}}));
 expect(screen.getByText('No active async matches.')).toBeTruthy();
});
it.each([false,true])('loads the lobby before an old badge request completes (late failure %s)',async fail=>{
 function Visit(){
  const navigate=useNavigate();
  return useLocation().pathname==='/delayed'?<MatchList userId="me"/>:<button onClick={()=>navigate('/delayed')}>Back</button>;
 }
 let release!:(v:any)=>void;
 mock.rpc.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
 mock.homes=[home('fresh')];
 render(<MemoryRouter initialEntries={['/delayed/m']}><AsyncActivityProvider userId="me"><Visit/></AsyncActivityProvider></MemoryRouter>);
 await act(async()=>{});
 expect(mock.rpc.mock.calls[0][0]).toBe('delayed_activity');
 act(()=>mock.changed());
 fireEvent.click(screen.getByText('Back'));
 await screen.findByText('vs. fresh');
 await act(async()=>release(fail?{error:{message:'offline'}}:{data:{serverAt:Date.now(),badge:{basis:'actionable-matches/1',count:3,version:6000}}}));
 expect(screen.getByText('vs. fresh')).toBeTruthy();
 expect(screen.queryByRole('alert')).toBeNull();
 expect(mock.rpc.mock.calls.map(([name])=>name)).toEqual(['delayed_activity','delayed_lobby']);
});
it('does not paint old actionable card colors when returning from gameplay before a delayed list refresh',async()=>{
 function Visit(){const route=useLocation(),navigate=useNavigate();return <><button onClick={()=>navigate(route.pathname==='/delayed'?'/delayed/m/play/c':'/delayed')}>Switch</button>{route.pathname==='/delayed'?<MatchList userId="me"/>:<div>Playing</div>}</>;}
 mock.homes=[home('match',{lineup:[child({actor:'me',playable:true})]})];
 render(<MemoryRouter initialEntries={['/delayed']}><AsyncActivityProvider userId="me"><Visit/></AsyncActivityProvider></MemoryRouter>);
 await screen.findByText('vs. match');expect(document.querySelector('.midnight-match')?.getAttribute('data-turn')).toBe('own');
 await act(async()=>fireEvent.click(screen.getByText('Switch')));mock.homes=[home('match',{revision:2})];
 let release!:(v:any)=>void;mock.rpc.mockImplementation(()=>new Promise(resolve=>release=resolve));
 await act(async()=>fireEvent.click(screen.getByText('Switch')));expect(document.querySelector('.midnight-match')).toBeNull();
 await act(async()=>release({data:{serverAt:Date.now(),matches:mock.homes,badge:{basis:'actionable-matches/1',count:0,version:2000}},error:null}));
 expect(document.querySelector('.midnight-match')?.getAttribute('data-turn')).toBe('opponent');
});
it('surfaces a settled bonus beside three waiting matches and reconciles completion across refresh',async()=>{
 const waiting=Array.from({length:3},(_,i)=>home('waiting-'+i));
 mock.homes=[...waiting,home('completed-bonus',{status:'settled',finaleViewed:true,reviewsComplete:true,receipt:{},attention:{invitation:false,turnChildIds:['bonus'],reviewCount:0,finale:false},lineup:[child({id:'bonus',game:'tri-towers',terminal:true,viewed:true,playable:true,bonusAvailable:true})]})];
 const v=render(<Fixture/>);
 await screen.findByRole('link',{name:'Async (1)'});
 expect(screen.getByText('Tri-Towers bonus awaiting Play or Skip')).toBeTruthy();
 expect(screen.getAllByRole('link',{name:/vs\. /})).toHaveLength(4);
 expect(screen.queryByText('Match result to view')).toBeNull();
 v.unmount();const restored=render(<Fixture/>);
 await screen.findByText('Tri-Towers bonus awaiting Play or Skip');
 mock.homes=waiting;await act(async()=>invalidateAsyncActivity());
 expect((await screen.findByRole('link',{name:'Async'})).hasAttribute('data-activity')).toBe(false);
 expect(screen.queryByText('Tri-Towers bonus awaiting Play or Skip')).toBeNull();
 restored.unmount();render(<Fixture/>);
 await waitFor(()=>expect(screen.getAllByRole('link',{name:/vs\. /})).toHaveLength(3));
 expect(screen.getByRole('link',{name:'Async'}).hasAttribute('data-activity')).toBe(false);
});
it('uses the same authoritative match count for the tab and app icon and preserving failed refreshes',async()=>{
 mock.homes=[home('mixed',{lineup:[child({actor:'me',playable:true}),child({id:'two',actor:'me',playable:true}),child({terminal:true,viewed:false})]})];
 badge.value={basis:'actionable-matches/1',count:1,version:100};render(<Fixture/>);
 await screen.findByRole('link',{name:'Async (1)'});await waitFor(()=>expect(badge.sync).toHaveBeenLastCalledWith('me',{basis:'actionable-matches/1',count:1,version:100}));
 badge.sync.mockClear();mock.rpc.mockRejectedValueOnce(Error('Offline'));await act(async()=>mock.changed());expect(badge.sync).not.toHaveBeenCalled();
 mock.homes=[];badge.value={basis:'actionable-matches/1',count:0,version:200};await act(async()=>invalidateAsyncActivity());
 await waitFor(()=>expect(badge.sync).toHaveBeenLastCalledWith('me',{basis:'actionable-matches/1',count:0,version:200}));
});
it('does not clear an existing badge while authentication is unresolved, then clears on confirmed sign-out',async()=>{
 const v=render(<MemoryRouter><AsyncActivityProvider userId={null} authResolved={false}><span/></AsyncActivityProvider></MemoryRouter>);
 expect(badge.sync).not.toHaveBeenCalled();
 v.rerender(<MemoryRouter><AsyncActivityProvider userId={null} authResolved><span/></AsyncActivityProvider></MemoryRouter>);
 await waitFor(()=>expect(badge.sync).toHaveBeenLastCalledWith(null,undefined));
});
it('uses server authority even when the local list differs and rejects regressive or legacy responses',async()=>{
 mock.homes=[home('waiting')];badge.value={basis:'actionable-matches/1',count:2,version:500};render(<Fixture/>);
 await screen.findByRole('link',{name:'Async (2)'});
 badge.value={basis:'actionable-matches/1',count:4,version:400};await act(async()=>mock.changed());
 expect(screen.getByRole('link',{name:'Async (2)'})).toBeTruthy();
 badge.value={count:4,version:600} as any;await act(async()=>mock.changed());
 expect(screen.getByRole('link',{name:'Async (2)'})).toBeTruthy();
 badge.value={basis:'actionable-matches/1',count:0,version:700};await act(async()=>window.dispatchEvent(new Event('focus')));
 expect((await screen.findByRole('link',{name:'Async'})).hasAttribute('data-activity')).toBe(false);
});
it('shows the four waiting matches and both actual finale actions, then reconciles successful ACKs to zero',async()=>{
 mock.homes=[...Array.from({length:4},(_,i)=>home('waiting-'+i)),...['Words mcru81','Chess TheOG'].map(id=>home(id,{status:'settled',receipt:{},reviewsComplete:true,finaleViewed:false,lineup:[child({terminal:true})]}))];
 render(<Fixture/>);const label=await screen.findByRole('link',{name:'Async (2)'});
 expect(label.getAttribute('data-activity')).toBe('true');
 expect(screen.getAllByText('Match result to view')).toHaveLength(2);
 expect(document.querySelectorAll('.midnight-match[data-turn=own]')).toHaveLength(2);
 expect(screen.getByRole('link',{name:/vs. Words mcru81/}).getAttribute('href')).toBe('/delayed/Words mcru81');
 mock.fail=true;await act(async()=>{await expect(delayedRpc('delayed_finale_ack',{p_match:'Words mcru81'})).rejects.toThrow('Lost ACK');});
 expect(screen.getByRole('link',{name:'Async (2)'})).toBeTruthy();
 mock.fail=false;await act(async()=>{await delayedRpc('delayed_finale_ack',{p_match:'Words mcru81'});});
 await screen.findByRole('link',{name:'Async (1)'});expect(screen.getAllByText('Match result to view')).toHaveLength(1);
 await act(async()=>{await delayedRpc('delayed_finale_ack',{p_match:'Chess TheOG'});});
 expect((await screen.findByRole('link',{name:'Async'})).hasAttribute('data-activity')).toBe(false);
 expect(screen.queryByText('Match result to view')).toBeNull();
 expect(document.querySelectorAll('.midnight-match')).toHaveLength(4);
});
it.each(['shootin-stick','chess'])('shows the same %s card for a new turn and an unseen ending',async game=>{
 const attention={turnChildIds:['child'],reviewCount:0,invitation:false,finale:false};
 mock.homes=[home('Riley',{completed:0,attention,lineup:[child({game,actor:'me',playable:true})]})];
 render(<Fixture/>);
 await screen.findByText('Take Turn');
 const active=document.querySelector('.midnight-match')!.textContent;
 expect(active).not.toMatch(/complete|settled|results? to view/i);
 mock.homes=[home('Riley',{revision:2,completed:1,status:'settled',attention:{...attention,turnChildIds:[],reviewCount:1},lineup:[child({game,terminal:true,viewed:false})]})];
 await act(async()=>invalidateAsyncActivity());
 expect(document.querySelector('.midnight-match')!.textContent).toBe(active);
 expect(screen.getByRole('link',{name:'Async (1)'})).toBeTruthy();
});
it.each([0,1])('keeps a Links lead and %i round reviews out of final game counts',async reviewCount=>{
 const links=child({game:'hill-country',flowVersion:'delayed/sealed/1',playable:true,completedRounds:{me:11,other:12},pendingResults:{other:1}});
 const attention={invitation:false,turnChildIds:[links.id],reviewCount,finale:false};
 mock.homes=[home('links',{lineup:[links],attention})];
 render(<Fixture/>);
 await screen.findByText(/Turns - You: 1/);
 expect(screen.queryByText(/results? to view/)).toBeNull();
 mock.homes=[home('links',{revision:2,lineup:[links,child({id:'done',terminal:true,viewed:false})],attention:{...attention,reviewCount:reviewCount+1}})];
 await act(async()=>invalidateAsyncActivity());
 await screen.findByText('1 final game result to view');
 expect(screen.getAllByText(/results? to view/)).toHaveLength(1);
});
it('counts each match once for simultaneous turns and results, and reloads after submission',async()=>{
 mock.homes=[home('mixed',{lineup:[child({actor:'me',playable:true}),child({id:'two',actor:'me',playable:true}),child({id:'done',terminal:true,viewed:false})]})];
 render(<Fixture/>);await screen.findByRole('link',{name:'Async (1)'});
 expect(screen.getByRole('link',{name:/vs\. /}).getAttribute('href')).toBe('/delayed/mixed');
 expect(screen.getByText('1 final game result to view')).toBeTruthy();
 mock.homes=[home('mixed',{revision:2,lineup:[child({terminal:true,viewed:false})]})];
 await act(async()=>invalidateAsyncActivity());await waitFor(()=>expect(screen.queryByRole('link',{name:'Take Turn'})).toBeNull());
 expect(screen.getByRole('link',{name:'Async (1)'})).toBeTruthy();
 mock.homes=[home('mixed',{revision:3})];await act(async()=>mock.changed());
 await screen.findByRole('link',{name:'Async'});
});
it('uses only the lightweight activity projection during gameplay and coalesces event bursts',async()=>{
 render(<MemoryRouter initialEntries={['/delayed/match/play/child']}><AsyncActivityProvider userId="me"><LobbyBanner/></AsyncActivityProvider></MemoryRouter>);
 await screen.findByRole('link',{name:'Async'});await act(async()=>{});
 expect(mock.rpc.mock.calls.every(([name])=>name==='delayed_activity')).toBe(true);
 let release!:(v:any)=>void;
 mock.rpc.mockClear();mock.rpc.mockImplementationOnce(()=>new Promise(resolve=>release=resolve));
 await act(async()=>mock.changed());
 act(()=>{for(let i=0;i<50;i++)mock.changed();});expect(mock.rpc).toHaveBeenCalledTimes(1);
 await act(async()=>release({data:{serverAt:Date.now(),badge:{basis:'actionable-matches/1',version:5000,count:0},nextDeadline:null},error:null}));
 await waitFor(()=>expect(mock.rpc).toHaveBeenCalledTimes(2));
});
it('rejects an older in-flight list and does not expose the previous account while loading',async()=>{
 mock.homes=[home('work',{lineup:[child({actor:'me',playable:true,untimed:true,expiresAt:null})]})];
 const view=render(<Fixture/>);await screen.findByRole('link',{name:'Async (1)'});
 let old!:(v:any)=>void;mock.rpc.mockImplementationOnce(()=>new Promise(resolve=>{old=resolve;}));
 await act(async()=>mock.changed());mock.homes=[];act(()=>mock.changed());
 await act(async()=>old({data:{serverAt:Date.now(),matches:[home('stale',{lineup:[child({actor:'me',playable:true})]})]}}));
 await screen.findByRole('link',{name:'Async'});expect(screen.queryByText('vs. stale')).toBeNull();
 mock.rpc.mockImplementation(()=>new Promise(()=>{}));view.rerender(<Fixture userId="other-user"/>);
 expect(screen.getByRole('link',{name:'Async'})).toBeTruthy();expect(screen.queryByText('vs. work')).toBeNull();
 expect(screen.getByRole('status').textContent).toMatch(/Loading matches/);
});
