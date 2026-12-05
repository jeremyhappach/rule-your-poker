/** Bounds waiting, not transaction lifetime. A timeout never proves non-commit. */
export class UncertainConnection extends Error {
  constructor(){super('Connection interrupted. Recovering automatically…');}
}
export function boundedAttempt<T>(work:(signal:AbortSignal)=>PromiseLike<T>,ms=10000,parent?:AbortSignal):Promise<T>{
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>;
  let cancel:()=>void;
  const interrupted=new Promise<never>((_,reject)=>{
    cancel=()=>{controller.abort();reject(new UncertainConnection());};
    timer=setTimeout(cancel,ms);
    parent?.addEventListener('abort',cancel,{once:true});
  });
  const task=Promise.resolve().then(()=>{
    if(parent?.aborted){cancel();throw new UncertainConnection();}
    return work(controller.signal);
  });
  return Promise.race([task,interrupted]).finally(()=>{clearTimeout(timer);parent?.removeEventListener('abort',cancel);});
}
export const recoveryDelay=(attempt:number)=>Math.min(30000,1000*2**Math.min(attempt,5));
