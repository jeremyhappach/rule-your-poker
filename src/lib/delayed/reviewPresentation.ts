import {SCORE_PRESENTATION_MS,type Config} from '@/lib/run21/model';
import {medalDuration} from '@/lib/run21/rulesets';
import {SCORE_HOLD,SCORE_FLIGHT,SCORE_AFTER} from '@/lib/ptownWords/scorePresentation';
import {triCountWindow,TRI_ROUND_TIMELINE} from '@/lib/triTowers/roundTimeline';
import type {ReviewEvent} from './reviews';
import type {Home} from './client';
import {takeTwoCountWindow} from '@/lib/takeTwo/roundPresentation';
import {orderedTriScores,TRI_SCORE_END,TRI_SCORE_HOME,TRI_TOWER_FLIGHT} from '@/lib/triTowers/scoreSequence';
import {savedHolePresentation} from '@/lib/megaCardGolf/presentation';
import {dropReplayPlan} from '@/lib/drop357/replayPresentation';
export const ASYNC_SCORE_HOLD_MS=3000;
/** History keeps chronological scores; active entry starts at the last disclosed total. */
export function reviewScoreContext(event:ReviewEvent,events:ReviewEvent[],home:Home,childId:string,userId:string,activeTurn=false){
 const actor=event.actor!,prior=new Map(events.filter(e=>e.kind==='attempt'&&e.actor===actor&&e.round<event.round).map(e=>[e.id,e]));
 const historicBefore=event.beforeScore??[...prior.values()].reduce((sum,e)=>sum+(e.score??0),0),after=event.afterScore??historicBefore+(event.score??0);
 const disclosed=home.lineup.find(c=>c.id===childId)?.scores;
 const sealed=home.lineup.find(c=>c.id===childId)?.flowVersion==='delayed/sealed/1';
 const before=sealed?[...prior.values()].filter(e=>e.seen).reduce((sum,e)=>sum+(e.score??0),0):activeTurn&&disclosed&&Object.prototype.hasOwnProperty.call(disclosed,actor)?disclosed[actor]??0:historicBefore;
 const own=(!activeTurn?event.board?.scores?.[userId]:undefined)??home.lineup.find(c=>c.id===childId)?.scores?.[userId]??0;
 return {before,after,players:home.players.map(p=>({...p,score:p.id===actor?after:own,active:p.id===actor}))};
}
/** Rebase saved timestamps only; use the frozen game's existing presentation schedule. */
export function reviewSchedule(event:ReviewEvent,opponentPlayback=false){
 const b=event.board,r=b?.result,rules=b?.rules??event.receipt.rules;
 // Links drives playback from its saved shot traces, including manual replays.
 if(event.receipt.game==='hill-country')return {duration:0,countStart:0,countEnd:1,presentationEnd:0,medal:0};
 if(event.receipt.game==='357-drop'&&opponentPlayback&&b){const plan=dropReplayPlan(b,0,event.score??0);return {duration:plan.end,countStart:plan.steps[0].countAt,countEnd:plan.steps.at(-1)!.end,presentationEnd:plan.end,medal:0};}
 if(event.receipt.game==='357-drop'){const bonus=r?.allBonus>0?(b.allFilledMs??0):0;return {duration:5000+bonus,countStart:bonus,countEnd:bonus+2800,presentationEnd:5000+bonus,medal:0};}
 if(event.receipt.game==='crib-lab'&&r){
  const end=r.presentation?.endAt??10000,start=r.presentation?.totalAt??8600;
  return {duration:end,countStart:start,countEnd:end-400,presentationEnd:end,medal:0};
 }
 if(event.receipt.game==='chucky-showdown'&&b)return {duration:4650,countStart:190,countEnd:900,presentationEnd:4650,medal:0};
 if(!b)return {duration:SCORE_HOLD+SCORE_AFTER,countStart:0,countEnd:SCORE_HOLD,presentationEnd:SCORE_HOLD+SCORE_AFTER,medal:0};
 if(event.receipt.game==='take-two'){
  const window=takeTwoCountWindow(r?.reason==='full_clear');
  return {duration:rules.holdMs,countStart:window.start,countEnd:window.end,presentationEnd:rules.holdMs,medal:0};
 }
 if(event.receipt.game==='mega-card-golf'){
  const event=savedHolePresentation(b,0).events[0];
  return {duration:event.end,countStart:b.results.at(-1).hidden.length*500,countEnd:event.end-4200,presentationEnd:event.end,medal:0};
 }
 if(event.receipt.game==='run21'){
  const medal=r?.score>0&&(r.aggregate===104||r.aggregate===105)?medalDuration(rules as Config,r.aggregate):0;
  return {duration:medal+SCORE_PRESENTATION_MS,countStart:medal,countEnd:medal+SCORE_PRESENTATION_MS,presentationEnd:medal+SCORE_PRESENTATION_MS,medal};
 }
 if(event.receipt.game==='ptown-words'){
  const p=event.receipt.move?.action==='place'?b.movePresentation:undefined,start=p?Math.max(0,p.announceAt-p.startedAt):0;
  if(!p)return {duration:0,countStart:0,countEnd:1,presentationEnd:0,medal:0};
  return {duration:start+SCORE_HOLD+SCORE_FLIGHT+SCORE_AFTER,countStart:start+SCORE_HOLD,countEnd:start+SCORE_HOLD+SCORE_FLIGHT,presentationEnd:start+SCORE_HOLD+SCORE_FLIGHT+SCORE_AFTER,medal:0};
 }
 const tri=event.receipt.game==='tri-towers',box=event.receipt.game==='boxdrop',clear=r?.reason===(box?'full_clear':'cleared');
 const celebration=clear?(tri?rules.clearCelebrationMs??0:box?3000:0):0;
 if(tri&&orderedTriScores(rules))return {duration:rules.holdMs+celebration,countStart:celebration+250+TRI_TOWER_FLIGHT,countEnd:celebration+TRI_SCORE_END,presentationEnd:celebration+TRI_SCORE_HOME,medal:0};
 const window=tri&&!['tri-towers/3','tri-towers/4','tri-towers/5'].includes(rules.version)?{start:0,end:2800}:triCountWindow(clear,celebration);
 return {duration:Math.max(window.end,tri?rules.holdMs+celebration:box?rules.holdMs:rules.resultMs),countStart:window.start,countEnd:window.end,presentationEnd:tri&&!['tri-towers/3','tri-towers/4','tri-towers/5'].includes(rules.version)?3100:celebration+TRI_ROUND_TIMELINE.homeAt,medal:0};
}
export function rebaseReviewBoard(event:ReviewEvent,origin:number,scoreBefore?:number,scoreAfter?:number){
 if(!event.board)return null;const b=structuredClone(event.board),schedule=reviewSchedule(event);
 if(event.receipt.game==='ptown-words'&&event.actor&&event.afterScore!==undefined){
  b.scores={...b.scores,[event.actor]:event.afterScore};
  // Previously disclosed legacy totals must not count old points a second time.
  if(event.beforeScore===event.afterScore)delete b.movePresentation;
 }
 b.deadline=origin+schedule.duration;
 if(event.receipt.game==='crib-lab'){
  b.phaseUntil=origin+schedule.duration;
  if(b.result){b.result.scoredAt=origin;b.result.before=scoreBefore??b.result.before;b.result.cumulative=scoreAfter??b.result.before+(event.score??0);b.score=b.result.cumulative;}
  return b;
 }
 if(event.receipt.game==='chucky-showdown'){
  b.since=origin;b.due=origin+2350;b.score=scoreAfter??(scoreBefore??0)+(event.score??0);
  return b;
 }
 if(b.result){b.result.at=origin;b.result.completedAt=origin;}
 if(scoreBefore!==undefined&&event.receipt.game!=='run21'&&event.receipt.game!=='ptown-words'){
  b.scoreBefore=scoreBefore;b.score=scoreAfter??scoreBefore+(event.score??0);
  if(b.result){b.result.scoreBefore=scoreBefore;b.result.score=b.score;b.result.displayScore=b.score;}
 }
 if(event.receipt.game==='357-drop'){b.roundId='review:'+event.id;b.laneResults=b.laneResults.map((lane:any)=>lane?{...lane,completedAt:origin}:null);}
 if(b.celebration)b.celebration=null;
 if(b.movePresentation){const p=b.movePresentation,delta=origin-p.startedAt;for(const key of ['startedAt','announceAt','readyAt'])p[key]+=delta;}
 return b;
}
