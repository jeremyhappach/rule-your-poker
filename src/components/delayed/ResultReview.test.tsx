// @vitest-environment jsdom
import {initialSibling,completedSibling} from '../../../dev/async-combined/sibling-completion-fixtures.mjs';
import triRules from '@/lib/triTowers/rules-v2.json';
import {finalWordsFixture,viewer,opponent,childId,matchId} from '@/lib/delayed/wordsFinalReview.fixture';
import {PtownWordsView} from '@/components/ptownWords/PtownWordsView';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
// Full-suite CPU contention can exceed five seconds while advancing animation clocks.
// Keep every timing assertion; allow the test runner time to execute those frames.
vi.setConfig({testTimeout:20_000});
import {useState} from 'react';
import {platformAudio} from '@/lib/audio/platformAudio';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {ReviewGate,ChildResults,MatchFinale} from './ResultReview';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
const mock=vi.hoisted(()=>({rpc:vi.fn(),change:()=>{},state:null as any,home:null as any}));
vi.mock('@/hooks/useIsAdmin',()=>({useIsAdmin:()=>({isAdmin:false,loading:false})}));
vi.mock('@/lib/delayed/client',()=>({delayedRpc:mock.rpc}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:()=>{const c={on:(_a:any,_b:any,cb:()=>void)=>{mock.change=cb;return c;},subscribe:()=>c};return c;},removeChannel:vi.fn()}}));
vi.mock('canvas-confetti',()=>({default:vi.fn()}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/components/fiveAlive/FiveAliveSession',()=>({FiveAliveSession:()=> <h1>Five Alive review owner</h1>}));
vi.mock('@/components/hillCountry/AsyncLinks',()=>({default:({event,offset,onDone}:any)=><div>
 <p>Shot replay {event.board.h.number} at {offset}</p>
 <button onClick={()=>onDone(false)}>Finish replay</button><button onClick={()=>onDone(true)}>Skip</button>
</div>}));
vi.mock('./DelayedTurn',()=>({DelayedTurn:({onComplete,entryConfirmed}:any)=><button data-entry-confirmed={entryConfirmed} onClick={onComplete}>Bonus gameplay owner</button>}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{request:vi.fn(()=>vi.fn()),follow:vi.fn(()=>vi.fn())}}));
const event={id:'event',kind:'attempt',actor:'other',round:1,score:100,at:'2026-10-29T00:00:00Z',receipt:{game:'run21'},board:null,seen:false};
const mount=(element:React.ReactNode,entry:string|{pathname:string;search?:string;state:unknown}='/review')=>render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter initialEntries={[entry]}><Routes><Route path='/' element={<h1>Live lobby destination</h1>}/><Route path='/delayed' element={<h1>Async lobby destination</h1>}/><Route path='/review' element={element}/><Route path='/delayed/match' element={<h1>Match home destination</h1>}/><Route path='/delayed/match/play/child' element={<h1>Bonus gameplay destination</h1>}/></Routes></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-29T15:00:00Z'));Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(navigator,'onLine',{configurable:true,value:true});vi.stubGlobal('Image',class {onload:any;onerror:any;set src(_value:string){queueMicrotask(()=>this.onload?.());}});window.matchMedia=vi.fn().mockReturnValue({matches:false,addEventListener(){},removeEventListener(){}});global.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}} as any;
 mock.state={events:[structuredClone(event)],terminal:false,actor:'me',segment:2,revision:2,started:false,expiresAt:new Date(Date.now()+3600000).toISOString(),held:false,serverAt:Date.now()};
 mock.home={id:'match',status:'settled',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'Other'}],net:-5,reviewsComplete:true,receipt:{match_id:'match'},lineup:[{id:'child',game:'run21',stake:5,ordinal:1,terminal:true,result:{winner:'other',delta:-5}}]};
 mock.rpc.mockReset();mock.rpc.mockImplementation(async(name:string,args:any)=>{if(name==='delayed_lobby')return {serverAt:Date.now(),matches:[mock.home],badge:{basis:'actionable-matches/1',count:0,version:1}};if(name==='delayed_reviews')return structuredClone(mock.state);if(name==='delayed_review_begin')return {elapsed:0,seen:false};if(name==='delayed_review_ack'){mock.state.events.find((e:any)=>e.id===args.p_event).seen=true;return;}if(name==='delayed_home'||name==='delayed_history_detail')return mock.home;});
});
afterEach(()=>{if(mock.home.policyVersion!=='delayed/sealed/1'){expect(platformAudio.request).not.toHaveBeenCalled();expect(platformAudio.follow).not.toHaveBeenCalled();}cleanup();vi.clearAllMocks();vi.useRealTimers();vi.unstubAllGlobals();});
const flush=async()=>act(async()=>{await Promise.resolve();await Promise.resolve();});
const advance=async(ms:number)=>act(async()=>{await vi.advanceTimersByTimeAsync(ms);});
function linksFixture(pairs:number,terminal=false){
 const child=mock.home.lineup[0];
 const config={rounds:3,version:'ptown-golf/1',side:'front',course:'saved'};
 Object.assign(child,{game:'hill-country',config,flowVersion:'delayed/sealed/1',terminal,playable:!terminal,round:pairs+1,
  completedRounds:{me:pairs,other:pairs},reviewCount:pairs+Number(terminal),reviewId:terminal?'final':undefined,
  holeResults:Array.from({length:pairs},(_,i)=>({actor:'me',hole:i+1,score:5-i})),pendingResults:{other:pairs}});
 Object.assign(mock.home,{status:terminal?'settled':'active',policyVersion:child.flowVersion,reviewsComplete:false,receipt:null});
 Object.assign(mock.state,{orderedReviews:true,terminal,events:Array.from({length:pairs},(_,i)=>({...event,
  id:'peer-'+(i+1),round:i+1,receipt:{game:child.game},score:null})).reverse()});
 if(terminal)mock.state.events.push({id:'final',kind:'child',receipt:{game:child.game},seen:false});
 const original=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name,args)=>{
  if(name==='delayed_review_begin')return {elapsed:0,board:{h:{number:Number(args.p_event.slice(-1))}}};
  if(name==='delayed_review_ack'&&args.p_event!=='final'){
   const hole=Number(args.p_event.slice(-1));
   child.holeResults.push({actor:'other',hole,score:hole===1?4:6});
   child.pendingResults.other--;child.reviewCount--;
  }
  return original(name,args);
 });
 return child;
}
const linksScreen=(through:number)=>mount(<ChildResults matchId="match" childId="child" userId="me"/>,'/review?review=child&postRound='+through);
const holeAcks=()=>mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack').map(([,args])=>args.p_event);
const linksLeaders=()=>[...screen.getByRole('table',{name:'Links leaderboard'}).querySelectorAll('tbody tr')]
 .map(row=>[...row.querySelectorAll('th span,td')].map(cell=>cell.textContent));
it('reveals one Bradley Park hole at a time, preserving the back start and Frolf par',async()=>{
 const {discConfig,LOWER_910}=await import('@/lib/frolf/identity.mjs');
 const child=linksFixture(2);
 child.config={...discConfig(3,'back'),woods:LOWER_910};
 linksScreen(2);await flush();
 expect(screen.getByText("Showing Other's Hole 10 results")).toBeTruthy();
 const leaders=()=>screen.getByRole('table',{name:'Frolf leaderboard'});
 expect(leaders().textContent).toContain('+3');
 expect(leaders().textContent).toContain('Sealed');
 fireEvent.click(screen.getByRole('button',{name:'Skip'}));await flush();
 expect(holeAcks()).toEqual(['peer-1']);
 expect(screen.getByText("Showing Other's Hole 11 results")).toBeTruthy();
 expect(screen.getByText('You trail by 1 through hole 10')).toBeTruthy();
 expect(screen.getByText('4 strokes · Par 3')).toBeTruthy();
 expect(leaders().textContent).toContain('1 shown');
 await advance(3100);await flush();
 fireEvent.click(screen.getByText('Finish replay'));await flush();
 expect(holeAcks()).toEqual(['peer-1','peer-2']);
 expect(screen.getByText('You lead by 1 through hole 11')).toBeTruthy();
 expect(screen.getByText('Play hole 12')).toBeTruthy();
 expect(leaders().textContent).not.toContain('Sealed');
});

