import {randomUUID} from 'node:crypto';

export class StageTimeout extends Error {constructor(){super('request_timeout');}}
/** Bounds waiting, not transaction lifetime. A timed-out command remains uncertain. */
export function requestTrace(attempt:unknown,verbose=false,emit:(row:unknown)=>void=console.warn){
 const id=randomUUID(),controller=new AbortController(),started=performance.now();
 const events:{stage:string;event:string;ms:number}[]=[];
 let failed=false,commandId:string|undefined;
 const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9-]{36}$/i.test(v)?v:undefined;
 const mark=(stage:string,event:string)=>{
  const row={stage,event,ms:Math.round(performance.now()-started)};events.push(row);
  // Opt-in traces survive a hard runtime termination; routine successes stay silent.
  if(verbose)emit({event:'ptown_connectivity_stage',requestId:id,attemptId:uuid(attempt),commandId,...row});
 };
 const stage=async<T>(name:string,ms:number,work:()=>PromiseLike<T>):Promise<T>=>{
  if(controller.signal.aborted)throw new StageTimeout();
  mark(name,'start');let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const value=await Promise.race([Promise.resolve().then(work),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{mark(name,'timeout');controller.abort();reject(new StageTimeout());},ms);})]);
   if(controller.signal.aborted)throw new StageTimeout();
   mark(name,'complete');return value;
  }catch(error){failed=true;if(!(error instanceof StageTimeout))mark(name,'failure');throw error;}
  finally{clearTimeout(timer);}
 };
 return {id,signal:controller.signal,stage,setCommand:(value:unknown)=>{commandId=uuid(value);},finish:(error=false)=>{
  if(error||failed||verbose)emit({event:'ptown_connectivity',requestId:id,attemptId:uuid(attempt),commandId,events});
 }};
}
