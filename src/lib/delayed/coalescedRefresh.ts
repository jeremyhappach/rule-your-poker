/** One request in flight, with one follow-up for events received while it ran. */
export function coalescedRefresh(load:()=>Promise<void>){
 let pending:Promise<void>|undefined,dirty=false;
 return ()=>{
  dirty=true;
  if(!pending)pending=Promise.resolve().then(async()=>{
   try{do{dirty=false;await load();}while(dirty);}
   finally{pending=undefined;}
  });
  return pending;
 };
}
