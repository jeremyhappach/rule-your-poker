vi.mock('@/lib/delayed/preparedTransition',async original=>({...await original<typeof import('@/lib/delayed/preparedTransition')>(),prepareAsyncTransition:vi.fn(async()=>({}))}));
vi.mock('@/lib/run21/durableAction',async importOriginal=>({...await importOriginal<typeof import('@/lib/run21/durableAction')>(),run21Journal:(await import('@/lib/run21/durableAction.fixture')).memoryActionJournal()}));
import {run21Journal} from '@/lib/run21/durableAction';
vi.mock('@/hooks/useIsAdmin',()=>({useIsAdmin:()=>({isAdmin:false,loading:false})}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
const presence=vi.hoisted(()=>({publish:vi.fn()}));
vi.mock('@/lib/delayed/playingPresence',async importOriginal=>({...await importOriginal<typeof import('@/lib/delayed/playingPresence')>(),usePlayingPresence:presence.publish}));
// @vitest-environment jsdom
// Actual async shell: these cases reproduced the sibling defects before correction.
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter,Route,Routes,useLocation} from 'react-router-dom';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import type {GameplayOpponent} from '@/lib/canonicalShell/CompactGameplayHeader';
import {RUN21_RULES} from '@/lib/run21/rulesets';
import {DelayedTurn} from './DelayedTurn';
import {ChildResults} from './ResultReview';
import triRules from '@/lib/triTowers/rules-v2.json';
import {WordsTurn} from './WordsTurn';
const mock=vi.hoisted(()=>({snapshot:null as any,change:null as any,request:vi.fn(),rpc:vi.fn(),channel:vi.fn(),remove:vi.fn(),words:vi.fn(),audio:vi.fn(()=>vi.fn())}));
vi.mock('@/lib/delayed/client',async original=>({...await original<typeof import('@/lib/delayed/client')>(),delayedRequest:mock.request,delayedRpc:mock.rpc,gameName:(s:string)=>s,signed:String}));
vi.mock('@/lib/ptownWords/client',()=>({wordsRpc:mock.words}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:(name:string)=>{mock.channel(name);const c={on:(_e:any,_f:any,cb:any)=>{mock.change=cb;return c;},subscribe:(cb:any)=>{cb?.('SUBSCRIBED');return c;}};return c;},removeChannel:mock.remove}}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{follow:mock.audio,request:mock.audio,present:vi.fn(),getSnapshot:()=>({userId:'user',enabled:true})}}));
const quintRules={version:'quintzee/3',durationMs:180000,resultMs:5000,clearBonus:35,upperThreshold:63,upperBonus:35,bonusThreshold:80000,rounds:2,maxRounds:3,introMs:2500,speedMin:100,speedRange:200};
function board(game:string):any{
 if(game==='run21')return {playerId:'me',columns:Array.from({length:5},()=>[{rank:'10',suit:'spades'}]),passesUsed:0,presented:[],current:{rank:'A',suit:'spades'},cardIndex:0,revision:1,startedAt:0,deadline:120000,result:null};
 if(game==='quintzee')return {rules:quintRules,phase:'playing',deadline:180000,dice:[2,2,3,4,5],held:[],rollsRemaining:2,rollSerial:1,scores:{twos:4},potentials:{chance:16},scoreBefore:0,score:0,baseScore:4,result:null};
 return {rules:{version:'boxdrop/1',stageMs:100000,introMs:2500,holdMs:8000},phase:'playing',scales:Array.from({length:4},()=>({stage:1,target:32,limit:6,sum:0,status:'active',boxes:[]})),current:{id:1,value:4,color:'red',recycled:false},queue:[],recycleIndicator:0,recycleStreak:0,completedFirstOrders:0,closures:0,highScore:0,score:0,deadline:110000,result:null,event:{label:'Playing',points:0}};
}
function initial(game:string):any{return {id:'child',matchId:'match',game,config:game==='run21'?RUN21_RULES:board(game).rules,revision:1,segment:1,actor:'me',round:1,board:board(game),totals:{me:0,other:0},terminal:false,held:false,expiresAt:new Date(129600000).toISOString(),serverAt:1000,ownResults:[],winner:null,result:null};}
function finish(game:string,reason:string):any{
 const v=initial(game),b=v.board,result=game==='run21'?{reason,at:2000,aggregate:100,totals:[20,20,20,20,20],aceElevations:[],multiplier:200,speed:100,score:20000}:game==='quintzee'?{reason,categorySubtotal:100,upperSubtotal:50,upperBonus:0,clearBonus:0,rawSubtotal:100,multiplier:100,remainingMs:0,stageScore:10000,scoreBefore:0,score:10000,completedAt:2000}:{reason,score:10000,scoreBefore:0,displayScore:10000,stageScore:10000,firstOrderPoints:5000,closurePoints:2000,partialPoints:0,speedBonus:3000,recyclingBonus:0,bonusEligible:false,completedFirstOrders:4,remainingMs:0,completedAt:2000};
 if(game==='run21'&&['timeout','bust'].includes(reason))result.score=0;
 return {...v,revision:2,segment:2,actor:'other',board:null,serverAt:2000,totals:{me:result.score,other:0},ownResults:[{round:1,score:result.score,at:2000,result,board:{...b,phase:'stage_complete',score:result.score,deadline:game==='quintzee'?7000:10000,result}}]};
}
function words():any{return {identity:{sessionId:'match',dealerGameId:'child',roundId:'round'},revision:1,serverAt:1000,rules:{version:'ptown-words/2',dictionaryId:'enable2k/1',dictionarySha256:'hash',turnMs:129600000},players:[{id:'me',userId:'me',name:'You',seat:1,isBot:false},{id:'other',userId:'other',name:'Other',seat:2,isBot:false}],viewerId:'me',activePlayerId:'me',board:Array(225).fill(null),rack:[{id:1,face:'C',value:3},{id:2,face:'A',value:1}],scores:{me:0,other:0},turn:1,deadline:129600000,canAct:true,paused:false,phase:'playing',bagCount:86,rackCounts:{me:2,other:7},pausedAt:null,finished:false,settlement:null,financial:{balances:{me:0,other:0},resultId:null,batch:null},moves:[],event:{label:'Started',points:0}};}
function wordFinish(){const v=words();return {...v,revision:2,serverAt:2000,turn:2,canAct:false,activePlayerId:'other',scores:{me:4,other:0},moves:[{turn:1,playerId:'me',action:'place',points:4,count:2,words:[{word:'CA',points:4}]}],movePresentation:{version:1,turn:1,playerId:'me',squares:[112,113],startedAt:2000,announceAt:2000,readyAt:5600,flipMs:100,focusMs:0,noticeMs:3600}};}
function Path(){const location=useLocation();return <output data-testid="bonus-path">{location.pathname+location.search}</output>;}
function mount(wordsMode=false,autoStart=false,realMoney=false,opponent?:GameplayOpponent){
 const tree=(headerOpponent?:GameplayOpponent)=><TooltipProvider><ResponsiveGeometryProvider><MemoryRouter initialEntries={['/turn']}><Path/><Routes><Route path="/turn" element={wordsMode?<WordsTurn childId="child" matchId="match" userId="me" realMoney={realMoney}/>:<DelayedTurn childId="child" matchId="match" userId="me" autoStart={autoStart} realMoney={realMoney} headerOpponent={headerOpponent}/>}/><Route path="/delayed/match" element={<h1>Match destination</h1>}/></Routes></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>;
 const ui=render(tree(opponent));
 return {...ui,updateOpponent:(next:GameplayOpponent)=>ui.rerender(tree(next))};
}
async function flush(){await act(async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve();});}
async function receive(v:any){mock.snapshot=v;await act(async()=>{mock.change?.({new:{match_id:'match'}});await Promise.resolve();await Promise.resolve();});}
async function tick(ms:number){await act(async()=>{vi.advanceTimersByTime(ms);});}
beforeEach(()=>{(run21Journal as any).values.clear();vi.useFakeTimers({toFake:['setInterval','clearInterval','setTimeout','clearTimeout','Date','performance']});vi.clearAllMocks();sessionStorage.clear();
 vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}});
 Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}})});
 mock.rpc.mockImplementation(async name=>name==='delayed_reviews'?{events:[],revealedThrough:-1}:null);mock.request.mockImplementation(async()=>structuredClone(mock.snapshot));mock.words.mockImplementation(async()=>structuredClone(mock.snapshot));});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();});
