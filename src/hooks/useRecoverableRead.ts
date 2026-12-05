import {useCallback,useEffect,useRef,useState} from 'react';
import {boundedAttempt} from '@/lib/connectivity/attempt';
import {useAutomaticRecovery} from './useAutomaticRecovery';
/** Entry inspection remains read-only; command recovery mounts only after ownership is known. */
export function useRecoverableRead<T>(scope:string,load:()=>Promise<T>){
 const [value,setValue]=useState<{scope:string;data:T}|null>(null),[error,setError]=useState('');
 const latest=useRef(load);latest.current=load;
 const generation=useRef(0),flight=useRef<Promise<void>|null>(null);
 const retry=useCallback(()=>{
  if(flight.current)return flight.current;
  const epoch=generation.current;
  const task=boundedAttempt(()=>latest.current()).then(v=>{if(epoch===generation.current){setValue({scope,data:v});setError('');}},e=>{if(epoch===generation.current)setError(e instanceof Error?e.message:'Unable to restore the game.');}).finally(()=>{if(flight.current===task)flight.current=null;});
  flight.current=task;return task;
 },[scope]);
 useEffect(()=>{generation.current++;setValue(null);setError('');void retry();return()=>{generation.current++;flight.current=null;};},[retry]);
 useAutomaticRecovery(scope,!!error,retry);
 return {value:value?.scope===scope?value.data:null,error,retry};
}
