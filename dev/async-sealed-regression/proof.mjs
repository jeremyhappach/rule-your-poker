import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {connect} from '../async-words/local.mjs';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['dev/async-sealed-regression/build.mjs'],{stdio:'inherit'});
mkdirSync('qualification.local/async-sealed-regression',{recursive:true});
let continuation=read('supabase/delayed/sealed-continuation-proof.sql','utf8')
 .replace(' FOREACH g IN ARRAY', ' FOREACH real_i IN ARRAY ARRAY[false,true] LOOP FOREACH g IN ARRAY')
 .replace('m:=pg_temp.sealed_fixture(g,true)','m:=pg_temp.sealed_fixture(g,real_i)')
 .replace(' END LOOP;END LOOP;END LOOP;',' END LOOP;END LOOP;END LOOP;END LOOP;')
 .replace('WHERE match_id=m LOOP','WHERE match_id=m AND (kind=\'child\' OR actor<>who) ORDER BY child_id,CASE WHEN kind=\'attempt\' THEN 0 ELSE 1 END,round LOOP')
 .replace("ARRAY['play','skip']","ARRAY['play','skip','expire']")
 .replace("request:=gen_random_uuid();fp:=jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','bonus_'||choice));",`PERFORM pg_temp.sealed_assert((r->>'terminal')::boolean AND (r->>'bonusAvailable')::boolean,'settles immediately, winner keeps bonus');
  PERFORM pg_temp.sealed_finance(m,real_i);
  PERFORM pg_temp.sealed_assert(private.optional_bonus_async_actor(g,r->'config',jsonb_set(r->'state','{totals}',jsonb_build_object(a::text,1000000,b::text,1000000))) IS NULL,'both qualified keeps competitive outcome open');
  IF g='tri-towers' THEN PERFORM pg_temp.sealed_assert(private.optional_bonus_async_actor(g,r->'config',jsonb_set(r->'state','{totals}',jsonb_build_object(winner::text,80000,loser::text,79000))) IS NULL,'possible bonus penalties defer competitive outcome');END IF;
  PERFORM set_config('request.jwt.claim.sub',loser::text,true);
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)#>>'{lineup,0,roundSubmitted}'='false','bonus ineligibility is not round submission');
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)#>>ARRAY['lineup','0','scores',winner::text]='0','terminal score stays sealed before ACK');
  BEGIN PERFORM public.delayed_review_ack((SELECT id FROM private.delayed_current_review_events WHERE child_id=child AND kind='child'));RAISE EXCEPTION 'sealed_proof:final skipped rounds';EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'delayed:pending_round_reviews' THEN RAISE;END IF;END;
  FOR e IN SELECT id FROM private.delayed_current_review_events WHERE child_id=child AND actor=winner AND kind='attempt' ORDER BY round LOOP PERFORM public.delayed_review_ack(e.id);END LOOP;
  PERFORM public.delayed_review_ack((SELECT id FROM private.delayed_current_review_events WHERE child_id=child AND kind='child'));
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)->>'reviewsComplete'='true','loser completes results while bonus pending');
  IF choice='expire' THEN
   UPDATE private.delayed_children SET available_at=statement_timestamp()-interval '80 hours',last_call_at=statement_timestamp()-interval '32 hours',expires_at=statement_timestamp()-interval '8 hours' WHERE id=child;
   r:=public.delayed_sealed_load(child,winner,NULL,true);at_i:=floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000);
   result:=public.delayed_sealed_commit(child,winner,(r->>'revision')::bigint,r->'state','tick',at_i,false);
   PERFORM pg_temp.sealed_assert(result#>>'{record,bonusAvailable}'='false','bonus expires without competitive mutation');
   PERFORM pg_temp.sealed_finance(m,real_i);CONTINUE;
  END IF;
  request:=gen_random_uuid();fp:=jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','bonus_'||choice));`)
 .replace("NOT(result#>>'{record,terminal}')::boolean,'bonus Play retains round'","(result#>>'{record,terminal}')::boolean AND (result#>>'{record,bonusAvailable}')::boolean,'bonus Play retains only optional continuation'")
 .replaceAll('pg_temp.sealed_finance(m,true)','pg_temp.sealed_finance(m,real_i)');
write('supabase/delayed/sealed-review-recovery-proof.sql',continuation);
const candidate=read('supabase/delayed/sealed-review-recovery.sql','utf8');
const proof="UPDATE private.delayed_sealed_release SET enabled=false WHERE singleton;\n"+read('supabase/delayed/sealed-proof.sql','utf8')+'\n'+continuation+'\n'+read('supabase/delayed/sealed-atomic-proof.sql','utf8');
write('qualification.local/async-sealed-regression/rollback.sql','BEGIN;\n'+candidate+'\n'+proof+'\nROLLBACK;');
if(process.argv.includes('--build-only'))process.exit(0);
const contextPath='qualification.local/async-sealed-regression/local-context.json';
let context;try{context=JSON.parse(read(contextPath,'utf8'));}catch{
 const source=JSON.parse(read('C:/Users/jerem/source/repos/ptown-async-sealed-rounds/qualification.local/async-sealed/local-context.json','utf8'));
 const root=await connect('postgres');context={database:'async_sealed_race_'+Date.now(),template:source.database};
 await root.query('CREATE DATABASE '+context.database+' TEMPLATE '+context.template);await root.end();write(contextPath,JSON.stringify(context));
}
const db=await connect(context.database);
try{
 await db.query("DELETE FROM private.delayed_sealed_release WHERE ctid NOT IN(SELECT min(ctid) FROM private.delayed_sealed_release GROUP BY singleton)");
 await db.query('UPDATE private.delayed_release SET admission_enabled=true');
 if(!(await db.query("SELECT FROM pg_constraint WHERE conrelid='private.delayed_sealed_release'::regclass AND contype='p'")).rowCount)await db.query('ALTER TABLE private.delayed_sealed_release ADD PRIMARY KEY(singleton)');
 const definitions=Object.values(JSON.parse(read('dev/async-sealed-regression/preimages.json','utf8')));
 definitions.push(read('dev/async-sealed-regression/terms-preimage.sql','utf8'));
 definitions.push(JSON.parse(read('dev/async-sealed-regression/dispatch-preimage.json','utf8')).dispatch);
 for(const definition of definitions)await db.query(definition);
 if(!process.argv.includes('--race-only')){await db.query('BEGIN');await db.query(candidate);await db.query(proof);await db.query('ROLLBACK');}
 if(!process.argv.includes('--race-only'))console.log('PASS rollback: shared rules, canonical finances, legacy, ACK order, immediate certainty, optional Play/Skip/expiry, terminal replay');
 await db.query(candidate);
}finally{await db.end();}
