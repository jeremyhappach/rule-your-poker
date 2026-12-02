import {isKidsGame,isKidsPath} from '../src/lib/kidsAccess.js';

export const PAGE_SESSION_COOKIE='__Host-ptown-page-session';
export interface PageAccount {userId:string;enabled:boolean;kid:boolean;revision:number}
const backend='https://xvhmbuppghwmwpwrkzao.supabase.co';

/** Auth verifies identity; a fresh database read decides access on every request. */
export async function readPageAccount(token:string,serviceKey:string,request=fetch):Promise<PageAccount|null>{
 const headers={apikey:serviceKey,Authorization:'Bearer '+token};
 const userResponse=await request(backend+'/auth/v1/user',{headers,cache:'no-store'});
 if(!userResponse.ok)return null;
 const user=await userResponse.json();if(typeof user?.id!=='string')return null;
 const response=await request(backend+'/rest/v1/rpc/account_server_access',{
  method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},
  body:JSON.stringify({p_actor:user.id}),cache:'no-store',
 });
 if(!response.ok)throw Error('Account service unavailable');
 const account=await response.json();
 if(account?.userId!==user.id||typeof account.kid!=='boolean'||typeof account.enabled!=='boolean')throw Error('Account service unavailable');
 return account;
}
export function kidApiAllowed(path:string,body:unknown):boolean{
 if(path!=='/api/arcade'||!body||typeof body!=='object')return false;
 const input=body as Record<string,unknown>;
 return isKidsGame(input.game)&&['leaderboard','start','state','action'].includes(String(input.op));
}
export {isKidsPath};
