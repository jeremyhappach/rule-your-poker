import type {DropSnapshot} from './model';

/** A schedule of already-persisted awards. This never evaluates a hand or awards points. */
export function dropReplayPlan(board:DropSnapshot,before:number,after:number,own?:{availableMs?:number}){
 const steps:{key:string;label:string;lane:number|null;amount:number;start:number;flightAt:number;countAt:number;end:number;from:number;to:number}[]=[];
 let cursor=0,total=before;
 const append=(key:string,label:string,lane:number|null,amount:number)=>{
  const end=cursor+1400;
  steps.push({key,label,lane,amount,start:cursor,flightAt:cursor+400,countAt:cursor+650,end,from:total,to:total+amount});
  total+=amount;cursor=end+150;
 };
 board.laneResults.forEach((lane,i)=>append('hand:'+i,`${[3,5,7][i]}-card hand`,i,lane?.score??0));
 if(!own&&board.result?.allBonus)append('completion','All filled',null,board.result.allBonus);
 if(board.result?.timeBonus)append('time','Time bonus',null,board.result.timeBonus);
 if(own){
  if(board.result?.allBonus)append('completion','All filled',null,board.result.allBonus);
  if(total<after)append('remaining','Remaining award',null,after-total);
  if(total>after)return {steps:[],before:after,after,end:0};
  // The live owner already has a frozen presentation deadline and final hold.
  const end=Math.min(cursor,Math.max(0,own.availableMs??cursor));
  if(end===0)return {steps:[],before:after,after,end:0};
  const scale=end/cursor;
  for(const step of steps){
   step.start*=scale;step.flightAt*=scale;step.countAt*=scale;step.end*=scale;
  }
  cursor=end;
 }
 return {steps,before,after,end:cursor};
}
export type DropReplayPlan=ReturnType<typeof dropReplayPlan>;
export function dropReplayFrame(plan:DropReplayPlan,elapsed:number){
 const clamp=(value:number)=>Math.max(0,Math.min(1,value));
 const current=elapsed<plan.end?plan.steps.find((s,i)=>elapsed>=s.start&&elapsed<(plan.steps[i+1]?.start??plan.end)):undefined;
 const score=plan.steps.reduce((value,s)=>value+Math.round(s.amount*clamp((elapsed-s.countAt)/(s.end-s.countAt))),plan.before);
 return {score:elapsed>=plan.end?plan.after:score,current,
  revealedLanes:plan.steps.filter(s=>s.lane!==null&&elapsed>=s.start).length,
  flight:current&&current.amount>0&&elapsed>=current.flightAt&&elapsed<current.countAt?
   {...current,progress:clamp((elapsed-current.flightAt)/(current.countAt-current.flightAt))}:null,
  complete:elapsed>=plan.end};
}
