import {publicAssets} from './server/publicAssets.js';
import {linksAssets} from './src/lib/hillCountry/assets.mjs';
import {requestTrace} from './server/connectivity.js';
import {next} from '@vercel/functions';
import {PAGE_SESSION_COOKIE,readPageAccount,kidApiAllowed,isKidsPath} from './server/kidAccess.js';

export const config={runtime:'nodejs',matcher:['/((?!assets/|charlies-challenge/|river-city-run/|icons/|sounds/|audio/|fonts/).*)']};
const linksDownloads=new Set(Object.values<{key:string}>(linksAssets).map(asset=>'?linksAsset='+asset.key));
const json=(status:number,error:string)=>Response.json({error,redirect:'/kids'},{status,headers:{'Cache-Control':'no-store'}});
const redirect=(request:Request,path:string)=>new Response(null,{status:307,headers:{Location:new URL(path,request.url).href,'Cache-Control':'no-store'}});
export default async function middleware(request:Request){
 const url=new URL(request.url),path=url.pathname;
 // Public, immutable application assets contain no account or financial state.
 if(publicAssets.has(path)||path==='/build-manifest.json')return next();
 if(request.method==='GET'&&path==='/api/arcade'&&linksDownloads.has(url.search))return next();
 const api=path.startsWith('/api/')||path.startsWith('/__run21/')||path.startsWith('/__canasta/');
 // This endpoint verifies its own email tokens and session-sync bearer token.
 if(path==='/api/account-access')return next();
 const trace=requestTrace(request.headers.get('x-ptown-attempt'),process.env.PTOWN_CONNECTIVITY_TRACE==='1'||request.headers.get('x-ptown-diagnostics')==='1');
 let response:Response;
 try{response=await trace.stage('account_gate',8000,async()=>{
 const token=api?/^Bearer (\S+)$/.exec(request.headers.get('authorization')??'')?.[1]
  :request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(PAGE_SESSION_COOKIE+'='))?.slice(PAGE_SESSION_COOKIE.length+1);
 // The push scheduler has a separate secret and no end-user authority.
 if(path==='/api/web-push'&&process.env.CRON_SECRET&&token===process.env.CRON_SECRET)return next();
 if(!token){
  if(api)return json(401,'account:authentication_required');
  return path==='/'||path==='/auth'||path==='/verify-email'?next():redirect(request,'/auth?next='+encodeURIComponent(path+url.search));
 }
  const key=process.env.RUN21_SUPABASE_SERVICE_ROLE_KEY;
  if(!key||process.env.RUN21_SUPABASE_URL!=='https://xvhmbuppghwmwpwrkzao.supabase.co')throw Error('unavailable');
  const account=await readPageAccount(token,key,fetch,trace);
  if(!account)return api?json(401,'account:authentication_required'):(path==='/auth'?next():redirect(request,'/auth?next='+encodeURIComponent(path+url.search)));
  if(account.kid){
   if(api){
    const body=await request.clone().json().catch(()=>null);
    return account.enabled&&request.method==='POST'&&kidApiAllowed(path,body)?next():json(403,'account:kids_only');
   }
   return isKidsPath(path)?next():redirect(request,'/kids');
  }
  if(api&&!account.enabled)return json(403,'account:access_disabled');
  return next();
 });
 }catch{response=api?json(503,'account:unavailable'):new Response('Account access could not be checked. Please reload.',{status:503,headers:{'Cache-Control':'no-store'}});}
 if(api){response.headers.set('x-ptown-gate-id',trace.id);if(!response.headers.has('x-middleware-next'))response.headers.set('x-ptown-request-id',trace.id);}
 trace.finish(response.status>=400);return response;
}
