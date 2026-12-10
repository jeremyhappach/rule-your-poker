import {useCallback,useEffect,useRef,useState} from 'react';
import {storedAction,UncertainRun21Action,type PendingRun21Action} from '@/lib/run21/actionPresentation';
import {run21Timing} from '@/lib/run21/diagnostics';
import {run21Journal,type ActionJournal} from '@/lib/run21/durableAction';

/** No dispatch or tentative placement before durable commit. */
export function useRun21Action(scope:string,ready:boolean,send:(command:PendingRun21Action)=>Promise<void>,journal:ActionJournal<PendingRun21Action>=run21Journal){
 const key='run21-pending:v1:'+scope,sendRef=useRef(send),readyRef=useRef(ready);
 sendRef.current=send;readyRef.current=ready;
 const current=useRef<PendingRun21Action|null>(null),staged=useRef<PendingRun21Action|null>(null),running=useRef(false),generation=useRef(0),loaded=useRef(false);
 const [command,setCommand]=useState<PendingRun21Action|null>(null),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false),[blocked,setBlocked]=useState(true);
 const execute=useCallback(async()=>{
  if(!readyRef.current||running.current)return;
  running.current=true;const epoch=generation.current;
  const active=()=>epoch===generation.current;
  try{
   if(!loaded.current){
    let saved=await journal.read(key);
    if(!saved){
     let legacy:unknown;try{legacy=JSON.parse(sessionStorage.getItem(key)??'null');}catch{}
     if(storedAction(legacy)){saved=await journal.save(key,legacy);try{sessionStorage.removeItem(key);}catch{}}
    }
    if(!active())return;
    if(saved&&!storedAction(saved))throw Error('Saved play is unreadable.');
    current.current=saved;loaded.current=true;setCommand(saved);setUncertain(!!saved);
   }
   if(staged.current&&!current.current){
    const saved=await journal.save(key,staged.current);
    if(!active())return;
    current.current=saved;staged.current=null;setCommand(saved);setUncertain(false);
    run21Timing('intent',saved.requestId);
   }
   if(!active())return;
   setBlocked(false);setError('');
  }catch{
   if(active()){loaded.current=false;setBlocked(true);setUncertain(true);setError('Your play could not be saved. No new play was sent. Close other game tabs, allow browser storage, then Reconnect to retry.');running.current=false;}
   return;
  }
  const action=current.current;
  if(!active())return;
  if(!action||!readyRef.current||document.hidden||!navigator.onLine){running.current=false;return;}
  let accepted=false;
  try{
   await sendRef.current(action);accepted=true;
   await journal.remove(key,action.requestId);
   if(!active())return;
   current.current=null;staged.current=null;setCommand(null);setUncertain(false);
  }catch(e){
   if(!active())return;
   if(accepted||e instanceof UncertainRun21Action){setUncertain(true);setError('Connection interrupted. Reconnect to resolve your saved play.');}
   else{
    try{await journal.remove(key,action.requestId);}
    catch{setUncertain(true);setBlocked(true);setError('Unable to update saved play. Reconnect to verify its result.');return;}
    if(!active())return;
    current.current=null;staged.current=null;setCommand(null);setError(e instanceof Error?e.message:'Action rejected.');
   }
  }finally{if(active())running.current=false;}
 },[key,journal]);
 useEffect(()=>{
  generation.current++;running.current=false;loaded.current=false;current.current=null;staged.current=null;setCommand(null);setError('');setUncertain(false);setBlocked(true);
  void execute();return()=>{generation.current++;};
 },[execute]);
 useEffect(()=>{if(ready)void execute();},[ready,execute]);
 useEffect(()=>{
  const resume=()=>{if(!document.hidden)void execute();};
  window.addEventListener('online',resume);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);
  return()=>{window.removeEventListener('online',resume);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume);};
 },[execute]);
 const submit=useCallback((action:PendingRun21Action)=>{
  if(current.current||staged.current||running.current||!loaded.current||!readyRef.current||document.hidden||!navigator.onLine)return;
  staged.current=structuredClone(action);setBlocked(true);setError('');return execute();
 },[execute]);
 return {submit,recover:execute,pending:ready&&(blocked||!!command),placement:uncertain?null:command,error:ready?error:''};
}
