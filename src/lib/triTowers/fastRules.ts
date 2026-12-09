import {adjacent,exposed,type Rules} from './model';

export type FastAction = {type:'draw'|'take_score'}|{type:'remove';index:number};
export interface FastBoard {
 rules:Rules; deck:number[]; removed:number[]; cursor:number; waste:number; run:number;
 highRun:number; score:number; scoreBefore:number; phase:'playing'|'stage_complete';
 deadline:number; event:{label:string;points:number}; result?:Record<string,number|string>;
}
/** Prediction of the production tri-towers/5 board reducer, never result authority.
 * SQL parity is exercised against private.tri_towers_board_reduce, not referenceEngine.
 * Start, deadlines, admission, bonuses and settlement stay with their server owners. */
export function predictFastMove(before:FastBoard,action:FastAction,at:number):FastBoard {
 const b=structuredClone(before),r=b.rules;
 if(r.version!=='tri-towers/5'||b.phase!=='playing'||at>=b.deadline)throw Error('Round is no longer playable.');
 let points=0;
 if(action.type==='remove'){
  if(!Number.isInteger(action.index)||!exposed(b.removed,action.index)||!adjacent(b.deck[action.index],b.waste))throw Error('That card is not a legal move.');
  b.removed.push(action.index);b.waste=b.deck[action.index];b.run++;
  points=r.streakAwards![Math.min(b.run-1,r.streakAwards!.length-1)];
  if(action.index<3)points+=r.peakBonuses[b.removed.filter(i=>i<3).length-1];
  b.event={label:action.index<3?'Tower cleared':'Streak '+b.run,points};
 }else if(action.type==='draw'){
  if(b.cursor>=52)throw Error('The stock is empty.');
  b.waste=b.deck[b.cursor++];b.run=0;points=Math.max(0,b.score-r.drawPenalty!)-b.score;
  b.event={label:'Stock drawn',points};
 }else if(action.type!=='take_score')throw Error('Invalid play.');
 b.score+=points;b.highRun=Math.max(b.highRun??0,b.run);
 if(action.type==='take_score'||b.removed.length===28){
  const reason=b.removed.length===28?'cleared':'take_score';
  const timeBonus=Math.max(0,Math.floor((b.deadline-at)/1000))*r.timePerSecond;
  const stockBonus=reason==='cleared'?(52-b.cursor)*r.stockPerCard!:0;
  b.score+=timeBonus+stockBonus;
  b.result={score:b.score,scoreBefore:b.scoreBefore,stageScore:b.score-b.scoreBefore,timeBonus,stockBonus,reason,completedAt:at};
  b.phase='stage_complete';b.deadline=at+r.holdMs+(reason==='cleared'?r.clearCelebrationMs??0:0);
  b.event={label:reason==='cleared'?'All Three Towers Cleared!':'Score taken',points:timeBonus+stockBonus};
 }
 return b;
}
export function fastVisible(b:FastBoard){
 const {deck,cursor,...visible}=b;
 return {...visible,cards:deck.slice(0,28).map((card,i)=>exposed(b.removed,i)?card:null),stockRemaining:52-cursor};
}
/** Keep completion provisional until the canonical result is admitted. This also
 * preserves the playing -> result edge used by the shared count-up and audio. */
export function fastPendingView(b:FastBoard,playDeadline=b.deadline){
 const visible=fastVisible(b);
 if(b.phase!=='stage_complete')return visible;
 const {result,...rest}=visible;
 return {...rest,phase:'playing' as const,deadline:playDeadline,
  score:b.score-Number(result?.timeBonus??0)-Number(result?.stockBonus??0)};
}
