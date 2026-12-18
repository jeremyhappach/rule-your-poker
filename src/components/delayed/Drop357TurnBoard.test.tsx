// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {Drop357TurnBoard} from './Drop357TurnBoard';
import type {DropSnapshot} from '@/lib/drop357/model';
import {reviewSchedule,rebaseReviewBoard} from '@/lib/delayed/reviewPresentation';
vi.mock('@/hooks/useDrop357Audio',()=>({useDrop357Audio:()=>{}}));
vi.mock('@/hooks/usePresentedScoreAudio',()=>({usePresentedScoreAudio:()=>{}}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/components/arcade/ArcadeInfo',()=>({ArcadeInfo:()=>null}));
vi.mock('@/components/PlayingCard',()=>({PlayingCard:()=> <span>Card</span>}));
vi.mock('@/components/triTowers/TriTowersPresentation',()=>({TriScorePill:({value}:{value:number})=><span>Score {value}</span>,TriRoundIntro:()=>null,useTriRoundPresentation:()=>({fraction:0})}));
afterEach(()=>{cleanup();sessionStorage.clear();});
const board:DropSnapshot={id:'child',revision:1,status:'active',ruleset:'357-drop/7',serverAt:1000,roundId:'child:me:2',round:2,rounds:3,banked:100,score:100,phase:'playing',carryChoices:[null,null],lanes:[[null,null,null],[null,null,null,null,null],[null,null,null,null,null,null,null]],laneResults:[null,null,null],current:12,stockLeft:51,passesLeft:3,placements:0,startedAt:0,deadline:120000,result:null,completion:null};
const show=(props:Partial<Parameters<typeof Drop357TurnBoard>[0]>={})=>render(<MemoryRouter><Drop357TurnBoard id="child" revision={1} board={board} userId="me" now={1000} canAct {...props}/></MemoryRouter>);
describe('357 Drop shared Async presentation',()=>{
 it('keeps one clock and renders only the supplied reviewed opponent score',()=>{
  show({opponent:{name:'Alex with a long display name',total:0,sealed:true}});
  expect(screen.getByLabelText('Alex with a long display name score 0')).toBeTruthy();
  expect(screen.getByText('Result Sealed')).toBeTruthy();
  expect(screen.getAllByRole('meter',{name:'Round time remaining'})).toHaveLength(1);
 });

 it('sends unchanged placement and pass intents through its supplied owner',()=>{
  const onIntent=vi.fn();show({onIntent});
  fireEvent.click(screen.getByRole('button',{name:'Place in 3 lane slot 1'}));
  fireEvent.click(screen.getByRole('button',{name:'PASS · 3'}));
  expect(onIntent.mock.calls.map(c=>c[0])).toEqual([{type:'place',items:[0,0]},{type:'pass',items:[]}]);
  expect(screen.getByText('Score 100')).toBeTruthy();
  expect(screen.queryByRole('button',{name:/abandon/i})).toBeNull();
 });
 it('keeps the carry selection and never offers Arcade completion in replay',()=>{
  const lane={vector:[1,15,7],selected:[0,1,2],natural:true,points:627,bonus:125,score:752,category:'Pair',completedAt:900};
  show({replay:true,canAct:false,board:{...board,phase:'stage_complete',lanes:[[12,25,5],...board.lanes.slice(1)],laneResults:[lane,null,null],result:{reason:'timeout',base:752,allBonus:0,timeBonus:0,score:852,completedAt:0,remainingMs:0}},now:100000});
  expect(screen.getByText('357 DROP')).toBeTruthy();
  expect(screen.queryByText('Final Score')).toBeNull();
  expect((screen.getByRole('button',{name:'PASS · 3'}) as HTMLButtonElement).disabled).toBe(true);
 });
 it('accepts a stationary action tap and ignores moved, cancelled and stale touches',()=>{
  const onIntent=vi.fn();
  const renderBoard=(current:number)=><MemoryRouter><Drop357TurnBoard id="child" revision={1} board={{...board,current}}
   userId="me" canAct now={1000} onIntent={onIntent}/></MemoryRouter>;
  const view=render(renderBoard(12));
  const pass=screen.getByRole('button',{name:'PASS · 3'});
  const finger={identifier:1,clientX:10,clientY:10};
  const hit=Object.getOwnPropertyDescriptor(document,'elementFromPoint');
  Object.defineProperty(document,'elementFromPoint',{configurable:true,value:()=>pass});
  const start=()=>fireEvent.touchStart(pass,{touches:[finger]});
  const end=()=>fireEvent.touchEnd(pass,{changedTouches:[finger],touches:[],cancelable:true});
  try {
   start();end();
   start();fireEvent.touchMove(pass,{touches:[{...finger,clientX:25}]});end();
   start();fireEvent.touchCancel(pass);end();
   start();view.rerender(renderBoard(13));end();
   expect(onIntent.mock.calls).toEqual([[{type:'pass',items:[]}]]);
  } finally {
   if(hit)Object.defineProperty(document,'elementFromPoint',hit);
   else Reflect.deleteProperty(document,'elementFromPoint');
  }
 });
 it('commits only on a valid final carry, suppresses duplicates and restores the first staged card',()=>{
  const scored={vector:[1],selected:[0,1,2],natural:false,points:100,bonus:0,score:100,category:'Pair',completedAt:900};
  const carryBoard={...board,lanes:[[0,1,2],[2,3,4,5,6],board.lanes[2]],carryChoices:[[2],null],laneResults:[scored,scored,null]};
  const onIntent=vi.fn(),btn=(name:string)=>screen.getByRole('button',{name});
  const view=show({board:carryBoard,onIntent});
  fireEvent.click(btn('Carry 5 lane card 5'));fireEvent.click(btn('Drop carry into 7 lane slot 2'));
  expect(onIntent).not.toHaveBeenCalled();
  view.unmount();show({board:carryBoard,onIntent});
  fireEvent.click(btn('Undo carry in 7 lane slot 2'));
  fireEvent.click(btn('Carry 5 lane card 4'));fireEvent.click(btn('Drop carry into 7 lane slot 1'));
  const final=btn('Drop carry into 7 lane slot 2');
  fireEvent.click(btn('Carry 5 lane card 1'));fireEvent.click(final);fireEvent.click(final);
  expect(onIntent.mock.calls).toEqual([[{type:'carry',items:[1,0,3]}]]);
  expect(screen.queryByRole('button',{name:'Confirm'})).toBeNull();
 });
 it('moves a double-clicked 3 once without depending on a separate dblclick listener',()=>{
  const pair={vector:[1,15],selected:[0,1,2],natural:false,points:100,bonus:0,score:100,category:'Pair',completedAt:900};
  const onIntent=vi.fn();
  show({board:{...board,lanes:[[0,1,2],...board.lanes.slice(1)],laneResults:[pair,null,null]},onIntent});
  const source=screen.getByRole('button',{name:'Carry 3 lane card 2'});
  fireEvent.click(source,{detail:1});
  expect(source.getAttribute('aria-pressed')).toBe('true');
  expect(onIntent).not.toHaveBeenCalled();
  fireEvent.click(source,{detail:2});fireEvent.doubleClick(source);fireEvent.click(source,{detail:3});
  expect(onIntent.mock.calls).toEqual([[{type:'carry',items:[0,1]}]]);
  expect((source as HTMLButtonElement).disabled).toBe(true);
 });
 it('pairs only quick touches on the same source, suppresses compatibility clicks and fills the remaining slot',()=>{
  const scored={vector:[1,15],selected:[0,1,2],natural:false,points:100,bonus:0,score:100,category:'Pair',completedAt:900};
  const onIntent=vi.fn(),btn=(name:string)=>screen.getByRole('button',{name});
  show({board:{...board,lanes:[[0,1,2],[2,3,4,5,6],board.lanes[2]],carryChoices:[[2],null],laneResults:[scored,scored,null]},onIntent});
  const hit=Object.getOwnPropertyDescriptor(document,'elementFromPoint');
  function tap(name:string,at:number){
   const el=btn(name);
   Object.defineProperty(document,'elementFromPoint',{configurable:true,value:()=>el});
   for(const type of ['pointerdown','pointerup']){
    const e=new MouseEvent(type,{bubbles:true,button:0});
    Object.defineProperties(e,{pointerId:{value:1},pointerType:{value:'touch'},isPrimary:{value:true},timeStamp:{value:at}});
    fireEvent(el,e);
   }
   fireEvent.click(el,{detail:1});
  }
  try{
   tap('Carry 5 lane card 2',100);tap('Carry 5 lane card 2',700);
   tap('Carry 5 lane card 4',800);
   expect(screen.queryByRole('button',{name:/Undo carry/})).toBeNull();
   tap('Carry 5 lane card 4',900);
   tap('Undo carry in 7 lane slot 1',1000);
   expect(screen.queryByRole('button',{name:/Undo carry/})).toBeNull();
   tap('Carry 5 lane card 4',1100);tap('Drop carry into 7 lane slot 2',1200);
   expect(onIntent).not.toHaveBeenCalled();
   tap('Carry 5 lane card 1',1300);tap('Carry 5 lane card 1',1400);
   expect(onIntent.mock.calls).toEqual([[{type:'carry',items:[1,0,3]}]]);
  }finally{
   if(hit)Object.defineProperty(document,'elementFromPoint',hit);
   else Reflect.deleteProperty(document,'elementFromPoint');
  }
 });
 it('drops a stale selection across round identity and disables carries after the deadline',()=>{
  const scored={vector:[],selected:[],natural:false,points:0,bonus:0,score:0,category:'High Card',completedAt:900};
  const carryBoard={...board,lanes:[[0,1,2],[0,3,4,5,6],board.lanes[2]],carryChoices:[[0],null],laneResults:[scored,scored,null]};
  const onIntent=vi.fn();
  const view=show({board:carryBoard,onIntent});
  fireEvent.click(screen.getByRole('button',{name:'Carry 5 lane card 2'}));
  fireEvent.click(screen.getByRole('button',{name:'Drop carry into 7 lane slot 1'}));
  view.unmount();show({board:{...carryBoard,roundId:'next'},now:board.deadline,onIntent});
  expect(screen.queryByRole('button',{name:/Undo carry/})).toBeNull();
  expect((screen.getByRole('button',{name:'Drop carry into 7 lane slot 1'}) as HTMLButtonElement).disabled).toBe(true);
  expect(onIntent).not.toHaveBeenCalled();
 });
 it('preserves the frozen result windows and rebases replay without changing the receipt',()=>{
  const event:any={id:'review',actor:'other',round:2,score:852,receipt:{game:'357-drop',rules:{}},board:{...board,allFilledMs:4000,result:{score:852,allBonus:500,completedAt:800},laneResults:[{score:752,completedAt:700},null,null]}};
  expect(reviewSchedule(event)).toMatchObject({duration:9000,presentationEnd:9000,countStart:4000});
  const replay=rebaseReviewBoard(event,1000000,100,952);
  expect(replay.result).toMatchObject({completedAt:1000000,scoreBefore:100,score:952});
  expect(replay.laneResults[0].completedAt).toBe(1000000);
  expect(event.board.result.completedAt).toBe(800);
  expect(reviewSchedule({...event,board:{...event.board,result:{...event.board.result,allBonus:0}}})).toMatchObject({duration:5000});
 });
 it('starts a delayed live receipt at the prior bank and finishes at the original result deadline',()=>{
  const completed:DropSnapshot={...board,phase:'stage_complete',deadline:10000,
   laneResults:[{score:200,points:200,bonus:0,category:'Pair',completedAt:1000,selected:[0,1],vector:[1],natural:false},null,null],
   result:{reason:'filled',base:200,allBonus:0,timeBonus:0,scoreBefore:100,score:300,roundScore:200,completedAt:1000,remainingMs:0}};
  const renderAt=(snapshot:DropSnapshot,now:number)=><MemoryRouter><Drop357TurnBoard id="child" revision={1}
   board={snapshot} userId="me" now={now} canAct={!snapshot.result}/></MemoryRouter>;
  const view=render(renderAt(board,900));
  view.rerender(renderAt(completed,3500));
  const pill=()=>Number(view.container.querySelector('.async-score-comparison')?.textContent?.replace('Score ',''));
  expect(pill()).toBe(100);
  view.rerender(renderAt(completed,4500));
  expect(pill()).toBeGreaterThan(100);
  view.rerender(renderAt(completed,10000));
  expect(pill()).toBe(300);
  expect(screen.getByText('Round complete')).toBeTruthy();
 });
 it.each([false,true])('reads the verified 7s for two seconds before unchanged awards (Fast=%s)',fast=>{
  const pair={vector:[1,15],selected:[0,1,2],natural:false,points:100,bonus:0,score:100,category:'Pair',completedAt:900};
  const completed:DropSnapshot={...board,phase:'stage_complete',current:null,deadline:10000,allFilledMs:4000,
   lanes:[[0,1,2],[2,3,4,5,6],[2,3,7,8,9,10,11]],laneResults:[pair,pair,{...pair,category:'Flush',vector:[5,13],selected:[2,3,4,5,6],completedAt:1000}],
   result:{reason:'filled',base:800,allBonus:500,timeBonus:80,scoreBefore:100,score:980,roundScore:880,completedAt:1000,remainingMs:60000}};
  const copy=structuredClone(completed);
  const at=(snapshot:DropSnapshot,now:number)=><MemoryRouter><Drop357TurnBoard id="child" revision={1}
   board={snapshot} userId="me" now={now} continuedFromPlay={fast}/></MemoryRouter>;
  const ui=render(fast?at(completed,1500):at(board,900));
  for(const t of [1500,3499]){
   ui.rerender(at(completed,t));
   expect(screen.getByText('Flush')).toBeTruthy();
   expect(screen.getAllByText('Pair of Aces')).toHaveLength(2);
   expect(screen.getByText('Score 100')).toBeTruthy();
   expect((screen.getByRole('meter') as HTMLMeterElement).value).toBe(.5);
   expect(ui.container.querySelector('.drop357-replay-award')).toBeNull();
  }
  for(const [i,label] of ['3-card hand','5-card hand','7-card hand','Time bonus','All filled','Round complete'].entries()){
   ui.rerender(at(completed,3500+i*1550));
   expect(screen.getByText(label)).toBeTruthy();
  }
  expect(screen.getByText('Score 980')).toBeTruthy();
  expect(completed).toEqual(copy);
 });
});
