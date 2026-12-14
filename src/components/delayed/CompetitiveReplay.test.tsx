// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,Route,Routes,useSearchParams} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {platformAudio} from '@/lib/audio/platformAudio';
import {ChildResults,MatchFinale} from './ResultReview';
import {reviewSchedule} from '@/lib/delayed/reviewPresentation';
const mock=vi.hoisted(()=>({rpc:vi.fn(),home:null as any,state:null as any,prior:0}));
vi.mock('@/hooks/useIsAdmin',()=>({useIsAdmin:()=>({isAdmin:false,loading:false})}));
vi.mock('@/lib/delayed/client',()=>({delayedRpc:mock.rpc}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;},removeChannel:vi.fn()}}));
vi.mock('@/components/arcade/ArcadeInfo',()=>({ArcadeInfo:()=>null}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('canvas-confetti',()=>({default:vi.fn()}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{request:vi.fn(()=>vi.fn()),follow:vi.fn(()=>vi.fn()),present:vi.fn()}}));
beforeEach(()=>{vi.stubGlobal('Image',class{onload:any;set src(_s:string){queueMicrotask(()=>this.onload?.());}});
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-04T20:00:00Z'));mock.prior=0;
 Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 window.matchMedia=vi.fn().mockReturnValue({matches:false,addEventListener(){},removeEventListener(){}});global.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}} as any;
 mock.rpc.mockReset();mock.rpc.mockImplementation(async(name,args)=>{
  if(name==='delayed_lobby')return {serverAt:Date.now(),matches:[structuredClone(mock.home)],badge:{basis:'actionable-matches/1',count:0,version:1}};
  if(name==='delayed_reviews')return structuredClone(mock.state);
  if(name==='delayed_review_begin')return {elapsed:mock.prior,seen:false};
  if(name==='delayed_review_ack'){const e=mock.state.events.find((e:any)=>e.id===args.p_event);e.seen=true;if(e.kind==='attempt')mock.home.lineup[0].scores.other=(e.round-1)*1000+e.score;return;}
  if(name==='delayed_finale_ack')return;
  if(name==='delayed_home'||name==='delayed_history_detail')return structuredClone(mock.home);
  throw Error('Unexpected write '+name);
 });
});
afterEach(()=>{cleanup();vi.clearAllMocks();vi.useRealTimers();vi.unstubAllGlobals();});
const tick=async(ms:number)=>act(async()=>{await vi.advanceTimersByTimeAsync(ms);});
const flush=async()=>act(async()=>{await Promise.resolve();await Promise.resolve();});
function fixture(game:string,round:number,bonus=false,outcome='win'){
 const before=(round-1)*1000,award=game==='357-drop'?840+(bonus?547:0):1234,after=before+award,own=after+(outcome==='win'?100:outcome==='loss'?-100:0),winner=outcome==='tie'?null:outcome==='win'?'me':'other';
 const board=game==='357-drop'?{ruleset:'357-drop/7',roundId:'saved',round,rounds:3,banked:999999,score:999999,phase:'stage_complete',lanes:[[12,25,5],[1,2,3,4,5],[1,2,3,4,5,6,7]],laneResults:[120,240,480].map(score=>({score,points:score,bonus:0,vector:[1,2,3],selected:[0,1,2],natural:false,category:'Pair',completedAt:100})),carryChoices:[[0],[0,1]],current:null,passesLeft:1,placements:12,stockLeft:38,startedAt:0,deadline:10000,allFilledMs:4000,result:{reason:bonus?'filled':'timeout',score:999999,scoreBefore:999000,roundScore:award,base:840+(bonus?500:0),allBonus:bonus?500:0,timeBonus:bonus?47:0,completedAt:100,remainingMs:10000}}:
 {round,roundId:'saved',phase:'round_over',since:100,due:2450,cracks:2,uses:[2,1,0,2,1,0,2],score:999999,result:{score:award,completedAt:100},config:{}};
 const e={id:'current',kind:'attempt',actor:'other',actorName:'Other',round,score:award,at:'',receipt:{game,rules:{}},board,seen:false};
 mock.state={orderedReviews:true,events:[...Array.from({length:round-1},(_,i)=>({...e,id:'prior'+i,round:i+1,score:1000,seen:true,board:null})),e,...(round===3?[{id:'final',kind:'child',seen:false,receipt:{game,winner}}]:[])],terminal:round===3,actor:'me',segment:round*2,revision:1,expiresAt:new Date(Date.now()+1000000).toISOString(),serverAt:Date.now()};
 mock.home={id:'match',policyVersion:'delayed/sealed/1',status:round===3?'settled':'active',organizer:'me',opponent:'other',players:[{id:'me',name:'Me'},{id:'other',name:'Other'}],realMoney:false,net:outcome==='tie'?0:outcome==='win'?5:-5,reviewsComplete:true,receipt:round===3?{match_id:'match'}:null,lineup:[{id:'child',game,stake:5,ordinal:1,terminal:round===3,regularComplete:round===3,regularRounds:3,round:Math.min(round+1,3),playable:round<3,flowVersion:'delayed/sealed/1',completedRounds:{me:round,other:round},scores:{me:own,other:999999},result:round===3?{winner,delta:5}:null}]};
 return {e,before,after,own,duration:reviewSchedule(e as any,true).presentationEnd};
}
function Destination(){const [query]=useSearchParams();return query.has('finale')?<MatchFinale matchId="match" userId="me"/>:<h1>Match lobby</h1>;}
const mount=(path='/review?postRound=1')=>render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter initialEntries={[path]}><Routes><Route path="/review" element={<ChildResults childId="child" matchId="match" userId="me"/>}/><Route path="/delayed" element={<h1>Async lobby</h1>}/><Route path="/delayed/match" element={<Destination/>}/></Routes></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);
const score=(root:HTMLElement,active:boolean)=>root.querySelector(`.async-score-comparison [data-active=${active}] strong`)?.textContent;
it.each([1,2,3].flatMap(round=>[false,true].map(bonus=>({round,bonus}))))('357 round $round bonus=$bonus reveals each award from the prior total and holds the comparison',async({round,bonus})=>{
 const f=fixture('357-drop',round,bonus),original=structuredClone(f.e.board),ui=mount('/review?postRound='+round);await flush();await tick(3000);
 expect(score(ui.container,true)).toBe(f.before.toLocaleString());expect(score(ui.container,false)).toBe(f.own.toLocaleString());
 expect(ui.container.querySelectorAll('[data-revealed=true]')).toHaveLength(1);expect(ui.container.textContent).not.toContain('999,999');
 await tick(1000);expect(Number(score(ui.container,true)?.replace(/,/g,''))).toBeGreaterThan(f.before);expect(score(ui.container,false)).toBe(f.own.toLocaleString());
 await tick(f.duration-1050);expect(screen.queryByRole('button',{name:'OK'})).toBeNull();
 await tick(50);expect(score(ui.container,true)).toBe(f.after.toLocaleString());expect(screen.getByRole('button',{name:'OK'})).toBeTruthy();expect(screen.queryByText('Game Complete')).toBeNull();
 await tick(2950);expect(score(ui.container,true)).toBe(f.after.toLocaleString());expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);
 await tick(100);await flush();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['current']);
 expect(f.e.board).toEqual(original);expect(platformAudio.follow).toHaveBeenCalled();
});
it.each([1,2,3])('Chucky round %s shows two cumulative pills and holds both before continuation',async round=>{
 const f=fixture('chucky-showdown',round),ui=mount('/review?postRound='+round);await flush();await tick(3000);
 expect(score(ui.container,true)).toBe(f.before.toLocaleString());expect(score(ui.container,false)).toBe(f.own.toLocaleString());
 await tick(500);const value=Number(score(ui.container,true)?.replace(/,/g,''));expect(value).toBeGreaterThan(f.before);expect(value).toBeLessThan(f.after);
 await tick(f.duration-500+2950);expect(score(ui.container,true)).toBe(f.after.toLocaleString());expect(score(ui.container,false)).toBe(f.own.toLocaleString());expect(screen.queryByText('Game Complete')).toBeNull();
 await tick(100);await flush();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
});
it.each(['357-drop','chucky-showdown'])('%s post-score OK and the timeout share one acknowledgment and continuation',async game=>{
 const f=fixture(game,2,true);
 const rpc=mock.rpc.getMockImplementation()!;
 let releaseAck!:()=>void;
 const heldAck=new Promise<void>(resolve=>{releaseAck=resolve;});
 mock.rpc.mockImplementation(async(name,args)=>{
  if(name==='delayed_review_ack')await heldAck;
  return rpc(name,args);
 });
 const ui=mount('/review?postRound=2');
 await flush();
 fireEvent.click(screen.getByRole('button',{name:'OK'}));
 await tick(f.duration-50);
 expect(screen.queryByRole('button',{name:'OK'})).toBeNull();
 await tick(50);
 expect(score(ui.container,true)).toBe(f.after.toLocaleString());
 expect(score(ui.container,false)).toBe(f.own.toLocaleString());
 const ok=screen.getByRole<HTMLButtonElement>('button',{name:'OK'});
 expect(ok.parentElement).toBe(ui.container.querySelector('.async-result-review'));
 expect(ok.classList.contains('async-post-score-ok')).toBe(true);
 act(()=>{ok.click();ok.click();});
 expect(ok.disabled).toBe(true);
 await tick(3100);
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack').map(([,args])=>args.p_event)).toEqual(['current']);
 expect(score(ui.container,true)).toBe(f.after.toLocaleString());
 expect(screen.queryByRole('link',{name:'Play Round 3'})).toBeNull();
 releaseAck();
 await flush();
 expect(screen.getByRole('link',{name:'Play Round 3'})).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_reviews')).toHaveLength(2);
});
it.each(['ack','continuation'])('post-score OK retries a failed %s with the same result still visible',async failure=>{
 const f=fixture('chucky-showdown',1);
 const rpc=mock.rpc.getMockImplementation()!;
 let failed=false;
 mock.rpc.mockImplementation(async(name,args)=>{
  if(!failed&&failure==='ack'&&name==='delayed_review_ack'){
   await rpc(name,args);
   failed=true;
   throw Error('Lost ACK response');
  }
  if(!failed&&failure==='continuation'&&name==='delayed_home'&&f.e.seen){
   failed=true;
   throw Error('Unable to load home');
  }
  return rpc(name,args);
 });
 const ui=mount();
 await flush();
 await tick(3000+f.duration);
 fireEvent.click(screen.getByRole('button',{name:'OK'}));
 await flush();
 expect(screen.getByRole('alert').textContent).toContain(failure==='ack'?'Unable to confirm viewing':'Unable to load the next screen');
 expect(score(ui.container,true)).toBe(f.after.toLocaleString());
 await tick(3100);
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:'Retry'}));
 await flush();
 expect(screen.getByRole('link',{name:'Play Round 2'})).toBeTruthy();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack').map(([,args])=>args.p_event)).toEqual(failure==='ack'?['current','current']:['current']);
});
it('ignores a late post-score acknowledgment after the review unmounts',async()=>{
 const f=fixture('chucky-showdown',1);
 const rpc=mock.rpc.getMockImplementation()!;
 let releaseAck!:()=>void;
 const heldAck=new Promise<void>(resolve=>{releaseAck=resolve;});
 mock.rpc.mockImplementation(async(name,args)=>{
  if(name==='delayed_review_ack')await heldAck;
  return rpc(name,args);
 });
 const ui=mount();
 await flush();
 await tick(3000+f.duration);
 fireEvent.click(screen.getByRole('button',{name:'OK'}));
 ui.unmount();
 releaseAck();
 await flush();
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_reviews')).toHaveLength(1);
});
it.each(['357-drop','chucky-showdown'].flatMap(game=>['win','loss','tie'].flatMap(outcome=>[true,false].map(opponentFirst=>({game,outcome,opponentFirst})))))('$game $outcome reaches the final comparison and match ending, opponentFirst=$opponentFirst',async({game,outcome,opponentFirst})=>{
 const f=fixture(game,3,true,outcome);
 if(!opponentFirst){const events=mock.state.events;mock.state.events=[];mock.home.lineup[0].terminal=false;mock.home.lineup[0].regularComplete=false;mock.home.lineup[0].playable=false;mock.home.lineup[0].completedRounds.other=2;const waiting=mount('/review?postRound=3');await flush();expect(screen.getByText('Async lobby')).toBeTruthy();waiting.unmount();mock.state.events=events;Object.assign(mock.home.lineup[0],{terminal:true,regularComplete:true,completedRounds:{me:3,other:3}});}
 const ui=mount(opponentFirst?'/review?postRound=3':'/review');await flush();await tick(3000+f.duration+2950);expect(screen.queryByText('Game Complete')).toBeNull();
 expect(ui.container.querySelector('.async-score-comparison')?.textContent).toContain(f.own.toLocaleString());expect(ui.container.querySelector('.async-score-comparison')?.textContent).toContain(f.after.toLocaleString());
 await tick(100);await flush();expect(screen.getByText('Game Complete')).toBeTruthy();expect(screen.queryByLabelText('Final scores')).toBeNull();expect(ui.container.querySelector('.async-score-comparison')).toBeNull();
 await tick(6050);await flush();expect(screen.queryByText('Match lobby')).toBeNull();expect(ui.container.querySelector('.async-finale')).toBeTruthy();
 fireEvent.load(ui.container.querySelector('.async-boxing img')!);await tick(7550);await flush();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_finale_ack')).toHaveLength(1);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack').map(c=>c[1].p_event)).toEqual(['current','final']);
});
it('seeks an interrupted 357 replay without recounting earlier awards or acknowledging early',async()=>{
 const f=fixture('357-drop',2,true);mock.prior=6000;const ui=mount('/review?postRound=2');await flush();
 expect(Number(score(ui.container,true)?.replace(/,/g,''))).toBeGreaterThan(f.before);expect(score(ui.container,false)).toBe(f.own.toLocaleString());
 await tick(3000+f.duration+3000-mock.prior-50);expect(mock.rpc.mock.calls.some(c=>c[0]==='delayed_review_ack')).toBe(false);await tick(100);await flush();expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
});
