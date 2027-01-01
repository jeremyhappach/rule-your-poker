// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,Route,Routes,useNavigate} from 'react-router-dom';
import {matchLobbyStatus} from '@/lib/delayed/lobbyPresentation';
const mock=vi.hoisted(()=>({rpc:vi.fn(),home:{} as any,changed:()=>{}}));
vi.mock('@/hooks/useAuthGuard',()=>({useAuthGuard:()=>({user:{id:'me'},isReady:true})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:()=>{const c={on:(_a:any,_b:any,cb:()=>void)=>{mock.changed=cb;return c;},subscribe:()=>c};return c;},removeChannel:vi.fn()}}));
vi.mock('@/lib/delayed/client',()=>({delayedRpc:mock.rpc,gameName:(g:string)=>g,signed:String}));
vi.mock('@/components/delayed/NotificationBell',()=>({NotificationBell:()=>null}));
vi.mock('@/components/delayed/PlayingNow',()=>({PlayingNow:()=>null}));
vi.mock('@/components/delayed/PushPreferences',()=>({PushPreferences:()=>null}));
vi.mock('@/components/delayed/DelayedTurn',()=>({DelayedTurn:()=>null}));
vi.mock('@/components/delayed/WordsTurn',()=>({WordsTurn:()=>null}));
vi.mock('@/components/delayed/ResultReview',()=>({ReviewGate:()=>null,ChildResults:()=>null,MatchFinale:()=>null}));
import Delayed from './Delayed';
let snapshotVersion=1000;
const lobby=(matches:any[])=>({serverAt:Date.now(),matches,badge:{basis:'actionable-matches/1',version:++snapshotVersion,count:matches.filter(h=>matchLobbyStatus(h,'me',Date.now()).actionable).length}});
beforeEach(()=>{
 mock.home={id:'match',offerHash:'frozen-offer',status:'invited',revision:1,organizer:'other',opponent:'me',realMoney:true,held:false,players:[{id:'me',name:'Viewer'},{id:'other',name:'Opponent'}],serverAt:Date.now(),createdAt:new Date().toISOString(),invitationExpiresAt:new Date(Date.now()+86400000).toISOString(),acceptedAt:null,net:0,completed:0,exposure:15,receipt:null,
 lineup:['run21','tri-towers','quintzee'].map((game,i)=>({id:'child-'+i,ordinal:i+1,game,stake:5,terminal:false,actor:i?'other':'me',expiresAt:new Date(Date.now()+3600000).toISOString(),lastCallAt:new Date(Date.now()+1800000).toISOString()}))};
 mock.rpc.mockReset();mock.rpc.mockImplementation(async name=>name==='delayed_lobby'?lobby([mock.home]):name==='delayed_respond'?null:{...mock.home});
});
afterEach(cleanup);
function mount(path='/delayed/match'){return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/delayed" element={<Delayed/>}/><Route path="/delayed/:matchId" element={<Delayed/>}/><Route path="/" element={<h1>Multiplayer lobby</h1>}/></Routes></MemoryRouter>);}
const responses=()=>mock.rpc.mock.calls.filter(c=>c[0]==='delayed_respond');
it('leaves a hard-deleted invitation and refreshes the list without a cancellation alert',async()=>{
 mock.home.organizer='me';mock.home.opponent='other';let cancelled=false;
 mock.rpc.mockImplementation(async name=>{if(name==='delayed_respond'){cancelled=true;return {status:'cancelled',deleted:true};}if(name==='delayed_lobby')return lobby(cancelled?[]:[mock.home]);return mock.home;});
 mount();fireEvent.click(await screen.findByRole('button',{name:'Cancel invitation'}));await screen.findByText('No active async matches.');
 expect(responses()[0][1].p_action).toBe('cancel');expect(screen.queryByText('Invitation cancelled')).toBeNull();
});
it('returns the recipient to the list when the pending invitation is deleted remotely',async()=>{
 mount();await screen.findByRole('button',{name:'Accept lineup and stakes'});
 mock.rpc.mockImplementation(async name=>{if(name==='delayed_lobby')return lobby([]);throw Error('delayed:invitation_cancelled');});
 await act(async()=>mock.changed());await screen.findByText('No active async matches.');expect(screen.queryByRole('button',{name:'Accept lineup and stakes'})).toBeNull();
});
it('requires the live warning for real money; cancel leaves the invitation pending',async()=>{
 mount();fireEvent.click(await screen.findByRole('button',{name:'Accept lineup and stakes'}));
 expect(screen.getByRole('alertdialog')).toBeTruthy();expect(screen.getByText('This is a Real Money Game!')).toBeTruthy();
 expect(screen.getByText(/Missing a 72-hour turn deadline/)).toBeTruthy();expect(screen.getByText(/Maximum loss per player:/).textContent).toContain('$15');
 expect(responses()).toHaveLength(0);fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
 expect(screen.queryByRole('alertdialog')).toBeNull();expect(responses()).toHaveLength(0);
 expect(screen.getByRole('button',{name:'Accept lineup and stakes'})).toBeTruthy();
});
it('confirms through the same offer-hash acceptance path and blocks repeat taps',async()=>{
 let resolve!:()=>void;mock.rpc.mockImplementation(async name=>name==='delayed_respond'?new Promise<void>(r=>resolve=r):{...mock.home});
 mount();fireEvent.click(await screen.findByRole('button',{name:'Accept lineup and stakes'}));const confirm=screen.getByRole('button',{name:'I Acknowledge'});
 fireEvent.click(confirm);fireEvent.click(confirm);expect(responses()).toHaveLength(1);
 expect(responses()[0][1]).toMatchObject({p_match:'match',p_offer_hash:'frozen-offer',p_action:'accept'});
 await act(async()=>resolve());
});
it('keeps the same request identity after a failed acceptance and requires confirmation again',async()=>{
 mock.rpc.mockImplementation(async name=>{if(name==='delayed_respond')throw Error('Acceptance response lost. Retry.');return {...mock.home};});
 mount();fireEvent.click(await screen.findByRole('button',{name:'Accept lineup and stakes'}));fireEvent.click(screen.getByRole('button',{name:'I Acknowledge'}));await screen.findByRole('alert');
 fireEvent.click(screen.getByRole('button',{name:'Accept lineup and stakes'}));fireEvent.click(screen.getByRole('button',{name:'I Acknowledge'}));
 await waitFor(()=>expect(responses()).toHaveLength(2));expect(responses()[0][1]).toEqual(responses()[1][1]);
});
it('keeps acceptance disabled until the post-response authoritative refresh completes',async()=>{
 mock.home.realMoney=false;mount();const accept=await screen.findByRole('button',{name:'Accept lineup and stakes'});
 let finish!:(value:any)=>void;mock.rpc.mockImplementation(async name=>name==='delayed_respond'?null:new Promise(r=>finish=r));
 fireEvent.click(accept);await waitFor(()=>expect(finish).toBeTypeOf('function'));
 expect((screen.getByRole('button',{name:'Working…'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(accept);expect(responses()).toHaveLength(1);
 await act(async()=>finish({...mock.home,status:'active',revision:2}));expect(screen.queryByRole('button',{name:'Accept lineup and stakes'})).toBeNull();
});
it('invalidates confirmation when the authoritative offer changes',async()=>{
 mount();fireEvent.click(await screen.findByRole('button',{name:'Accept lineup and stakes'}));
 mock.home={...mock.home,revision:2,offerHash:'changed-offer'};await act(async()=>mock.changed());
 expect(screen.queryByRole('alertdialog')).toBeNull();expect(responses()).toHaveLength(0);
});
it('accepts fake money directly without a green money marker or extra popup',async()=>{
 mock.home.realMoney=false;mount();fireEvent.click(await screen.findByRole('button',{name:'Accept lineup and stakes'}));
 await waitFor(()=>expect(responses()).toHaveLength(1));expect(screen.queryByRole('alertdialog')).toBeNull();expect(screen.queryByLabelText('Real money')).toBeNull();
});
it('preserves the unified parent and simultaneous child turns, pending results and timers',async()=>{
 mock.home={...mock.home,status:'active',acceptedAt:new Date().toISOString(),completed:1};
 mock.home.lineup[1].scores={me:100,other:null};mock.home.lineup[1].pendingResults={other:1};
 mock.home.lineup[2]={...mock.home.lineup[2],terminal:true,result:{delta:5,reason:'score',winner:'me'},viewed:true};
 mount();await screen.findByText('Your turn');expect(screen.getByText('Opponent’s turn')).toBeTruthy();
 expect(screen.getByText('Pending')).toBeTruthy();expect(screen.getAllByRole('link',{name:'Take Turn'})).toHaveLength(1);
 expect(document.querySelectorAll('.delayed-game-card')).toHaveLength(3);expect(document.querySelectorAll('.delayed-turn-status time')).toHaveLength(2);
 expect(screen.getByLabelText('Real money').textContent).toBe('$');
 expect(screen.getByRole('button',{name:/Quintzee.*W.*\$5/}).getAttribute('aria-expanded')).toBe('false');
});
it('keeps one lobby parent card, returns to Async and labels the explicit Live archive exit',async()=>{
 mount('/delayed');await screen.findByRole('link',{name:/vs. Opponent/});
 expect(document.querySelectorAll('.delayed-lineup>li')).toHaveLength(1);
 expect(screen.getByRole('link',{name:'New Match'}).getAttribute('href')).toBe('/delayed/new');
 expect(document.querySelector('a[href*="hill-country"]')).toBeNull();
 expect(screen.queryByText(/Play & invites|Sealed hole/i)).toBeNull();
 expect(screen.getByRole('button',{name:'Back to Lobby'}).getAttribute('type')).toBe('button');
 expect(screen.getByRole('link',{name:'Live session archive'}).getAttribute('href')).toBe('/?sessions=completed');
 fireEvent.click(screen.getByRole('link',{name:'Live session archive'}));expect(screen.getByRole('heading',{name:'Multiplayer lobby'})).toBeTruthy();
});
it.each(['invited','waiting','single-turn','multiple-turns','round-reviews','finale','held'])('enters %s through one match CTA without starting or acknowledging anything',async state=>{
 mock.home.status=state==='invited'?'invited':state==='finale'?'settled':'active';
 mock.home.held=state==='held';mock.home.acceptedAt=state==='invited'?null:new Date().toISOString();
 mock.home.lineup=mock.home.lineup.map((c:any,i:number)=>({...c,actor:state==='single-turn'&&i===0||state==='multiple-turns'?'me':'other',playable:state==='single-turn'&&i===0||state==='multiple-turns'}));
 if(state==='round-reviews')Object.assign(mock.home.lineup[0],{flowVersion:'delayed/sealed/1',reviewCount:3,terminal:false});
 if(state==='finale')Object.assign(mock.home,{receipt:{},reviewsComplete:true,finaleViewed:false,lineup:mock.home.lineup.map((c:any)=>({...c,terminal:true,viewed:true,result:{delta:0}}))});
 mount('/delayed');const button=await screen.findByRole('link',{name:/vs\. /});
 expect(button.getAttribute('href')).toBe('/delayed/match');
 expect(document.querySelectorAll('.midnight-match .delayed-actions')).toHaveLength(0);
 if(state==='round-reviews')expect(screen.queryByText(/results? to view/)).toBeNull();
 fireEvent.click(button);await screen.findByRole('region',{name:'Match Info'});
 expect(screen.getByRole('list',{name:'Match games'})).toBeTruthy();
 expect(mock.rpc.mock.calls.every(([name])=>name==='delayed_lobby'||name==='delayed_activity'||name==='delayed_home')).toBe(true);
});
it('renders simultaneous turns, unseen results and local invitations in action order',async()=>{
 const createdAt=new Date(2026,10,11,8,59).toISOString();
 const row=(id:string,name:string,props:object)=>({...mock.home,id,createdAt,players:[{id:'me',name:'Viewer'},{id:'other',name}],...props});
 const turn=(actor:string)=>({...mock.home.lineup[0],actor,playable:actor==='me'});
 const result={...turn('other'),terminal:true,viewed:false};
 mock.rpc.mockImplementation(async()=>lobby([
  row('outgoing','TheOG',{organizer:'me',opponent:'other'}),
  row('both','mcru81',{status:'active',lineup:[turn('me'),turn('me'),turn('other'),result,result]}),
  row('waiting','Rival',{status:'active',lineup:[turn('other')]}),
  row('incoming','Hap',{organizer:'other',opponent:'me'}),
  row('results','Finisher',{status:'settled',lineup:[result]}),
 ]));
 const {container}=mount('/delayed');
 await screen.findByText('Turns - You: 2, mcru81: 1');
 const cards=[...container.querySelectorAll('.delayed-lineup > li')];
 expect(cards.map(card=>card.querySelector('a')?.getAttribute('href'))).toEqual(
  ['/delayed/both','/delayed/incoming','/delayed/results','/delayed/outgoing','/delayed/waiting']);
 expect(cards.map(card=>card.getAttribute('data-turn'))).toEqual(['own','own','own','opponent','opponent']);
 expect(cards[0].querySelector('p > strong')?.textContent).toBe('2 final game results to view');
 expect(cards[1].querySelector('.midnight-pending')?.textContent).toBe('Pending acceptance');
 expect(cards[1].getAttribute('data-acceptance')).toBe('own');
 expect(cards[1].querySelector('time')).toBeNull();
 expect(cards[2].textContent).toContain('1 final game result to view');
 expect(cards[3].querySelector('.midnight-pending')?.textContent).toBe('Pending acceptance');
 expect(cards[3].getAttribute('data-acceptance')).toBe('opponent');
 expect(cards[4].textContent).toContain('Turns - You: 0, Rival: 1');
});
it('refreshes the same match on a new notification tap and removes stale turn actions',async()=>{
 mock.home={...mock.home,status:'active',acceptedAt:new Date().toISOString()};
 function Tap(){const navigate=useNavigate();return <button onClick={()=>navigate('/delayed/match',{state:{asyncPushEventId:'new-event'}})}>Push tap</button>;}
 render(<MemoryRouter initialEntries={['/delayed/match']}><Tap/><Routes><Route path="/delayed/:matchId" element={<Delayed/>}/></Routes></MemoryRouter>);
 await screen.findByRole('link',{name:'Take Turn'});
 mock.home={...mock.home,revision:2,lineup:mock.home.lineup.map((c:any)=>({...c,actor:'other'}))};
 fireEvent.click(screen.getByRole('button',{name:'Push tap'}));
 await waitFor(()=>expect(screen.queryByRole('link',{name:'Take Turn'})).toBeNull());
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_home')).toHaveLength(2);
 expect(mock.rpc.mock.calls.every(c=>c[0]==='delayed_home')).toBe(true);
});

it('refreshes the game mix and opponent counts from the new lineup without dropping completed games',async()=>{
 mock.home.status='active';mock.home.acceptedAt=new Date().toISOString();
 mock.home.lineup=mock.home.lineup.map((c:any)=>({...c,playable:c.actor==='me'}));
 mount('/delayed');
 await screen.findByText('Turns - You: 1, Opponent: 2');
 expect(screen.getByLabelText('Match game mix').textContent).toBe('Run21, Tri-Towers, Quintzee');
 mock.home={...mock.home,revision:2,completed:1,lineup:[{...mock.home.lineup[0],terminal:true},...mock.home.lineup.slice(1),{...mock.home.lineup[1],id:'added',ordinal:4}]};
 await act(async()=>mock.changed());
 await screen.findByText('Turns - You: 0, Opponent: 3');
 expect(screen.getByLabelText('Match game mix').textContent).toBe('Run21, 2x Tri-Towers, Quintzee');
 mock.home={...mock.home,revision:3,lineup:mock.home.lineup.filter((c:any)=>c.id!=='added')};
 await act(async()=>mock.changed());
 await screen.findByText('Turns - You: 0, Opponent: 2');
 expect(screen.getByLabelText('Match game mix').textContent).toBe('Run21, Tri-Towers, Quintzee');
});

it('identifies both saved games in the invitation and per-hole timing',async()=>{
 const {configuration}=await import('@/lib/hillCountry/rounds.mjs');
 const {discConfig}=await import('@/lib/frolf/identity.mjs');
 mock.home.lineup=[discConfig(),configuration()].map((config,i)=>({...mock.home.lineup[i],game:'hill-country',config}));
 mount();await screen.findByRole('button',{name:'Accept lineup and stakes'});
 expect([...document.querySelectorAll('.delayed-game-heading')].map(h=>h.getAttribute('data-brand'))).toEqual(['frolf','hill-country']);
 expect(document.querySelector('.async-match-timing')?.textContent).toContain('P-Town Frolf and P-Town Links 48h per hole');
 expect(responses()).toHaveLength(0);
});
it('shows only disclosed Links scores to par in the lobby and keeps late review before the next tee',async()=>{
 const {configuration}=await import('@/lib/hillCountry/rounds.mjs');
 Object.assign(mock.home,{status:'active',acceptedAt:new Date().toISOString(),policyVersion:'delayed/sealed/1'});
 const child={...mock.home.lineup[0],game:'hill-country',config:configuration(1,18,'back'),flowVersion:mock.home.policyVersion,
  round:1,playable:false,completedRounds:{me:1,other:0},holeResults:[{actor:'me',hole:1,score:5}],pendingResults:{other:0},reviewCount:0};
 mock.home.lineup=[child];
 mount();await screen.findByLabelText('Links scores');
 const leaders=()=>[...screen.getByLabelText('Links scores').querySelectorAll('[data-player-id]')]
  .map(row=>[...row.querySelectorAll('span,strong,em')].map(cell=>cell.textContent));
 expect(screen.queryByLabelText('Links scorecard')).toBeNull();
 expect(screen.queryByRole('table')).toBeNull();
 expect(leaders()).toEqual([['Viewer','+1'],['Opponent','—']]);
 expect(screen.queryByText('View hole results')).toBeNull();
 Object.assign(child,{round:2,playable:true,completedRounds:{me:1,other:2},pendingResults:{other:2},reviewCount:1});
 mock.home.revision++;
 await act(async()=>mock.changed());
 const link=await screen.findByRole('link',{name:'View hole results'});
 expect(link.getAttribute('href')).toBe('/delayed/match?review=child-0&postRound=1');
 expect(screen.queryByText('Tee Off')).toBeNull();
 expect(leaders()).toEqual([['Viewer','+1'],['Opponent','—','Sealed']]);
 child.holeResults.push({actor:'other',hole:1,score:4});
 Object.assign(child,{reviewCount:0,pendingResults:{other:1}});mock.home.revision++;
 await act(async()=>mock.changed());
 await screen.findByText('E');
 expect(leaders()).toEqual([['Opponent','E','Sealed'],['Viewer','+1']]);
 expect(screen.getByText('Tee Off')).toBeTruthy();
});

it.each([false,true])('preserves the Async Links route for a started=%s card',async started=>{
 Object.assign(mock.home,{status:'active',realMoney:false,acceptedAt:new Date().toISOString()});
 mock.home.lineup=[{...mock.home.lineup[0],game:'hill-country',config:{tee:0,pin:0},playable:true,startedAt:started?new Date().toISOString():null}];
 mount();
 const action=await screen.findByRole('link',{name:started?'Resume hole':'Tee Off'});
 expect(action.getAttribute('href')).toContain('/delayed/match/play/child-0');
 expect(responses()).toHaveLength(0);
});
