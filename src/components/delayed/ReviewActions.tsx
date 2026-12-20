import {useCallback,useEffect,useRef} from 'react';
import {useNavigate} from 'react-router-dom';
import {delayedRpc,type Home} from '@/lib/delayed/client';

export function ReviewActions({onPlay,onSkip,disabled}:{onPlay:()=>void;onSkip:()=>void;disabled:boolean}){
 return <div className="async-review-actions">
  <button type="button" className="async-result-ok" disabled={disabled} onClick={onPlay}>OK</button>
  <button type="button" className="async-result-ok async-prompt-skip" disabled={disabled} onClick={onSkip}>Skip</button>
 </div>;
}

/** One mounted review owns its ordered receipts, including retries after a lost refresh. */
export function useReviewReceipts(userId:string,matchId:string|undefined,childId:string|undefined){
 const navigate=useNavigate(),saved=useRef(new Set<string>()),generation=useRef(0);
 useEffect(()=>()=>{generation.current++;},[userId,matchId,childId]);
 const finalReceipt=useRef<{id:string;home:Home}>();
 const acknowledge=useCallback(async(ids:string[],finalId?:string)=>{
  // A terminal review can include an entire course. One locked operation
  // acknowledges the eligible attempts and outcome for this viewer.
  if(finalId){
   if(finalReceipt.current?.id===finalId)return finalReceipt.current.home;
   if(!matchId||!childId||document.hidden||!navigator.onLine)throw Error('Review interrupted');
   const home=await delayedRpc<Home>('delayed_skip_final',{p_match:matchId,p_child:childId,p_event:finalId});
   if(home.id!==matchId||!home.lineup.some(c=>c.id===childId&&c.viewed&&c.reviewId===finalId))throw Error('Match changed');
   finalReceipt.current={id:finalId,home};
   return home;
  }
  const ticket=generation.current;
  for(const id of ids){
   if(saved.current.has(id))continue;
   if(ticket!==generation.current||document.hidden||!navigator.onLine)throw Error('Review interrupted');
   await delayedRpc('delayed_review_ack',{p_event:id});
   saved.current.add(id);
  }
  return undefined;
 },[childId,matchId]);
 const skipToMatch=useCallback(async(ids:string[],finalId?:string)=>{
  if(!matchId||!childId)throw Error('Missing result identity');
  const ticket=generation.current;
  const result=await acknowledge(ids,finalId);
  if(ticket!==generation.current)return;
  const home=result??await delayedRpc<Home>('delayed_home',{p_match:matchId});
  if(ticket!==generation.current)return;
  if(home.id!==matchId||!home.lineup.some(child=>child.id===childId))throw Error('Match changed');
  navigate('/delayed/'+matchId,{replace:true,state:{asyncPrepared:{userId,matchId,home},reviewedChild:childId}});
 },[acknowledge,childId,matchId,navigate,userId]);
 return {acknowledge,skipToMatch};
}
