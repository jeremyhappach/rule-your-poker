import {authorizeTriCapture,startTriCapture,exportTriCapture,triCaptureState} from '@/lib/triTowers/localCapture';
vi.mock('@/lib/delayed/preparedTransition',()=>({prepareAsyncTransition:vi.fn(async()=>({}))}));
vi.mock('@/lib/delayed/playingPresence',async importOriginal=>({...await importOriginal<typeof import('@/lib/delayed/playingPresence')>(),usePlayingPresence:()=>false}));
// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {DelayedTurn} from './DelayedTurn';
import baseRules from '@/lib/triTowers/rules-v2.json';

const mock=vi.hoisted(()=>({snapshot:null as any,change:null as null|((p:any)=>void),request:vi.fn(),audio:vi.fn(()=>vi.fn())}));
vi.mock('@/lib/delayed/client',async original=>({...await original<typeof import('@/lib/delayed/client')>(),delayedRequest:mock.request,gameName:()=> 'TriTowers'}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:()=>{const channel={on:(_e:any,_f:any,cb:any)=>{mock.change=cb;return channel;},subscribe:()=>channel};return channel;},removeChannel:vi.fn()}}));
vi.mock('@/lib/canonicalShell/FullscreenGameShell',()=>({FullscreenGameShell:({children,navigation}:any)=><main>{navigation}{children}</main>}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{follow:mock.audio,present:vi.fn()}}));
vi.mock('@/components/PlayingCard',()=>({PlayingCard:()=> <span/>}));
globalThis.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}} as any;
const rules={...baseRules,version:'tri-towers/5',holdMs:5000,roundIntroMs:2500,clearCelebrationMs:3000};
const completedAt=10000,deadline=18000;
const board={rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i),removed:Array.from({length:27},(_,i)=>i),waste:1,stockRemaining:6,run:7,highRun:9,score:39200,deadline:68000};
const rawResult={score:45780,scoreBefore:0,stageScore:45780,timeBonus:580,stockBonus:6000,reason:'cleared',completedAt};
const initial=()=>({id:'child',matchId:'match',game:'tri-towers',config:rules,revision:47,segment:1,actor:'me',round:1,board,totals:{me:0,other:0},terminal:false,held:false,expiresAt:new Date(129600000).toISOString(),serverAt:9900,ownResults:[],winner:null,result:null});
const finish=()=>({...initial(),revision:48,segment:2,actor:'other',board:null,serverAt:completedAt,ownResults:[{round:1,score:45780,at:completedAt,result:rawResult,board:{...board,phase:'stage_complete',removed:Array.from({length:28},(_,i)=>i),score:45780,deadline,result:rawResult}}]});
const continuationDone=vi.fn();
function mount(continuation=false){return render(<MemoryRouter initialEntries={['/turn']}><Routes><Route path="/turn" element={<DelayedTurn childId="child" matchId="match" userId="me" autoStart={continuation} onComplete={continuation?continuationDone:undefined}/>}/><Route path="/delayed/match" element={<div>Match destination</div>}/></Routes></MemoryRouter>);}
async function flush(){await act(async()=>{await Promise.resolve();await Promise.resolve();});}
async function receive(value:any){mock.snapshot=value;await act(async()=>{mock.change?.({new:{match_id:'match'}});await Promise.resolve();await Promise.resolve();});}
async function tick(ms:number){await act(async()=>{vi.advanceTimersByTime(ms);});}
beforeEach(()=>{vi.useFakeTimers({toFake:['setInterval','clearInterval','setTimeout','clearTimeout','Date','performance']});vi.clearAllMocks();mock.snapshot=initial();mock.request.mockImplementation(async()=>structuredClone(mock.snapshot));Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});});
afterEach(()=>{cleanup();vi.useRealTimers();});
describe('async TriTowers attempt completion',()=>{
 it('retains the completed board on a failed continuation and retries without another game action',async()=>{
  continuationDone.mockRejectedValueOnce(Error('Offline')).mockResolvedValue(undefined);
  const ui=mount(true);await flush();await receive(finish());await tick(11000);await flush();
  const retained=ui.container.querySelector('.tri-shared-board');expect(retained).toBeTruthy();
  expect(ui.getByText(/Unable to prepare saved results/)).toBeTruthy();
  fireEvent.click(ui.getByRole('button',{name:/Reconnect|Retry/}));await flush();
  expect(continuationDone).toHaveBeenCalledTimes(2);expect(ui.container.querySelector('.tri-shared-board')).toBe(retained);
  expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
 });
 it.each(['intro','ready'])('both qualifiers see a full bonus transition before Start, even if its response arrives in %s',async phase=>{
  mock.snapshot={...initial(),flowVersion:'delayed/sealed/1',round:3,segment:5,board:null,totals:{me:80000,other:80000}};
  mock.request.mockImplementation(async(body:any)=>{
   if(body.intent?.type==='start'){
    const at=9900+performance.now();mock.snapshot={...mock.snapshot,revision:48,serverAt:at,board:{...board,phase,deadline:at+(phase==='intro'?2500:30000)}};
   }
   return structuredClone(mock.snapshot);
  });
  const ui=mount(true);await flush();
  expect(ui.getByText('Your Turn: Round 3')).toBeTruthy();expect(ui.getByText('Bonus Round')).toBeTruthy();
  expect(ui.container.querySelector('.tri-shared-board')).toBeNull();
  await tick(2450);await flush();expect(mock.request.mock.calls.some(([b])=>b.op==='action')).toBe(false);
  await tick(100);await flush();expect(mock.request.mock.calls.filter(([b])=>b.intent?.type==='start')).toHaveLength(0);fireEvent.click(ui.getByRole('button',{name:'OK'}));await flush();expect(mock.request.mock.calls.filter(([b])=>b.intent?.type==='start')).toHaveLength(1);
  expect(ui.container.querySelector('.tri-shared-board')).toBeTruthy();
  expect(ui.queryByText('Your Turn: Round 3')).toBeNull();expect(ui.queryByText('ROUND 3')).toBeNull();
  expect(ui.queryByRole('button',{name:'Play Bonus Round'})).toBeNull();expect(continuationDone).not.toHaveBeenCalled();
 });
 it('does not replay the bonus transition over an already-started board on reconnect',async()=>{
  mock.snapshot={...initial(),flowVersion:'delayed/sealed/1',round:3,segment:5};
  const ui=mount(true);await flush();expect(ui.container.querySelector('.tri-shared-board')).toBeTruthy();
  expect(ui.queryByText('Bonus Round')).toBeNull();expect(mock.request.mock.calls.some(([b])=>b.op==='action')).toBe(false);
 });
 it('pauses the bonus transition in the background and resumes without an early or duplicate Start',async()=>{
  mock.snapshot={...initial(),flowVersion:'delayed/sealed/1',round:3,segment:5,board:null};
  mock.request.mockImplementation(async(body:any)=>{
   if(body.intent?.type==='start')mock.snapshot={...mock.snapshot,revision:48,board};
   return structuredClone(mock.snapshot);
  });
  const ui=mount(true);await flush();await tick(1000);
  await act(async()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  await tick(5000);expect(mock.request.mock.calls.some(([b])=>b.op==='action')).toBe(false);
  await act(async()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});await flush();
  await receive(structuredClone(mock.snapshot));await tick(1400);expect(ui.getByText('Bonus Round')).toBeTruthy();
  expect(mock.request.mock.calls.some(([b])=>b.op==='action')).toBe(false);
  await tick(150);await flush();expect(mock.request.mock.calls.filter(([b])=>b.intent?.type==='start')).toHaveLength(0);fireEvent.click(ui.getByRole('button',{name:'OK'}));await flush();expect(mock.request.mock.calls.filter(([b])=>b.intent?.type==='start')).toHaveLength(1);
  await receive(structuredClone(mock.snapshot));await tick(3000);expect(ui.queryByText('Bonus Round')).toBeNull();
  expect(mock.request.mock.calls.filter(([b])=>b.intent?.type==='start')).toHaveLength(1);
 });
 it('abandons the local transition if another device has already started the bonus',async()=>{
  mock.snapshot={...initial(),flowVersion:'delayed/sealed/1',round:3,segment:5,board:null};
  const ui=mount(true);await flush();await tick(500);
  await receive({...mock.snapshot,revision:48,board});
  expect(ui.queryByText('Bonus Round')).toBeNull();expect(ui.container.querySelector('.tri-shared-board')).toBeTruthy();
  await tick(3000);expect(mock.request.mock.calls.some(([b])=>b.op==='action')).toBe(false);
 });
 it('offers an owned bonus after round two without visiting home, then skips to the result',async()=>{
  mock.snapshot={...initial(),round:2,segment:4};const ui=mount();await flush();
  const value=finish();await receive({...value,round:3,segment:5,actor:'me',optionalBonus:{actor:'me',choice:'pending'},
   ownResults:value.ownResults.map(r=>({...r,round:2}))});
  expect(ui.queryByRole('button',{name:'Skip'})).toBeNull();await tick(11000);
  expect(ui.getByRole('button',{name:'Skip'})).toBeTruthy();expect(ui.queryByText('Match destination')).toBeNull();
  mock.request.mockImplementation(async(body:any)=>{
   if(body.op==='action')mock.snapshot={...mock.snapshot,revision:49,terminal:true,optionalBonus:{actor:'me',choice:'skip'}};
   return structuredClone(mock.snapshot);
  });
  fireEvent.click(ui.getByRole('button',{name:'Skip'}));await flush();
  expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.request.mock.calls.filter(([body])=>body.op==='action')[0][0]).toMatchObject({segment:5,intent:{type:'bonus_skip'}});
 });
 it('keeps the round identity, celebrates and counts the authoritative score before returning',async()=>{
  const ui=mount();await flush();const key=ui.container.querySelector('[data-round-key]')?.getAttribute('data-round-key');
  await receive(finish());
  expect(ui.container.querySelector('[data-round-key]')?.getAttribute('data-round-key')).toBe(key);
  expect(ui.getByLabelText('All three towers cleared')).toBeTruthy();expect(ui.getByLabelText('You score 9200')).toBeTruthy();
  await tick(5850);expect(ui.getByLabelText('You score 41200')).toBeTruthy();
  await tick(1850);expect(ui.getByLabelText('You score 45780')).toBeTruthy();expect(ui.queryByText('Match destination')).toBeNull();
  await tick(3249);expect(ui.queryByText('Match destination')).toBeNull();await tick(101);expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
 });
 it('does not restart the sequence or replay audio for a duplicate result',async()=>{
  const ui=mount();await flush();await receive(finish());await tick(5000);
  await receive(finish());await tick(6000);
  expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.audio.mock.calls.filter(([event]:any)=>event.id.startsWith('tri-clear:'))).toHaveLength(1);
 });
 it('returns directly on fresh reentry into the completed attempt',async()=>{
  mock.snapshot=finish();const ui=mount();await flush();expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.audio.mock.calls.filter(([event]:any)=>event.id.startsWith('tri-clear:'))).toHaveLength(0);
 });
 it('returns after an overdue completion recovered by the mounted route',async()=>{
  const ui=mount();await flush();await receive({...finish(),serverAt:deadline+1});await tick(3000);
  expect(ui.getByText('Match destination')).toBeTruthy();
 });
 it('keeps the completed attempt when a later round arrives',async()=>{
  const ui=mount();await flush();await receive(finish());await tick(5000);
  const next=finish();await receive({...next,revision:52,segment:4,round:2,serverAt:15000,
   ownResults:[...next.ownResults,{...next.ownResults[0],round:2,at:15000,score:99999}]});
  expect(ui.container.querySelector('[data-round-key]')?.getAttribute('data-round-key')).toBe('child:1');
  expect(ui.container.querySelector('[data-stage-result]')?.getAttribute('data-stage-result')).toBe('child:me:1:10000');
  await tick(6000);expect(ui.getByText('Match destination')).toBeTruthy();
 });
 it('presents a terminal child result before returning',async()=>{
  const ui=mount();await flush();await receive({...finish(),terminal:true});
  expect(ui.getByLabelText('All three towers cleared')).toBeTruthy();await tick(11000);expect(ui.getByText('Match destination')).toBeTruthy();
 });
 it('returns immediately for a forfeit without a completed attempt',async()=>{
  const ui=mount();await flush();await receive({...finish(),terminal:true,ownResults:[]});expect(ui.getByText('Match destination')).toBeTruthy();
 });
});


