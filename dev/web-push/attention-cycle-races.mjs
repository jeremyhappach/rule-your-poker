import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {connect} from '../async-words/local.mjs';
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n');
const template='async_sealed_race_1795896523617',database='attention_push_'+Date.now();
const root=await connect('postgres');let db,peer,passed=false;const checks=[];
try{
 await root.query('CREATE DATABASE '+database+' TEMPLATE '+template);
 db=await connect(database);peer=await connect(database);
 const tables=read('supabase/web-push/candidate.sql').split('DO $$ DECLARE t text;')[0];
 await db.query(tables);
 await db.query(`ALTER TABLE private.push_episodes ADD COLUMN turn_epoch bigint, ADD COLUMN result_keys text[] NOT NULL DEFAULT '{}',
  ADD COLUMN attention_active boolean NOT NULL DEFAULT false,ADD COLUMN attention_epoch bigint NOT NULL DEFAULT 0;
  ALTER TABLE private.push_events DROP CONSTRAINT push_events_kind_check;
  ALTER TABLE private.push_events ADD CONSTRAINT push_events_kind_check CHECK(kind IN('turn','last_call','result','attention','invite','table_open'));`);
 const attention=read('supabase/web-push/match-attention.sql').split('REVOKE ALL ON FUNCTION private.async_match_attention')[0];
 const candidate=read('supabase/web-push/attention-cycle.sql');
 const sync=candidate.slice(candidate.indexOf('CREATE OR REPLACE FUNCTION private.push_sync'),candidate.indexOf('REVOKE ALL ON FUNCTION private.push_sync'));
 await db.query(attention+sync+"CREATE OR REPLACE FUNCTION private.push_changed()\n RETURNS trigger\n LANGUAGE plpgsql\n SECURITY DEFINER\n SET search_path TO ''\nAS $function$\nBEGIN\n IF TG_TABLE_NAME='delayed_matches' THEN PERFORM private.push_sync(NEW.id);\n ELSE PERFORM private.push_sync(NEW.match_id); END IF;\n RETURN NEW;\nEND $function$;"+`
 CREATE CONSTRAINT TRIGGER push_match_changed AFTER INSERT OR UPDATE ON private.delayed_matches DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.push_changed();
 CREATE CONSTRAINT TRIGGER push_child_changed AFTER INSERT OR UPDATE ON private.delayed_children DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.push_changed();`);
 const sealed=read('supabase/delayed/sealed-proof.sql');
 const helpers=sealed.slice(sealed.indexOf('CREATE FUNCTION pg_temp.sealed_assert'),sealed.indexOf('CREATE FUNCTION pg_temp.sealed_finance'))
  .replace(/CREATE FUNCTION pg_temp.sealed_fixture[\s\S]*?(?=CREATE FUNCTION pg_temp.sealed_empty)/,'')
  .replace(/b:=CASE WHEN game='tri-towers'[\s\S]*?ELSE (public\.delayed_board_core[\s\S]*?) END;/g,'b:=$1;');
 await db.query(helpers);await peer.query(helpers);
 const a=randomUUID(),b=randomUUID(),sub=randomUUID();
 await db.query('BEGIN');
 for(const u of [a,b]){
  await db.query('INSERT INTO auth.users(id) VALUES($1)',[u]);
  await db.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[u]);
  await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[u]);
 }
 await db.query('UPDATE private.delayed_sealed_release SET enabled=true WHERE singleton');
 await db.query('UPDATE private.delayed_release SET admission_enabled=true WHERE singleton');
 // This offline clone has no recovery worker; refresh only its fixture health.
 await db.query('UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp() WHERE singleton');
 await db.query('UPDATE private.delayed_incidents SET closed_at=clock_timestamp() WHERE closed_at IS NULL');
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[a]);
 const m=(await db.query("SELECT public.delayed_create(gen_random_uuid(),$1,false,$2::jsonb) m",[b,JSON.stringify(Array.from({length:5},()=>({game:'boxdrop',stake:3})))])).rows[0].m;
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[b]);
 await db.query("SELECT public.delayed_respond($1,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=$1),'accept')",[m]);
 // The retained clone predates the admission wrapper. Initialize only this new,
 // unplayed fixture using the actual sealed initializer (hosted proof tests admission).
 await db.query("UPDATE private.delayed_matches SET policy_version='delayed/sealed/1' WHERE id=$1",[m]);
 await db.query('UPDATE private.delayed_children c SET state=private.delayed_sealed_initial(c,m) FROM private.delayed_matches m WHERE c.match_id=$1 AND m.id=c.match_id',[m]);
 const children=(await db.query("UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '12 hours' WHERE match_id=$1 RETURNING id",[m])).rows.map(r=>r.id);
 for(const c of children)await db.query('SELECT pg_temp.sealed_empty($1,$2)',[c,a]);
 await db.query("INSERT INTO private.push_match_preferences(match_id,user_id,enabled) VALUES($1,$2,true)",[m,a]);
 await db.query("INSERT INTO private.push_subscriptions(id,user_id,session_id,endpoint,p256dh,auth_secret) VALUES($1,$2,gen_random_uuid(),'https://web.push.apple.com/local-attention-race','x','x')",[sub,a]);
 await db.query('COMMIT');
 const count=async()=>Number((await db.query("SELECT count(*) n FROM private.push_events WHERE match_id=$1 AND user_id=$2 AND kind='attention'",[m,a])).rows[0].n);
 assert.equal(await count(),0);
 await Promise.all([db,peer].map(async(c,i)=>{for(const child of children.filter((_,index)=>index%2===i))await c.query('SELECT pg_temp.sealed_empty($1,$2)',[child,b]);}));
 assert.equal(await count(),1);
 assert.equal(Number((await db.query('SELECT count(*) n FROM private.push_deliveries d JOIN private.push_events e ON e.id=d.event_id WHERE e.match_id=$1 AND e.user_id=$2',[m,a])).rows[0].n),1);
 const state=(await db.query('SELECT * FROM private.async_match_attention($1,$2)',[a,m])).rows[0];
 assert.equal(state.turn_keys.length,5);assert.equal(state.result_keys.length,5);
 checks.push('two independent connections submit five actual sealed rounds: one event and one queued delivery, five turns and five results');
 await Promise.all([db,peer].map(async c=>{for(let i=0;i<5;i++)await c.query('SELECT private.push_sync($1)',[m]);}));
 assert.equal(await count(),1);checks.push('ten concurrent repeated synchronizations cannot create another event');
 await db.query('BEGIN');await db.query('SELECT private.push_sync($1)',[m]);await db.query('ROLLBACK');
 assert.equal(await count(),1);checks.push('transaction rollback preserves existing cycle and queue');
 passed=true;console.log(JSON.stringify({passed,checks}));
}finally{
 await peer?.end();await db?.end();await root.query('DROP DATABASE IF EXISTS '+database);
 const cleaned=(await root.query('SELECT FROM pg_database WHERE datname=$1',[database])).rowCount===0;await root.end();
 mkdirSync('qualification.local/attention-cycle',{recursive:true});
 writeFileSync('qualification.local/attention-cycle/concurrency.json',JSON.stringify({passed,cleaned,template,checks,scope:'Local disposable sealed-rule clone; actual authoritative attention and candidate push_sync; no provider calls. Hosted full rollback separately verifies installed auth, preferences, financial and lifecycle owners.'},null,2));
}

