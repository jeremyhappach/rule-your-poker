// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,render,renderHook} from '@testing-library/react';
import {TriTowersBoard} from './TriTowersBoard';
import {useTriLiveEntry} from '@/hooks/useTriLiveEntry';
import {triDealProgress,triResultTimeline} from '@/lib/triTowers/roundTimeline';
import rulesV2 from '@/lib/triTowers/rules-v2.json';
import {fastPendingView} from '@/lib/triTowers/fastRules';
import type {TriTowersBoardView} from './TriTowersBoard';
const audio=vi.hoisted(()=>({request:vi.fn(),present:vi.fn(),getSnapshot:()=>({userId:'user',enabled:true}),follow:vi.fn((_event:any)=>vi.fn())}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:audio}));
vi.mock('@/components/PlayingCard',()=>({PlayingCard:({isHidden}:any)=><span data-card-back={isHidden}/> }));
globalThis.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}} as any;
const rules={...rulesV2,version:'tri-towers/3',roundIntroMs:2500};
const base:TriTowersBoardView={rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i<18?null:i),removed:[2,0],waste:3,stockRemaining:17,run:2,deadline:121000,highRun:7};
const props={canAct:true,onIntent:vi.fn(),roundKey:'game:round:player:1',now:1000,userId:'user',scores:[{id:'player',score:1000,active:true}],result:null};
const result={id:'result-1',stage:1,reason:'cleared',scoreBefore:100,score:1000,stageScore:900,timeBonus:20,stockBonus:3000,completedAt:2000,elapsed:600,displayScore:0};
const calls=(prefix:string)=>audio.follow.mock.calls.filter(([e]:any)=>e.id.startsWith(prefix));
beforeEach(()=>{vi.clearAllMocks();Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(window,'matchMedia',{configurable:true,value:vi.fn(()=>({matches:false,addEventListener(){},removeEventListener(){}}))});});
afterEach(cleanup);

