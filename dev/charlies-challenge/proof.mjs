import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {build} from 'esbuild';
import pg from 'file:///C:/Users/jerem/source/repos/rule-your-poker/qualification.local/tri-towers/tools/node_modules/pg/lib/index.js';
fs.mkdirSync('dev/charlies-challenge/evidence',{recursive:true});
await build({entryPoints:['src/lib/charliesChallenge/core.ts','server/charliesChallenge/service.ts','src/lib/charliesChallenge/rules.ts'],outdir:'dev/charlies-challenge/evidence/bundle',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {createRun,applyIntent,advance}=await import('./evidence/bundle/src/lib/charliesChallenge/core.mjs');
const {configuration,LEGACY_VERSION}=await import('./evidence/bundle/src/lib/charliesChallenge/rules.mjs');
const sql=fs.readFileSync('supabase/charlies-challenge/candidate.sql','utf8');
const connect=async database=>{const c=new pg.Client({host:'127.0.0.1',port:55439,user:'tri_test',database});await c.connect();return c;};
const database='charlie_'+Date.now();
const passed=[];
const pass=s=>{passed.push(s);console.log('PASS '+s);};
const q=s=>"'"+JSON.stringify(s).replaceAll("'","''")+"'::jsonb";
const actor=randomUUID(),other=randomUUID(),run=randomUUID(),request=randomUUID(),command=randomUUID();
const config=configuration('blue','simple',LEGACY_VERSION);
let s=createRun(run,actor,'blue','simple',1000,()=>0,LEGACY_VERSION);
while(s.status==='active'){
 if(s.phase==='question')s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},s.updatedAt+1,()=>0);
 else if(s.phase==='chase')s=advance(s,s.phaseAt+s.config.rules.chaseMs,()=>0);
 else if(s.phase==='entrance')s=advance(s,s.deadline,()=>0);
 else if(s.phase==='battle'){if(s.cue==='windup'){s=applyIntent(s,{type:'dodge'},s.deadline-100,()=>0);s=advance(s,s.deadline,()=>0);}else{s=applyIntent(s,{type:'attack'},s.updatedAt+1,()=>0);if(s.phase==='battle')s=advance(s,s.deadline,()=>0);}}
 else s=advance(s,s.deadline,()=>0);
}
assert.equal(s.phase,'victory');
const initial=createRun(run,actor,'blue','simple',1000,()=>0,LEGACY_VERSION);
const unattended=advance(applyIntent(initial,{type:'answer',value:initial.question.answer,questionId:initial.question.id},1001,()=>0),1e9,()=>0);
assert.equal(unattended.phase,'game_over');
const finalScore=s.score;
// All fixture creation and calls are rollback-contained, including deployed proof use.
const proof=`
DO $proof$
DECLARE actor uuid:='${actor}'; other_actor uuid:='${other}'; r jsonb; result jsonb; c jsonb:=${q(config)}; state_i jsonb; current_id uuid; denied boolean; t record; before_count bigint;
BEGIN
 INSERT INTO auth.users(id) VALUES(actor),(other_actor);
 INSERT INTO public.account_access(user_id,enabled,ever_enabled) VALUES(actor,true,true),(other_actor,true,true) ON CONFLICT(user_id) DO UPDATE SET enabled=true,ever_enabled=true;
 INSERT INTO public.profiles(id,username,is_active,is_superuser) VALUES(actor,'Charlie rollback proof',true,false),(other_actor,'Charlie other proof',true,false) ON CONFLICT(id) DO UPDATE SET is_active=true;
 UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp();
 CREATE FUNCTION private.charlie_proof_no_writes() RETURNS trigger LANGUAGE plpgsql AS $guard$ BEGIN RAISE EXCEPTION 'Unexpected non-Arcade write: %',TG_TABLE_NAME; END $guard$;
 FOR t IN SELECT schemaname,tablename FROM pg_tables WHERE schemaname IN('public','private') AND tablename NOT LIKE 'arcade_%' LOOP
  EXECUTE format('CREATE TRIGGER charlie_no_writes BEFORE INSERT OR UPDATE OR DELETE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION private.charlie_proof_no_writes()',t.schemaname,t.tablename);
 END LOOP;
 UPDATE private.arcade_rulesets SET enabled=false WHERE id='charlies-challenge/1';
 denied:=false;BEGIN PERFORM public.arcade_charlie_start(actor,'${request}',c);EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'closed admission failed';END IF;
 UPDATE private.arcade_rulesets SET enabled=true WHERE id='charlies-challenge/1';
 FOR t IN SELECT unnest(ARRAY['anon','authenticated']) role LOOP
  EXECUTE 'SET LOCAL ROLE '||t.role;denied:=false;BEGIN PERFORM public.arcade_charlie_start(actor,'${request}',c);EXCEPTION WHEN insufficient_privilege THEN denied:=true;END;RESET ROLE;IF NOT denied THEN RAISE EXCEPTION 'browser permission failed';END IF;
 END LOOP;
 r:=public.arcade_charlie_start(actor,'${request}',c);current_id:=(r->>'id')::uuid;
 IF (public.arcade_charlie_start(actor,'${request}',c)->>'id')::uuid<>current_id THEN RAISE EXCEPTION 'start replay failed';END IF;
 denied:=false;BEGIN PERFORM public.arcade_charlie_start(actor,'${request}',c||'{"hero":"red"}');EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'fingerprint failed';END IF;
 denied:=false;BEGIN PERFORM public.arcade_load(other_actor,current_id);EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'owner failed';END IF;
 state_i:=${q(s)}||jsonb_build_object('id',current_id,'owner',actor);
 denied:=false;BEGIN PERFORM public.arcade_charlie_commit(actor,current_id,0,state_i||'{"score":999999}');EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'score tamper failed';END IF;
 CREATE FUNCTION private.charlie_proof_fail_result() RETURNS trigger LANGUAGE plpgsql AS $fail$ BEGIN RAISE EXCEPTION 'Injected failure';END $fail$;
 CREATE TRIGGER charlie_fail_result BEFORE INSERT ON private.arcade_results FOR EACH ROW WHEN(NEW.game='charlies-challenge') EXECUTE FUNCTION private.charlie_proof_fail_result();
 denied:=false;BEGIN PERFORM public.arcade_charlie_commit(actor,current_id,0,state_i,'${command}','win');EXCEPTION WHEN OTHERS THEN denied:=true;END;
 IF NOT denied OR (SELECT revision FROM private.arcade_runs WHERE id=current_id)<>0 OR EXISTS(SELECT 1 FROM private.arcade_command_receipts WHERE request_id='${command}') THEN RAISE EXCEPTION 'atomic rollback failed';END IF;
 DROP TRIGGER charlie_fail_result ON private.arcade_results;DROP FUNCTION private.charlie_proof_fail_result();
 result:=public.arcade_charlie_commit(actor,current_id,0,state_i,'${command}','win');IF result->>'outcome'<>'committed' OR (result#>>'{record,score}')::int<>${finalScore} THEN RAISE EXCEPTION 'win failed';END IF;
 IF public.arcade_charlie_commit(actor,current_id,0,state_i,'${command}','win')->>'outcome'<>'duplicate' THEN RAISE EXCEPTION 'duplicate failed';END IF;
 IF public.arcade_charlie_commit(actor,current_id,0,state_i)->>'outcome'<>'conflict' THEN RAISE EXCEPTION 'terminal failed';END IF;
 denied:=false;BEGIN UPDATE private.arcade_results SET score=0 WHERE run_id=current_id;EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'immutable failed';END IF;
 r:=public.arcade_charlie_start(other_actor,gen_random_uuid(),c);PERFORM public.arcade_charlie_commit(other_actor,(r->>'id')::uuid,0,state_i||jsonb_build_object('id',r->>'id','owner',other_actor));
 result:=public.arcade_charlie_board(actor,'simple','all');IF jsonb_array_length(result->'rows')<2 OR (result#>>'{self,score}')::int<>${finalScore} THEN RAISE EXCEPTION 'board failed';END IF;
 IF (SELECT count(DISTINCT e->>'rank') FROM jsonb_array_elements(result->'rows') e WHERE (e->>'score')::int=${finalScore})<>1 THEN RAISE EXCEPTION 'ties failed';END IF;
 IF public.arcade_charlie_board(actor,'challenge','all')->'self'<>'null'::jsonb THEN RAISE EXCEPTION 'difficulty separation failed';END IF;
 PERFORM public.arcade_charlie_board(actor,'simple','30');
 r:=public.arcade_charlie_start(actor,gen_random_uuid(),c);IF (r->>'id')::uuid=current_id THEN RAISE EXCEPTION 'successor failed';END IF;
 IF public.arcade_charlie_start(actor,'${request}',c)->>'id'<>current_id::text THEN RAISE EXCEPTION 'late replay failed';END IF;
 IF public.arcade_charlie_commit(actor,current_id,0,state_i,'${command}','win')->>'outcome'<>'duplicate' THEN RAISE EXCEPTION 'late commit replay failed';END IF;
 state_i:=${q(initial)}||jsonb_build_object('id',r->>'id','owner',actor,'status','abandoned');
 PERFORM public.arcade_charlie_commit(actor,(r->>'id')::uuid,0,state_i);
 IF EXISTS(SELECT 1 FROM private.arcade_results WHERE run_id=(r->>'id')::uuid) THEN RAISE EXCEPTION 'abandon ranked';END IF;
 r:=public.arcade_charlie_start(actor,gen_random_uuid(),c);
 state_i:=${q(unattended)}||jsonb_build_object('id',r->>'id','owner',actor);
 denied:=false;BEGIN PERFORM public.arcade_charlie_commit(NULL,(r->>'id')::uuid,0,state_i,NULL,NULL,gen_random_uuid());EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'recovery authentication failed';END IF;
 UPDATE private.arcade_recovery_state SET token='${command}',claimed=true,expires_at=clock_timestamp()+interval '1 minute';
 result:=public.arcade_charlie_commit(NULL,(r->>'id')::uuid,0,state_i,NULL,NULL,'${command}');
 IF result->>'outcome'<>'committed' OR result#>>'{record,state,phase}'<>'game_over' OR result#>>'{record,state,lives}'<>'0' THEN RAISE EXCEPTION 'zero-client recovery failed';END IF;
 IF public.arcade_charlie_commit(NULL,(r->>'id')::uuid,0,state_i,NULL,NULL,'${command}')->>'outcome'<>'conflict' THEN RAISE EXCEPTION 'recovery replay failed';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(public.arcade_charlie_board(actor,'simple','all')->'rows') e WHERE e->>'runId'=r->>'id') THEN RAISE EXCEPTION 'loss ranked';END IF;
END $proof$;
`;
const candidate='BEGIN;\n'+sql+'\n'+proof+'\nROLLBACK;';
fs.writeFileSync('dev/charlies-challenge/evidence/candidate-proof.sql',candidate);
fs.writeFileSync('dev/charlies-challenge/evidence/installed-proof.sql','BEGIN;\n'+proof+'\nROLLBACK;');
if(process.argv.includes('--generate-only')){console.log('Generated rollback proof from the actual reducer');process.exit(0);}
const admin=await connect('template1');
await admin.query('CREATE DATABASE '+database+' TEMPLATE ptown_polish_1794161835570');await admin.end();
const db=await connect(database);
try{
 await db.query(candidate);pass('candidate rollback: closed admission, real roles, ownership, fingerprint, winner, tie, atomic failure, duplicate, replay, late replay, continuation, terminal, version/difficulty isolation, immutable result, unranked abandon, all non-Arcade write guards');
 assert.equal((await db.query("select to_regprocedure('public.arcade_charlie_start(uuid,uuid,jsonb)') x")).rows[0].x,null);pass('candidate DDL and synthetic data rolled back');
 await db.query(sql);await db.query('BEGIN;'+proof+'ROLLBACK;');pass('installed loopback authority passes identical proof');
 fs.writeFileSync('dev/charlies-challenge/evidence/database.json',JSON.stringify({database,passed},null,2));
}finally{await db.end();}
