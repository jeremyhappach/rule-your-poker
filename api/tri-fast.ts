import {createClient} from '@supabase/supabase-js';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {triLocalOperation} from '../server/triFast.js';
export default async function handler(req:IncomingMessage&{body?:unknown},res:ServerResponse){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
 try{
  if(req.method!=='POST'){res.statusCode=405;throw Error('tri_towers:method');}
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host){res.statusCode=403;throw Error('tri_towers:origin');}
  const token=/^Bearer (\S+)$/.exec(req.headers.authorization??'')?.[1];
  if(!token){res.statusCode=401;throw Error('tri_towers:authentication_required');}
  const url=process.env.RUN21_SUPABASE_URL,key=process.env.RUN21_SUPABASE_SERVICE_ROLE_KEY;
  if(url!=='https://xvhmbuppghwmwpwrkzao.supabase.co'||!key){res.statusCode=503;throw Error('tri_towers:unavailable');}
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.auth.getUser(token);
  if(error||!data.user){res.statusCode=401;throw Error('tri_towers:authentication_required');}
  let raw='';
  if(req.body!==undefined)raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);
  else for await(const chunk of req){raw+=chunk;if(raw.length>4096)throw Error('tri_towers:request_size');}
  if(raw.length>4096)throw Error('tri_towers:request_size');
  const body=JSON.parse(raw);
  if(!body||typeof body!=='object'||Array.isArray(body))throw Error('tri_towers:invalid_request');
  const rpc=async(name:string,args:Record<string,unknown>)=>{
   const result=await db.rpc(name,args);
   if(result.error){if(result.status>=500||!result.error.code)res.statusCode=503;throw Error(result.error.message);}
   return result.data;
  };
  const value=await triLocalOperation(rpc,data.user.id,body);res.statusCode=200;res.end(JSON.stringify(value));
 }catch(e){
  if(res.statusCode===200)res.statusCode=409;
  const message=e instanceof Error&&/^(tri_towers|arcade|account):/.test(e.message)?e.message:'tri_towers:request_failed';
  res.end(JSON.stringify({error:message}));
 }
}
