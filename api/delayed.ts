import {requestTrace,StageTimeout} from '../server/connectivity.js';
import {createClient} from '@supabase/supabase-js';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {delayedOperation} from '../server/delayed/service.js';

export default async function handler(req:IncomingMessage&{body?:unknown},res:ServerResponse){
 const trace=requestTrace(req.headers['x-ptown-attempt'],process.env.PTOWN_CONNECTIVITY_TRACE==='1'||req.headers['x-ptown-diagnostics']==='1');
 res.setHeader('x-ptown-request-id',trace.id);
 let failed=false;
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
 try{
  await trace.stage('request',8000,async()=>{
  if(req.method!=='POST'){res.statusCode=405;throw Error('delayed:method');}
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host){res.statusCode=403;throw Error('delayed:origin');}
  const token=/^Bearer (\S+)$/.exec(req.headers.authorization??'')?.[1];
  if(!token){res.statusCode=401;throw Error('delayed:authentication_required');}
  const url=process.env.RUN21_SUPABASE_URL,key=process.env.RUN21_SUPABASE_SERVICE_ROLE_KEY;
  if(url!=='https://xvhmbuppghwmwpwrkzao.supabase.co'||!key){res.statusCode=503;throw Error('delayed:unavailable');}
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:trace.signal})}});
  const {data,error}=await trace.stage('authentication',3000,()=>db.auth.getUser(token));
  if(error||!data.user){res.statusCode=401;throw Error('delayed:authentication_required');}
  const raw=await trace.stage('body',3000,async()=>{
  let raw='';
  if(req.body!==undefined)raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);
  else for await(const chunk of req){raw+=chunk;if(raw.length>65536)throw Error('delayed:request_size');}
  if(raw.length>65536)throw Error('delayed:request_size');
  return raw;});
  let body;try{body=JSON.parse(raw);}catch(e){if(raw.length>4096)throw Error('delayed:request_size');throw e;}
  if(raw.length>4096&&!(body?.game==='run21'&&body.op==='fast_actions'))throw Error('delayed:request_size');
  if(!body||typeof body!=='object'||Array.isArray(body))throw Error('delayed:invalid_request');
  const rpc=async(name:string,args:Record<string,unknown>)=>{
   const {data,error,status}=await trace.stage('rpc:'+name,6000,()=>db.rpc(name,args));
   if(error){if(status>=500)res.statusCode=503;throw Error(error.message.startsWith('delayed:')?error.message:'delayed:database_rejected');}
   return data;
  };
  // Identity comes only from verified Auth, never from request JSON.
  trace.setCommand(body.requestId);
  const result=await delayedOperation(rpc,data.user.id,body);
  res.statusCode=200;res.end(JSON.stringify(result));
  });
 }catch(error){
  failed=true;if(error instanceof StageTimeout)res.statusCode=504;
  if(res.statusCode===200)res.statusCode=409;
  res.end(JSON.stringify({error:error instanceof StageTimeout?'delayed:request_timeout':error instanceof Error&&error.message.startsWith('delayed:')?error.message:'delayed:request_failed'}));
 }finally{trace.finish(failed);}
}
