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
afterEach(cleanup);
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
 it('preserves the frozen result windows and rebases replay without changing the receipt',()=>{
  const event:any={id:'review',actor:'other',round:2,score:852,receipt:{game:'357-drop',rules:{}},board:{...board,allFilledMs:4000,result:{score:852,allBonus:500,completedAt:800},laneResults:[{score:752,completedAt:700},null,null]}};
  expect(reviewSchedule(event)).toMatchObject({duration:9000,presentationEnd:9000,countStart:4000});
  const replay=rebaseReviewBoard(event,1000000,100,952);
  expect(replay.result).toMatchObject({completedAt:1000000,scoreBefore:100,score:952});
  expect(replay.laneResults[0].completedAt).toBe(1000000);
  expect(event.board.result.completedAt).toBe(800);
  expect(reviewSchedule({...event,board:{...event.board,result:{...event.board.result,allBonus:0}}})).toMatchObject({duration:5000});
 });
});
