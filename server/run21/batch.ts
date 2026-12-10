/** Bounded transport batching only. Every command still uses its game's existing
 * authoritative replay, receipt and atomic settlement operation. */
export async function run21Batch(actions:unknown,valid:(action:any)=>boolean,send:(action:any)=>Promise<any>){
 if(!Array.isArray(actions)||actions.length<1||actions.length>60||actions.some(a=>!a||!valid(a))||
  new Set(actions.map(a=>a.requestId)).size!==actions.length)throw Error('run21:invalid_batch');
 let last:any;const acceptedRequestIds:string[]=[];
 for(const action of actions){
  try{last=await send(action);acceptedRequestIds.push(action.requestId);}
  catch(e){if(!acceptedRequestIds.length)throw e;return {...last,acceptedRequestIds,batchError:e instanceof Error?e.message:'Run21 replay interrupted'};}
 }
 return {...last,acceptedRequestIds};
}