it.each(['quintzee','tri-towers'])('%s continuation retains one transport while a delayed state read completes',async game=>{
 const rules={...triRules,version:'tri-towers/5',roundIntroMs:2500,clearCelebrationMs:3000};
 mock.snapshot={...initial('quintzee'),game,round:3,flowVersion:'delayed/sealed/1'};
 if(game==='tri-towers'){mock.snapshot.config=rules;mock.snapshot.board={rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i<18?null:i%13),removed:[],waste:4,stockRemaining:24,run:0,highRun:0,score:0,deadline:120000,result:null};}
 const home={id:'match',status:'active',policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',players:[{id:'me',name:'Viewer'},{id:'other',name:'Opponent'}],realMoney:false,held:false,lineup:[{id:'child',game,ordinal:1,stake:1,flowVersion:'delayed/sealed/1',segment:1,round:3,regularRounds:2,regularComplete:true,terminal:false,bonusAvailable:false,playable:true,actor:'me',completedRounds:{me:2,other:2},config:mock.snapshot.config}]};
 mock.rpc.mockImplementation(async(name:string)=>name==='delayed_home'?home:{orderedReviews:true,events:[],terminal:false,actor:'me',segment:1,revision:1,started:true,expiresAt:mock.snapshot.expiresAt,held:false,serverAt:1000});
 mock.request.mockImplementation(()=>new Promise(resolve=>setTimeout(()=>resolve(structuredClone(mock.snapshot)),100)));
 const ui=render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter><ChildResults childId="child" matchId="match" userId="me"/></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);
 await flush();await act(async()=>{await vi.advanceTimersByTimeAsync(3100);});
 expect(mock.channel.mock.calls.filter(([name])=>name==='delayed-turn:child')).toHaveLength(1);
 expect(mock.request).toHaveBeenCalledTimes(2);
 expect(ui.container.querySelector(game==='quintzee'?'.quintzee-plane':'.tri-shared-board')).not.toBeNull();
 expect(mock.rpc.mock.calls.some(([name])=>name==='delayed_review_ack')).toBe(false);
 ui.unmount();const calls=mock.request.mock.calls.length;await tick(1000);expect(mock.request).toHaveBeenCalledTimes(calls);expect(mock.remove).toHaveBeenCalledTimes(1);
});
it.each(['quintzee','chucky-showdown'])('%s retains its sealed routing hint for deadline refreshes',async game=>{
 mock.snapshot={...initial('quintzee'),game,board:null,flowVersion:'delayed/sealed/1'};mount();await flush();
 await receive(mock.snapshot);
 expect(mock.request).toHaveBeenLastCalledWith({op:'state',childId:'child',flowVersion:'delayed/sealed/1',game});
});
for(const game of ['ptown-words','quintzee','boxdrop'])for(const realMoney of [false,true])it(`${game} labels the authoritative ${realMoney?'real':'play'} money mode`,async()=>{
 mock.snapshot=game==='ptown-words'?words():initial(game);mount(game==='ptown-words',false,realMoney);await flush();
 expect(screen.getByText(`${realMoney?'Real money':'Play money'} · 72-hour turns`)).toBeTruthy();
 expect(screen.queryByText(`${realMoney?'Play money':'Real money'} · 72-hour turns`)).toBeNull();
 expect(screen.queryByLabelText('Real money')!==null).toBe(realMoney);
});
it.each(['run21','quintzee'])('%s opens the existing rules sheet from the question mark',async game=>{
 mock.snapshot=initial(game);
 mount();
 await flush();
 const rules=screen.getByRole('button',{name:'Rules'});
 expect(rules.querySelector('svg.lucide-circle-help[aria-hidden="true"]')).toBeTruthy();
 fireEvent.click(rules);
 expect(screen.getByRole('dialog',{name:/session & rules/i})).toBeTruthy();
 expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
});
it('Quintzee presence waits for explicit Start and the actual playing phase',async()=>{
 mock.snapshot={...initial('quintzee'),board:null};mount(false,true);await flush();
 expect(presence.publish.mock.lastCall?.[0]).toBeNull();
 expect(mock.request.mock.calls.every(([b])=>b.op==='state')).toBe(true);
 const intro={...initial('quintzee'),revision:2,board:{...board('quintzee'),phase:'intro',deadline:3500}};
 await receive(intro);expect(presence.publish.mock.lastCall?.[0]).toBeNull();
 await receive({...initial('quintzee'),revision:3,serverAt:3500});
 expect(presence.publish.mock.lastCall?.[0]).toBe('delayed-playing:match:child:me:129600000');
 await receive({...finish('quintzee','timeout'),revision:4});expect(presence.publish.mock.lastCall?.[0]).toBeNull();
});
it('Run21 presence begins at startedAt before any placement, then stops at handoff',async()=>{
 mock.snapshot={...initial('run21'),board:{...board('run21'),startedAt:3500}};mount();await flush();
 expect(presence.publish.mock.lastCall?.[0]).toBeNull();await tick(2500);
 expect(presence.publish.mock.lastCall?.[0]).toBe('delayed-playing:match:child:me:129600000');
 expect(mock.request.mock.calls.every(([b])=>b.op==='state')).toBe(true);
 await receive(finish('run21','collect'));expect(presence.publish.mock.lastCall?.[0]).toBeNull();
});
it('Words presence is active before submission and stops when authority hands off',async()=>{
 mock.snapshot=words();mount(true);await flush();expect(presence.publish.mock.lastCall?.[0]).toBe('delayed-playing:match:child:me:129600000');
 expect(mock.words.mock.calls.every(([name])=>['delayed_words_inspect','delayed_words_snapshot'].includes(name))).toBe(true);
 await receive(wordFinish());expect(presence.publish.mock.lastCall?.[0]).toBeNull();
});
it.each(['run21','quintzee','boxdrop'])('%s simultaneous submission enters the post-round decision when round 3 is playable',async game=>{
 mock.snapshot={...initial(game),flowVersion:'delayed/sealed/1',round:2};mount(false,true);await flush();
 const ended=finish(game,'timeout');
 await receive({...ended,flowVersion:'delayed/sealed/1',actor:'me',round:3,ownResults:ended.ownResults.map((r:any)=>({...r,round:2}))});
 await tick(20000);
 expect(screen.getByTestId('bonus-path').textContent).toBe('/delayed/match?review=child&postRound=2');
 expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
});
it.each([false,true])('simultaneous terminal submission enters the post-round decision (bonus=%s)',async bonusAvailable=>{
 mock.snapshot={...initial('run21'),flowVersion:'delayed/sealed/1'};mount();await flush();
 await receive({...finish('run21','timeout'),flowVersion:'delayed/sealed/1',terminal:true,bonusAvailable});await tick(20000);
 expect(screen.getByTestId('bonus-path').textContent).toBe('/delayed/match?review=child&postRound=1');
});
describe('actual async shell sibling audit',()=>{
 for(const [game,reasons] of [['run21',['collect','exhausted','bust','timeout']],['quintzee',['all_categories','no_matches','timeout']],['boxdrop',['full_clear','take_score','timeout']]] as const){
  for(const reason of reasons)it(`${game} ${reason}: presents the saved result then returns`,async()=>{
   mock.snapshot=initial(game);const ui=mount();await flush();expect(ui.container.querySelector('[data-fullscreen-game-shell]')).toBeTruthy();
   await receive(finish(game,reason));await tick(20000);
   expect(ui.getByText('Match destination')).toBeTruthy();
   expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
  });
  it(`${game}: late terminal result returns without sending actions`,async()=>{
   mock.snapshot=initial(game);const ui=mount();await flush();const v={...finish(game,reasons[0]),terminal:true,serverAt:20000};
   await receive(v);await tick(2999);expect(ui.queryByText('Match destination')).toBeNull();await tick(101);expect(ui.getByText('Match destination')).toBeTruthy();
   expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
  });
  it(`${game}: fresh completed reentry and forfeit without attempt return`,async()=>{
   mock.snapshot=finish(game,reasons[0]);let ui=mount();await flush();expect(ui.getByText('Match destination')).toBeTruthy();ui.unmount();
   mock.snapshot=initial(game);ui=mount();await flush();await receive({...finish(game,reasons[0]),terminal:true,ownResults:[]});expect(ui.getByText('Match destination')).toBeTruthy();
   expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
  });
  it(`${game}: old duplicate does not restart the result window`,async()=>{
   mock.snapshot=initial(game);const ui=mount();await flush();await receive(finish(game,reasons[0]));await tick(4000);
   await receive(finish(game,reasons[0]));await tick((game==='boxdrop'?4000:1000)+3000);expect(ui.getByText('Match destination')).toBeTruthy();
  });
  it(`${game}: retains this attempt through later rounds and terminal child completion`,async()=>{
   mock.snapshot=initial(game);const ui=mount();await flush();const v=finish(game,reasons[0]);await receive(v);
   await receive({...v,terminal:true,revision:4,segment:4,round:2,ownResults:[...v.ownResults,{...v.ownResults[0],round:2,score:99999,at:3000}]});
   expect(ui.queryByText('Match destination')).toBeNull();await tick(20000);expect(ui.getByText('Match destination')).toBeTruthy();
  });
  it(`${game}: lost accepted reply retries the same request before returning`,async()=>{
   mock.snapshot=initial(game);const ui=mount();await flush();let attempts=0;
   mock.request.mockImplementation(async(body:any)=>{if(body.op==='action'){mock.snapshot=finish(game,reasons[0]);if(++attempts===1)throw Error('Reply lost');}return structuredClone(mock.snapshot);});
   const name=game==='run21'?/Give Up/:game==='quintzee'?'Any: unfilled':'Take Score';
   fireEvent.click(ui.getByRole('button',{name}));await flush();fireEvent.click(ui.getByRole('button',{name:'Reconnect'}));await flush();await tick(20000);
   expect(ui.getByText('Match destination')).toBeTruthy();const calls=mock.request.mock.calls.filter(([body])=>body.op==='action');expect(calls).toHaveLength(2);expect(calls[1][0]).toEqual(calls[0][0]);
  });
 }
 for(const aggregate of [104,105])it(`Run21 ${aggregate}: shared medal, score count-up and return`,async()=>{
  mock.snapshot=initial('run21');const ui=mount();await flush();const v=finish('run21','collect');v.ownResults[0].board.result.aggregate=aggregate;
  await receive(v);expect(ui.getByText(aggregate===105?'PERFECT 105!':'INCREDIBLE 104!')).toBeTruthy();
  await receive(v);await tick(aggregate===105?3800:3000);expect(ui.queryByText(aggregate===105?'PERFECT 105!':'INCREDIBLE 104!')).toBeNull();
  await tick(2500);expect(ui.container.querySelector('.compact-gameplay-own strong')?.textContent).toBe('10,000');await tick(2500);expect(ui.queryByText('Match destination')).toBeNull();await tick(3000);expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.audio.mock.calls.filter(([event]:any)=>event.id.startsWith('run21-fanfare:'))).toHaveLength(1);
 });
 for(const game of ['quintzee','boxdrop'])it(`${game}: canonical count-up starts from the prior total`,async()=>{
  mock.snapshot=initial(game);const ui=mount();await flush();await receive(finish(game,game==='quintzee'?'timeout':'take_score'));
  expect(ui.getByLabelText('You score 0')).toBeTruthy();await tick(2600);
  expect(ui.getByLabelText('You score 5000')).toBeTruthy();
  expect(ui.queryByText('Saving…')).toBeNull();expect(ui.queryByText('Placing…')).toBeNull();
 });
 it('Words: own word receipt counts then returns through actual async shell',async()=>{
  mock.snapshot=words();const ui=mount(true);await flush();await tick(3100);await flush();expect(ui.container.querySelector('[data-fullscreen-game-shell]')).toBeTruthy();
  await receive(wordFinish());expect(ui.queryByText('Match destination')).toBeNull();await tick(7000);expect(ui.queryByText('Match destination')).toBeNull();await tick(3000);expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.words.mock.calls.every(([name])=>['delayed_words_inspect','delayed_words_snapshot'].includes(name))).toBe(true);
 });
 it('Words: duplicate and late receipt return without an action replay',async()=>{
  mock.snapshot=words();const ui=mount(true);await flush();await tick(3100);await flush();await receive(wordFinish());await receive({...wordFinish(),serverAt:20000});await tick(100);expect(ui.queryByText('Match destination')).toBeNull();await tick(3000);
  expect(ui.getByText('Match destination')).toBeTruthy();expect(mock.words.mock.calls.every(([name])=>['delayed_words_inspect','delayed_words_snapshot'].includes(name))).toBe(true);
 });
 it('Words: fresh terminal and timeout-forfeit reentry returns',async()=>{
  mock.snapshot={...wordFinish(),finished:true,phase:'complete',outcome:{reason:'timeout_forfeit',winner:'other',delta:-5}};
  const ui=mount(true);await flush();await tick(3100);await flush();expect(ui.getByText('Match destination')).toBeTruthy();expect(mock.words.mock.calls.every(([name])=>['delayed_words_inspect','delayed_words_snapshot'].includes(name))).toBe(true);
 });
 it('Words: submitted winning word retains its count-up before final child return',async()=>{
  mock.snapshot=words();const ui=mount(true);await flush();await tick(3100);await flush();
  fireEvent.click(ui.container.querySelector('[data-square="112"]')!);fireEvent.click(ui.container.querySelector('[data-square="112"]')!);
  mock.words.mockImplementation(async(name:string)=>{if(name==='delayed_words_action')mock.snapshot={...wordFinish(),phase:'complete',finished:true,outcome:{reason:'completed',winner:'me',delta:5}};return structuredClone(mock.snapshot);});
  fireEvent.click(ui.getByRole('button',{name:'C, 3 points'}));fireEvent.click(ui.container.querySelector('[data-square="112"]')!);
  fireEvent.click(ui.getByRole('button',{name:'A, 1 points'}));fireEvent.click(ui.container.querySelector('[data-square="113"]')!);
  fireEvent.click(ui.getByRole('button',{name:'Submit Word'}));await flush();expect(ui.queryByText('Match destination')).toBeNull();await tick(7000);expect(ui.queryByText('Match destination')).toBeNull();await tick(3000);expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.words.mock.calls.filter(([name])=>name==='delayed_words_action')).toHaveLength(1);
 });
 it('Words: pass returns after the accepted action',async()=>{
  mock.snapshot=words();const ui=mount(true);await flush();await tick(3100);await flush();
  mock.words.mockImplementation(async(name:string)=>{if(name==='delayed_words_action')mock.snapshot={...words(),revision:2,turn:2,canAct:false,activePlayerId:'other'};return structuredClone(mock.snapshot);});
  fireEvent.click(ui.getByRole('button',{name:/^Pass$/}));fireEvent.click(ui.getByRole('button',{name:'Pass turn'}));await flush();expect(ui.getByText('Match destination')).toBeTruthy();
  expect(mock.words.mock.calls.filter(([name])=>name==='delayed_words_action')).toHaveLength(1);
 });
});

