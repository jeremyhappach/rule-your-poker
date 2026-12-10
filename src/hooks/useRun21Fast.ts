import {useEffect,useRef,useState} from 'react';
import {IndexedRun21Queue,Run21Fast,type FastContext,type FastTransport} from '@/lib/run21/fastPlay';
export function useRun21Fast(scope:string,enabled:boolean,context:FastContext|null,transport:FastTransport){
 const [,render]=useState(0),options=useRef(transport),latest=useRef(context);options.current=transport;latest.current=context;
 const [controller,setController]=useState<Run21Fast|null>(null);
 useEffect(()=>{
  if(!enabled){setController(null);return;}
  const c=new Run21Fast('run21-fast:v1:'+scope,new IndexedRun21Queue(),{
   now:()=>options.current.now(),send:wire=>options.current.send(wire),...(transport.sendBatch?{sendBatch:(wires:Record<string,unknown>[])=>options.current.sendBatch!(wires)}:{}),refresh:()=>options.current.refresh(),uncertain:e=>options.current.uncertain(e),
  },()=>render(n=>n+1));setController(c);void c.restore(latest.current);
  const recover=()=>{if(!document.hidden)void c.recover();};
  window.addEventListener('online',recover);window.addEventListener('focus',recover);document.addEventListener('visibilitychange',recover);
  return()=>{c.dispose();window.removeEventListener('online',recover);window.removeEventListener('focus',recover);document.removeEventListener('visibilitychange',recover);};
 },[scope,enabled]);
 const signature=JSON.stringify(context);
 useEffect(()=>{controller?.observe(latest.current);},[controller,signature]);
 return {controller,board:controller?.board??null,placement:controller?.placement??null,pending:enabled&&(!controller?.ready||controller.blocked||controller.finished||controller.pending&&!controller.board),
  error:controller?.message??'',enqueue:(intent:Parameters<Run21Fast['enqueue']>[0])=>controller?.enqueue(intent),recover:()=>controller?.recover()};
}
