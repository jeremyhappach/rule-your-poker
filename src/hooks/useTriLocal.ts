import {useEffect,useMemo,useReducer,useRef,useState} from 'react';
import {FastController} from '@/lib/triTowers/fastController';
import {IndexedFastJournal} from '@/lib/triTowers/fastJournal';
import {fastPendingView,type FastAction} from '@/lib/triTowers/fastRules';
import type {FastEnvelope} from '@/lib/triTowers/fastCrypto';
import {triLocalRequest} from '@/lib/triTowers/localTransport';
export function useTriLocal({kind,sessionId,roundKey,enabled,now,accept}:{kind:'arcade'|'live';sessionId:string;roundKey:string;enabled:boolean;now:()=>number;accept:(v:any)=>void}){
 const callbacks=useRef({now,accept});callbacks.current={now,accept};
 const [,render]=useReducer(n=>n+1,0),[failure,setFailure]=useState(''),[retry,setRetry]=useState(0);
 const controller=useMemo(()=>new FastController({scope:kind+':'+sessionId,store:new IndexedFastJournal(),now:()=>callbacks.current.now(),change:render,
  send:(roundId,actions)=>triLocalRequest({op:'checkpoint',kind,sessionId,roundId,actions}),
  accept:v=>callbacks.current.accept(v),reject:e=>!!(e as {definitive?:boolean})?.definitive,
 }),[kind,sessionId,roundKey]);
 useEffect(()=>{
  let alive=true;
  const restore=async()=>{if(!enabled)return;try{
   const envelope=await triLocalRequest<FastEnvelope|null>({op:'open',kind,sessionId});
   if(alive&&envelope){await controller.restore(envelope);setFailure('');}
  }catch(e){if(alive)setFailure((e as Error).message);}};
  void restore();
  const resume=()=>{void controller.flush().then(restore);};
  const visible=()=>{if(document.hidden)void controller.flush();else resume();};
  window.addEventListener('online',resume);window.addEventListener('pagehide',visible);document.addEventListener('visibilitychange',visible);
  return()=>{alive=false;window.removeEventListener('online',resume);window.removeEventListener('pagehide',visible);document.removeEventListener('visibilitychange',visible);};
 },[controller,enabled,kind,sessionId,retry]);
 useEffect(()=>()=>controller.close(),[controller]);
 return {controller,recover:()=>setRetry(n=>n+1),board:controller.board?fastPendingView(controller.board,controller.playDeadline):null,error:failure||controller.message,
  enqueue:(a:FastAction)=>controller.enqueue(a)};
}