it('accepts a second-device ACK at the same gameplay revision but rejects a gameplay conflict',async()=>{
 mock.snapshot={...initial('run21'),reviewRevision:0,pendingResults:{me:0,other:1}};const ui=mount();await flush();
 await receive({...mock.snapshot,reviewRevision:1,pendingResults:{me:0,other:0},totals:{me:0,other:125}});expect(ui.queryByRole('alert')).toBeNull();
 await receive({...mock.snapshot,board:{...mock.snapshot.board,cardIndex:9}});expect(ui.getByRole('alert').textContent).toContain('Conflicting turn snapshot');
});
it('persists and replays the exact unconfirmed Start after reload',async()=>{
 const ready={...initial('run21'),board:null};let lost=true;mock.snapshot=ready;mock.request.mockImplementation(async(body:any)=>{if(body.op==='action'){if(lost)throw Error('lost response');return {...initial('run21'),revision:2};}return structuredClone(ready);});
 const first=mount();await flush();fireEvent.click(first.getByRole('button',{name:'Begin round 1'}));await flush();const sent=mock.request.mock.calls.find(([c])=>c.op==='action')![0];expect(JSON.parse(sessionStorage.getItem('ptown:async-turn:request:me:child')!)).toEqual(sent);
 first.unmount();lost=false;const second=mount();await flush();expect(mock.request.mock.calls.filter(([c])=>c.op==='action').at(-1)![0]).toEqual(sent);expect(second.container.querySelector('[data-fullscreen-board-slot]')).toBeTruthy();expect(sessionStorage.getItem('ptown:async-turn:request:me:child')).toBeNull();
});

