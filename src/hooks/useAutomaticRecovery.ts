import {useEffect,useRef} from 'react';
import {recoveryDelay} from '@/lib/connectivity/attempt';

/** Only failed/uncertain work arms this lane. No healthy-path poll or request. */
export function useAutomaticRecovery(scope:string,needed:boolean,recover:()=>Promise<unknown>){
  const current=useRef({needed,recover});current.current={needed,recover};
  useEffect(()=>{
    if(!needed)return;
    let disposed=false,running=false,attempt=0,timer:ReturnType<typeof setTimeout>|undefined;
    const available=()=>!document.hidden&&navigator.onLine;
    const schedule=()=>{
      clearTimeout(timer);timer=undefined;
      if(disposed||running||!current.current.needed||!available())return;
      timer=setTimeout(run,recoveryDelay(attempt++));
    };
    const run=async()=>{
      timer=undefined;if(disposed||running||!available()||!current.current.needed)return;
      running=true;
      try{await current.current.recover();}catch{/* The action owner retains its error and immutable command. */}
      finally{running=false;schedule();}
    };
    const resume=()=>{if(available()&&!running){attempt=0;schedule();}else if(!available()){clearTimeout(timer);timer=undefined;}};
    window.addEventListener('online',resume);window.addEventListener('offline',resume);window.addEventListener('pageshow',resume);window.addEventListener('app:connectivity-restored',resume);document.addEventListener('visibilitychange',resume);
    schedule();
    return()=>{disposed=true;clearTimeout(timer);window.removeEventListener('online',resume);window.removeEventListener('offline',resume);window.removeEventListener('pageshow',resume);window.removeEventListener('app:connectivity-restored',resume);document.removeEventListener('visibilitychange',resume);};
  },[scope,needed]);
}
