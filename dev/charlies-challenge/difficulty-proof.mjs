import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {build} from 'esbuild';
import pg from 'file:///C:/Users/jerem/source/repos/rule-your-poker/qualification.local/tri-towers/tools/node_modules/pg/lib/index.js';

const folder='dev/charlies-challenge/evidence';
fs.mkdirSync(folder,{recursive:true});
await build({entryPoints:['src/lib/charliesChallenge/core.ts','server/charliesChallenge/service.ts','src/lib/charliesChallenge/rules.ts'],outdir:folder+'/bundle',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {createRun,advance,applyIntent,obstacleAt,obstacleKind,routeObstacle,pizzaAt}=await import('./evidence/bundle/src/lib/charliesChallenge/core.mjs');
const {configuration,VERSION,CHASE_VERSION,VERTICAL_VERSION,LEGACY_VERSION}=await import('./evidence/bundle/src/lib/charliesChallenge/rules.mjs');
function move(s,lane,at){for(let i=0;s.lane!==lane&&i<2;i++)s=applyIntent(s,{type:'move',direction:lane==='left'||lane===null&&s.lane==='right'?'left':'right'},at,rng);return s;}
const rng=()=>0,q=x=>"'"+JSON.stringify(x).replaceAll("'","''")+"'::jsonb";
function victory(version,play='simple',math=play){
 let s=createRun(randomUUID(),randomUUID(),'blue',play,1000,rng,version,math);
 while(s.status==='active'){
  if(s.phase==='question')s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},s.updatedAt+1,rng);
  else if(s.phase==='chase'){
   while(s.obstacle<s.config.rules.obstacles){const kind=routeObstacle(s,s.obstacle);s=['left','right'].includes(kind)?move(s,kind,obstacleAt(s)-1):applyIntent(s,{type:kind},obstacleAt(s)-1,rng);s=advance(s,obstacleAt(s),rng);}
   if(version===VERSION)s=move(s,s.pizzaLane,pizzaAt(s)-1);s=advance(s,s.phaseAt+s.config.rules.chaseMs,rng);
  }else if(s.phase==='battle'&&s.cue==='windup'){
   s=applyIntent(s,version!==LEGACY_VERSION?{type:'dodge',cycle:s.cycle,direction:s.blockedSide==='left'?'right':'left'}:{type:'dodge'},s.deadline-100,rng);s=advance(s,s.deadline,rng);
  }else if(s.phase==='battle'&&s.cue==='open'){
   s=applyIntent(s,version!==LEGACY_VERSION?{type:'attack',cycle:s.cycle}:{type:'attack'},s.updatedAt+1,rng);
   if(s.phase==='battle')s=advance(s,s.deadline,rng);
  }else s=advance(s,s.deadline,rng);
 }
 assert.equal(s.score,4150);assert.equal(s.phase,'victory');return s;
}
const actor=randomUUID(),other=randomUUID(),request=randomUUID(),command=randomUUID();
const midWin=victory(VERTICAL_VERSION),midCfg=configuration('blue','simple',VERTICAL_VERSION);
const oldWin=victory(LEGACY_VERSION),newWin=victory(VERSION);
const init=createRun(newWin.id,actor,'blue','simple',1000,rng);
const loss=advance(applyIntent(init,{type:'answer',value:init.question.answer,questionId:init.question.id},1001,rng),1e9,rng);
const cfg=configuration('blue','simple'),oldCfg=configuration('blue','simple',LEGACY_VERSION);
const comboProof=['simple','standard','challenge'].flatMap(play=>['simple','standard','challenge'].map(math=>{const win=victory(VERSION,play,math);return "n:=public.arcade_charlie_start(actor,gen_random_uuid(),"+q(win.config)+"); PERFORM public.arcade_charlie_commit(actor,(n->>'id')::uuid,0,"+q(win)+"||jsonb_build_object('id',n->>'id','owner',actor)); IF public.arcade_charlie_board_v4(actor,'"+play+"','"+math+"','all')#>>'{self,score}'<>'4150' THEN RAISE EXCEPTION 'combination board failed';END IF;";})).join('\n');
const proofTemplate=`
DO $proof$
DECLARE actor uuid:='${actor}'; other_actor uuid:='${other}'; r jsonb; old_run jsonb; n jsonb; state_i jsonb; run_id uuid; denied boolean; t record; before_history text; after_history text;
BEGIN
 SELECT md5(coalesce(string_agg(to_jsonb(x)::text,'' ORDER BY id),'none')) INTO before_history FROM private.arcade_runs x WHERE game='charlies-challenge';
 INSERT INTO auth.users(id) VALUES(actor),(other_actor);
 INSERT INTO public.account_access(user_id,enabled,ever_enabled) VALUES(actor,true,true),(other_actor,true,true) ON CONFLICT(user_id) DO UPDATE SET enabled=true,ever_enabled=true;
 INSERT INTO public.profiles(id,username,is_active,is_superuser) VALUES(actor,'Charlie v4 proof',true,false),(other_actor,'Charlie peer proof',true,false) ON CONFLICT(id) DO UPDATE SET is_active=true;
 UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp();
 IF public.arcade_charlie_defaults(actor) IS DISTINCT FROM '{"mathDifficulty":"standard","gameplayDifficulty":"standard"}'::jsonb THEN RAISE EXCEPTION 'default step failed';END IF;
 UPDATE public.game_defaults SET charlie_math_difficulty='challenge',charlie_gameplay_difficulty='simple' WHERE game_type='charlies-challenge';
 IF public.arcade_charlie_defaults(actor) IS DISTINCT FROM '{"mathDifficulty":"challenge","gameplayDifficulty":"simple"}'::jsonb THEN RAISE EXCEPTION 'independent saved defaults failed';END IF;
 denied:=false;BEGIN UPDATE public.game_defaults SET charlie_math_difficulty='invalid' WHERE game_type='charlies-challenge';EXCEPTION WHEN check_violation THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'invalid default allowed';END IF;
 UPDATE public.game_defaults SET charlie_math_difficulty='standard',charlie_gameplay_difficulty='standard' WHERE game_type='charlies-challenge';
 CREATE FUNCTION private.charlie_v4_no_writes() RETURNS trigger LANGUAGE plpgsql AS $g$ BEGIN RAISE EXCEPTION 'Unexpected non-Arcade write: %',TG_TABLE_NAME; END $g$;
 FOR t IN SELECT schemaname,tablename FROM pg_tables WHERE schemaname IN('public','private') AND tablename NOT LIKE 'arcade_%' LOOP
  EXECUTE format('CREATE TRIGGER charlie_v4_no_writes BEFORE INSERT OR UPDATE OR DELETE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION private.charlie_v4_no_writes()',t.schemaname,t.tablename);
 END LOOP;
 IF strpos(pg_get_functiondef('public.arcade_charlie_start(uuid,uuid,jsonb)'::regprocedure),'require_kid_arcade')=0 OR strpos(pg_get_functiondef('public.arcade_charlie_board_v4(uuid,text,text,text)'::regprocedure),'require_kid_arcade')=0 THEN RAISE EXCEPTION 'Kids Arcade guard missing';END IF;
 UPDATE private.arcade_rulesets SET enabled=false WHERE id='charlies-challenge/4';
 denied:=false;BEGIN PERFORM public.arcade_charlie_start(actor,'${request}',${q(cfg)});EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'admission failed';END IF;
 UPDATE private.arcade_rulesets SET enabled=true WHERE id IN('charlies-challenge/1','charlies-challenge/2','charlies-challenge/3','charlies-challenge/4');
 FOR t IN SELECT unnest(ARRAY['anon','authenticated']) role LOOP
  EXECUTE 'SET LOCAL ROLE '||t.role;denied:=false;BEGIN PERFORM public.arcade_charlie_start(actor,'${request}',${q(cfg)});EXCEPTION WHEN insufficient_privilege THEN denied:=true;END;RESET ROLE;IF NOT denied THEN RAISE EXCEPTION 'browser role allowed';END IF;
  EXECUTE 'SET LOCAL ROLE '||t.role;denied:=false;BEGIN PERFORM public.arcade_charlie_board_v4(actor);EXCEPTION WHEN insufficient_privilege THEN denied:=true;END;RESET ROLE;IF NOT denied THEN RAISE EXCEPTION 'board role allowed';END IF;
 END LOOP;
 old_run:=public.arcade_charlie_start(actor,gen_random_uuid(),${q(oldCfg)});
 PERFORM public.arcade_charlie_commit(actor,(old_run->>'id')::uuid,0,${q(oldWin)}||jsonb_build_object('id',old_run->>'id','owner',actor));
 n:=public.arcade_charlie_start(actor,gen_random_uuid(),${q(configuration('blue','simple',CHASE_VERSION))});
 PERFORM public.arcade_charlie_commit(actor,(n->>'id')::uuid,0,${q(victory(CHASE_VERSION))}||jsonb_build_object('id',n->>'id','owner',actor));
 IF public.arcade_charlie_board_v3(actor,'simple','all')#>>'{self,score}'<>'4150' THEN RAISE EXCEPTION '/3 preservation failed';END IF;
 n:=public.arcade_charlie_start(actor,gen_random_uuid(),${q(midCfg)});
 PERFORM public.arcade_charlie_commit(actor,(n->>'id')::uuid,0,${q(midWin)}||jsonb_build_object('id',n->>'id','owner',actor));
 IF public.arcade_charlie_board_v2(actor,'simple','all')#>>'{self,score}'<>'4150' THEN RAISE EXCEPTION '/2 preservation failed';END IF;
 r:=public.arcade_charlie_start(actor,'${request}',${q(cfg)});run_id:=(r->>'id')::uuid;
 IF r->>'ruleset'<>'charlies-challenge/4' OR r->'config'<>${q(cfg)} THEN RAISE EXCEPTION 'version config failed';END IF;
 IF public.arcade_charlie_start(actor,'${request}',${q(cfg)})->>'id'<>r->>'id' THEN RAISE EXCEPTION 'start replay failed';END IF;
 denied:=false;BEGIN PERFORM public.arcade_charlie_start(actor,'${request}',${q(cfg)}||'{"hero":"red"}');EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'fingerprint conflict failed';END IF;
 denied:=false;BEGIN PERFORM public.arcade_load(other_actor,run_id);EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'ownership failed';END IF;
 state_i:=${q(newWin)}||jsonb_build_object('id',run_id,'owner',actor);
 denied:=false;BEGIN PERFORM public.arcade_charlie_commit(actor,run_id,0,state_i||'{"score":999999}');EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'score protection failed';END IF;
 denied:=false;BEGIN PERFORM public.arcade_charlie_commit(actor,run_id,0,state_i||jsonb_build_object('config',${q(oldCfg)}));EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'frozen config failed';END IF;
 CREATE FUNCTION private.charlie_v4_fail() RETURNS trigger LANGUAGE plpgsql AS $g$ BEGIN RAISE EXCEPTION 'Injected result failure';END $g$;
 CREATE TRIGGER charlie_v4_fail BEFORE INSERT ON private.arcade_results FOR EACH ROW WHEN(NEW.game='charlies-challenge') EXECUTE FUNCTION private.charlie_v4_fail();
 denied:=false;BEGIN PERFORM public.arcade_charlie_commit(actor,run_id,0,state_i,'${command}','win');EXCEPTION WHEN OTHERS THEN denied:=true;END;
 IF NOT denied OR (SELECT revision FROM private.arcade_runs WHERE id=run_id)<>0 OR EXISTS(SELECT 1 FROM private.arcade_command_receipts WHERE request_id='${command}') THEN RAISE EXCEPTION 'atomic failure rollback failed';END IF;
 DROP TRIGGER charlie_v4_fail ON private.arcade_results;DROP FUNCTION private.charlie_v4_fail();
 n:=public.arcade_charlie_commit(actor,run_id,0,state_i,'${command}','win');IF n->>'outcome'<>'committed' THEN RAISE EXCEPTION 'winner failed';END IF;
 IF public.arcade_charlie_commit(actor,run_id,0,state_i,'${command}','win')->>'outcome'<>'duplicate' THEN RAISE EXCEPTION 'duplicate failed';END IF;
 IF public.arcade_charlie_commit(actor,run_id,0,state_i)->>'outcome'<>'conflict' THEN RAISE EXCEPTION 'terminal failed';END IF;
 denied:=false;BEGIN UPDATE private.arcade_results SET score=0 WHERE private.arcade_results.run_id=run_id;EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'immutable failed';END IF;
 IF public.arcade_charlie_board(actor,'simple','all')#>>'{self,score}'<>'4150' OR public.arcade_charlie_board_v4(actor,'simple','simple','all')#>>'{self,score}'<>'4150' THEN RAISE EXCEPTION 'legacy/new board failed';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(public.arcade_charlie_board_v4(actor,'simple','simple','all')->'rows') e WHERE e->>'runId'=old_run->>'id') THEN RAISE EXCEPTION 'versions mixed';END IF;
 n:=public.arcade_charlie_start(other_actor,gen_random_uuid(),${q(cfg)});PERFORM public.arcade_charlie_commit(other_actor,(n->>'id')::uuid,0,state_i||jsonb_build_object('id',n->>'id','owner',other_actor));
 IF (SELECT count(DISTINCT e->>'rank') FROM jsonb_array_elements(public.arcade_charlie_board_v4(actor,'simple','simple','all')->'rows') e WHERE (e->>'score')::int=4150)<>1 THEN RAISE EXCEPTION 'tie ranks failed';END IF;
 IF public.arcade_charlie_board_v4(actor,'simple','challenge','all')->'self'<>'null'::jsonb THEN RAISE EXCEPTION 'math difficulty mixed';END IF;
 IF public.arcade_charlie_board_v4(actor,'challenge','simple','all')->'self'<>'null'::jsonb THEN RAISE EXCEPTION 'difficulty mixed';END IF;
 PERFORM public.arcade_charlie_board_v4(actor,'simple','simple','30');
 ${comboProof}
 n:=public.arcade_charlie_start(actor,gen_random_uuid(),${q(cfg)});IF n->>'id'=run_id::text THEN RAISE EXCEPTION 'successor failed';END IF;
 IF public.arcade_charlie_start(actor,'${request}',${q(cfg)})->>'id'<>run_id::text OR public.arcade_charlie_commit(actor,run_id,0,state_i,'${command}','win')->>'outcome'<>'duplicate' THEN RAISE EXCEPTION 'late replay failed';END IF;
 PERFORM public.arcade_charlie_commit(actor,(n->>'id')::uuid,0,${q(init)}||jsonb_build_object('id',n->>'id','owner',actor,'status','abandoned','deadline',NULL));
 IF EXISTS(SELECT 1 FROM private.arcade_results WHERE private.arcade_results.run_id=(n->>'id')::uuid) THEN RAISE EXCEPTION 'abandon ranked';END IF;
 n:=public.arcade_charlie_start(actor,gen_random_uuid(),${q(cfg)});state_i:=${q(loss)}||jsonb_build_object('id',n->>'id','owner',actor);
 denied:=false;BEGIN PERFORM public.arcade_charlie_commit(NULL,(n->>'id')::uuid,0,state_i,NULL,NULL,gen_random_uuid());EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'worker authorization failed';END IF;
 UPDATE private.arcade_recovery_state SET token='${command}',claimed=true,expires_at=clock_timestamp()+interval '1 minute';
 IF public.arcade_charlie_commit(NULL,(n->>'id')::uuid,0,state_i,NULL,NULL,'${command}')->>'outcome'<>'committed' THEN RAISE EXCEPTION 'zero-client terminal failed';END IF;
 IF public.arcade_charlie_commit(NULL,(n->>'id')::uuid,0,state_i,NULL,NULL,'${command}')->>'outcome'<>'conflict' THEN RAISE EXCEPTION 'worker replay failed';END IF;
 SELECT md5(coalesce(string_agg(to_jsonb(x)::text,'' ORDER BY id),'none')) INTO after_history FROM private.arcade_runs x WHERE game='charlies-challenge' AND user_id NOT IN(actor,other_actor);
 IF before_history<>after_history THEN RAISE EXCEPTION 'existing runs changed';END IF;
END $proof$;
`;
const proof=proofTemplate.replace(/\brun_id\b/g,'target_run').replaceAll('.target_run','.run_id');
const sql=fs.readFileSync('supabase/charlies-challenge/difficulty-candidate.sql','utf8');
const transaction=body=>"BEGIN; SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='25s';\n"+body+'\nROLLBACK;';
fs.writeFileSync(folder+'/difficulty-candidate-proof.sql',transaction(sql+'\n'+proof));
fs.writeFileSync(folder+'/difficulty-installed-proof.sql',transaction(proof));
if(process.argv.includes('--generate-only')){console.log('Generated /1, /2 and /3 preservation and /4 rollback proof from actual reducer');process.exit(0);}
const context=JSON.parse(fs.readFileSync(folder+'/database.json','utf8'));assert.match(context.database,/^charlie_\d+$/);
const db=new pg.Client({host:'127.0.0.1',port:55439,user:'tri_test',database:context.database});await db.connect();
try{
 // Bring only the disposable loopback database's account/Charlie definitions to current production.
 // This loopback template has no hosted auth MFA tables. Install the unchanged
 // account/RLS section; MFA/auth housekeeping is unrelated to this game proof.
 if(!(await db.query("SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='account_access' AND column_name='kid') yes")).rows[0].yes)await db.query(fs.readFileSync('supabase/kid-access/core.sql','utf8').split('-- Auth endpoints')[0]);
 const baseline=JSON.parse(fs.readFileSync(folder+'/v4-deployed-baseline.json','utf8'));
 for(const fn of baseline.functions)await db.query(fn.definition);
 const before=(await db.query("SELECT count(*) n FROM private.arcade_rulesets WHERE id='charlies-challenge/4'")).rows[0].n;
 await db.query(transaction(sql+'\n'+proof));
 assert.equal((await db.query("SELECT count(*) n FROM private.arcade_rulesets WHERE id='charlies-challenge/4'")).rows[0].n,before);
 console.log('PASS candidate rollback: all four versions, winner/tie, duplicate/late replay, ownership/roles, atomic failure, immutable result, continuation, terminal recovery, financial isolation, preserved historical rows');
 await db.query(sql);await db.query(transaction(proof));
 console.log('PASS installed loopback proof; /4 production admission remains closed');
}finally{await db.end();}
