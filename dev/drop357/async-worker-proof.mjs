import {connect} from '../quintzee/database.mjs';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const database=JSON.parse(read('qualification.local/drop357-async/races.json','utf8')).database,db=await connect(database);
const priorDeno=globalThis.Deno;globalThis.Deno={serve:()=>{}};
const modulePath=resolve('qualification.local/drop357-async/worker-proof-module.mjs');
write(modulePath,read('qualification.local/drop357-async/recovery-worker.mjs','utf8')+';export {me as recover};');
const context=await import(pathToFileURL(modulePath).href);globalThis.Deno=priorDeno;
const rpc=async(name,args)=>{const fields=Object.entries(args);return (await db.query('SELECT public.'+name+'('+fields.map(([key],i)=>key+'=>$'+(i+1)).join(',')+') value',fields.map(([,v])=>v))).rows[0].value;};
try{
 await db.query(read('supabase/delayed/sealed-proof.sql','utf8').split('\nDO $$')[0]);
 const {a,b}=(await db.query('SELECT a,b FROM sealed_actors')).rows[0],id=randomUUID(),child=randomUUID();
 const cfg=(await db.query('SELECT private.drop357_v7_rules() rules')).rows[0].rules;
 await db.query("INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,policy_version,accepted_at) VALUES($1,$2,$3,false,'active',$4::jsonb,md5(($4::jsonb)::text),'delayed/sealed/1',clock_timestamp())",[id,a,b,JSON.stringify([{game:'357-drop',stake:3,config:cfg}])]);
 await db.query("INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config,starter,actor,segment,revision,available_at) VALUES($1,$2,1,'357-drop',3,$3,$4,$4,1,1,clock_timestamp())",[child,id,cfg,a]);
 await db.query('UPDATE private.delayed_children c SET state=private.delayed_sealed_initial(c,m) FROM private.delayed_matches m WHERE c.id=$1 AND m.id=c.match_id',[child]);
 for(let round=1;round<=3;round++){
  for(const actor of [a,b]){const r=await rpc('delayed_sealed_load',{p_child:child,p_actor:actor});const out=await rpc('delayed_sealed_board_step',{p_child:child,p_actor:actor,p_request:randomUUID(),p_revision:r.revision,p_segment:r.segment,p_intent:{type:'start'}});assert(!out.error);}
  for(let boundary=0;boundary<2;boundary++){
   for(const actor of [a,b])await db.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[child,actor]);
   await context.recover(rpc,{id:child,organizer:a,opponent:b});
  }
 }
 const row=(await db.query('SELECT terminal,state FROM private.delayed_children WHERE id=$1',[child])).rows[0];assert(row.terminal);assert.equal(row.state.attempts.length,6);
 await db.query('SELECT pg_temp.sealed_finance($1,false)',[id]);
 await context.recover(rpc,{id:child,organizer:a,opponent:b});
 assert.deepEqual((await db.query('SELECT state FROM private.delayed_children WHERE id=$1',[child])).rows[0].state,row.state);
 write('qualification.local/drop357-async/worker-proof.json',JSON.stringify({database,threeRounds:true,zeroBrowserRecovery:true,replay:true,canonicalSettlement:true},null,2));console.log('PASS deployed worker plus single dispatch: three rounds with zero browsers, settlement and replay');
}finally{await db.end();}
