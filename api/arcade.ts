import {createClient} from '@supabase/supabase-js';
import {createHmac} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {serveLinksAsset} from '../server/hillCountry/assets.mjs';
import {arcadeOperation,boxdropShortcut,quintzeeShortcut,triShortcut,takeTwoShortcut,tripFlipShortcut} from '../server/arcade/service.js';
export default async function handler(req:IncomingMessage&{body?:unknown},res:ServerResponse){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
 const started=performance.now(),timings:string[]=[];
 try{
  if(req.method==='GET'&&await serveLinksAsset(req,res))return;
  if(req.method!=='POST')throw Error('arcade:method');
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)throw Error('arcade:origin');
  const token=/^Bearer (\S+)$/.exec(req.headers.authorization??'')?.[1];
  if(!token){res.statusCode=401;throw Error('arcade:authentication_required');}
  const url=process.env.RUN21_SUPABASE_URL,key=process.env.RUN21_SUPABASE_SERVICE_ROLE_KEY;
  if(url!=='https://xvhmbuppghwmwpwrkzao.supabase.co'||!key){res.statusCode=503;throw Error('arcade:unavailable');}
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const authAt=performance.now();const {data,error}=await db.auth.getUser(token);timings.push(`auth;dur=${(performance.now()-authAt).toFixed(1)}`);if(error||!data.user){res.statusCode=401;throw Error('arcade:authentication_required');}
  let raw='';
  if(req.body!==undefined)raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);
  else for await(const chunk of req){raw+=chunk;if(raw.length>262144)throw Error('arcade:request_size');}
  if(raw.length>262144)throw Error('arcade:request_size');
  let body;try{body=JSON.parse(raw);}catch(e){if(raw.length>4096)throw Error('arcade:request_size');throw e;}
  const drill=body?.game==='hill-country'&&body.practice===true;
  if(raw.length>65536&&!drill)throw Error('arcade:request_size');
  if(raw.length>4096&&!drill&&!(body?.game==='run21'&&body.op==='fast_actions'))throw Error('arcade:request_size');
  if(body?.game==='hill-country'){
    const {hillArcade}=await import('../server/hillCountry/arcade.mjs');
    const golfRpc=async(name:string,args:Record<string,unknown>)=>{
      const {data:row,error,status}=await db.rpc(name,args);
      if(error){res.statusCode=status>=500?503:409;throw Error('arcade:database_rejected');}
      return row;
    };
    if(body.multiplayer===true){
      const {hillMatch}=await import('../server/hillCountry/matches.mjs');
      const result=await hillMatch(golfRpc,data.user.id,body);
      res.statusCode=200;res.end(JSON.stringify(result));return;
    }
    const practiceKey=drill?createHmac('sha256',key).update('ptown/hill-country/practice/v1').digest():undefined;
    const result=await hillArcade(golfRpc,data.user.id,body,practiceKey);
    res.statusCode=200;res.end(JSON.stringify(result));return;
  }
  const rpc=async(name:string,args:Record<string,unknown>)=>{
   const at=performance.now();const {data,error,status}=await db.rpc(name,args);timings.push(`${name};dur=${(performance.now()-at).toFixed(1)}`);if(error){if(!error.code||status>=500)res.statusCode=503;throw Error(error.message.startsWith('arcade:')?error.message:'arcade:database_rejected');}return data;
  };
  if(body?.game==='shootin-stick'){
    const {stick}=await import('../server/arcade/stick.mjs');
    res.statusCode=200;res.end(JSON.stringify(await stick(rpc,data.user.id,body)));return;
  }
  if(body?.game==='darts'&&body.multiplayer===true){
    const {dartsMatch}=await import('../server/arcade/dartsMatch.mjs');
    const result=await dartsMatch(rpc,data.user.id,body);
    res.statusCode=200;res.end(JSON.stringify(result));return;
  }
  if(body?.game==='bowling'||body?.game==='darts'){
    const {arcadeThrows}=await import('../server/arcade/throws.mjs');
    const result=await arcadeThrows(rpc,data.user.id,body);
    res.statusCode=200;res.end(JSON.stringify(result));return;
  }
  const profileAt=performance.now();
  const skipProfile=body.game==='chucky-showdown'||boxdropShortcut(body)||quintzeeShortcut(body)||['357-drop','crib-lab','mega-card-golf'].includes(body.game)&&['state','action'].includes(body.op);
  const name=skipProfile||triShortcut(body)||takeTwoShortcut(body)||tripFlipShortcut(body)?Promise.resolve('You'):Promise.resolve(db.from('profiles').select('username').eq('id',data.user.id).single()).then(profile=>{timings.push(`profile;dur=${(performance.now()-profileAt).toFixed(1)}`);return profile.data?.username??'You';});
  // Display name does not admit a command. Auth is complete; RPC access checks stay intact.
  const displayName=body.game==='run21'?name:await name;
  const [result]=await Promise.all([arcadeOperation(rpc,data.user.id,displayName,body),name]);
  if(body.game==='tri-towers'||body.game==='run21'||body.game==='take-two'||body.game==='357-drop')res.setHeader('Server-Timing',[...timings,`total;dur=${(performance.now()-started).toFixed(1)}`].join(', '));
  res.statusCode=200;res.end(JSON.stringify(result));
 }catch(error){
  if(res.statusCode===200)res.statusCode=409;
  const message=error instanceof Error&&error.message.startsWith('arcade:')?error.message:'arcade:request_failed';
  res.end(JSON.stringify({error:message}));
 }
}