it('Quintzee waits on the existing Start button, submits once and rumbles the first roll',async()=>{
 const started=initial('quintzee');mock.snapshot={...started,board:null};let resolveStart:((v:any)=>void)|undefined;
 mock.request.mockImplementation(async(body:any)=>body.op==='action'?new Promise(resolve=>{resolveStart=resolve;}):structuredClone(mock.snapshot));
 const ui=mount(false,true);await flush();await tick(3000);
 expect(ui.queryAllByRole('button',{name:/Die \d:/})).toHaveLength(0);expect(mock.request.mock.calls.filter(([c])=>c.op==='action')).toHaveLength(0);
 const button=ui.getByRole('button',{name:'Start'});fireEvent.click(button);fireEvent.click(button);await flush();
 expect(mock.request.mock.calls.filter(([c])=>c.op==='action')).toHaveLength(1);expect(ui.queryByText(/saving/i)).toBeNull();
 await act(async()=>resolveStart?.({...started,revision:2}));await flush();
 expect(ui.getAllByRole('button',{name:/Die \d: rolling/})).toHaveLength(5);expect(ui.getByLabelText('Opponent: no revealed score')).toBeTruthy();
 await tick(3000);expect(ui.getAllByRole('button',{name:/Die \d: [1-6]/})).toHaveLength(5);
});

