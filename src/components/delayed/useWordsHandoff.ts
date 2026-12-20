import {useEffect,useMemo,useRef,useState} from 'react';
import {useRecoverableRead} from '@/hooks/useRecoverableRead';
import {delayedRpc} from '@/lib/delayed/client';
import {latestTurnReview,type Reviews} from '@/lib/delayed/reviews';
import {rebaseReviewBoard,reviewSchedule} from '@/lib/delayed/reviewPresentation';
import {BOARD_TURN_NOTICE_MS,BOARD_ZOOM_MS,wordsHandoffPlan} from '@/lib/delayed/boardHandoff';
import {usePlayback} from '@/lib/delayed/usePlayback';
import type {WordsSnapshot} from '@/lib/ptownWords/model';

/** Saved public playback stays separate from the authoritative command client.
 * ACK changes the reveal mask, so mount that client only after acknowledgment. */
export function useWordsHandoff(entry:WordsSnapshot,active:boolean){
 const childId=entry.identity.dealerGameId,origin=1_000_000;
 const {value:review,error:readError,retry}=useRecoverableRead(childId+':'+entry.viewerId+':'+entry.turn,async()=>{
  const reviews=await delayedRpc<Reviews>('delayed_reviews',{p_child:childId});
  const event=entry.finished?undefined:latestTurnReview(reviews);
  if(event)await delayedRpc('delayed_review_begin',{p_event:event.id});
  return {event,revealedThrough:reviews.revealedThrough??-1};
 });
 const mounted=useRef(true);useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const event=review?.event;
 const duration=event?Math.max(1000,reviewSchedule(event,true).presentationEnd):0;
 const plan=wordsHandoffPlan(duration,!!event);
 const resumed=!!review&&!event&&(entry.finished||entry.playDeadline!=null);
 const [skipped,setSkipped]=useState<string>();
 const interrupted=!!event&&skipped===event.id;
 const play=usePlayback(resumed||interrupted?0:plan.end,childId+':'+(event?.id??'entry'),!!review&&active,true);
 const [acknowledged,setAcknowledged]=useState(false),[ackError,setAckError]=useState(''),[attempt,setAttempt]=useState(0),busy=useRef(false);
 useEffect(()=>{
  if(!review||!active||!play.active||!interrupted&&play.elapsed<plan.scoreEnd||acknowledged||busy.current||ackError)return;
  busy.current=true;
  void (event?delayedRpc('delayed_review_ack',{p_event:event.id}):Promise.resolve()).then(()=>{if(mounted.current)setAcknowledged(true);}).catch(()=>{if(mounted.current)setAckError('Unable to confirm viewing. Retry to continue.');}).finally(()=>{busy.current=false;});
 },[review,active,play.active,interrupted,play.elapsed>=plan.scoreEnd,acknowledged,ackError,attempt,event]);
 const board=useMemo(()=>{
  const saved=event&&rebaseReviewBoard(event,origin);
  // Private rack, identity and viewer always come from the inspected real turn.
  return saved?{...entry,deadline:entry.deadline===null?null:origin+entry.deadline-entry.serverAt,board:saved.board,moves:saved.moves,scores:saved.scores,turn:saved.turn,movePresentation:saved.movePresentation}:entry;
 },[entry,event]);
 const elapsed=interrupted?plan.end:play.elapsed;
 const announcement=!review?(entry.moves.some(m=>m.playerId!==entry.viewerId)?"Opponent's Turn":'Your Turn'):event&&elapsed<BOARD_TURN_NOTICE_MS?"Opponent's Turn":elapsed>=plan.fullAt&&!play.done?'Your Turn':event&&event.receipt.move?.action!=='place'&&elapsed<plan.scoreEnd?(event.receipt.move?.action==='exchange'?'Opponent exchanged tiles':'Opponent passed'):undefined;
 return {skip:event&&!interrupted&&!play.done&&play.active?()=>setSkipped(event.id):undefined,board:interrupted?{...board,movePresentation:undefined}:board,actor:event&&elapsed<plan.fullAt?event.actor??undefined:entry.viewerId,now:event?origin+Math.max(-1,elapsed-BOARD_TURN_NOTICE_MS-BOARD_ZOOM_MS):entry.serverAt+elapsed,
  camera:(!event||elapsed<BOARD_TURN_NOTICE_MS||elapsed>=plan.scoreEnd?'full':'focus') as 'full'|'focus',
  announcement,ready:acknowledged&&play.done,acknowledged,reviewedThrough:event?.round??review?.revealedThrough??-1,
  error:readError||ackError,retry:()=>{if(readError)void retry();else{setAckError('');setAttempt(n=>n+1);}}};
}