it('runs Links replays in hole order, skips only one and updates the standings after watching the next',async()=>{
 linksFixture(2);
 linksScreen(2);await flush();
 expect(screen.getByText("Showing Other's Hole 1 results")).toBeTruthy();
 expect(screen.queryByText('Par')).toBeNull();
 expect(linksLeaders()).toEqual([['Hap','+1','2'],['Other','—Sealed','2']]);
 const skip=screen.getByRole('button',{name:'Skip'});
 act(()=>{skip.click();skip.click();});await flush();
 expect(holeAcks()).toEqual(['peer-1']);
 expect(screen.getByText('You trail by 1 through hole 1')).toBeTruthy();
 expect(screen.getByText('Par')).toBeTruthy();
 expect(linksLeaders()).toEqual([['Other','E1 shown','2'],['Hap','+1','2']]);
 expect(screen.getByText("Showing Other's Hole 2 results")).toBeTruthy();
 await advance(3100);await flush();
 expect(screen.getByText('Shot replay 2 at 0')).toBeTruthy();
 fireEvent.click(screen.getByText('Finish replay'));await flush();
 expect(holeAcks()).toEqual(['peer-1','peer-2']);
 expect(screen.getByText('You lead by 1 through hole 2')).toBeTruthy();
 expect(screen.getByText('Double bogey')).toBeTruthy();
 expect(screen.getByText('6 strokes · Par 4')).toBeTruthy();
 expect(linksLeaders()).toEqual([['Hap','+1','2'],['Other','+2','2']]);
 expect(screen.getByText('Play hole 3')).toBeTruthy();
 expect([...document.querySelectorAll('.links-running b')].map(e=>e.textContent)).toEqual(['9','10']);
 cleanup();linksScreen(2);await flush();
 expect(screen.getByText('Play hole 3')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_begin')).toHaveLength(2);
});
it('resumes an interrupted Links replay and never bulk-skips other holes or the terminal receipt',async()=>{
 linksFixture(3,true);
 const original=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'&&args.p_event==='peer-1'
  ?Promise.resolve({board:{h:{number:1}},elapsed:320}):original(name,args));
 linksScreen(3);await flush();
 expect(screen.getByText('Shot replay 1 at 320')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Skip'}));await flush();
 expect(holeAcks()).toEqual(['peer-1']);
 expect(screen.getByText("Showing Other's Hole 2 results")).toBeTruthy();
 expect(mock.rpc.mock.calls.some(([name])=>name==='delayed_skip_final')).toBe(false);
});
it('continues past an event viewed on another device before opening its shots',async()=>{
 linksFixture(2);
 const original=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name,args)=>{
  if(name==='delayed_review_begin'&&args.p_event==='peer-1'){
   mock.state.events.find((e:any)=>e.round===1).seen=true;
   return {seen:true,elapsed:0};
  }
  return original(name,args);
 });
 linksScreen(2);await flush();
 expect(screen.getByText("Showing Other's Hole 2 results")).toBeTruthy();
 expect(holeAcks()).toEqual([]);
});
it('allows Skip while Links shots are still loading and ignores a late begin response',async()=>{
 linksFixture(1);
 const original=mock.rpc.getMockImplementation()!;
 let respond!:(v:any)=>void;
 mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'?new Promise(resolve=>{respond=resolve;}):original(name,args));
 linksScreen(1);await flush();
 fireEvent.click(screen.getByRole('button',{name:'Skip'}));await flush();
 respond({board:{h:{number:1}},elapsed:500});await flush();
 expect(holeAcks()).toEqual(['peer-1']);
 expect(screen.getByText('Play hole 2')).toBeTruthy();
 expect(screen.queryByText(/Shot replay/)).toBeNull();
});
it('restores the same Links checkpoint after reconnect without recording an early view',async()=>{
 linksFixture(1);
 const original=mock.rpc.getMockImplementation()!;
 let offset=500;
 mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'
  ?Promise.resolve({board:{h:{number:1}},elapsed:offset}):original(name,args));
 linksScreen(1);await flush();
 expect(screen.getByText('Shot replay 1 at 500')).toBeTruthy();
 Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
 await act(async()=>window.dispatchEvent(new Event('offline')));
 expect(screen.queryByText(/Shot replay/)).toBeNull();
 offset=2300;
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 await act(async()=>window.dispatchEvent(new Event('online')));
 await flush();
 expect(screen.getByText('Shot replay 1 at 2300')).toBeTruthy();
 expect(holeAcks()).toEqual([]);
});
it('returns the first finisher to match home without opening an unplayed Links hole',async()=>{
 const child=linksFixture(1);
 Object.assign(child,{playable:false,reviewCount:0,round:1,completedRounds:{me:1,other:0}});
 mock.state.events=[];
 linksScreen(1);await flush();
 expect(screen.getByText('Match home destination')).toBeTruthy();
 expect(mock.rpc.mock.calls.some(([name])=>name==='delayed_review_begin')).toBe(false);
});
const gate=()=> <ReviewGate home={mock.home} childId='child' matchId='match' userId='me'>{(_reviews,confirmed)=> <h1 data-confirmed={confirmed}>Gameplay owner</h1>}</ReviewGate>;
it.each([0,2999])('OK starts the full replay at %i ms without acknowledging or skipping frames',async delay=>{
 mount(gate());await flush();expect(screen.getByText("Showing Other's results")).toBeTruthy();
 expect(screen.getByRole('button',{name:'Skip'})).toBeTruthy();await advance(delay);
 const ok=screen.getByRole('button',{name:'OK'});act(()=>{ok.click();ok.click();});
 expect(screen.getByText('Historic board replay is unavailable.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'OK'})).toBeNull();expect(screen.getByRole('button',{name:'Skip'})).toBeTruthy();
 await advance(5950);expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await advance(100);await flush();expect(screen.getByText('Your turn!')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
});
it('prompt Skip returns an unfinished match to its own lobby despite a realtime echo, without starting gameplay',async()=>{
 mock.home.lineup[0].terminal=false;mock.home.status='active';
 const original=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name,args)=>{const result=await original(name,args);if(name==='delayed_review_ack')mock.change();return result;});
 mount(gate());await flush();
 const skip=screen.getByRole('button',{name:'Skip'});act(()=>{skip.click();skip.click();});await flush();
 expect(screen.getByText('Match home destination')).toBeTruthy();expect(screen.queryByText('Gameplay owner')).toBeNull();
 await advance(60000);expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
});
it('reduced-motion replay Skip uses the visible result and respects offline playback',async()=>{
 window.matchMedia=vi.fn().mockReturnValue({matches:true});
 mount(gate());
 await flush();
 await advance(3000);
 expect(screen.getByText('100 points')).toBeTruthy();
 const ok=screen.getByRole<HTMLButtonElement>('button',{name:'Skip'});
 Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
 await act(async()=>window.dispatchEvent(new Event('offline')));
 expect(ok.disabled).toBe(true);
 fireEvent.click(ok);
 await advance(3100);
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(0);
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 await act(async()=>window.dispatchEvent(new Event('online')));
 expect(ok.disabled).toBe(false);
 fireEvent.click(ok);
 await flush();
 expect(screen.getByText('Gameplay owner')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack').map(([,args])=>args.p_event)).toEqual(['event']);
});
it('optional stake OK takes the same acknowledgment path immediately and cannot duplicate it',async()=>{
 mock.home.reviewsComplete=false;mock.state.terminal=true;mock.state.events=[{id:'final',kind:'child',receipt:{winner:'other'},seen:false}];
 mount(<ChildResults childId="child" matchId="match" userId="me"/>);await flush();
 fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Match home destination')).toBeTruthy();
 await advance(10000);expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);
});
function postRoundFixture(){
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.status='active';mock.home.receipt=null;mock.home.reviewsComplete=false;
 Object.assign(mock.home.lineup[0],{terminal:false,regularComplete:false,flowVersion:'delayed/sealed/1',playable:true,round:3,completedRounds:{me:2,other:3}});
 mock.state.orderedReviews=true;
}
function triRoundReview(reason:string,score=0){
 postRoundFixture();
 const rules={...triRules,version:'tri-towers/5',clearCelebrationMs:3000};
 const result={reason,scoreBefore:0,score,stageScore:score,timeBonus:0,stockBonus:0};
 const board={rules,result,phase:'stage_complete',score,cards:Array.from({length:28},(_,i)=>i),removed:[],waste:28,stockRemaining:23,run:0,highRun:0};
 Object.assign(mock.home.lineup[0],{game:'tri-towers',config:rules,round:2,completedRounds:{me:1,other:1},scores:{me:2820,other:0}});
 mock.state.events=[{...event,actorName:'Other',score,receipt:{game:'tri-towers',rules,result},board}];
 return mock.state.events[0];
}
async function showTriRound(){
 const ui=mount(<ChildResults childId="child" matchId="match" userId="me"/>,'/review?postRound=1');
 await flush();
 fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();
 return ui;
}
it('shows a completed Tri-Towers ready timeout at zero and skips once to Play Round 2',async()=>{
 triRoundReview('ready_timeout');
 const ui=await showTriRound();
 expect(screen.getByText('Opponent timed out')).toBeTruthy();
 expect(screen.getByText(/Round 1 · 0 points/)).toBeTruthy();
 expect(screen.queryByText(/round not started/i)).toBeNull();
 expect(ui.container.querySelector('[data-tri-towers]')).toBeNull();
 const skip=screen.getByRole('button',{name:'Skip'});
 act(()=>{skip.click();skip.click();});await flush();
 expect(screen.getByRole('link',{name:'Play Round 2'})).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack').map(([,args])=>args.p_event)).toEqual(['event']);
 expect(mock.home.lineup[0]).toMatchObject({scores:{me:2820,other:0},completedRounds:{me:1,other:1}});
});
it.each(['receipt','board'])('uses the Tri-Towers timeout %s, preserves points and continues automatically',async source=>{
 const saved=triRoundReview('timeout',425);
 if(source==='receipt')saved.board=null;
 else delete saved.receipt.result;
 const ui=await showTriRound();
 expect(screen.getByText('Opponent timed out')).toBeTruthy();
 expect(screen.getByText(/Round 1 · 425 points/)).toBeTruthy();
 expect(ui.container.querySelector('[data-tri-towers]')).toBeNull();
 await advance(11000);await flush();
 expect(screen.getByRole('link',{name:'Play Round 2'})).toBeTruthy();
});
it('distinguishes an explicit Tri-Towers forfeit from a timeout',async()=>{
 triRoundReview('forfeit');
 const ui=await showTriRound();
 expect(screen.getByText('Opponent forfeited')).toBeTruthy();
 expect(ui.container.querySelector('[data-tri-towers]')).toBeNull();
});
it.each([['take_score','Score taken'],['exhausted','No moves left'],['give_up','Opponent ended the turn'],['cleared','All towers cleared']])('retains Tri-Towers board playback for %s',async(reason,label)=>{
 const saved=triRoundReview(reason,reason==='cleared'?35000:0);
 if(reason==='cleared')saved.board.removed=Array.from({length:28},(_,i)=>i);
 const ui=await showTriRound();
 if(reason==='cleared')await advance(3200);
 expect(ui.container.querySelector('[data-tri-towers]')).toBeTruthy();
 expect(screen.getByText(label)).toBeTruthy();
 expect(screen.queryByText('Opponent timed out')).toBeNull();
});
it.each([
 ['timeout_forfeit','me','Other timed out'],
 ['timeout_forfeit','other','Hap timed out'],
 ['void',null,'Game voided · $0'],
 ['draw',null,'Tie · $0'],
])('shows the Tri-Towers game result for %s with winner %s',async(reason,winner,label)=>{
 mock.home.lineup[0].game='tri-towers';
 mock.home.lineup[0].result={winner,reason};
 mock.state.terminal=true;
 mock.state.events=[{id:'final',kind:'child',receipt:{game:'tri-towers',winner,reason},seen:false}];
 mount(<ChildResults childId="child" matchId="match" userId="me"/>);await flush();
 expect(screen.getByText(label)).toBeTruthy();
 expect(screen.getByRole('button',{name:'OK'})).toBeTruthy();
});
function requiredBonusFixture(game='quintzee'){
 postRoundFixture();Object.assign(mock.home.lineup[0],{game,regularComplete:true,regularRounds:2,round:3,segment:7,completedRounds:{me:2,other:2}});
 mock.state.segment=3;mock.state.events[0].round=2;
}
it.each([1,2])('keeps the played bonus mounted through destination preparation (%s games)',async count=>{
 requiredBonusFixture('tri-towers');mock.state.events=[];
 if(count===2)mock.home.lineup.push({...mock.home.lineup[0],id:'sibling'});
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?postRound=2');await flush();
 fireEvent.click(screen.getByRole('button',{name:'Play Bonus Round'}));
 const owner=screen.getByText('Bonus gameplay owner');
 let releaseHome!:(v:any)=>void,releaseReviews!:(v:any)=>void,releaseLobby!:(v:any)=>void;
 mock.rpc.mockImplementation((name:string)=>new Promise(resolve=>{if(name==='delayed_home')releaseHome=resolve;if(name==='delayed_reviews')releaseReviews=resolve;if(name==='delayed_lobby')releaseLobby=resolve;}));
 fireEvent.click(owner);await flush();expect(screen.getByText('Bonus gameplay owner')).toBe(owner);
 const fresh=structuredClone(mock.home);Object.assign(fresh.lineup[0],{playable:false,round:3,completedRounds:{me:3,other:2}});
 await act(async()=>releaseHome(fresh));expect(screen.getByText('Bonus gameplay owner')).toBe(owner);
 await act(async()=>releaseReviews({...mock.state,events:[]}));
 if(count===1){expect(screen.getByText('Bonus gameplay owner')).toBe(owner);await act(async()=>releaseLobby({serverAt:Date.now(),matches:[fresh],badge:{basis:'actionable-matches/1',count:0,version:1}}));}
 expect(screen.getByText(count===1?'Async lobby destination':'Match home destination')).toBeTruthy();
 expect(mock.rpc.mock.calls.some(([name])=>name==='delayed_review_ack'||name==='delayed_review_begin')).toBe(false);
});
it.each(['quintzee','tri-towers','boxdrop'].flatMap(game=>[1,2].map(count=>({game,count}))))('$game waits after review and defers to the correct lobby ($count games)',async({game,count})=>{
 requiredBonusFixture(game);if(count===2)mock.home.lineup.push({...mock.home.lineup[0],id:'sibling'});
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?postRound=2');await flush();
 expect(screen.queryByRole('button',{name:'Play Bonus Round'})).toBeNull();await advance(15000);await flush();
 expect(screen.getByRole('button',{name:'Play Bonus Round'})).toBeTruthy();expect(screen.queryByText('Bonus gameplay owner')).toBeNull();expect(screen.queryByRole('button',{name:'Skip'})).toBeNull();
 await advance(60000);expect(screen.queryByText('Bonus gameplay owner')).toBeNull();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
 fireEvent.click(screen.getByRole('link',{name:'Return to Lobby'}));expect(screen.getByText(count===1?'Async lobby destination':'Match home destination')).toBeTruthy();
});
it.each(['quintzee','tri-towers','boxdrop'])('%s admits required bonus only after Play',async game=>{
 requiredBonusFixture(game);mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?postRound=2');await flush();await advance(15000);await flush();
 fireEvent.click(screen.getByRole('button',{name:'Play Bonus Round'}));expect(screen.getByText('Bonus gameplay owner').getAttribute('data-entry-confirmed')).toBe('true');
});
it.each(['seen','unseen','stale','started'])('lobby bonus entry honors exact identity and prior review (%s)',async mode=>{
 requiredBonusFixture();mock.state.events[0].seen=mode!=='unseen';mock.state.started=mode==='started';
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,{pathname:'/review',state:{asyncBonusEntry:{childId:'child',round:3,segment:mode==='stale'?6:7}}});await flush();
 if(mode==='unseen'){await advance(15000);await flush();}
 expect(!!screen.queryByText('Bonus gameplay owner')).toBe(mode==='seen'||mode==='started');
 if(mode!=='unseen')expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_begin'||c[0]==='delayed_review_ack')).toBe(false);
});
it.each(['prompt','replay'])('%s Skip consumes only the eligible rounds in order, leaving the next action intact',async stage=>{
 postRoundFixture();
 mock.state.events=[3,2,1].map(round=>({...mock.state.events[0],id:'r'+round,round}));
 mount(<ChildResults childId="child" matchId="match" userId="me"/>,'/review?postRound=2');await flush();
 if(stage==='replay'){fireEvent.click(screen.getByRole('button',{name:'OK'}));await advance(450);}
 fireEvent.click(screen.getByRole('button',{name:'Skip'}));await flush();
 if(stage==='prompt')expect(screen.getByText('Match home destination')).toBeTruthy();
 else expect(screen.getByRole('link',{name:'Play Round 3'})).toBeTruthy();
 await advance(60000);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['r1','r2']);
 expect(mock.state.events[0].seen).toBe(false);
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_skip_final')).toBe(false);
});
it.each([1,2])('automatically reviews eligible rounds, then waits for Play or Return to Lobby (%s games)',async count=>{
 postRoundFixture();if(count===2)mock.home.lineup.push({...mock.home.lineup[0],id:'sibling'});
 mock.state.events=[{...mock.state.events[0],id:'future',round:3},{...mock.state.events[0],id:'second',round:2},{...mock.state.events[0],id:'first',round:1}];
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?postRound=2');await flush();
 expect(screen.getByText("Showing Other's Round 1 results")).toBeTruthy();
 expect(screen.queryByRole('button',{name:/View Opponent|View Results/})).toBeNull();
 expect(screen.queryByRole('link',{name:'Play Round 3'})).toBeNull();
 await advance(15000);await flush();await advance(15000);await flush();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['first','second']);
 expect(mock.state.events[0].seen).toBe(false);expect(screen.getByRole('link',{name:'Play Round 3'}).getAttribute('href')).toBe('/delayed/match/play/child?round=3');
 await advance(60000);expect(screen.queryByText(/Your Turn|Bonus gameplay/)).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Back to Lobby'}));expect(screen.getByText(count===1?'Async lobby destination':'Match home destination')).toBeTruthy();
});
it.each([1,2].flatMap(count=>['absent','future','seen','unsubmitted'].map(mode=>({count,mode}))))('post-round $mode returns to the correct lobby ($count games) without playback or ACK',async({count,mode})=>{
 postRoundFixture();mock.home.lineup[0].playable=false;if(count===2)mock.home.lineup.push({...mock.home.lineup[0],id:'sibling'});
 if(mode==='absent')mock.state.events=[];if(mode==='future')mock.state.events[0].round=3;if(mode==='seen')mock.state.events[0].seen=true;if(mode==='unsubmitted')mock.home.lineup[0].completedRounds.me=1;
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?postRound=2');await flush();
 expect(screen.getByText(count===1?'Async lobby destination':'Match home destination')).toBeTruthy();expect(mock.rpc.mock.calls.some(c=>['delayed_review_begin','delayed_review_ack'].includes(c[0]))).toBe(false);
});
it('automatically admits the Five Alive review owner without requiring a shared-game completion map',async()=>{
 postRoundFixture();mock.home.lineup[0].game='five-alive';delete mock.home.lineup[0].completedRounds;
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?postRound=2');await flush();
 expect(screen.getByText('Five Alive review owner')).toBeTruthy();expect(screen.queryByRole('button',{name:/View Opponent/})).toBeNull();
});
it.each([false,true])('post-round final review automatically ends the game without waiting for opponent personal bonus (opponent bonus=%s)',async opponentBonus=>{
 postRoundFixture();Object.assign(mock.home.lineup[0],{terminal:true,regularComplete:true,playable:false,bonusAvailable:false});mock.state.terminal=true;
 mock.home.lineup[0].result={winner:opponentBonus?'other':'me'};
 mock.state.events.push({id:'final',kind:'child',receipt:{winner:opponentBonus?'other':'me'},seen:false});
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?postRound=2');await flush();
 expect(screen.queryByText('Game Complete')).toBeNull();expect(screen.getByText("Showing Other's Round 2 results")).toBeTruthy();await advance(14000);await flush();
 expect(screen.getByText('Game Complete')).toBeTruthy();expect(screen.queryByText('Bonus gameplay owner')).toBeNull();expect(screen.queryByRole('button',{name:'OK'})).toBeTruthy();
 await advance(6000);await flush();expect(screen.getByText('Match home destination')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['event','final']);
});
it.each(['mega-card-golf','357-drop','chucky-showdown'])('%s uses the shared game completion without an extra score display',async game=>{
 mock.state.terminal=true;mock.state.events=[{id:'final',kind:'child',receipt:{winner:'other'},seen:false}];
 Object.assign(mock.home.lineup[0],{game,scores:{me:100,other:200},config:{course:{name:'Test course',holes:9}},holeResults:[]});
 const ui=mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();
 expect(screen.getByText('Game Complete')).toBeTruthy();expect(screen.getByText('Other banked the $5 stake')).toBeTruthy();
 expect(screen.getByRole('button',{name:'OK'})).toBeTruthy();
 expect(ui.container.querySelector('.mega-competition-scorecard,.async-score-comparison')).toBeNull();
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
});
it.each([true,false].flatMap(sealed=>[true,false].map(auto=>({sealed,auto}))))('match finale OK advances once (sealed=$sealed, auto=$auto)',async({sealed,auto})=>{
 if(sealed)mock.home.policyVersion='delayed/sealed/1';
 const ui=mount(<MatchFinale matchId='match' userId='me'/>,auto?'/review?auto=1':'/review');await flush();
 fireEvent.load(ui.container.querySelector('img')!);
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_finale_ack')).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();
 expect(ui.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('breakdown');
 expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();
 await advance(10000);expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(1);
});
it('match finale OK keeps a failed acknowledgement retryable',async()=>{
 const rpc=mock.rpc.getMockImplementation()!;let failed=false;
 mock.rpc.mockImplementation((name,args)=>{if(name==='delayed_finale_ack'&&!failed){failed=true;return Promise.reject(Error('lost acknowledgement'));}return rpc(name,args);});
 mount(<MatchFinale matchId='match' userId='me'/>,'/review?auto=1');await flush();
 fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();
 expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Retry acknowledgement'}));await flush();
 expect(screen.queryByRole('alert')).toBeNull();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(2);
});
it('automatically advances the match finale after its existing presentation',async()=>{
 mock.home.policyVersion='delayed/sealed/1';const ui=mount(<MatchFinale matchId='match' userId='me'/>,'/review?auto=1');await flush();
 expect(screen.getByRole('button',{name:'OK'})).toBeTruthy();
 fireEvent.load(ui.container.querySelector('img')!);await advance(7600);await flush();
 expect(screen.queryByRole('button',{name:'OK'})).toBeNull();expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();
 Object.defineProperty(document,'hidden',{configurable:true,value:true});await act(async()=>document.dispatchEvent(new Event('visibilitychange')));
 expect(ui.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('breakdown');
 expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(1);
});
it('new-match settlement stays visible until OK and acknowledges exactly once',async()=>{
 mock.home.policyVersion='delayed/sealed/1';mock.home.reviewsComplete=false;mock.state.terminal=true;mock.state.events=[{id:'final',kind:'child',receipt:{winner:'other'},seen:false}];
 mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();
 expect(screen.getByRole('button',{name:'OK'})).toBeTruthy();await advance(60000);
 expect(screen.getByText('Other banked the $5 stake')).toBeTruthy();expect(mock.rpc.mock.calls.some(([name])=>name==='delayed_review_ack')).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);expect(screen.getByText('Match home destination')).toBeTruthy();
});
const savedChucky=(score=2500,lives=1)=>{
 mock.state.events=[{...event,actorName:'Other',round:2,score,receipt:{game:'chucky-showdown',rules:{ruleset:'chucky-showdown/3'}},
  board:{round:2,roundId:'saved-chucky-round',phase:'round_over',since:100,due:2450,cracks:lives,uses:[2,1,0,2,1,0,2],score:99999,
   config:{version:'chucky-showdown/3',maxCracks:3,maxFolds:3,foldMs:15000,selectMs:15000,winBonuses:[100,200,300,400,500,1000,2000]},
   player:[{rank:'A',suit:'hearts'}],community:[{rank:'K',suit:'clubs'}],chucky:[{rank:'Q',suit:'diamonds'}]}}];
 mock.home.lineup[0].game='chucky-showdown';
};
it('keeps Play Round 2 neutral during verification and reviews Round 1 before admitting the turn owner',async()=>{
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.status='active';
 Object.assign(mock.home.lineup[0],{terminal:false,flowVersion:'delayed/sealed/1',round:2,completedRounds:{me:1,other:2}});
 mock.state.orderedReviews=true;mock.state.events[0].round=1;
 let verify!:(value:unknown)=>void;
 mock.rpc.mockImplementationOnce(()=>new Promise(resolve=>{verify=resolve;}));
 mount(<ReviewGate home={mock.home} expectedRound={2} childId='child' matchId='match' userId='me'>{()=> <h1>Gameplay owner</h1>}</ReviewGate>);
 expect(screen.queryByText(/Your Turn|Gameplay owner/)).toBeNull();
 await act(async()=>verify(structuredClone(mock.state)));await flush();
 expect(screen.getByText("Showing Other's Round 1 results")).toBeTruthy();
 expect(screen.queryByText(/Your Turn|Gameplay owner/)).toBeNull();
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await advance(20000);await flush();
 expect(screen.getByText('Gameplay owner')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['event']);
});
it.each([false,true])('Play Round 3 reviews preceding results before gameplay (started=%s)',async started=>{
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.status='active';
 Object.assign(mock.home.lineup[0],{terminal:false,flowVersion:'delayed/sealed/1',playable:true,round:3,pendingResults:{other:1}});mock.state.orderedReviews=true;mock.state.started=started;
 mount(gate());await flush();
 expect(screen.queryByText('Gameplay owner')).toBeNull();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_begin')).toHaveLength(1);
 await advance(20000);await flush();
 expect(screen.getByText('Gameplay owner').getAttribute('data-confirmed')).toBe('false');
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
 expect(screen.queryByText('Match home destination')).toBeNull();
});
it.each([2,3])('a terminal Play Round %s URL returns to the lobby without review',async expectedRound=>{
 mock.state.orderedReviews=true;mock.state.terminal=true;
 Object.assign(mock.home.lineup[0],{flowVersion:'delayed/sealed/1',round:3});
 mount(<ReviewGate home={mock.home} expectedRound={expectedRound} childId="child" matchId="match" userId="me">{()=> <h1>Gameplay owner</h1>}</ReviewGate>);await flush();
 expect(screen.getByText('Match home destination')).toBeTruthy();
 expect(mock.rpc.mock.calls.some(c=>['delayed_review_begin','delayed_review_ack'].includes(c[0]))).toBe(false);
});
it('Play Round 2 bounds playback to my completed Round 1 even if a later event is returned',async()=>{
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.status='active';
 Object.assign(mock.home.lineup[0],{terminal:false,flowVersion:'delayed/sealed/1',round:2,completedRounds:{me:1,other:2}});
 mock.state.orderedReviews=true;mock.state.events=[{...mock.state.events[0],id:'earlier',round:1},{...mock.state.events[0],id:'current',round:2}];
 mount(<ReviewGate home={mock.home} expectedRound={2} childId='child' matchId='match' userId='me'>{()=> <h1>Gameplay owner</h1>}</ReviewGate>);await flush();await advance(20000);await flush();
 expect(screen.getByText('Gameplay owner')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_begin').map(c=>c[1].p_event)).toEqual(['earlier']);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['earlier']);
});
it('a premature View Results URL returns to the lobby without playback or ACK',async()=>{
 mock.home.policyVersion='delayed/sealed/1';Object.assign(mock.home.lineup[0],{terminal:false,flowVersion:'delayed/sealed/1',regularComplete:false,round:2});mock.state.orderedReviews=true;
 mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();
 expect(screen.getByText('Async lobby destination')).toBeTruthy();expect(mock.rpc.mock.calls.some(c=>['delayed_review_begin','delayed_review_ack'].includes(c[0]))).toBe(false);
});
it('a refreshed submitted-round URL returns home before admitting the next review',async()=>{
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.status='active';
 Object.assign(mock.home.lineup[0],{terminal:false,flowVersion:'delayed/sealed/1',playable:true,round:3});mock.state.orderedReviews=true;
 mount(<ReviewGate home={mock.home} expectedRound={2} childId="child" matchId="match" userId="me">{()=> <h1>Gameplay owner</h1>}</ReviewGate>);await flush();
 expect(screen.getByText('Match home destination')).toBeTruthy();
 expect(mock.rpc.mock.calls.some(c=>['delayed_review_begin','delayed_review_ack'].includes(c[0]))).toBe(false);
});
it('final regular results drain oldest first before waiting for a competitive bonus',async()=>{
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.status='active';Object.assign(mock.home.lineup[0],{terminal:false,regularComplete:true,flowVersion:'delayed/sealed/1',playable:false});mock.state.orderedReviews=true;
 mock.state.events=[{...mock.state.events[0],id:'first',round:1}, {...mock.state.events[0],id:'second',round:2}];
 mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_begin').map(c=>c[1].p_event)).toEqual(['first']);
 await advance(3100);await advance(300);expect(platformAudio.follow).toHaveBeenCalled();await advance(10600);await flush();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['first']);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_begin').map(c=>c[1].p_event)).toEqual(['first','second']);
 await advance(14000);await flush();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['first','second']);
 expect(screen.getByText('Async lobby destination')).toBeTruthy();
});
it('sealed terminal result preserves every round before automatic ending, including a background interruption',async()=>{
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.lineup[0].flowVersion='delayed/sealed/1';mock.state.orderedReviews=true;mock.state.terminal=true;
 mock.state.events.push({id:'final',kind:'child',receipt:{winner:'other'},seen:false});
 mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();await advance(4000);
 Object.defineProperty(document,'hidden',{configurable:true,value:true});await act(async()=>document.dispatchEvent(new Event('visibilitychange')));await advance(60000);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(0);
 Object.defineProperty(document,'hidden',{configurable:true,value:false});await act(async()=>document.dispatchEvent(new Event('visibilitychange')));await advance(14000);await flush();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['event']);
 expect(screen.getByText('Game Complete')).toBeTruthy();expect(screen.queryByRole('button',{name:'OK'})).toBeTruthy();await advance(6000);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['event','final']);
});
it.each([true,false])('replay Skip reaches game over and acknowledges once with a final review ID (%s)',async atomic=>{
 postRoundFixture();
 Object.assign(mock.home.lineup[0],{terminal:true,regularComplete:true,playable:false});
 if(atomic)mock.home.lineup[0].reviewId='final';
 const original=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name,args)=>{
  if(name!=='delayed_skip_final')return original(name,args);
  expect(args).toEqual({p_match:'match',p_child:'child',p_event:'final'});
  mock.state.events.forEach((e:any)=>{e.seen=true;});
  mock.home.lineup[0].viewed=true;return mock.home;
 });
 mock.state.terminal=true;
 mock.state.events=[1,2].map(round=>({...mock.state.events[0],round,id:'r'+round}));
 mock.state.events.push({id:'final',kind:'child',receipt:{winner:'other'},seen:false});
 mount(<ChildResults childId="child" matchId="match" userId="me"/>);await flush();
 fireEvent.click(screen.getByRole('button',{name:'OK'}));
 const skip=screen.getByRole('button',{name:'Skip'});act(()=>{skip.click();skip.click();});await flush();
 expect(screen.getByText('Game Complete')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();await advance(60000);
 expect(screen.getByText('Match home destination')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(atomic?[]:['r1','r2','final']);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_skip_final')).toHaveLength(atomic?1:0);
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_finale_ack')).toBe(false);
});
it('explicit round-two replay preserves existing acknowledgements and plays the final sequence',async()=>{
 savedChucky();mock.home.policyVersion='delayed/sealed/1';mock.home.lineup[0].flowVersion='delayed/sealed/1';mock.state.orderedReviews=true;mock.state.terminal=true;
 mock.state.events[0].seen=true;mock.state.events.unshift({...mock.state.events[0],id:'prior',round:1});mock.state.events.push({id:'final',kind:'child',receipt:{winner:'other'},seen:true});
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,'/review?replay=2&finished=1');await flush();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_begin').map(c=>c[1].p_event)).toEqual(['event']);
 await advance(14000);await flush();expect(screen.getByRole('button',{name:'OK'})).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(0);
});
it('Take Turn reveals only the latest opponent play and enters gameplay without a home detour',async()=>{
 savedChucky();mock.home.status='active';mock.home.lineup[0].terminal=false;
 mock.state.events.push({...structuredClone(mock.state.events[0]),id:'latest',round:3});
 mount(gate());await flush();await advance(14000);await advance(2100);fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['latest']);
 expect(mock.state.events[0].seen).toBe(false);
 expect(screen.getByText('Gameplay owner')).toBeTruthy();
 expect(screen.queryByText('Match home destination')).toBeNull();
});
it('already disclosed latest play never falls back to an unread historical turn',async()=>{
 savedChucky();mock.state.events.push({...structuredClone(mock.state.events[0]),id:'latest',round:3,seen:true});
 mount(gate());await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_begin')).toBe(false);
});
it('refresh resumes only the interrupted latest reveal',async()=>{
 savedChucky();const original=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'?Promise.resolve({elapsed:50000,seen:false}):original(name,args));
 let ui=mount(gate());await flush();await advance(1000);ui.unmount();
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 ui=mount(gate());await flush();await advance(1000);
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await advance(4000);await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();
});
it('Chucky reviews show recorded lives and Fold/Stay levels without cards, count the round score, then hand off once',async()=>{
 savedChucky();const ui=mount(gate());await flush();await advance(3100);
 const results=screen.getByRole('region',{name:'Opponent round results'});
 expect(screen.getByRole('img',{name:'1 of 3 lives remaining'})).toBeTruthy();
 expect(results.querySelectorAll('.cs-cracks svg')).toHaveLength(3);
 expect(results.querySelectorAll('.cs-cracks [data-active=true]')).toHaveLength(1);
 expect(screen.getAllByRole('listitem').map(e=>e.getAttribute('aria-label'))).toEqual([
  'Level 1, 2 uses remaining','Level 2, 1 use remaining','Level 3, 0 uses remaining',
  'Level 4, 2 uses remaining','Level 5, 1 use remaining','Level 6, 0 uses remaining','Level 7, 2 uses remaining']);
 expect(results.querySelectorAll('[data-exhausted=true]')).toHaveLength(2);
 expect(results.querySelectorAll('[data-available=true]')).toHaveLength(8);
 expect(screen.getByLabelText('Round score').textContent).toBe('0');
 await advance(450);
 const counting=Number(screen.getByLabelText('Round score').textContent!.replace(/,/g,''));
 expect(counting).toBeGreaterThan(0);expect(counting).toBeLessThan(2500);
 await advance(500);expect(screen.getByLabelText('Round score').textContent).toBe('2,500');
 expect(ui.container.querySelector('.cs-card,.cs-table,[data-arcade-classic-face]')).toBeNull();
 expect(screen.queryByRole('button',{name:/fold|stay|press|continue/i})).toBeNull();
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await advance(6650);expect(screen.getByText('Your turn!')).toBeTruthy();
 await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
 expect(mock.rpc.mock.calls.every(c=>['delayed_reviews','delayed_review_begin','delayed_review_ack'].includes(c[0]))).toBe(true);
});
it.each([0,3])('Chucky recovered results retain %s lives and the recorded zero score before acknowledgement',async lives=>{
 savedChucky(0,lives);const rpc=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'?Promise.resolve({elapsed:50000,seen:false}):rpc(name,args));
 mount(gate());await flush();expect(screen.getByRole('img',{name:`${lives} of 3 lives remaining`})).toBeTruthy();
 expect(screen.getByLabelText('Round score').textContent).toBe('0');
 await advance(2900);expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await advance(200);expect(screen.getByText('Your turn!')).toBeTruthy();
});
it('Chucky reduced-motion review presents the final round score and preserves the existing hold',async()=>{
 savedChucky();window.matchMedia=vi.fn().mockReturnValue({matches:true});mount(gate());await flush();await advance(3100);
 expect(screen.getByLabelText('Round score').textContent).toBe('2,500');
 await advance(2800);expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await advance(200);expect(screen.getByText('Your turn!')).toBeTruthy();
});
it('Chucky final opponent review continues automatically into the existing game result',async()=>{
 savedChucky();mock.state.terminal=true;mock.state.events.push({id:'final',kind:'child',receipt:{winner:'other'},seen:false});
 mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();await advance(4000);
 expect(screen.getByLabelText('Round score').textContent).toBe('2,500');await advance(6700);
 expect(screen.getByText('Game Complete')).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['event']);
});
it.each([false,true])('finale marks the authoritative money mode (%s)',async realMoney=>{
 mock.home.realMoney=realMoney;mount(<MatchFinale matchId="match" userId="me"/>);await flush();
 expect(screen.queryByLabelText('Real money')!==null).toBe(realMoney);
 expect(screen.getByRole('link',{name:'Match home'}).textContent).toContain('Hap vs. Other');
});
it('failed finale loading retains a working return link without an invented money mode',async()=>{
 mock.rpc.mockRejectedValue(Error('Unavailable'));mount(<MatchFinale matchId="match" userId="me"/>);await flush();
 expect(screen.getByRole('alert').textContent).toBe('Unable to load match result.');expect(screen.queryByLabelText('Real money')).toBeNull();
 fireEvent.click(screen.getByRole('link',{name:'Match home'}));expect(screen.getByRole('heading',{name:'Match home destination'})).toBeTruthy();
});
it('shows pending result and automatically hands off only after ACK; no Continue',async()=>{mount(gate());await flush();expect(screen.queryByText('Gameplay owner')).toBeNull();expect(screen.queryByRole('button',{name:/continue/i})).toBeNull();await advance(13100);expect(screen.getByText('Your turn!')).toBeTruthy();await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);});
it('resumes an already-started attempt immediately without covering its clock',async()=>{mock.state.started=true;mock.state.events[0].seen=true;mount(gate());await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_begin')).toBe(false);});
it('another device starting ends the reveal and hands off to the existing owner',async()=>{mount(gate());await flush();mock.state.started=true;mock.state.events[0].seen=true;await act(async()=>mock.change());expect(screen.getByText('Gameplay owner')).toBeTruthy();expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);});
it('expiry during reveal prevents handoff',async()=>{mount(gate());await flush();mock.state.serverAt=Date.parse(mock.state.expiresAt);await advance(13100);expect(screen.getByText('Match home destination')).toBeTruthy();expect(screen.queryByText('Gameplay owner')).toBeNull();});
it('offline presentation never acknowledges or hands off',async()=>{mount(gate());await flush();Object.defineProperty(navigator,'onLine',{configurable:true,value:false});await act(async()=>window.dispatchEvent(new Event('offline')));await advance(6000);expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);expect(screen.queryByText('Gameplay owner')).toBeNull();});
it('unmounted presentation cannot submit a delayed ACK',async()=>{const view=mount(gate());await flush();view.unmount();await advance(6000);expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);});
it('lost ACK stays pending and cannot start gameplay',async()=>{const original=mock.rpc.getMockImplementation()!;mock.rpc.mockImplementation((name,args)=>name==='delayed_review_ack'?Promise.reject(Error('lost')):original(name,args));mount(gate());await flush();await advance(13100);expect(screen.getByRole('alert')).toBeTruthy();expect(screen.queryByText('Gameplay owner')).toBeNull();});
it('reduced motion completes with a visible final result, without a Continue action',async()=>{window.matchMedia=vi.fn().mockReturnValue({matches:true});mount(gate());await flush();await advance(6100);expect(screen.getByText('Your turn!')).toBeTruthy();await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();});
it('losing child result has no confetti and acknowledges only after its overlay',async()=>{mock.state.terminal=true;mock.state.events=[{id:'final',kind:'child',receipt:{winner:'other'},seen:false}];const view=mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();expect(view.container.querySelector('.async-confetti')).toBeNull();expect(screen.getByText('Game Complete')).toBeTruthy();await advance(3100);expect(screen.getByText('Other banked the $5 stake')).toBeTruthy();expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);});
it('new match finale holds until OK without a canned pause',async()=>{
 mock.home.policyVersion='delayed/sealed/1';const view=mount(<MatchFinale matchId='match' userId='me'/>);await flush();fireEvent.load(screen.getByRole('img'));await advance(60000);
 expect(view.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('ring');expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_finale_ack')).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(view.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('breakdown');expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(1);
});
it('losing match finale moves the net amount without winner confetti or financial calls',async()=>{const view=mount(<MatchFinale matchId='match' userId='me'/>);await flush();expect(view.container.querySelector('.async-confetti')).toBeNull();expect(screen.getByRole('img',{name:'Other wins the match'})).toBeTruthy();expect(mock.rpc.mock.calls.every(c=>['delayed_history_detail','delayed_finale_ack'].includes(c[0]))).toBe(true);});
it('draw finale has neither transfer nor confetti',async()=>{mock.home.net=0;const view=mount(<MatchFinale matchId='match' userId='me'/>);await flush();expect(view.container.querySelector('.async-chip-transfer')).toBeNull();expect(view.container.querySelector('.async-confetti')).toBeNull();expect(screen.getByRole('img',{name:'Match drawn'})).toBeTruthy();expect(view.container.querySelectorAll('.boxer-neutral')).toHaveLength(2);expect(view.container.querySelectorAll('.boxer-winner')).toHaveLength(0);});

it('begin failure retries begin without acknowledging an unseen result',async()=>{const original=mock.rpc.getMockImplementation()!;let failed=true;mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'&&failed?Promise.reject(Error('lost')):original(name,args));mount(gate());await flush();await advance(6000);expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);failed=false;fireEvent.click(screen.getByRole('button',{name:'Retry'}));await flush();await advance(13100);expect(screen.getByText('Your turn!')).toBeTruthy();await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();});

it('reentry resumes the persisted review and displays the final score before one ACK',async()=>{const original=mock.rpc.getMockImplementation()!;mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'?Promise.resolve({elapsed:2500,seen:false}):original(name,args));mount(gate());await flush();expect(screen.getByText(/Showing Other's results/)).toBeTruthy();await advance(8700);expect(screen.getByText('Your turn!')).toBeTruthy();await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);});
it('winner and banked stake share one completion screen; history replay does not start a game',async()=>{mock.home.net=5;mock.state.terminal=true;mock.state.events=[{id:'final',kind:'child',receipt:{winner:'me'},seen:true}];const ui=mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();expect(ui.container.querySelector('.async-confetti')).toBeTruthy();expect(screen.getByText('Hap banked the $5 stake')).toBeTruthy();await advance(3100);expect(screen.getByText('Hap banked the $5 stake')).toBeTruthy();expect(ui.container.querySelector('.async-confetti')).toBeNull();await advance(3000);expect(mock.rpc.mock.calls.every(c=>!['delayed_commit','delayed_finalize'].includes(c[0]))).toBe(true);});
it.each([5,-12.5])('cash bag uses authoritative net %s and maps usernames to winner/loser poses',async net=>{
 mock.home.net=net;const view=mount(<MatchFinale matchId='match' userId='me'/>);await flush();
 const winner=net>0?'me':'other';expect(view.container.querySelector('.boxer-winner')?.getAttribute('data-player-id')).toBe(winner);
 expect(view.container.querySelector('.boxer-loser')?.getAttribute('data-player-id')).not.toBe(winner);
 expect(view.container.querySelector('.async-cash-label')?.textContent).toBe('$'+Math.abs(net).toLocaleString());
 expect(view.container.querySelector('.async-chip-transfer')).toBeNull();
 expect(view.container.querySelector('.async-boxing img')?.getAttribute('src')).toContain('boxing-winner-cash-v1');
 expect(mock.rpc.mock.calls.every(c=>['delayed_history_detail','delayed_finale_ack'].includes(c[0]))).toBe(true);
});
it('draw illustration has two neutral names, no cash bag, and retains both participant identities',async()=>{
 mock.home.net=0;const view=mount(<MatchFinale matchId='match' userId='me'/>);await flush();
 expect(view.container.querySelector('.async-cash-label')).toBeNull();expect(view.container.querySelector('.async-boxing img')?.getAttribute('src')).toContain('boxing-draw-v1');
 expect([...view.container.querySelectorAll('.boxer-neutral')].map(el=>el.getAttribute('data-player-id'))).toEqual(['me','other']);
});
it('reduced-motion finale retains cash amount and one review ACK without confetti',async()=>{
 window.matchMedia=vi.fn().mockReturnValue({matches:true});mock.home.net=5;const view=mount(<MatchFinale matchId='match' userId='me'/>);await flush();
 expect(view.container.querySelector('.async-cash-label')?.textContent).toBe('$5');expect(view.container.querySelector('.async-confetti')).toBeNull();
 fireEvent.load(screen.getByRole('img'));await advance(6999);expect(view.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('ring');await advance(600);expect(view.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('breakdown');await advance(3000);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(1);
});

it('round introduction precedes the saved board and never starts or acknowledges gameplay early',async()=>{
 mock.state.events[0].actorName='Hap';mount(gate());await flush();expect(screen.getByText("Showing Hap's results")).toBeTruthy();
 expect(screen.queryByText('Historic board replay is unavailable.')).toBeNull();await advance(2999);
 expect(screen.getByText("Showing Hap's results")).toBeTruthy();expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await advance(101);expect(screen.queryByText("Showing Hap's results")).toBeNull();expect(screen.getByText('Historic board replay is unavailable.')).toBeTruthy();
});

it.each([false,true])('boxing holds for seven seconds after image load; balance copy realMoney=%s',async realMoney=>{
 mock.home.realMoney=realMoney;const ui=mount(<MatchFinale matchId='match' userId='me'/>);await flush();await advance(12000);
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_finale_ack')).toBe(false);fireEvent.load(screen.getByRole('img'));await advance(6999);
 expect(ui.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('ring');await advance(101);expect(ui.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('fade');
 expect(!!screen.queryByText('Balances have been settled')).toBe(realMoney);expect(ui.container.textContent).not.toMatch(/authoritative settlement/i);
});

it('child tie is one neutral completion screen with no winner celebration',async()=>{
 mock.home.lineup[0].result={winner:null,delta:0};mock.state.terminal=true;mock.state.events=[{id:'final',kind:'child',receipt:{winner:null},seen:false}];
 const ui=mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();expect(screen.getByText('Game Complete')).toBeTruthy();expect(screen.getByText('Tie · $0')).toBeTruthy();expect(ui.container.querySelector('.async-confetti')).toBeNull();expect(ui.container.textContent).not.toMatch(/banked|settlement/);
});

it('changing match identity waits for the new image before starting its seven-second hold',async()=>{
 function SwitchMatch(){const [id,setId]=useState('match');return <><button onClick={()=>setId('second')}>Next match</button><MatchFinale matchId={id} userId='me'/></>;}
 const ui=mount(<SwitchMatch/>);await flush();fireEvent.load(screen.getByRole('img'));await advance(5000);fireEvent.click(screen.getByText('Next match'));await flush();await advance(8000);
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_finale_ack')).toBe(false);fireEvent.load(screen.getByRole('img'));await advance(6999);expect(ui.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('ring');
});

for(const game of ['quintzee','run21','tri-towers','boxdrop']){
 function replayFixture(){
  const initial=initialSibling(game,Date.now()),config=game==='tri-towers'?{...triRules,version:'tri-towers/5',clearCelebrationMs:3000}:initial.config;
  const board=game==='tri-towers'?{rules:config,phase:'stage_complete',cards:Array.from({length:28},(_,i)=>i),removed:[0,1],waste:28,stockRemaining:23,run:0,highRun:0,deadline:Date.now()+5000,result:{reason:'take_score',scoreBefore:979954,score:999999,stageScore:20045,timeBonus:0}}:completedSibling(initial,Date.now()).ownResults[0].board;
  board.score=999999;board.result={...board.result,aggregate:100,score:game==='run21'?20045:999999,scoreBefore:979954,stageScore:20045};
  const current={...event,actorName:'Other',round:2,score:20045,receipt:{game,rules:config},board};
  mock.state.events=[{...current,id:'prior',round:1,score:19803,board:null,seen:true},current];
  mock.home.lineup[0].scores={me:80000,other:19803};
 }
 it(game+': saved replay keeps the reviewed player highlighted, animates only the opponent cumulative award and ignores duplicate refresh totals',async()=>{
  replayFixture();const ui=mount(gate());await flush();await advance(3100);
  const cells=()=>ui.container.querySelectorAll(game==='boxdrop'?'.box-score':'.tri-score-cell');
  expect(cells()).toHaveLength(2);expect(cells()[0].getAttribute('data-active')).toBe('false');expect(cells()[1].getAttribute('data-active')).toBe('true');
  expect(cells()[0].textContent).toContain('80,000');expect(cells()[1].textContent).toContain(game==='run21'?'20,204':game==='tri-towers'?'24,848':'19,803');
  await advance(2400);const value=cells()[1].textContent!;expect(value).not.toContain('19,803');expect(value).not.toContain('999,999');expect(cells()[0].textContent).toContain('80,000');
  mock.home.lineup[0].scores.other=999999;await act(async()=>mock.change());expect(cells()[1].textContent).toBe(value);
  await advance(2500);expect(cells()[1].getAttribute('data-active')).toBe('true');expect(screen.queryByText('Gameplay owner')).toBeNull();await advance(3000);expect(screen.getByText('Your turn!')).toBeTruthy();expect(screen.queryByText('Gameplay owner')).toBeNull();await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
 });
 it(game+': resumed review seeks the same disclosed cumulative range',async()=>{
  replayFixture();const original=mock.rpc.getMockImplementation()!;mock.rpc.mockImplementation((name,args)=>name==='delayed_review_begin'?Promise.resolve({elapsed:5500,seen:false}):original(name,args));
  const ui=mount(gate());await flush();await advance(100);
  const cells=ui.container.querySelectorAll(game==='boxdrop'?'.box-score':'.tri-score-cell');expect(cells).toHaveLength(2);expect(cells[0].textContent).toContain('80,000');expect(cells[1].textContent).not.toMatch(/999,999|19,803/);
  await advance(10000);await advance(2100);expect(screen.queryByText('Gameplay owner')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.getByText('Gameplay owner')).toBeTruthy();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
 });
}

it('Words keeps the reviewed actor through countup/hold, then admits the actual turn after YOUR TURN',async()=>{
 const f=finalWordsFixture(),review=f.events[2];mock.home=f.home;mock.state={...mock.state,actor:viewer,events:[review]};
 const ui=mount(<ReviewGate home={f.home} childId={childId} matchId={matchId} userId={viewer}>{()=> <PtownWordsView view={{...f.snapshot,phase:'playing',finished:false,terminal:undefined,movePresentation:undefined,activePlayerId:viewer,canAct:true}} now={Date.now()} pending={false} connected error="" activeTab="cards" setActiveTab={()=>{}} panel={null} sessionEnded={false} onIntent={async()=>true} onReconnect={()=>{}}/>}</ReviewGate>);await flush();
 const active=(id:string)=>ui.container.querySelector(`[data-score-player="${id}"]`)?.getAttribute('data-active');
 expect(active(opponent)).toBe('true');expect(active(viewer)).toBe('false');
 await advance(2450);expect(active(opponent)).toBe('true');expect(ui.container.querySelectorAll('.words-rack button:not([disabled])')).toHaveLength(0);
 await advance(5249);expect(ui.container.querySelector('.words-result')).toBeNull();expect(screen.queryByText('Final rack deductions applied')).toBeNull();expect(active(opponent)).toBe('true');expect(screen.queryByText('Your turn!')).toBeNull();
 await advance(101);expect(screen.getByText('Your turn!')).toBeTruthy();expect(active(viewer)).toBeUndefined();
 await advance(2100);fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(active(viewer)).toBe('true');expect(active(opponent)).toBe('false');expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
});

it('names each completed game from its frozen configuration in the finale',async()=>{
 const {configuration}=await import('@/lib/hillCountry/rounds.mjs');
 const {discConfig}=await import('@/lib/frolf/identity.mjs');
 mock.home.lineup=[{game:'shootin-stick'},{game:'darts'},{game:'hill-country',config:discConfig()},{game:'hill-country',config:configuration()}]
  .map((entry,i)=>({...mock.home.lineup[0],...entry,id:'child-'+i,ordinal:i+1}));
 const ui=mount(<MatchFinale matchId='match' userId='me'/>);await flush();
 fireEvent.load(screen.getByRole('img'));await advance(7600);
 expect([...ui.container.querySelectorAll('.async-finale-breakdown li')].map(li=>li.textContent?.split(' · ')[0]))
  .toEqual(['1. Shootin’ Stick','2. Bullseye','3. P-Town Frolf','4. P-Town Links']);
});
it.each([false,true])('final match results persist until Return to Lobby, reduced=%s',async reduced=>{
 window.matchMedia=vi.fn().mockReturnValue({matches:reduced});const ui=mount(<MatchFinale matchId='match' userId='me'/>);await flush();fireEvent.load(screen.getByRole('img'));await advance(7600);
 expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();expect(ui.container.querySelector('.async-finale-breakdown')).toBeTruthy();await advance(60000);
 expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(1);
 fireEvent.click(screen.getByRole('link',{name:'Return to Lobby'}));expect(screen.getByText('Async lobby destination')).toBeTruthy();
});
it('lost finale acknowledgement preserves final results and retries only the idempotent receipt',async()=>{
 const original=mock.rpc.getMockImplementation()!;let failed=true;mock.rpc.mockImplementation((name,args)=>name==='delayed_finale_ack'&&failed?Promise.reject(Error('lost')):original(name,args));
 const ui=mount(<MatchFinale matchId='match' userId='me'/>);await flush();fireEvent.load(screen.getByRole('img'));await advance(7600);expect(ui.container.querySelector('.async-finale-breakdown')).toBeTruthy();
 failed=false;fireEvent.click(screen.getByRole('button',{name:'Retry acknowledgement'}));await flush();await advance(60000);expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(2);expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();
});
it.each([false,true])('opponent final board gets three full seconds after its presentation window, reduced=%s',async reduced=>{
 window.matchMedia=vi.fn().mockReturnValue({matches:reduced});mount(gate());await flush();await advance(reduced?3000:6000);
 expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);await advance(2999);expect(screen.queryByText('Your turn!')).toBeNull();
 await advance(101);expect(screen.getByText('Your turn!')).toBeTruthy();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
});

it('completed final results survive background/foreground without replay or another ACK',async()=>{
 const ui=mount(<MatchFinale matchId='match' userId='me'/>);await flush();fireEvent.load(screen.getByRole('img'));await advance(7600);
 Object.defineProperty(document,'hidden',{configurable:true,value:true});await act(async()=>document.dispatchEvent(new Event('visibilitychange')));await advance(20000);
 Object.defineProperty(document,'hidden',{configurable:true,value:false});await act(async()=>document.dispatchEvent(new Event('visibilitychange')));await advance(1000);
 expect(ui.container.querySelector('.async-finale')?.getAttribute('data-phase')).toBe('breakdown');expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(1);
});
it.each([false,true])('only server-qualified last viewer receives the finale shortcut (%s)',async eligible=>{
 const rpc=mock.rpc.getMockImplementation()!;mock.rpc.mockImplementation(async(name,args)=>name==='delayed_history_detail'?{...mock.home,runbackEligible:eligible}:rpc(name,args));
 const view=mount(<MatchFinale matchId='match' userId='me'/>);await flush();
 expect(screen.queryByRole('link',{name:'Run It Back'})).toBeNull();fireEvent.load(screen.getByRole('img'));await advance(7600);await flush();
 expect(!!screen.queryByRole('link',{name:'Run It Back'})).toBe(eligible);expect(screen.getByRole('link',{name:'Return to Lobby'})).toBeTruthy();
 if(eligible)expect(screen.getByRole('link',{name:'Run It Back'}).getAttribute('href')).toContain('runback=match');
 view.unmount();
});

it.each(['tri-towers','quintzee','boxdrop'])('%s final review enters bonus flow directly before final ACK',async game=>{
 mock.home.policyVersion='delayed/sealed/1';Object.assign(mock.home.lineup[0],{game,flowVersion:'delayed/sealed/1',bonusAvailable:true});
 Object.assign(mock.state,{orderedReviews:true,terminal:true,bonusAvailable:true});
 mock.state.events=[{...event,round:2,receipt:{game},board:null},{id:'final',kind:'child',receipt:{winner:'me'},seen:false}];
 mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();
 expect(screen.queryByText('Game Complete')).toBeNull();await advance(15000);await flush();
 expect(screen.getByRole('button',{name:'Bonus gameplay owner'})).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack').map(([,args])=>args.p_event)).toEqual(['event']);
 mock.home.lineup[0].bonusAvailable=false;mock.state.bonusAvailable=false;
 fireEvent.click(screen.getByRole('button',{name:'Bonus gameplay owner'}));await flush();
 expect(screen.getByText('Game Complete')).toBeTruthy();expect(screen.queryByText('Match home destination')).toBeNull();
});
it('restores the bonus in review flow when an older client already acknowledged the final result',async()=>{
 mock.home.policyVersion='delayed/sealed/1';Object.assign(mock.home.lineup[0],{game:'tri-towers',flowVersion:'delayed/sealed/1',bonusAvailable:true,viewed:true});
 Object.assign(mock.state,{orderedReviews:true,terminal:true,bonusAvailable:true,events:[{id:'final',kind:'child',seen:true,receipt:{winner:'me'}}]});
 mount(<ChildResults childId='child' matchId='match' userId='me'/>);await flush();
 expect(screen.getByRole('button',{name:'Bonus gameplay owner'})).toBeTruthy();expect(mock.rpc.mock.calls.some(([name])=>name==='delayed_review_ack')).toBe(false);
});
it.each(['pass','exchange'])('Words %s is presented once before the playable board and remains in history',async action=>{
 sessionStorage.clear();const f=finalWordsFixture();
 const move={...f.snapshot.moves[2],action:action as 'pass'|'exchange',count:action==='pass'?0:3,points:0,words:[]};
 const view={...f.snapshot,phase:'playing' as const,finished:false,terminal:undefined,movePresentation:undefined,activePlayerId:viewer,canAct:true,playDeadline:null,deadline:Date.now()+3600000,moves:[move]};
 const reviewed={...f.events[2],receipt:{...f.events[2].receipt,move},board:view};
 mock.home=f.home;mock.home.status='active';mock.home.lineup[0].terminal=false;
 mock.state={...mock.state,actor:viewer,events:[reviewed],turnReviewId:reviewed.id,revealedThrough:0};
 const original=mock.rpc.getMockImplementation()!;mock.rpc.mockImplementation(async(name,args)=>{const result=await original(name,args);if(name==='delayed_review_ack')mock.state.revealedThrough=move.turn;return result;});
 const gameplay=(r:any)=><PtownWordsView reviewedOpponentTurn={r.revealedThrough} asyncDraftUserId={viewer} view={view} now={Date.now()} pending={false} connected error="" activeTab="cards" setActiveTab={()=>{}} panel={<p>Saved action: {action}</p>} sessionEnded={false} onIntent={async()=>true} onReconnect={()=>{}}/>;
 const mountWords=()=>mount(<ReviewGate home={mock.home} childId={childId} matchId={matchId} userId={viewer}>{gameplay}</ReviewGate>);
 let ui=mountWords();await flush();expect(screen.getByRole('dialog').textContent).toContain(action==='pass'?'passed':'exchanged 3 tiles');
 await advance(15000);await advance(2100);fireEvent.click(screen.getByRole('button',{name:'OK'}));await flush();expect(screen.queryByRole('dialog')).toBeNull();expect(ui.container.querySelector('.words-grid')).toBeTruthy();
 expect(mock.state.events[0].receipt.move.action).toBe(action);expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);
 ui.unmount();sessionStorage.clear();ui=mountWords();await flush();expect(screen.queryByRole('dialog')).toBeNull();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);
});

it.each(['tri-towers','run21'].flatMap(game=>[1,2].map(count=>({game,count}))))('$game never paints a final tie when one round ahead ($count games)',async({game,count})=>{
 postRoundFixture();Object.assign(mock.home.lineup[0],{game,playable:false,round:2,completedRounds:{me:1,other:0},result:null});
 if(count===2)mock.home.lineup.push({...mock.home.lineup[0],id:'sibling'});mock.state.events=[];
 mock.rpc.mockImplementation(()=>new Promise(()=>{}));
 mount(<ChildResults childId='child' matchId='match' userId='me'/>,{pathname:'/review',search:'?postRound=1',state:{asyncPrepared:{matchId:'match',childId:'child',userId:'me',home:mock.home,reviews:mock.state}}});
 expect(screen.queryByText('Game Complete')).toBeNull();expect(screen.queryByText('Tie · $0')).toBeNull();
 await advance(1500);expect(screen.getByText(count===1?'Async lobby destination':'Match home destination')).toBeTruthy();
 expect(mock.rpc.mock.calls.some(([name])=>name.includes('ack'))).toBe(false);
});

it.each([undefined,1,2,3])('direct entry for round %s admits play without a new confirmation when no review is owed',async round=>{
 mock.state.events=[];mock.state.orderedReviews=round!==undefined;
 Object.assign(mock.home.lineup[0],{terminal:false,round,flowVersion:round?'delayed/sealed/1':undefined});
 mount(<ReviewGate home={mock.home} expectedRound={round} childId='child' matchId='match' userId='me'>{(_review,confirmed)=><h1 data-confirmed={confirmed}>Gameplay owner</h1>}</ReviewGate>);await flush();
 expect(screen.getByText('Gameplay owner').getAttribute('data-confirmed')).toBe('true');
 expect(screen.queryByRole('button',{name:'OK'})).toBeNull();
 expect(mock.rpc.mock.calls.some(([name])=>/delayed_review_(begin|ack)/.test(name))).toBe(false);
});