it('Quintzee Run It Back opens a fresh first round even with Start saved for the previous match',async()=>{
 const previous='ptown:async-turn:request:me:child';
 const saved=JSON.stringify({op:'action',game:'quintzee',childId:'child',requestId:crypto.randomUUID(),revision:2,segment:5,intent:{type:'start',items:[]}});
 sessionStorage.setItem(previous,saved);
 mock.snapshot={...initial('quintzee'),id:'new-child',matchId:'rematch',flowVersion:'delayed/sealed/1',board:null};
 mock.request.mockImplementation(async body=>{
  if(body.intent?.type==='start')mock.snapshot={...mock.snapshot,revision:2,board:board('quintzee')};
  return structuredClone(mock.snapshot);
 });
 render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter><DelayedTurn childId="new-child" matchId="rematch" userId="me" expectedRound={1} autoStart entryConfirmed/></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);
 await flush();await tick(3000);
 expect(mock.request.mock.calls.every(([body])=>body.op==='state'&&body.childId==='new-child')).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Start'}));await flush();
 expect(mock.request.mock.calls.filter(([body])=>body.op==='action')).toMatchObject([[{childId:'new-child',segment:1,revision:1,intent:{type:'start'}}]]);
 expect(sessionStorage.getItem(previous)).toBe(saved);
 sessionStorage.removeItem(previous);
});

