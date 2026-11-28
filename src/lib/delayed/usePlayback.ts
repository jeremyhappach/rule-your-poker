import {useEffect,useRef,useState} from 'react';
export function useVisible(){
 const [active,setActive]=useState(!document.hidden&&navigator.onLine);
 useEffect(()=>{const update=()=>setActive(!document.hidden&&navigator.onLine);document.addEventListener('visibilitychange',update);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{document.removeEventListener('visibilitychange',update);window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
 return active;
}
export function usePlayback(duration:number,key:string,presentationEnabled=true,resume=false){
 const visible=useVisible(),active=visible&&presentationEnabled,[frame,setFrame]=useState({key,elapsed:0}),origin=useRef<number|null>(null),spent=useRef(0);
 useEffect(()=>{origin.current=null;spent.current=0;setFrame({key,elapsed:0});},[key]);
 useEffect(()=>{if(!active){origin.current=null;return;}if(frame.key===key&&frame.elapsed>=duration)return;const offset=resume?spent.current:0;origin.current=performance.now();const id=setInterval(()=>{const elapsed=Math.min(duration,offset+performance.now()-(origin.current??performance.now()));spent.current=elapsed;setFrame({key,elapsed});if(elapsed>=duration)clearInterval(id);},50);return()=>clearInterval(id);},[active,duration,key,resume]);
 const elapsed=frame.key===key?frame.elapsed:0;
 return {elapsed,active,done:active&&elapsed>=duration};
}
