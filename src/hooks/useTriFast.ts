import {useEffect,useMemo,useReducer,useRef} from 'react';
import {FastController} from '@/lib/triTowers/fastController';
import {IndexedFastJournal} from '@/lib/triTowers/fastJournal';
import {fastPendingView,type FastAction} from '@/lib/triTowers/fastRules';
import type {FastEnvelope} from '@/lib/triTowers/fastCrypto';
import {delayedRequest,definitiveDelayedRejection} from '@/lib/delayed/client';
import type {project} from '../../server/delayed/adapter';
type Snapshot=Awaited<ReturnType<typeof project>>;
export function useTriFast({childId,userId,envelope,now,accept}:{childId:string;userId:string;envelope:FastEnvelope|null;now:()=>number;accept:(v:Snapshot)=>void}){
 const callbacks=useRef({now,accept});callbacks.current={now,accept};
 const [,render]=useReducer(n=>n+1,0);
 const controller=useMemo(()=>new FastController({scope:childId+':'+userId,store:new IndexedFastJournal(),now:()=>callbacks.current.now(),change:render,
  send:async(roundId,actions)=>delayedRequest({op:'fast_checkpoint',game:'tri-towers',childId,roundId,actions}),
  accept:value=>callbacks.current.accept(value as Snapshot),reject:definitiveDelayedRejection,
 }),[childId,userId,envelope?.roundId]);
 useEffect(()=>{if(envelope)void controller.restore(envelope);},[controller,envelope]);
 useEffect(()=>{
  const flush=()=>void controller.flush();
  window.addEventListener('online',flush);window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',flush);
  return()=>{controller.close();window.removeEventListener('online',flush);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',flush);};
 },[controller]);
 return {controller,board:controller.board?fastPendingView(controller.board,controller.playDeadline):null,enqueue:(i:FastAction)=>controller.enqueue(i)};
}
