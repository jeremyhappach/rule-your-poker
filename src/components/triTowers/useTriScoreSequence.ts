import {useEffect,useRef,useState} from 'react';
import {platformAudio} from '@/lib/audio/platformAudio';
import {triScoreFrame,type TriScorePlan} from '@/lib/triTowers/scoreSequence';
import {triScoreCue} from '@/lib/triTowers/scoreSequenceAudio';

export function useTriScoreSequence(plan:TriScorePlan|null,elapsed:number,key:string|null,userId:string,audio:boolean){
 const current=useRef({plan,elapsed,key,at:performance.now()});
 if(current.current.key!==key||current.current.elapsed!==elapsed||current.current.plan?.final!==plan?.final)current.current={plan,elapsed,key,at:performance.now()};
 current.current.plan=plan;
 const [clock,setClock]=useState<{key:string;elapsed:number}|null>(null);
 useEffect(()=>{
  if(!key||!plan)return;
  let frame=0;
  const tick=()=>{const c=current.current,value=c.elapsed+performance.now()-c.at;setClock({key,elapsed:value});if(value<(c.plan?.homeAt??0))frame=requestAnimationFrame(tick);};
  tick();return()=>cancelAnimationFrame(frame);
 },[key]);
 useEffect(()=>{
  if(!key||!audio||!plan)return;
  const local=performance.now();
  return platformAudio.follow({userId,id:'tri-score:'+key,startedAt:local-elapsed,expiresAt:local-elapsed+plan.countEnd+200,
   cueAt:(at,left)=>triScoreCue(plan,at,left)});
 },[key,userId,audio]);
 return plan?triScoreFrame(plan,key&&clock?.key===key?Math.max(elapsed,clock.elapsed):elapsed):null;
}