describe('shared v3 round presentation in both adapters',()=>{
 it.each(['Async','Arcade','live'])('%s click-start has an empty discard and immediate first card through a delayed handshake',()=>{
  const ready={...base,rules:{...rules,version:'tri-towers/5'},phase:'ready' as const,removed:[],deadline:31000};
  const onIntent=vi.fn(),ui=render(<TriTowersBoard {...props} onIntent={onIntent} view={{...ready,phase:'intro'}}/>);
  expect(ui.container.querySelector('.tri-waste [data-card-back]')).toBeNull();
  ui.rerender(<TriTowersBoard {...props} onIntent={onIntent} view={ready}/>);
  expect(ui.getByLabelText('Empty discard pile')).toBeTruthy();
  const controls=ui.container.querySelector('.tri-deck-row');
  act(()=>ui.getByLabelText('Draw stock, 18 stock cards remaining').click());
  expect(onIntent).toHaveBeenCalledExactlyOnceWith({type:'draw'});
  expect(ui.container.querySelector('.tri-waste [data-card-back=false]')).toBeTruthy();
  ui.rerender(<TriTowersBoard {...props} onIntent={onIntent} now={1600} canAct={false} view={ready}/>);
  expect(ui.container.querySelector('.tri-waste [data-card-back=false]')).toBeTruthy();
  expect(ui.container.querySelector('.tri-deck-row')).toBe(controls);
  expect(ui.queryByRole('progressbar')).toBeNull();
  ui.rerender(<TriTowersBoard {...props} onIntent={onIntent} view={{...ready,phase:'playing',deadline:121600}} now={1600}/>);
  expect(ui.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('120');
  expect(ui.container.querySelector('.tri-deck-row')).toBe(controls);
 });
 it.each(['Async','Arcade','live'])('%s Fast Local waits for acceptance before count-up and sound',()=>{
  const r={...rules,version:'tri-towers/5',clearCelebrationMs:3000};
  const pending=fastPendingView({rules:r,deck:Array.from({length:52},(_,i)=>i),removed:Array.from({length:28},(_,i)=>i),cursor:45,waste:1,run:9,highRun:9,score:87020,scoreBefore:0,phase:'stage_complete',deadline:10000,event:{label:'Finished',points:7420},result:{...result,score:87020,timeBonus:420,stockBonus:7000}},44000);
  const ui=render(<TriTowersBoard {...props} view={{...base,rules:r}}/>);
  ui.rerender(<TriTowersBoard {...props} canAct={false} view={pending}/>);
  expect(ui.container.querySelector('[data-stage-result]')).toBeNull();expect(calls('tri-score:')).toHaveLength(0);
  ui.rerender(<TriTowersBoard {...props} canAct={false} view={{...pending,phase:'stage_complete',deadline:10000}} now={2300} result={{...result,elapsed:300,score:87020,stockBonus:7000,timeBonus:420}}/>);
  expect(calls('tri-score:')).toHaveLength(1);expect(calls('tri-clear:')).toHaveLength(1);
  expect(ui.getByLabelText('All three towers cleared')).toBeTruthy();
 });
 it.each(['arcade','multiplayer'])('%s: v4 gives the celebration three dedicated seconds before the full normal result sequence',mode=>{
  const view={...base,removed:[1,0,2],stockRemaining:7,rules:{...rules,version:'tri-towers/4',clearCelebrationMs:3000}},scores=mode==='arcade'?props.scores:[...props.scores,{id:'other',score:500,active:false}];
  const ui=render(<TriTowersBoard {...props} scores={scores} view={view}/>),end={...view,phase:'stage_complete' as const,deadline:10000};
  const show=(elapsed:number)=>ui.rerender(<TriTowersBoard {...props} scores={scores} view={end} now={2000+elapsed} result={{...result,scoreBefore:40000,score:87020,stageScore:47020,stockBonus:7000,timeBonus:420,elapsed}}/>);
  show(600);expect(ui.container.querySelector('[data-centered=true]')).toBeNull();expect(ui.getByLabelText('All three towers cleared')).toBeTruthy();
  show(2900);expect(ui.getByLabelText('Score 49600')).toBeTruthy();expect(calls('tri-count:')).toHaveLength(0);expect(ui.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('42');
  show(3200);expect(ui.queryByLabelText('All three towers cleared')).toBeNull();expect(ui.container.querySelector('[data-centered=true]')).toBeTruthy();
  show(5350);expect(ui.getByLabelText('Score 79600')).toBeTruthy();expect(ui.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('42');
  show(6600);expect(ui.getByLabelText('Score 86600')).toBeTruthy();expect(ui.getByLabelText('Draw stock, 0 stock cards remaining')).toBeTruthy();
  expect(calls('tri-score:')).toHaveLength(1);
  show(7650);expect(ui.getByLabelText('Score 87020')).toBeTruthy();expect(ui.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');expect(ui.container.querySelector('[data-centered=true]')).toBeTruthy();
  show(7950);expect(ui.container.querySelector('[data-centered=true]')).toBeNull();expect(ui.container.querySelectorAll('[data-tower-award]')).toHaveLength(3);expect(calls('tri-clear:')).toHaveLength(1);
 });
 it('keeps the title visible well past the former 550ms cutoff',()=>{
  const ui=render(<TriTowersBoard {...props} now={1700} view={{...base,phase:'intro',deadline:2500}} roundLabel="BONUS ROUND" turnLabel="YOUR TURN"/>);
  expect(ui.getByText('BONUS ROUND')).toBeTruthy();expect(ui.container.querySelector<HTMLElement>('.tri-deal-title')?.style.opacity).not.toBe('0');expect(ui.container.querySelector('[data-run21-round-intro]')?.getAttribute('data-fading')).toBe('false');
 });
 it('shows each confirmed upcard immediately without a flight or input delay',()=>{
  Object.defineProperty(Element.prototype,'animate',{configurable:true,value:vi.fn()});
  const ui=render(<TriTowersBoard {...props} view={{...base,waste:18}}/>);
  for(const removed of [[19],[19],[19,20]]){
   const waste=removed.at(-1)!;
   ui.rerender(<TriTowersBoard {...props} view={{...base,removed:[...base.removed,...removed],waste}}/>);
   expect(ui.container.querySelector<HTMLElement>('.tri-upcard-flip')?.style.visibility).toBe('visible');
   expect(ui.container.querySelector('.tri-card-flight')).toBeNull();
  }
  expect(ui.getByLabelText('Waste 8 of hearts')).toBeTruthy();expect(calls('tri-swoosh:')).toHaveLength(0);expect(audio.present).toHaveBeenCalledTimes(2);expect(audio.present.mock.calls.every(([event])=>event.id.startsWith('tri-card:'))).toBe(true);
  expect(Element.prototype.animate).not.toHaveBeenCalled();expect(ui.getByRole('button',{name:'Remove 9 of hearts'}).hasAttribute('disabled')).toBe(false);
  delete (Element.prototype as any).animate;vi.restoreAllMocks();
 });
 it.each(['arcade','multiplayer'])('%s: Ready has only text; accepted playing snapshot reveals the full clock',mode=>{
  const ui=render(<TriTowersBoard {...props} scores={mode==='arcade'?props.scores:[...props.scores,{id:'other',score:500,active:false}]} view={{...base,phase:'ready',deadline:31000}}/>);
  expect(ui.getByText('Play a card or draw · 30s')).toBeTruthy();expect(ui.queryByRole('progressbar')).toBeNull();expect(ui.container.querySelector('.tri-dots')).toBeNull();
  // Rejected/stale intent returns Ready: it cannot create a playing presentation.
  ui.rerender(<TriTowersBoard {...props} view={{...base,phase:'ready',deadline:31000}}/>);expect(ui.queryByRole('progressbar')).toBeNull();
  ui.rerender(<TriTowersBoard {...props} view={base}/>);expect(ui.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('120');
 });
 it('deals in board order, then stock and the public upcard; late mount seeks and never hides a Ready card',()=>{
  const ui=render(<TriTowersBoard {...props} now={1300} view={{...base,phase:'intro',deadline:2500,removed:[]}}/>);
  expect(ui.container.querySelector('[data-tri-card="0"]')?.getAttribute('style')).toContain('opacity: 1');
  expect(ui.container.querySelector('[data-tri-card="27"]')?.getAttribute('style')).toContain('opacity: 0');
  expect(ui.container.querySelectorAll('[data-card-back=true]')).toHaveLength(20);
  expect(ui.container.querySelector('.tri-stock')?.getAttribute('style')).toContain('opacity: 0');
  ui.rerender(<TriTowersBoard {...props} now={1950} view={{...base,phase:'intro',deadline:2500}}/>);
  expect(ui.container.querySelector('.tri-stock')?.getAttribute('style')).toContain('opacity: 1');expect(ui.container.querySelector('.tri-waste [data-card-back=true]')).toBeTruthy();
  ui.rerender(<TriTowersBoard {...props} now={2250} view={{...base,phase:'intro',deadline:2500}}/>);expect(ui.container.querySelector('.tri-waste [data-card-back=false]')).toBeTruthy();
  ui.rerender(<TriTowersBoard {...props} now={2600} view={{...base,phase:'ready',deadline:32500}}/>);expect(ui.container.querySelector('[data-tri-card="27"]')?.getAttribute('style')).toContain('opacity: 1');
  expect(triDealProgress(1580,27)).toBe(1);expect(triDealProgress(2200,'upcard')).toBe(1);
 });
 it('admits first and bonus bells after ordinary delivery latency, not mount/reconnect/background restoration',()=>{
  const intro={...base,phase:'intro' as const,deadline:2500};
  const ui=render(<TriTowersBoard {...props} view={intro} now={600} liveEntry/>);
  expect(calls('run21-bell:tri:')).toHaveLength(1);
  ui.rerender(<TriTowersBoard {...props} view={intro} now={800} liveEntry recoveryEpoch={1}/>);expect(calls('run21-bell:tri:')).toHaveLength(1);
  ui.rerender(<TriTowersBoard {...props} view={base} recoveryEpoch={1}/>);
  ui.rerender(<TriTowersBoard {...props} view={{...intro,deadline:9500}} now={7400} roundKey="bonus" recoveryEpoch={1}/>);expect(calls('run21-bell:tri:')).toHaveLength(2);
  act(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  act(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});expect(calls('run21-bell:tri:')).toHaveLength(2);
  ui.unmount();render(<TriTowersBoard {...props} view={intro} now={600}/>);expect(calls('run21-bell:tri:')).toHaveLength(2);
 });
 it.each(['arcade','multiplayer'])('%s: finishes score, sound and timer together after the full fanfare; awards/cards persist',mode=>{
  const scores=mode==='arcade'?props.scores:[...props.scores,{id:'other',score:500,active:false}];
  const ui=render(<TriTowersBoard {...props} scores={scores} view={base}/>),cards=ui.container.querySelectorAll('[data-tri-card]').length;
  const end={...base,phase:'stage_complete' as const,deadline:7000};
  ui.rerender(<TriTowersBoard {...props} scores={scores} view={end} now={2600} result={result}/>);
  expect(ui.getByLabelText('Score 100')).toBeTruthy();expect(calls('tri-clear:')).toHaveLength(1);expect(calls('tri-count:')).toHaveLength(0);
  ui.rerender(<TriTowersBoard {...props} scores={scores} view={end} now={4900} result={{...result,elapsed:2900}}/>);
  expect(ui.getByLabelText('Score 100')).toBeTruthy();expect(calls('tri-count:')).toHaveLength(0);
  const fanfare=calls('tri-clear:')[0]?.[0] as any;expect(fanfare.expiresAt-fanfare.startedAt).toBeCloseTo(3000,6);
  ui.rerender(<TriTowersBoard {...props} scores={scores} view={end} now={5550} result={{...result,elapsed:3550}}/>);
  expect(ui.getByLabelText('Score 550')).toBeTruthy();expect(Number(ui.getByRole('progressbar').getAttribute('aria-valuenow'))).toBe(59.5);expect(ui.container.querySelector('[data-centered=true]')).toBeTruthy();
  const count=calls('tri-count:')[0]?.[0] as any;expect(count.expiresAt-count.startedAt).toBeCloseTo(900,6);
  ui.rerender(<TriTowersBoard {...props} scores={scores} view={end} now={6000} result={{...result,elapsed:4000}}/>);
  expect(ui.getByLabelText('Score 1000')).toBeTruthy();expect(ui.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');expect(ui.container.querySelector('[data-centered=true]')).toBeTruthy();
  expect(ui.queryByLabelText('All three towers cleared')).toBeNull();
  ui.rerender(<TriTowersBoard {...props} scores={scores} view={end} now={6300} result={{...result,elapsed:4300}}/>);expect(ui.container.querySelector('[data-centered=true]')).toBeNull();
  expect(ui.container.querySelectorAll('[data-tri-card]')).toHaveLength(cards);expect(ui.container.querySelectorAll('[data-tower-award]')).toHaveLength(2);
  expect(calls('tri-clear:')).toHaveLength(1);expect(triResultTimeline(5000)).toEqual({progress:1,center:0,crest:0});
 });
 it.each([100,50])('does not count or sound unchanged/reduced totals (%i), but waits for the drain',score=>{
  const ui=render(<TriTowersBoard {...props} view={base}/>);
  ui.rerender(<TriTowersBoard {...props} view={{...base,phase:'stage_complete'}} result={{...result,reason:'take_score',score,elapsed:2600}}/>);
  expect(ui.getByLabelText(`Score ${score}`)).toBeTruthy();expect(calls('tri-count:')).toHaveLength(0);expect(calls('tri-clear:')).toHaveLength(0);expect(ui.container.querySelector('[data-centered=true]')).toBeTruthy();
 });
 it('retires result effects on recovery and settles both values immediately for reduced motion',()=>{
  const ui=render(<TriTowersBoard {...props} view={base}/>),end={...base,phase:'stage_complete' as const};
  ui.rerender(<TriTowersBoard {...props} view={end} result={result}/>);
  ui.rerender(<TriTowersBoard {...props} view={end} result={result} recoveryEpoch={1}/>);expect(ui.container.querySelector('[data-centered=true]')).toBeNull();expect(ui.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  ui.unmount();vi.clearAllMocks();vi.mocked(window.matchMedia).mockReturnValue({matches:true,addEventListener(){},removeEventListener(){}} as any);
  const reduced=render(<TriTowersBoard {...props} view={base}/>);reduced.rerender(<TriTowersBoard {...props} view={end} result={result}/>);
  expect(reduced.getByLabelText('Score 1000')).toBeTruthy();expect(reduced.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');expect(audio.follow).not.toHaveBeenCalled();
 });
 it('classifies first multiplayer mount as recovery and a witnessed dealer transition as live',()=>{
  const hook=renderHook(({dealer,status})=>useTriLiveEntry('session',dealer,'tri-towers',status),{initialProps:{dealer:'old',status:'playing'}});
  expect(hook.result.current).toBe(false);hook.rerender({dealer:'new',status:'playing'});expect(hook.result.current).toBe(true);
 });
});

it('saved replay retains visual score presentation while all historical audio stays silent',()=>{
 const end={...base,phase:'stage_complete' as const,deadline:7000},saved={...result,reason:'take_score',elapsed:2600};
 const live=render(<TriTowersBoard {...props} view={end} result={saved}/>);expect(calls('tri-count:')).toHaveLength(0);live.unmount();
 const review=render(<TriTowersBoard {...props} view={end} result={saved} replay/>);expect(calls('tri-count:')).toHaveLength(0);expect(review.getByLabelText('Score 550')).toBeTruthy();
 act(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});review.rerender(<TriTowersBoard {...props} view={end} result={{...saved,elapsed:2800}} replay/>);expect(calls('tri-count:')).toHaveLength(0);
});

it('opening card sounds follow live deal progress and retire on recovery',()=>{
 const view={...base,phase:'intro' as const,deadline:2500},ui=render(<TriTowersBoard {...props} view={view} now={600} liveEntry/>);
 ui.rerender(<TriTowersBoard {...props} view={view} now={1400} liveEntry/>);
 const cards=()=>audio.present.mock.calls.filter(([e])=>e.id.startsWith('palette:'));
 expect(cards().some(([e])=>e.id.includes(':deal:'))).toBe(true);
 ui.rerender(<TriTowersBoard {...props} view={view} now={2200} liveEntry/>);expect(cards().some(([e])=>e.id.includes('opening-upcard'))).toBe(true);
 const count=cards().length;ui.rerender(<TriTowersBoard {...props} view={view} now={2200} liveEntry/>);expect(cards()).toHaveLength(count);
 ui.rerender(<TriTowersBoard {...props} view={view} now={2300} recoveryEpoch={1}/>);expect(cards()).toHaveLength(count);
 ui.unmount();audio.present.mockClear();const history=render(<TriTowersBoard {...props} view={view} now={600}/>);
 history.rerender(<TriTowersBoard {...props} view={view} now={2200}/>);expect(cards()).toHaveLength(0);
});
