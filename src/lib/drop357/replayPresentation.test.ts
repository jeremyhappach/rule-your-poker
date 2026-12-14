import {describe,expect,it} from 'vitest';
import {dropReplayFrame,dropReplayPlan} from './replayPresentation';
import type {DropSnapshot} from './model';
describe('saved 357 awards',()=>{
 it.each([1,2,3].flatMap(round=>[false,true].flatMap(bonus=>[false,true].map(partial=>({round,bonus,partial})))))('reconciles round $round bonus=$bonus partial=$partial from persisted awards',({round,bonus,partial})=>{
  const before=(round-1)*1000,amounts=partial?[120,0,0]:[120,240,480],allBonus=bonus&&!partial?500:0,timeBonus=partial?0:47;
  const after=before+amounts.reduce((a,b)=>a+b,0)+allBonus+timeBonus;
  const board={laneResults:amounts.map(score=>score?{score}:null),result:{allBonus,timeBonus}} as DropSnapshot,b=structuredClone(board),plan=dropReplayPlan(board,before,after);
  expect(dropReplayFrame(plan,-1).score).toBe(before);
  for(const step of plan.steps){
   expect(dropReplayFrame(plan,step.countAt).score).toBe(step.from);
   expect(dropReplayFrame(plan,step.end).score).toBe(step.to);
   if(step.amount){const middle=dropReplayFrame(plan,(step.countAt+step.end)/2).score;expect(middle).toBeGreaterThan(step.from);expect(middle).toBeLessThan(step.to);}
  }
  expect(dropReplayFrame(plan,plan.end)).toMatchObject({score:after,revealedLanes:3,complete:true});
  expect(dropReplayFrame(plan,plan.end+50000).score).toBe(after);expect(board).toEqual(b);
 });
 it('ends at the persisted cumulative authority, never a stale board total',()=>{
  const plan=dropReplayPlan({score:999999,laneResults:[{score:100},null,null],result:{allBonus:0,timeBonus:0}} as DropSnapshot,200,300);
  expect(dropReplayFrame(plan,plan.end).score).toBe(300);
 });
 it('counts saved hands, time and remaining own awards once and holds the final within the existing deadline',()=>{
  const board={laneResults:[{score:120},{score:240},{score:480}],result:{allBonus:200,timeBonus:40}} as DropSnapshot;
  const before=1000,after=2100,copy=structuredClone(board),plan=dropReplayPlan(board,before,after,{availableMs:5000});
  expect(plan.steps.map(s=>[s.key,s.amount])).toEqual([['hand:0',120],['hand:1',240],['hand:2',480],['time',40],['completion',200],['remaining',20]]);
  expect(plan.end).toBe(5000);
  let previous=before;
  for(let t=0;t<=6000;t+=20){const score=dropReplayFrame(plan,t).score;expect(score).toBeGreaterThanOrEqual(previous);previous=score;}
  expect(previous).toBe(after);expect(board).toEqual(copy);
  expect(dropReplayPlan(board,before,after).steps.map(s=>s.key)).toEqual(['hand:0','hand:1','hand:2','completion','time']);
 });
 it('uses the accepted total without an overshoot for an inconsistent historical breakdown',()=>{
  const plan=dropReplayPlan({laneResults:[{score:999},null,null],result:{}} as DropSnapshot,100,150,{});
  expect(dropReplayFrame(plan,0)).toMatchObject({score:150,complete:true});
 });
});
