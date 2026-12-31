// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import type {Home,ChildSummary} from '@/lib/delayed/client';
import {orderedLobbyGames,isReviewedGame} from '@/lib/delayed/lobbyPresentation';
const mock=vi.hoisted(()=>({rpc:vi.fn(),user:'me',home:null as any}));
vi.mock('@/hooks/useIsAdmin',()=>({useIsAdmin:()=>({isAdmin:false,loading:false})}));
vi.mock('@/hooks/useAuthGuard',()=>({useAuthGuard:()=>({user:{id:mock.user},isReady:true})}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/components/delayed/NotificationBell',()=>({NotificationBell:()=>null}));
vi.mock('@/components/delayed/PlayingNow',()=>({PlayingNow:()=>null}));
vi.mock('@/lib/delayed/client',async original=>({...await original<typeof import('@/lib/delayed/client')>(),delayedRpc:mock.rpc}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;},removeChannel:vi.fn()}}));
import Delayed from '@/pages/Delayed';
import {installBrowserMedia} from '@/test/browserMedia';
const mount=()=>render(<MemoryRouter initialEntries={['/delayed/match']}><Routes><Route path='/delayed/:matchId' element={<Delayed/>}/></Routes></MemoryRouter>);
const flush=async()=>act(async()=>{await Promise.resolve();await Promise.resolve();});
it.each([
 ['Cricket','me',0,20],['Cricket','other',0,20],['301','me',301,202],['501','me',501,402],
] as const)('shows the saved Bullseye %s scores with %s first',async(variant,viewer,me,other)=>{
 mock.user=viewer;
 mock.home.lineup=[{...mock.home.lineup[3],game:'darts',config:{variant},scores:{other,me}}];
 mount();await flush();
 const rows=screen.getByLabelText('Game scores').querySelectorAll('[data-player-id]');
 expect(Array.from(rows,row=>[row.querySelector('span')?.textContent,row.querySelector('strong')?.textContent]))
  .toEqual(viewer==='me'?[['Hap',String(me)],['mcru81',String(other)]]:[['mcru81',String(other)],['Hap',String(me)]]);
});
it('keeps a pending Bullseye visit hidden until review and still allows Take Turn',async()=>{
 mock.home.lineup=[{...mock.home.lineup[3],game:'darts',config:{variant:'Cricket'},scores:{me:0,other:null},pendingResults:{other:1}}];
 mount();await flush();
 expect(screen.getByText('Pending')).toBeTruthy();
 expect(screen.getByLabelText('Game scores').querySelector('[data-player-id="other"] strong')?.textContent).toBe('—');
 expect(screen.getByRole('link',{name:'Take Turn'})).toBeTruthy();
});
it.each(['run21','tri-towers','quintzee','boxdrop','take-two','crib-lab','chucky-showdown','mega-card-golf'])('shows existing progress slots as completed rounds for new %s',async game=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],game,actor:'other',flowVersion:'delayed/sealed/1',playable:true,round:1,completedRounds:{me:0,other:1},pendingResults:{other:1}}];
 mount();await flush();expect(screen.getByText('0 rounds completed')).toBeTruthy();expect(screen.getByText('1 round completed')).toBeTruthy();expect(screen.getByRole('link',{name:'Play Round 1'})).toBeTruthy();expect(screen.getByText('Result sealed')).toBeTruthy();
});
it('shows waiting after a submission without admitting another round',async()=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],flowVersion:'delayed/sealed/1',playable:false,round:1,completedRounds:{me:1,other:0}}];
 mount();await flush();expect(screen.getByText('Waiting for opponent.')).toBeTruthy();expect(screen.queryByRole('link',{name:/Play Round/})).toBeNull();
});
it('does not offer an expired independent round even while the match availability window remains open',async()=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],flowVersion:'delayed/sealed/1',playable:true,playableDeadline:new Date(Date.now()-1000).toISOString()}];
 mount();await flush();expect(screen.getByText('Deadline reached — awaiting server result')).toBeTruthy();
 expect(screen.queryByRole('link',{name:/Play Round/})).toBeNull();
});
it.each([false,true])('offers only the applicable play or final-review action (terminal=%s)',async terminal=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],flowVersion:'delayed/sealed/1',terminal,playable:!terminal,round:3,viewed:false,reviewCount:terminal?3:2,pendingResults:{other:5},scores:{me:100,other:0}}];
 mount();await flush();
 if(terminal)expect(screen.getByRole('link',{name:'View Results'}).getAttribute('href')).toBe('/delayed/match?review=own');
 else expect(screen.queryByRole('link',{name:'View Results'})).toBeNull();
 if(!terminal)expect(screen.getByRole('link',{name:'Play Round 3'}).getAttribute('href')).toBe('/delayed/match/play/own?round=3');
 if(!terminal)expect(screen.getByText('Round 3 available')).toBeTruthy();
 expect(mock.rpc.mock.calls.some(([name])=>name.includes('ack'))).toBe(false);
});
it.each([{x:0,y:0,n:2},{x:0,y:1,n:2},{x:1,y:1,n:3},{x:1,y:2,n:3},{x:2,y:1,n:3},{x:2,y:1,n:2},{x:2,y:2,n:2}])('round counts $x/$y with $n regular rounds expose one action',async({x,y,n})=>{
 const finished=x===n&&y===n,playable=x<=y&&!finished;
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],flowVersion:'delayed/sealed/1',terminal:finished,regularComplete:finished,regularRounds:n,playable,round:Math.min(x,y)+1,viewed:false,reviewCount:Math.min(x,y)+Number(finished),completedRounds:{me:x,other:y}}];
 mount();await flush();expect(screen.queryAllByRole('link',{name:/^(Play Round|View Results)/})).toHaveLength(playable||finished?1:0);
 if(playable)expect(screen.getByRole('link',{name:'Play Round '+(x+1)})).toBeTruthy();
 if(finished)expect(screen.getByRole('link',{name:'View Results'})).toBeTruthy();
});
it.each([false,true])('required or optional bonus has one play entry (terminal=%s)',async terminal=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],flowVersion:'delayed/sealed/1',terminal,regularComplete:true,bonusAvailable:terminal,playable:true,round:3,viewed:false,reviewCount:2}];
 mount();await flush();expect(screen.getByRole('link',{name:'Play Round 3'})).toBeTruthy();expect(screen.queryByRole('link',{name:/View Results|Optional bonus/})).toBeNull();
});
it.each(['tri-towers','quintzee','boxdrop'].flatMap(game=>[{mine:true,theirs:false},{mine:true,theirs:true},{mine:false,theirs:true},{mine:false,theirs:false}].map(qualifiers=>({game,...qualifiers}))))('$game entry reveals only the viewer qualification (qualifiers $mine/$theirs)',async({game,mine,theirs})=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],game,flowVersion:'delayed/sealed/1',terminal:!(mine&&theirs),regularComplete:true,regularRounds:2,bonusAvailable:mine&&!theirs,playable:mine,round:3,completedRounds:{me:2,other:2},viewed:false,reviewCount:2}];
 mount();await flush();
 expect(screen.getByRole('link',{name:mine?'Start Round 3':'View Results'}).getAttribute('href')).toBe('/delayed/match?review=own');
 expect(screen.queryAllByRole('link',{name:/^(Start Round|View Results|Play Round|Optional bonus)/})).toHaveLength(1);
 expect(mock.rpc.mock.calls.some(([name])=>name.includes('ack'))).toBe(false);
});
it('Tri-Towers waits for the second Round 2 submission before offering Start Round 3',async()=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],game:'tri-towers',flowVersion:'delayed/sealed/1',terminal:false,regularComplete:false,regularRounds:2,playable:false,actor:null,round:2,completedRounds:{me:2,other:1},viewed:false,reviewCount:1}];
 mount();await flush();expect(screen.getByText('Waiting for opponent.')).toBeTruthy();
 expect(screen.queryByRole('link',{name:/Start Round|View Results|Play Round|Optional bonus/})).toBeNull();
});
it('Tri-Towers uses View Results for a completed competitive bonus',async()=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.lineup=[{...mock.home.lineup[3],game:'tri-towers',flowVersion:'delayed/sealed/1',terminal:true,regularComplete:true,regularRounds:2,playable:false,round:4,completedRounds:{me:3,other:3},viewed:false,reviewCount:2}];
 mount();await flush();expect(screen.getByRole('link',{name:'View Results'})).toBeTruthy();expect(screen.queryByRole('link',{name:'Start Round 3'})).toBeNull();
});
it.each(['chess','shootin-stick'])('conceals the unseen %s finish while keeping the review destination',async game=>{
 const child={...mock.home.lineup[2],game,reviewId:'receipt',reviewCount:1};
 Object.assign(mock.home,{lineup:[child],status:'settled',completed:1,unsettled:0,receipt:{},reviewsComplete:false});
 const ui=mount();await flush();
 expect(screen.getByRole('link',{name:'Take Turn'}).getAttribute('href')).toBe('/delayed/match?review=unreviewed');
 expect(screen.getByText('Your turn')).toBeTruthy();
 expect(ui.container.querySelector('[data-unviewed],[data-reviewable],[data-completed]')).toBeNull();
 expect(ui.container.textContent).not.toMatch(/final|results|settled|1\/1 complete/i);
 fireEvent.click(screen.getByRole('button',{name:'Match information'}));
 expect(screen.queryByText('Match status')).toBeNull();
 expect(screen.queryByText('Progress')).toBeNull();
});
it.each(['chess','shootin-stick'])('restores the %s result and finale after review',async game=>{
 Object.assign(mock.home,{lineup:[{...mock.home.lineup[0],game}],status:'settled',completed:1,unsettled:0,receipt:{},reviewsComplete:true});
 mount();await flush();
 expect(screen.queryByText('Take Turn')).toBeNull();
 expect(screen.getByText('Balances have been settled')).toBeTruthy();
 expect(screen.getByRole('link',{name:'View match results'})).toBeTruthy();
});
it.each([false,true])('omits Chess numeric scores in active/completed cards (completed=%s)',async terminal=>{
 mock.home.lineup=[{...mock.home.lineup[0],game:'chess',terminal,viewed:terminal,scores:{me:0,other:0}}];
 const ui=mount();await flush();expect(ui.container.querySelector('.delayed-scoreboard')).toBeNull();
});
it.each([false,true])('omits Shootin’ Stick scores but keeps Words scores in the same match (completed=%s)',async terminal=>{
 const scores={me:0,other:0};
 mock.home.lineup=[
  {...mock.home.lineup[terminal?0:3],id:'stick',game:'shootin-stick',scores},
  {...mock.home.lineup[1],game:'ptown-words',scores},
 ];
 const ui=mount();await flush();
 const stick=within(ui.container.querySelector<HTMLElement>('[data-child-id="stick"]')!);
 if(terminal)fireEvent.click(stick.getByRole('button',{name:/Shootin.*Stick.*W.*\$3/}));
 else expect(stick.getByRole('link',{name:'Take Turn'}).getAttribute('href')).toBe('/delayed/match/play/stick');
 expect(stick.queryByLabelText('Game scores')).toBeNull();
 expect(within(screen.getByLabelText('Game scores')).getAllByText('0')).toHaveLength(2);
});
beforeEach(()=>{
 installBrowserMedia();localStorage.clear();sessionStorage.clear();
 Object.defineProperty(document,'hidden',{configurable:true,value:false});
 mock.user='me';mock.rpc.mockReset();
 const child=(id:string,ordinal:number,patch:Partial<ChildSummary>)=>({id,ordinal,game:'run21',stake:99,actor:'other',terminal:false,expiresAt:new Date(Date.now()+100000).toISOString(),scores:{me:50,other:40},...patch});
 mock.home={id:'match',status:'active',revision:1,organizer:'other',realMoney:true,players:[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],net:-8,unsettled:14,exposure:27,completed:3,serverAt:Date.now(),acceptedAt:new Date().toISOString(),lineup:[
  child('reviewed-win',1,{terminal:true,viewed:true,game:'run21',result:{winner:'me',delta:3,reason:'normal',at:''}}),
  child('opponent',2,{game:'ptown-words'}),
  child('unreviewed',3,{terminal:true,viewed:false,game:'tri-towers',result:null}),
  child('own',4,{actor:'me',game:'boxdrop'}),
  child('reviewed-tie',5,{terminal:true,viewed:true,game:'quintzee',result:{winner:null,delta:0,reason:'normal',at:''}})
 ]};
 mock.rpc.mockImplementation(async(name)=>name==='delayed_home'?mock.home:name==='notification_preferences'?{}:false);
});
afterEach(()=>{cleanup();localStorage.clear();sessionStorage.clear();vi.unstubAllGlobals();});
it.each(['me','other'])('active Words never exposes View Result during actor %s',async actor=>{
 const child=mock.home.lineup[1];Object.assign(child,{actor,scores:{me:250,other:195},pendingResults:{other:2},reviewCount:2});
 const ui=mount();await flush();const card=[...ui.container.querySelectorAll('.delayed-game-card')].find(c=>c.textContent?.includes('195'))!;
 expect(within(card as HTMLElement).queryByRole('link',{name:/View Result/i})).toBeNull();
 expect(card.textContent).toContain('195');expect(card.textContent).toContain('Pending');
 expect(within(card as HTMLElement).getByRole('link',{name:actor==='me'?'Take Turn':'View board'})).toBeTruthy();
 expect(mock.rpc.mock.calls.some(([name])=>name.includes('ack'))).toBe(false);
});
it('sorts presentation by actionability with stable ordinals and leaves canonical lineup intact',()=>{
 const h=mock.home as Home,original=h.lineup.map(c=>c.id);
 expect(orderedLobbyGames(h,'me',Date.now()).map(c=>c.id)).toEqual(['own','unreviewed','opponent','reviewed-win','reviewed-tie']);
 expect(h.lineup.map(c=>c.id)).toEqual(original);
 expect(orderedLobbyGames(h,'other',Date.now())[0].id).toBe('opponent');
 expect(orderedLobbyGames({...h,held:true},'me',Date.now())[0].id).toBe('unreviewed');
 expect(orderedLobbyGames(h,'me',Date.now()+200000)[0].id).toBe('unreviewed');
});
it('requires completion and this viewer final ACK independently of unread turns',()=>{
 const c=mock.home.lineup[0];
 expect(isReviewedGame({...c,terminal:false},'me')).toBe(false);
 expect(isReviewedGame({...c,viewed:undefined},'me')).toBe(false);
 expect(isReviewedGame({...c,viewed:false},'me')).toBe(false);
 expect(isReviewedGame({...c,pendingResults:{other:1}},'me')).toBe(true);
 expect(isReviewedGame({...c,pendingResults:{me:1}},'me')).toBe(true);
});
it('shows compact metadata, dynamic dialog and no numbering; opening lobby does not ACK',async()=>{
 const ui=mount();await flush();
 expect(ui.container.querySelector('.async-brand-ordinal')).toBeNull();expect(screen.queryByText('HEAD-TO-HEAD')).toBeNull();
 const info=screen.getByRole('region',{name:'Match Info'});expect(info.querySelector('.async-current-net-player')?.textContent).toBe('Hap+$3');
 expect(within(info).getByText('$14 unsettled')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Match information'}));
 const dialog=screen.getByRole('dialog');expect(within(dialog).getByText('Real Money')).toBeTruthy();expect(within(dialog).getByText('3/5 Complete')).toBeTruthy();expect(within(dialog).getByText('$27')).toBeTruthy();
 fireEvent.click(within(dialog).getByRole('button',{name:'Done'}));expect(screen.queryByRole('dialog')).toBeNull();
 expect(mock.rpc.mock.calls.some(([name])=>name.includes('ack'))).toBe(false);
});
it('keeps review prominent, uses actual delta, expands one at a time and resets on reentry',async()=>{
 let ui=mount();await flush();
 expect(screen.getByRole('link',{name:'View Game Results'}).getAttribute('href')).toBe('/delayed/match?review=unreviewed');
 const win=screen.getByRole('button',{name:/Run 21.*W.*\$3/}),tie=screen.getByRole('button',{name:/Quintzee.*T.*\$0/});
 expect(win.getAttribute('aria-expanded')).toBe('false');expect(win.querySelector('.delayed-win')).toBeTruthy();
 fireEvent.click(win);expect(win.getAttribute('aria-expanded')).toBe('true');
 expect(document.getElementById(win.getAttribute('aria-controls')!)?.hidden).toBe(false);
 fireEvent.click(tie);expect(win.getAttribute('aria-expanded')).toBe('false');expect(tie.getAttribute('aria-expanded')).toBe('true');
 fireEvent.click(tie);expect(tie.getAttribute('aria-expanded')).toBe('false');fireEvent.click(win);
 ui.unmount();ui=mount();await flush();expect(screen.getByRole('button',{name:/Run 21.*W.*\$3/}).getAttribute('aria-expanded')).toBe('false');
});
it.each([true,false])('refresh uses persisted viewer projection and actual loss in money mode %s',async realMoney=>{
 mock.home.lineup[2].result={winner:'other',delta:-11,reason:'normal',at:''};
 mock.home.realMoney=realMoney;const ui=mount();await flush();
 const net=()=>Array.from(document.querySelectorAll('.async-current-net-player strong'),node=>node.textContent);
 expect(net()).toEqual(['+$3','−$3']);
 expect(ui.container.querySelector('[data-child-id="unreviewed"] .delayed-loss')).toBeNull();
 // Viewer acknowledgments can arrive at the same gameplay revision.
 mock.home={...mock.home,lineup:mock.home.lineup.map((c:any)=>c.id==='unreviewed'?{...c,viewed:true,result:{winner:'other',delta:-2.5,reason:'normal',at:''}}:c)};
 await act(async()=>window.dispatchEvent(new Event('online')));await flush();
 expect(net()).toEqual(['+$0.5','−$0.5']);
 const loss=screen.getByRole('button',{name:/Tri Towers.*L.*\$2.5/});expect(loss.querySelector('.delayed-loss')).toBeTruthy();
 expect(screen.queryByRole('link',{name:'View Game Results'})).toBeNull();ui.unmount();
 // A separate authenticated viewer receives their independent server projection.
 mock.user='other';mock.home={...mock.home,lineup:mock.home.lineup.map((c:any)=>({...c,viewed:false,result:null}))};
 mount();await flush();expect(screen.queryByRole('button',{name:'Tri Towers L $2.5'})).toBeNull();expect(screen.getAllByRole('link',{name:'View Game Results'})).toHaveLength(3);
 expect(net()).toEqual(['$0','$0']);
 expect(mock.rpc.mock.calls.some(([name])=>name.includes('ack'))).toBe(false);
});

it.each(['me','other'])('keeps every game card player panel together with viewer %s on the left',async viewer=>{
 mock.user=viewer;mock.home.policyVersion='delayed/sealed/1';
 mock.home.players=[{id:'other',name:'mcru81'},{id:'me',name:'Hap'}];
 mock.home.lineup=['run21','tri-towers','quintzee','boxdrop','take-two','crib-lab','chucky-showdown','mega-card-golf','ptown-words'].map((game,i)=>({...mock.home.lineup[3],id:game,ordinal:i+1,game,flowVersion:'delayed/sealed/1',scores:{me:123,other:456},completedRounds:{me:1,other:2},pendingResults:{[viewer==='me'?'other':'me']:1}}));
 const original=structuredClone(mock.home.players),ui=mount();await flush();
 for(const [i,card] of [...ui.container.querySelectorAll('.delayed-game-card')].entries()){
  const panels=card.querySelectorAll('.delayed-scoreboard>[data-player-id]');
  expect([...panels].map(p=>p.getAttribute('data-player-id'))).toEqual(viewer==='me'?['me','other']:['other','me']);
  for(const panel of panels){const mine=panel.getAttribute('data-player-id')==='me';expect(panel.textContent).toContain(mine?'Hap':'mcru81');expect(panel.querySelector('strong')?.textContent).toBe(mine?'123':'456');
   if(mock.home.lineup[i].game!=='ptown-words')expect(panel.textContent).toContain(mine?'1 round completed':'2 rounds completed');
   expect(!!panel.querySelector('.async-pending')).toBe(panel.getAttribute('data-player-id')!==viewer);
  }
 }
 expect(mock.home.players).toEqual(original);
});

it('waits for the loaded lineup before showing deadline order, and keeps that order during clock ticks',async()=>{
 vi.useFakeTimers();
 try{
  const base=mock.home.lineup[3];mock.home.lineup=[{...base,id:'later',ordinal:1,expiresAt:new Date(Date.now()+90000).toISOString()},
   {...base,id:'sooner',ordinal:2,expiresAt:new Date(Date.now()+1000).toISOString()},mock.home.lineup[1]];
  let release!:(value:unknown)=>void;mock.rpc.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
  const ui=mount();expect(ui.container.querySelectorAll('[data-child-id]')).toHaveLength(0);
  await act(async()=>release(mock.home));await flush();
  const order=()=>Array.from(ui.container.querySelectorAll('[data-child-id]'),c=>c.getAttribute('data-child-id'));
  expect(order()).toEqual(['sooner','later','opponent']);
  await act(async()=>{vi.advanceTimersByTime(2000);});expect(order()).toEqual(['sooner','later','opponent']);
  expect(screen.getByRole('button',{name:'Back to Lobby'})).toBeTruthy();
 }finally{vi.useRealTimers();}
});

it('opens the prompt from the match, then skips the exact final once and reveals the score, net and outcome',async()=>{
 const c=mock.home.lineup[2];Object.assign(c,{reviewId:'event',reviewCount:2,flowVersion:'delayed/sealed/1',scores:{me:50,other:0},pendingResults:{other:1}});
 const fresh=structuredClone(mock.home);fresh.revision++;
 Object.assign(fresh.lineup[2],{viewed:true,reviewCount:0,pendingResults:{},scores:{me:50,other:712},result:{delta:-11,winner:'other'}});
 let release!:(v:Home)=>void;
 const events=[{id:'r1',kind:'attempt',round:1,actor:'other',actorName:'mcru81',score:712,receipt:{game:'tri-towers'},seen:false},{id:'event',kind:'child',receipt:{winner:'other'},seen:false}];
 mock.rpc.mockImplementation(async name=>name==='delayed_home'?mock.home:name==='delayed_reviews'?{orderedReviews:true,terminal:true,events}:name==='delayed_review_begin'?{elapsed:0}:name==='delayed_skip_final'?new Promise(r=>release=r):{});
 render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter initialEntries={['/delayed/match']}><Routes><Route path='/delayed/:matchId' element={<Delayed/>}/></Routes></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);await flush();
 expect(screen.queryByText('712')).toBeNull();expect(screen.queryByRole('button',{name:'Skip'})).toBeNull();
 fireEvent.click(screen.getByRole('link',{name:'View Final Results'}));await flush();
 expect(screen.getByText("Showing mcru81's Round 1 results")).toBeTruthy();
 expect(screen.getByRole('button',{name:'OK'})).toBeTruthy();
 const skip=screen.getByRole('button',{name:'Skip'});act(()=>{skip.click();skip.click();});
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_skip_final')).toEqual([['delayed_skip_final',{p_match:'match',p_child:'unreviewed',p_event:'event'}]]);
 mock.home=fresh;await act(async()=>release(fresh));await flush();
 expect(screen.getByText('712')).toBeTruthy();
 const card=document.querySelector('[data-child-id="unreviewed"]')!;
 expect(card.getAttribute('data-reviewable')).toBeNull();expect(card.getAttribute('data-completed')).toBe('true');
 expect(card.textContent).toContain('L $11');expect(document.querySelector('.async-current-net-player')?.textContent).toBe('Hap−$8');
 expect(screen.queryByRole('button',{name:'Skip'})).toBeNull();
 expect(mock.rpc.mock.calls.some(c=>['delayed_review_ack','delayed_finale_ack'].includes(c[0]))).toBe(false);
});
it('never offers final skip in place of a bonus or unfinished round',async()=>{
 Object.assign(mock.home.lineup[2],{reviewId:'event',bonusAvailable:true,playable:true,flowVersion:'delayed/sealed/1',reviewCount:1});
 mount();await flush();expect(screen.queryByRole('button',{name:'Skip'})).toBeNull();
});
