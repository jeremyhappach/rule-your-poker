import pg from 'file:///C:/Users/jerem/source/repos/rule-your-poker/qualification.local/tri-towers/tools/node_modules/pg/lib/index.js';
import fs from 'node:fs';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {charlieOperation,synchronizeCharlie} from './evidence/bundle/server/charliesChallenge/service.mjs';
import {applyIntent} from './evidence/bundle/src/lib/charliesChallenge/core.mjs';
const {database}=JSON.parse(fs.readFileSync('dev/charlies-challenge/evidence/database.json','utf8'));
if(!/^charlie_\d+$/.test(database))throw Error('Disposable database only');
const connect=async()=>{const c=new pg.Client({host:'127.0.0.1',port:55439,user:'tri_test',database});await c.connect();return c;};
const a=await connect(),b=await connect(),actor=randomUUID(),token=randomUUID();
const rpc=c=>async(name,args)=>(await c.query('select public.'+name+'('+Object.keys(args).map((k,i)=>k+'=>$'+(i+1)).join(',')+') value',Object.values(args))).rows[0].value;
try{
 await a.query('INSERT INTO auth.users(id) VALUES($1)',[actor]);await a.query('INSERT INTO public.account_access(user_id,enabled,ever_enabled) VALUES($1,true,true) ON CONFLICT(user_id) DO UPDATE SET enabled=true,ever_enabled=true',[actor]);await a.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[actor]);
 await a.query("UPDATE private.arcade_rulesets SET enabled=true WHERE id='charlies-challenge/1'");await a.query('UPDATE private.arcade_recovery_state SET last_completed_at=clock_timestamp(),failure=NULL');
 const start={op:'start',hero:'blue',difficulty:'simple',requestId:randomUUID()},v=await charlieOperation(rpc(a),actor,start);assert.equal(v.phase,'question');assert.equal(v.question.answer,undefined);assert.equal((await charlieOperation(rpc(a),actor,start)).id,v.id);
 const answer=Function('return '+v.question.text.replace('−','-').replace('×','*'))();
 const body={op:'action',runId:v.id,requestId:randomUUID(),revision:v.revision,phaseKey:v.phase+':'+v.phaseAt,intent:{type:'answer',value:answer,questionId:v.question.id}};
 const raced=await Promise.allSettled([charlieOperation(rpc(a),actor,body),charlieOperation(rpc(b),actor,body)]);assert.ok(raced.some(r=>r.status==='fulfilled'));
 const fresh=await charlieOperation(rpc(a),actor,body);assert.equal(fresh.phase,'chase');assert.equal(Number((await a.query('SELECT count(*) n FROM private.arcade_command_receipts WHERE request_id=$1',[body.requestId])).rows[0].n),1);
 let row=await rpc(a)('arcade_load',{p_actor:actor,p_run:v.id});
 await a.query("UPDATE private.arcade_recovery_state SET token=$1,claimed=true,expires_at=clock_timestamp()+interval '1 minute'",[token]);
 row.server_at=Number(row.server_at)+1000000;
 const recovered=await synchronizeCharlie(rpc(a),row,null,token);assert.equal(recovered.state.phase,'game_over');assert.equal(recovered.state.lives,0);
 assert.equal((await synchronizeCharlie(rpc(a),recovered,null,token)).revision,recovered.revision);
 assert.equal(Number((await a.query('SELECT count(*) n FROM private.arcade_results WHERE run_id=$1',[v.id])).rows[0].n),1);
 console.log('PASS actual service: hidden answer, idempotent start, independent-connection same-command race, one receipt, zero-client recovery, one immutable result');
 fs.writeFileSync('dev/charlies-challenge/evidence/service.json',JSON.stringify({races:raced.map(r=>r.status),phase:recovered.state.phase,results:1},null,2));
}finally{await a.end();await b.end();}
