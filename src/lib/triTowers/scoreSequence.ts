import type {Rules} from './model';
import {towerAwards} from './polishPresentation';
import {clampUnit} from './roundTimeline';

export const orderedTriScores=(rules:Rules)=>['tri-towers/4','tri-towers/5'].includes(rules.version);
export const TRI_SCORE_END=4650;
export const TRI_SCORE_HOME=4950;
export const TRI_TOWER_SLOT=700;
export const TRI_TOWER_FLIGHT=240;
export const TRI_TOWER_COUNT=430;
export const TRI_STOCK_COUNT=1250;
export interface TriScoreResult {score:number;timeBonus:number;stockBonus?:number;reason:string}
/** Decompose committed points only. Pending bonuses are display offsets, never awards. */
export function triScorePlan(rules:Rules,removed:readonly number[],result:TriScoreResult){
 const towers=towerAwards(removed,rules),towerTotal=towers.reduce((sum,a)=>sum+a.amount,0);
 const stock=result.stockBonus??0,perCard=rules.stockPerCard??1000;
 const cards=result.reason==='cleared'?Math.round(stock/perCard):0;
 const offset=result.reason==='cleared'?(rules.clearCelebrationMs??0):0;
 const stockStart=offset+250+towers.length*TRI_TOWER_SLOT,stockEnd=stockStart+(cards?TRI_STOCK_COUNT:0);
 return {towers,towerTotal,stock,cards,perCard,offset,stockStart,stockEnd,
  timerStart:stockEnd,countEnd:offset+TRI_SCORE_END,homeAt:offset+TRI_SCORE_HOME,
  base:result.score-towerTotal-stock-result.timeBonus,final:result.score,timeBonus:result.timeBonus};
}
export type TriScorePlan=ReturnType<typeof triScorePlan>;
export function triScoreFrame(plan:TriScorePlan,elapsed:number){
 let score=plan.base,paid=0,flight:{tower:number;amount:number;progress:number}|null=null;
 for(const [i,tower] of plan.towers.entries()){
  const start=plan.offset+250+i*TRI_TOWER_SLOT,progress=clampUnit((elapsed-start-TRI_TOWER_FLIGHT)/TRI_TOWER_COUNT);
  if(elapsed>=start+TRI_TOWER_FLIGHT)score+=Math.round(tower.amount*progress);
  if(elapsed>=start+TRI_TOWER_SLOT)paid++;
  if(elapsed>=start&&elapsed<start+TRI_TOWER_FLIGHT)flight={...tower,progress:clampUnit((elapsed-start)/TRI_TOWER_FLIGHT)};
 }
 const stockPaid=plan.cards?Math.min(plan.cards,Math.max(0,Math.floor((elapsed-plan.stockStart)/(TRI_STOCK_COUNT/plan.cards)+1e-8))):0;
 score+=stockPaid*plan.perCard;
 const timerProgress=clampUnit((elapsed-plan.timerStart)/(plan.countEnd-plan.timerStart));
 score+=Math.round(plan.timeBonus*timerProgress);
 return {score:elapsed>=plan.countEnd?plan.final:score,paid,flight,stockRemaining:plan.cards-stockPaid,stockPaid,timerProgress,
  center:Math.min(clampUnit((elapsed-plan.offset)/250),clampUnit((plan.homeAt-elapsed)/300))};
}
export function triLiveScore(score:number,removed:readonly number[],rules:Rules){
 return score-towerAwards(removed,rules).reduce((sum,a)=>sum+a.amount,0);
}