it('resumed Quintzee keeps its dice and deadline without another Start or rumble',async()=>{
 mock.snapshot=initial('quintzee');const ui=mount(false,true);await flush();
 expect(ui.queryByRole('button',{name:'Start'})).toBeNull();expect(ui.queryAllByRole('button',{name:/rolling/})).toHaveLength(0);
 expect(mock.request.mock.calls.every(([c])=>c.op==='state')).toBe(true);expect(mock.snapshot.board.deadline).toBe(180000);
});

it('Quintzee accepts the next first roll while the posted score is still counting',async()=>{
 const initialTurn=initial('quintzee');
 mock.snapshot=initialTurn;
 const ui=mount(false,true);await flush();
 const posted={...initialTurn,revision:2,board:{...initialTurn.board,scores:{twos:4,chance:16},
  baseScore:20,dice:[],rollsRemaining:3,potentials:{}}};
 await receive(posted);
 expect(ui.container.querySelector('[data-base-score]')?.textContent).toBe('4');
 const nextRoll=ui.getByRole('button',{name:'Roll (3 remaining)'});
 expect((nextRoll as HTMLButtonElement).disabled).toBe(false);
 let finishRoll:(value:unknown)=>void=()=>{};
 mock.request.mockImplementation((command:any)=>command.op==='action'?new Promise(resolve=>{finishRoll=resolve;}):Promise.resolve(posted));
 fireEvent.click(nextRoll);fireEvent.click(nextRoll);await flush();
 const actions=mock.request.mock.calls.filter(([command])=>command.op==='action');
 expect(actions).toHaveLength(1);
 expect(actions[0][0]).toMatchObject({revision:2,segment:1,intent:{type:'roll',items:[]}});
 await act(async()=>finishRoll({...posted,revision:3,board:{...posted.board,dice:[1,2,3,4,6],rollsRemaining:2,rollSerial:2}}));
 expect(ui.getAllByRole('button',{name:/Die \d: rolling/})).toHaveLength(5);
 await tick(3000);
 expect(ui.container.querySelector('[data-base-score]')?.textContent).toBe('20');
});

it.each(['run21','quintzee','boxdrop'])('%s retains both players and only the disclosed opponent total',async game=>{
 const shared=game!=='boxdrop';
 mock.snapshot={...initial(game),totals:{me:0,other:shared?0:125},pendingResults:{other:1}};
 const ui=mount(false,false,false,shared?{name:'Opponent',total:125,sealed:true}:undefined);await flush();
 expect(ui.getByLabelText('Opponent score 125')).toBeTruthy();await receive({...mock.snapshot,reviewRevision:1,pendingResults:{other:0},totals:{me:0,other:250}});
 if(shared){
  expect(ui.getByLabelText('Opponent score 125')).toBeTruthy();
  expect(ui.getByText('Result Sealed',{exact:true})).toBeTruthy();
  ui.updateOpponent({name:'Opponent',total:250});
 }
 expect(ui.getByLabelText('Opponent score 250')).toBeTruthy();
});

for(const game of ['run21','boxdrop'])it(game+': slow state and Start retain the same handoff without an intermediate screen',async()=>{
 let stateReply!:(v:any)=>void,startReply!:(v:any)=>void;
 const state=new Promise(r=>stateReply=r),started=new Promise(r=>startReply=r);
 mock.request.mockImplementation((body:any)=>body.op==='state'?state:started);
 const ui=mount(false,true);await flush();expect(ui.getByText('Your turn!')).toBeTruthy();
 expect(ui.queryByText(/Preparing|Begin round|Availability deadline/)).toBeNull();
 await act(async()=>stateReply({...initial(game),board:null}));await flush();
 expect(ui.getByText('Your turn!')).toBeTruthy();await tick(10000);expect(mock.request.mock.calls.filter(([b])=>b.op==='action')).toHaveLength(0);fireEvent.click(ui.getByRole('button',{name:'OK'}));await flush();expect(mock.request.mock.calls.filter(([b])=>b.op==='action')).toHaveLength(1);
 await tick(1000);expect(ui.queryByText(/Preparing|Begin round|Availability deadline/)).toBeNull();
 await act(async()=>startReply({...initial(game),revision:2}));await flush();expect(ui.queryByText('Your turn!')).toBeNull();
 expect(mock.request.mock.calls.filter(([b])=>b.op==='action')).toHaveLength(1);
});