it('Async diagnostic observes pending and authoritative DOM without changing the stock command or board',async()=>{
 sessionStorage.clear();authorizeTriCapture(true);
 let reply!:(value:any)=>void;const ui=mount();await flush();
 act(()=>{startTriCapture();});mock.request.mockImplementationOnce(()=>new Promise(resolve=>{reply=resolve;}));
 const stock=ui.getByLabelText(/Draw stock/);fireEvent.pointerDown(stock);fireEvent.click(stock);await flush();
 const command=mock.request.mock.calls.at(-1)![0];expect(command).toMatchObject({op:'action',game:'tri-towers',revision:47,segment:1,intent:{type:'draw'}});
 expect(ui.getByLabelText(/Draw stock, 6/)).toBeTruthy();expect(ui.getByLabelText('Waste 2 of spades')).toBeTruthy();
 let row=JSON.parse(exportTriCapture()).actions[0];expect(row.requestId).toBe(command.requestId);expect(row.category).toBe('stock-draw');expect(row.marksMs.feedbackDOM).toBeDefined();expect(row.marksMs.accepted).toBeUndefined();
 await act(async()=>reply({...initial(),revision:48,serverAt:10400,board:{...board,waste:2,stockRemaining:5}}));await flush();
 row=JSON.parse(exportTriCapture()).actions[0];expect(row.marksMs.pointer).toBeDefined();expect(row.marksMs.click).toBeDefined();expect(row.marksMs.requestAdmission).toBeDefined();expect(row.marksMs.accepted).toBeDefined();expect(row.marksMs.confirmedDOM).toBeDefined();expect(ui.getByLabelText(/Draw stock, 5/)).toBeTruthy();
 expect(mock.request.mock.calls.filter(([b])=>b.op==='action')).toHaveLength(1);ui.unmount();expect(triCaptureState().status).toBe('game-unmounted');authorizeTriCapture(false);
});

it('records bonus pointer/click through the existing dialog portal without changing its choice',async()=>{
 sessionStorage.clear();authorizeTriCapture(true);mock.snapshot={...initial(),optionalBonus:{actor:'me',choice:'pending'},board:null};
 const ui=mount();await flush();act(()=>{startTriCapture();});
 const choice=ui.getByRole('button',{name:'Play Bonus Round'});fireEvent.pointerDown(choice);fireEvent.click(choice);await flush();
 const row=JSON.parse(exportTriCapture()).actions[0];expect(row.category).toBe('bonus-action');expect(row.marksMs.pointer).toBeDefined();expect(row.marksMs.click).toBeDefined();expect(mock.request.mock.calls.filter(([b])=>b.op==='action').map(([b])=>b.intent)).toEqual([{type:'bonus_play'}]);
 ui.unmount();authorizeTriCapture(false);
});
