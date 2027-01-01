import {isKidsGame,isKidsPath} from '../src/lib/kidsAccess.js';
import {requestTrace} from './connectivity.js';

export const PAGE_SESSION_COOKIE='__Host-ptown-page-session';
export interface PageAccount {userId:string;enabled:boolean;kid:boolean;revision:number}
const backend='https://xvhmbuppghwmwpwrkzao.supabase.co';

/** Auth verifies identity; a fresh database read decides access on every request. */
export async function readPageAccount(token:string,serviceKey:string,request=fetch,trace=requestTrace(undefined)):Promise<PageAccount|null>{
 const headers={apikey:serviceKey,Authorization:'Bearer '+token};
 const user=await trace.stage('gate_authentication',3000,async()=>{
  const response=await request(backend+'/auth/v1/user',{headers,cache:'no-store',signal:trace.signal});
  return response.ok?await response.json():null;
 });
 if(typeof user?.id!=='string')return null;
 const account=await trace.stage('gate_account_rpc',6000,async()=>{
 const response=await request(backend+'/rest/v1/rpc/account_server_access',{
  method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},
  body:JSON.stringify({p_actor:user.id}),cache:'no-store',signal:trace.signal,
 });
 if(!response.ok)throw Error('Account service unavailable');
 return response.json();
 });
 if(account?.userId!==user.id||typeof account.kid!=='boolean'||typeof account.enabled!=='boolean')throw Error('Account service unavailable');
 return account;
}
export function kidApiAllowed(path:string,body:unknown):boolean{
 if(path!=='/api/arcade'||!body||typeof body!=='object')return false;
 const input=body as Record<string,unknown>;
 if(!isKidsGame(input.game)||typeof input.op!=='string')return false;
 // Never fall through to the generic games for the shared course/throw APIs.
 if(input.multiplayer!==undefined||input.practice!==undefined||input.stake!==undefined||input.realMoney!==undefined)return false;
 if(input.game==='frolf')return false; // Solo Frolf travels as hill-country + frolf:true.
 if(input.game==='hill-country'){
  if(input.frolf!==undefined&&input.frolf!==true)return false;
  if(input.op==='create')return input.mode==='arcade';
  if(input.frolf===true)return input.mode===undefined&&['lobby','read','begin','finish','stroke','abandon'].includes(input.op);
  return input.mode===undefined&&['access','lobby','read','begin','finish','stroke','abandon'].includes(input.op);
 }
 if(input.game==='bowling'||input.game==='darts'){
  if(input.mode!==undefined||input.frolf!==undefined)return false;
  return ['leaderboard','start','state','throw','abandon'].includes(input.op)
    ||input.game==='darts'&&input.op==='height';
 }
 // Charlie must read saved difficulty before starting. Other games may use
 // "defaults" for writes, so this read belongs only to Charlie's allowlist.
 return ['leaderboard','start','state','action'].includes(input.op)
  ||input.game==='charlies-challenge'&&input.op==='defaults';
}
export {isKidsPath};