function pendingBonus(game:string){
 const v=finish(game,'timeout');
 return {...v,round:3,segment:5,actor:'me',optionalBonus:{actor:'me',choice:'pending'},totals:{me:90000,other:70000},
  ownResults:v.ownResults.map((r:any)=>({...r,round:2}))};
}
it.each(['required','lobby','optional'])('Quintzee %s bonus waits for the board Start before rolling once',async entry=>{
 const optional=entry==='optional';
 const pending=pendingBonus('quintzee');
 mock.snapshot={...pending,flowVersion:'delayed/sealed/1',terminal:optional,bonusAvailable:optional,
  optionalBonus:optional?pending.optionalBonus:undefined,totals:{me:90000,other:optional?70000:85000}};
 const home={id:'match',status:'active',policyVersion:'delayed/sealed/1',players:[{id:'me',name:'Viewer'},{id:'other',name:'Opponent'}],
  lineup:[{id:'child',game:'quintzee',round:3,segment:5,regularRounds:2,regularComplete:true,completedRounds:{me:2,other:2},
   playable:true,actor:'me',terminal:optional,bonusAvailable:optional,config:quintRules}]};
 mock.rpc.mockImplementation(async name=>name==='delayed_home'?home:{orderedReviews:true,events:[],terminal:optional,
  bonusAvailable:optional,actor:'me',segment:5,revision:2,started:false,expiresAt:pending.expiresAt,held:false,serverAt:2000});
 mock.request.mockImplementation(async body=>{
  if(body.intent?.type==='bonus_play')mock.snapshot={...mock.snapshot,revision:3,optionalBonus:{actor:'me',choice:'play'}};
  if(body.intent?.type==='start')mock.snapshot={...mock.snapshot,revision:mock.snapshot.revision+1,board:board('quintzee')};
  return structuredClone(mock.snapshot);
 });
 const route=entry==='lobby'?{pathname:'/review',state:{asyncBonusEntry:{childId:'child',round:3,segment:5}}}:'/review?postRound=2';
 render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter initialEntries={[route]}><ChildResults childId="child" matchId="match" userId="me"/></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);
 await flush();
 if(entry!=='lobby')fireEvent.click(screen.getByRole('button',{name:'Play Bonus Round'}));
 await flush();await tick(3000);await receive(mock.snapshot);await flush();
 const actions=()=>mock.request.mock.calls.filter(([body])=>body.op==='action').map(([body])=>body.intent.type);
 const choices=optional?['bonus_play']:[];
 expect(actions()).toEqual(choices);
 expect(screen.queryAllByRole('button',{name:/Die \d:/})).toHaveLength(0);
 const start=screen.getByRole('button',{name:'Start'});
 fireEvent.click(start);fireEvent.click(start);await flush();
 expect(actions()).toEqual([...choices,'start']);
 expect(screen.getAllByRole('button',{name:/Die \d: rolling/})).toHaveLength(5);
 await tick(3000);
 expect(screen.getAllByRole('button',{name:/Die \d: [1-6]/})).toHaveLength(5);
 expect(actions()).toEqual([...choices,'start']);
});
it.each(['tri-towers','quintzee','boxdrop'])('%s skip keeps the decision until Game Complete, with no fourth round or extra Start',async game=>{
 mock.snapshot={...pendingBonus(game),flowVersion:'delayed/sealed/1',terminal:true,bonusAvailable:true};
 const home={id:'match',status:'active',policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',
  players:[{id:'me',name:'Viewer'},{id:'other',name:'Opponent'}],realMoney:true,held:false,lineup:[
   {id:'child',game,stake:5,flowVersion:'delayed/sealed/1',round:3,regularRounds:2,regularComplete:true,terminal:true,
    playable:true,bonusAvailable:true,completedRounds:{me:2,other:2},config:mock.snapshot.config}]};
 const reviews={orderedReviews:true,events:[{id:'final',kind:'child',receipt:{winner:'me'},seen:false}],
  terminal:true,bonusAvailable:true,actor:'me',segment:5,revision:2,started:false,expiresAt:mock.snapshot.expiresAt,held:false,serverAt:1000};
 let release!:()=>void;
 const loading=new Promise<void>(resolve=>{release=resolve;});
 mock.rpc.mockImplementation(async name=>{
  if(!mock.snapshot.bonusAvailable)await loading;
  return name==='delayed_home'?structuredClone(home):structuredClone(reviews);
 });
 mock.request.mockImplementation(async body=>{
  if(body.intent?.type==='bonus_skip'){
   mock.snapshot={...mock.snapshot,revision:3,segment:6,round:4,actor:null,optionalBonus:undefined,bonusAvailable:false};
   Object.assign(home.lineup[0],{round:4,playable:false,bonusAvailable:false});
   reviews.bonusAvailable=false;
  }
  return structuredClone(mock.snapshot);
 });
 render(<TooltipProvider><ResponsiveGeometryProvider><MemoryRouter><ChildResults childId="child" matchId="match" userId="me"/></MemoryRouter></ResponsiveGeometryProvider></TooltipProvider>);
 await flush();
 fireEvent.click(screen.getByRole('button',{name:'Skip'}));await flush();await tick(500);
 expect(document.body.textContent).not.toMatch(/Round 4|Begin round|Turn complete/);
 expect((screen.getByRole('button',{name:'Skip'}) as HTMLButtonElement).disabled).toBe(true);
 release();await flush();
 expect(screen.getByText('Game Complete')).toBeTruthy();
 expect(mock.request.mock.calls.filter(([body])=>body.op==='action').map(([body])=>body.intent.type)).toEqual(['bonus_skip']);
 expect(mock.rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(0);
});
for(const game of ['quintzee','boxdrop'])describe(game+' immediate bonus handoff',()=>{
 it.each(['skip','play'])('opponent round two first: holds our score, offers choice here, then %s',async choice=>{
  mock.snapshot={...initial(game),round:2,segment:4};mount(false,true,true);await flush();
  await receive(pendingBonus(game));expect(screen.queryByRole('button',{name:'Skip'})).toBeNull();
  await tick(20000);expect(screen.getByRole('button',{name:'Skip'})).toBeTruthy();
  expect(screen.getByTestId('bonus-path').textContent).toBe('/turn');
  expect(mock.request.mock.calls.every(([body])=>body.op==='state')).toBe(true);
  mock.request.mockImplementation(async(body:any)=>{
   if(body.op==='action'&&body.intent.type==='bonus_'+choice)mock.snapshot={...mock.snapshot,revision:3,
    optionalBonus:{actor:'me',choice},terminal:choice==='skip',winner:choice==='skip'?'me':null,
    board:choice==='play'?board(game):null};
   return structuredClone(mock.snapshot);
  });
  fireEvent.click(screen.getByRole('button',{name:choice==='skip'?'Skip':'Play Bonus Round'}));await flush();
  const sent=mock.request.mock.calls.filter(([body])=>body.op==='action');
  expect(sent).toHaveLength(1);expect(sent[0][0]).toMatchObject({segment:5,revision:2,intent:{type:'bonus_'+choice}});
  expect(screen.queryByRole('button',{name:'Skip'})).toBeNull();
  expect(screen.getByTestId('bonus-path').textContent).toBe(choice==='skip'?'/delayed/match?review=child&finished=1':'/turn');
 });
 it('keeps opponent-owned bonus and unfinished opponent round two on the ordinary home path',async()=>{
  mock.snapshot={...initial(game),round:2,segment:4};mount(false,true,true);await flush();
  await receive({...pendingBonus(game),actor:'other',optionalBonus:{actor:'other',choice:'pending'}});
  await tick(20000);expect(screen.queryByRole('button',{name:'Skip'})).toBeNull();
  expect(screen.getByTestId('bonus-path').textContent).toBe('/delayed/match');
 });
 it('reconnects into the pending choice and retries a lost Skip with the same command',async()=>{
  mock.snapshot=pendingBonus(game);mount(false,true,true);await flush();
  expect(screen.getByRole('button',{name:'Skip'})).toBeTruthy();let sends=0;
  mock.request.mockImplementation(async(body:any)=>{
   if(body.op==='action'){mock.snapshot={...mock.snapshot,revision:3,terminal:true,winner:'me',optionalBonus:{actor:'me',choice:'skip'}};
    if(++sends===1)throw Error('Reply lost');}
   return structuredClone(mock.snapshot);
  });
  fireEvent.click(screen.getByRole('button',{name:'Skip'}));await flush();
  expect(screen.getByRole('alert').textContent).toContain('Reply lost');
  expect(screen.getByTestId('bonus-path').textContent).toBe('/turn');
  fireEvent.click(screen.getByRole('button',{name:'Reconnect'}));await flush();
  const sent=mock.request.mock.calls.filter(([body])=>body.op==='action');
  expect(sent).toHaveLength(2);expect(sent[1][0]).toEqual(sent[0][0]);
  expect(screen.getByTestId('bonus-path').textContent).toBe('/delayed/match?review=child&finished=1');
 });
});

it('Words presence uses availability rather than the five-minute play clock',async()=>{
 mock.snapshot={...words(),availabilityDeadline:259200000,deadline:301000,playDeadline:301000};mount(true);await flush();
 expect(presence.publish.mock.lastCall?.[0]).toBe('delayed-playing:match:child:me:259200000');
});
it('automatically reconciles a lost Quintzee roll without remounting or changing its command',async()=>{
 mock.snapshot=initial('quintzee');mount();await flush();
 const accepted={...mock.snapshot,revision:2,board:{...mock.snapshot.board,rollSerial:2,rollsRemaining:1,dice:[1,3,4,5,6]}};
 mock.request.mockRejectedValueOnce(new Error('lost response')).mockResolvedValue(accepted);
 fireEvent.click(screen.getByRole('button',{name:/REROLL DICE/}));await flush();
 const command=mock.request.mock.calls.filter(([b])=>b.op==='action')[0][0];
 await tick(1000);await flush();
 const actions=mock.request.mock.calls.filter(([b])=>b.op==='action');expect(actions).toHaveLength(2);expect(actions[1][0]).toEqual(command);
 expect(sessionStorage.getItem('ptown:async-turn:request:me:child')).toBeNull();expect(screen.queryByRole('alert')).toBeNull();expect(mock.channel).toHaveBeenCalledTimes(1);
});
it('a concurrent state read cannot swallow a newly queued action',async()=>{
 mock.snapshot=initial('quintzee');mount();await flush();
 let finishRead!:(v:any)=>void;mock.request.mockImplementationOnce(()=>new Promise(r=>finishRead=r));
 await receive(mock.snapshot);const next={...mock.snapshot,revision:2,board:{...mock.snapshot.board,rollSerial:2,rollsRemaining:1}};mock.request.mockResolvedValue(next);
 fireEvent.click(screen.getByRole('button',{name:/REROLL DICE/}));await flush();
 expect(mock.request.mock.calls.filter(([b])=>b.op==='action')).toHaveLength(1);
 await act(async()=>finishRead(mock.snapshot));await flush();
 expect(mock.request.mock.calls.filter(([b])=>b.op==='action')).toHaveLength(1);expect(sessionStorage.getItem('ptown:async-turn:request:me:child')).toBeNull();
});
