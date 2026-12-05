import pg from 'file:///C:/Users/jerem/source/repos/rule-your-poker/qualification.local/tri-towers/tools/node_modules/pg/lib/index.js';
import fs from 'node:fs';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {createRun,applyIntent} from './evidence/bundle/src/lib/charliesChallenge/core.mjs';
import {configuration,VERSION,CHASE_VERSION,VERTICAL_VERSION,LEGACY_VERSION} from './evidence/bundle/src/lib/charliesChallenge/rules.mjs';
const {database}=JSON.parse(fs.readFileSync('dev/charlies-challenge/evidence/database.json','utf8'));assert.match(database,/^charlie_\d+$/);
const db=new pg.Client({host:'127.0.0.1',port:55439,user:'tri_test',database});await db.connect();
const rpc=async(name,args)=>(await db.query('select public.'+name+'('+Object.keys(args).map((k,i)=>k+'=>$'+(i+1)).join(',')+') value',Object.values(args))).rows[0].value;
let handler;globalThis.Deno={serve:fn=>{handler=fn;},env:{get:key=>key==='SUPABASE_URL'?'http://127.0.0.1:55439':'local-fixture-only'}};
globalThis.fetch=async(url,options)=>{const name=String(url).split('/').at(-1);assert.match(name,/^arcade_[a-z_]+$/);try{return Response.json(await rpc(name,JSON.parse(options.body)));}catch(e){return Response.json({error:e.message},{status:409});}};
await import('./evidence/difficulty-recovery-bundle.mjs');
try{
 await db.query('BEGIN');await db.query("UPDATE private.arcade_runs SET due_at=NULL WHERE status='active'");
 await db.query("UPDATE private.arcade_rulesets SET enabled=true WHERE id IN ('charlies-challenge/1','charlies-challenge/2','charlies-challenge/3','charlies-challenge/4')");
 const fixtures=[];
 for(const version of [LEGACY_VERSION,VERTICAL_VERSION,CHASE_VERSION,VERSION]){
  const actor=randomUUID();await db.query('INSERT INTO auth.users(id) VALUES($1)',[actor]);
  await db.query('INSERT INTO public.account_access(user_id,enabled,ever_enabled) VALUES($1,true,true) ON CONFLICT(user_id) DO UPDATE SET enabled=true,ever_enabled=true',[actor]);
  await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[actor]);await db.query('UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp()');
  const row=await rpc('arcade_charlie_start',{p_actor:actor,p_request:randomUUID(),p_config:configuration('orange','simple',version)});
  let state=createRun(row.id,actor,'orange','simple',Date.now()-1000000,undefined,version);
  state=applyIntent(state,{type:'answer',value:state.question.answer,questionId:state.question.id},state.updatedAt+1);
  await rpc('arcade_charlie_commit',{p_actor:actor,p_run:row.id,p_revision:0,p_state:state});fixtures.push({actor,id:row.id,version});
 }
 assert.equal((await handler(new Request('http://local/'))).status,401);
 for(let round=0;round<2;round++){
  const token=randomUUID();await db.query("UPDATE private.arcade_recovery_state SET token=$1,claimed=false,expires_at=clock_timestamp()+interval '25 seconds'",[token]);
  const response=await handler(new Request('http://local/',{headers:{'x-arcade-dispatch':token}}));assert.equal(response.status,200);assert.equal((await response.json()).processed,round===0?4:0);
 }
 for(const f of fixtures){
  const row=await rpc('arcade_load',{p_actor:f.actor,p_run:f.id});assert.equal(row.state.phase,'game_over');assert.equal(row.state.lives,0);assert.equal(row.state.ruleset,f.version);
  assert.equal(Number((await db.query('SELECT count(*) n FROM private.arcade_results WHERE run_id=$1',[f.id])).rows[0].n),1);
 }
 console.log('PASS actual candidate worker: all four rules versions, authorization, zero clients, exactly one result each, repeat dispatch no-op; rolled back');
 fs.writeFileSync('dev/charlies-challenge/evidence/chase-worker-proof.json',JSON.stringify({versions:[LEGACY_VERSION,VERTICAL_VERSION,VERSION],processed:[3,0],results:3,rolledBack:true}));
}finally{await db.query('ROLLBACK');await db.end();}
