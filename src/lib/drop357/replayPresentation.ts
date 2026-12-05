import type {DropSnapshot} from './model';

/** A schedule of already-persisted awards. This never evaluates a hand or awards points. */
export function dropReplayPlan(board:DropSnapshot,before:number,after:number){
 const steps:{key:string;label:string;lane:number|null;amount:number;start:number;flightAt:number;countAt:number;end:number;from:number;to:number}[]=[];
 let cursor=0,total=before;
 const append=(key:string,label:string,lane:number|null,amount:number)=>{
  const end=cursor+1400;
  steps.push({key,label,lane,amount,start:cursor,flightAt:cursor+400,countAt:cursor+650,end,from:total,to:total+amount});
  total+=amount;cursor=end+150;
 };
 board.laneResults.forEach((lane,i)=>append('hand:'+i,`${[3,5,7][i]}-card hand`,i,lane?.score??0));
 if(board.result?.allBonus)append('completion','All filled',null,board.result.allBonus);
 if(board.result?.timeBonus)append('time','Time bonus',null,board.result.timeBonus);
 return {steps,before,after,end:cursor};
}
export type DropReplayPlan=ReturnType<typeof dropReplayPlan>;
export function dropReplayFrame(plan:DropReplayPlan,elapsed:number){
 const clamp=(value:number)=>Math.max(0,Math.min(1,value));
 const current=plan.steps.find(s=>elapsed>=s.start&&elapsed<s.end+150);
 const score=plan.steps.reduce((value,s)=>value+Math.round(s.amount*clamp((elapsed-s.countAt)/(s.end-s.countAt))),plan.before);
 return {score:elapsed>=plan.end?plan.after:score,current,
  revealedLanes:plan.steps.filter(s=>s.lane!==null&&elapsed>=s.start).length,
  flight:current&&current.amount>0&&elapsed>=current.flightAt&&elapsed<current.countAt?
   {...current,progress:clamp((elapsed-current.flightAt)/(current.countAt-current.flightAt))}:null,
  complete:elapsed>=plan.end};
}
