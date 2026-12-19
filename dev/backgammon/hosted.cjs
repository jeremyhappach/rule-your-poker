// Emit SQL to stdout only. The caller supplies the hosted connection.
// Never run a partial proof or use it as a migration.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const baseline = require('./hosted-baseline.json');
const read = path => fs.readFileSync('supabase/'+path,'utf8').replaceAll('\r','').trimEnd()+'\n';
const candidate = read('migrations/20261219185421_backgammon.sql');
assert.equal(crypto.createHash('sha256').update(candidate,'utf8').digest('hex'),baseline.installed.sha256,'candidate file changed');
const sql = text => "'"+text.replaceAll("'","''")+"'";
const values = rows => rows.map(row=>'('+row.map(x=>typeof x==='boolean'?x:sql(x)).join(',')+')').join(',\n');
const fixtures = ['proof','rules','gameplay'].map(name=>read('backgammon/'+name+'.sql'));
const mode=process.argv[2];
assert(['before','after','undo','verify'].includes(mode));
const shared = [...candidate.matchAll(/SELECT replace\(pg_get_functiondef\('([^']+)'::regprocedure\),chr\(13\),''\) INTO STRICT src;\n IF md5\(src\)<>'([^']+)'([\s\S]*?) EXECUTE src;/g)]
  .map(m=>({fn:m[1],hash:m[2],changes:[...m[3].matchAll(/src:=replace\(src,\$old\$([\s\S]*?)\$old\$,\$new\$([\s\S]*?)\$new\$\);/g)].map(x=>[x[1],x[2]])}));
assert.equal(shared.length,13);
for(const fn of shared)assert(fn.changes.length&&baseline.shared.some(ref=>ref.fn===fn.fn&&ref.h===fn.hash));
const functions = [...candidate.matchAll(/CREATE (?:OR REPLACE )?FUNCTION ((private|public)\.\w+)\(([^)]*)\)/g)]
  .map(m=>m[1]+'('+m[3].split(',').map(p=>p.trim().replace(/ DEFAULT .*/,'').split(' ').slice(1).join(' ')).join(',')+')');
assert.equal(functions.length,19);
const unchanged=`
DO $unchanged$
DECLARE bad text;
BEGIN
 SELECT string_agg(ref.sig,',') INTO bad
 FROM (VALUES ${values(baseline.shared.map(x=>[x.fn,x.role,x.acl]))}) ref(sig,owner,acl)
 LEFT JOIN pg_proc p ON p.oid=to_regprocedure(ref.sig)
 WHERE p.proowner::regrole::text IS DISTINCT FROM ref.owner OR md5(coalesce(p.proacl::text,'')) IS DISTINCT FROM ref.acl;
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'role or grant drift %',bad; END IF;
 SELECT string_agg(ref.name,',') INTO bad
 FROM (VALUES ${values(Object.entries(baseline.owners))}) ref(name,h)
 WHERE NOT EXISTS (SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname||'.'||p.proname=ref.name AND p.prokind='f' AND md5(replace(pg_get_functiondef(p.oid),chr(13),''))=ref.h);
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'financial or lifecycle drift %',bad; END IF;
 SELECT string_agg(ref.name,',') INTO bad
 FROM (VALUES ${values(baseline.triggers)}) ref(rel,name,h,def,ini,t)
 WHERE NOT EXISTS (SELECT FROM pg_trigger g WHERE g.tgrelid=ref.rel::regclass AND g.tgname=ref.name
    AND g.tgenabled='O' AND g.tgdeferrable=ref.def AND g.tginitdeferred=ref.ini
    AND md5(replace(pg_get_functiondef(g.tgfoid),chr(13),''))=ref.h AND md5(pg_get_triggerdef(g.oid))=ref.t);
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'trigger drift %',bad; END IF;
 SELECT string_agg(ref.i,',') INTO bad FROM (VALUES ${values(baseline.indexes.map(x=>[x]))}) ref(i)
 WHERE NOT EXISTS(SELECT FROM pg_indexes WHERE indexdef=ref.i);
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'unique index drift %',bad; END IF;
 SELECT string_agg(ref.job,',') INTO bad FROM (VALUES ${values(baseline.scheduled)}) ref(job,cadence,h)
 WHERE NOT EXISTS(SELECT FROM cron.job j WHERE j.jobname=ref.job AND j.active AND j.schedule=ref.cadence AND md5(j.command)=ref.h);
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'recovery schedule drift %',bad; END IF;
END $unchanged$;`;
const health=`DO $health$
BEGIN
 IF NOT EXISTS(SELECT FROM private.delayed_words_health WHERE singleton AND enabled AND last_tick>clock_timestamp()-interval '105 seconds')
 OR NOT EXISTS(SELECT FROM private.game_recovery_dispatch_state WHERE singleton AND last_outcome='completed' AND consecutive_partial_failures=0 AND last_completed_at>clock_timestamp()-interval '15 seconds')
 OR EXISTS(SELECT FROM private.delayed_incidents WHERE closed_at IS NULL)
 THEN RAISE EXCEPTION 'recovery health not established'; END IF;
END $health$;`;
const pristine=`DO $clean$
BEGIN
 IF EXISTS(SELECT FROM pg_proc WHERE pronamespace IN ('public'::regnamespace,'private'::regnamespace)
      AND proname ~ '^(backgammon_|bg_)')
 OR EXISTS(SELECT FROM pg_class WHERE relnamespace IN ('public'::regnamespace,'private'::regnamespace) AND relname LIKE '%backgammon%')
 OR EXISTS(SELECT FROM public.game_defaults WHERE game_type='backgammon')
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='private.delayed_children'::regclass AND conname='delayed_children_game_type_check'
   AND convalidated AND pg_get_constraintdef(oid)=${sql(baseline.constraint)})
 OR EXISTS(SELECT FROM (VALUES ${values(shared.map(x=>[x.fn,x.hash]))}) ref(fn,h)
      WHERE md5(replace(pg_get_functiondef(ref.fn::regprocedure),chr(13),''))<>ref.h)
 THEN RAISE EXCEPTION 'original schema mismatch'; END IF;
END $clean$;`;
const closed=`DO $closed$
DECLARE f text;
BEGIN
 IF NOT EXISTS(SELECT FROM private.backgammon_release WHERE singleton AND NOT(enabled OR admission_enabled OR async_enabled OR real_qualified))
 OR EXISTS(SELECT FROM private.backgammon_matches) OR EXISTS(SELECT FROM private.backgammon_requests)
 OR EXISTS(SELECT FROM public.backgammon_revisions) OR EXISTS(SELECT FROM private.delayed_children WHERE game_type='backgammon')
 OR EXISTS(SELECT FROM public.dealer_games WHERE game_type='backgammon') OR EXISTS(SELECT FROM public.game_results WHERE game_type='backgammon')
 OR EXISTS(SELECT FROM public.games WHERE game_type='backgammon')
 OR NOT EXISTS(SELECT FROM public.game_defaults WHERE game_type='backgammon' AND ante_amount=5 AND presentation_mode='fullscreen')
 THEN RAISE EXCEPTION 'admission, data or default changed. Preserve all records.'; END IF;
 FOREACH f IN ARRAY ARRAY[${functions.map(sql).join(',')}] LOOP
  IF to_regprocedure(f) IS NULL OR has_function_privilege('anon',f,'EXECUTE')
   OR has_function_privilege('authenticated',f,'EXECUTE') IS DISTINCT FROM (f LIKE 'public.%')
  THEN RAISE EXCEPTION 'unexpected function privileges %',f;END IF;
 END LOOP;
 FOREACH f IN ARRAY ARRAY['private.backgammon_release','private.backgammon_matches','private.backgammon_requests','public.backgammon_revisions'] LOOP
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=f::regclass AND relrowsecurity)
   OR has_table_privilege('anon',f,'SELECT,INSERT,UPDATE,DELETE')
   OR has_table_privilege('authenticated',f,'INSERT,UPDATE,DELETE')
   OR has_table_privilege('authenticated',f,'SELECT') IS DISTINCT FROM (f='public.backgammon_revisions')
  THEN RAISE EXCEPTION 'unexpected table privileges %',f; END IF;
 END LOOP;
 IF (SELECT count(*) FROM pg_publication_tables WHERE pubname='supabase_realtime'
   AND schemaname='public' AND tablename IN('delayed_match_updates','backgammon_revisions'))<>2
 OR NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='private.delayed_children'::regclass
    AND conname='delayed_children_game_type_check' AND convalidated AND pg_get_constraintdef(oid)=${sql(baseline.constraint.replace("ARRAY['chess'","ARRAY['backgammon'::text, 'chess'"))})
 THEN RAISE EXCEPTION 'publication or supported game list drift';END IF;
END $closed$;`;
// Reconstruct only a validated preimage. Refuse to overwrite any subsequent shared-owner edit.
function reverse(write){
 return `DO $restore$
DECLARE src text; original text;
BEGIN
${shared.map(g=>` SELECT replace(pg_get_functiondef(${sql(g.fn)}::regprocedure),chr(13),'') INTO STRICT src;
 original:=src;
${[...g.changes].reverse().map(([a,b])=>` src:=replace(src,$changed$${b}$changed$,$prior$${a}$prior$);`).join('\n')}
 IF md5(src)<>'${g.hash}' OR original=src THEN RAISE EXCEPTION 'unsafe shared definition ${g.fn}'; END IF;
 ${write?'EXECUTE src;':''}`).join('\n')}
END $restore$;`;
}

// This comparison includes all 19 game functions and the 13 narrow shared
// extensions. New deployments must never be undone using a stale preimage.
const pinned=`DO $pinned$
DECLARE bad text;
BEGIN
 SELECT string_agg(ref.name,',') INTO bad FROM (VALUES ${values(Object.entries(baseline.installed.functions))}) ref(name,h)
 WHERE md5(replace(pg_get_functiondef(ref.name::regprocedure),chr(13),'')) IS DISTINCT FROM ref.h;
 IF bad IS NOT NULL THEN RAISE EXCEPTION 'candidate drift %',bad; END IF;
 IF NOT EXISTS(SELECT FROM public.game_defaults d WHERE game_type='backgammon'
    AND md5((to_jsonb(d)-'created_at'-'updated_at'-'id')::text)=${sql(baseline.installed.defaults)})
 THEN RAISE EXCEPTION 'Backgammon defaults changed'; END IF;
END $pinned$;`;
const receipt=`DO $receipt$
BEGIN
 IF NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations
   WHERE version=${sql(baseline.installed.version)} AND name=${sql(baseline.installed.name)}
    AND encode(sha256(convert_to(array_to_string(statements,chr(10)),'UTF8')),'hex')=${sql(baseline.installed.sha256)})
 THEN RAISE EXCEPTION 'migration receipt mismatch';END IF;
END $receipt$;`;
const undo=`
-- Apply only as one compensating migration, before first admission. Never CASCADE.
SET LOCAL lock_timeout='750ms';
LOCK TABLE private.backgammon_release,private.backgammon_matches,private.backgammon_requests,public.backgammon_revisions IN ACCESS EXCLUSIVE MODE;
LOCK TABLE private.delayed_children IN ACCESS EXCLUSIVE MODE;
${mode==='before'?'':receipt}
${pinned}
${closed}
${unchanged}
${reverse(true)}
ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check;
ALTER TABLE private.delayed_children ADD CONSTRAINT delayed_children_game_type_check ${baseline.constraint};
DROP TRIGGER bg_pause ON public.games;
DROP TRIGGER bg_publish ON private.backgammon_matches;
ALTER PUBLICATION supabase_realtime DROP TABLE public.backgammon_revisions;
DROP TABLE public.backgammon_revisions;
${[...functions].reverse().map(f=>'DROP FUNCTION '+f+';').join('\n')}
DROP TABLE private.backgammon_requests,private.backgammon_matches,private.backgammon_release;
DELETE FROM public.game_defaults WHERE game_type='backgammon' AND ante_amount=5 AND presentation_mode='fullscreen';
${pristine}
${unchanged}`;

// The candidate's four flags are visible only inside the savepoint. Exercise
// both denied creation paths first and never synthesize a recovery heartbeat.
const users=Array.from({length:4},()=>crypto.randomUUID());
const ids=i=>users.slice(i,i+2).map(u=>sql(u)+'::uuid').join(',');
function replaceOnce(s,from,to){
 assert.equal(s.split(from).length,2,'expected one fixture anchor: '+from);
 return s.replace(from,()=>to);
}
function proof(){
 const enable='UPDATE private.backgammon_release SET enabled=true,admission_enabled=true,async_enabled=true,real_qualified=true;';
 let p=replaceOnce(fixtures[0],enable,'').replace(/^UPDATE private\.(game_recovery_dispatch_state|delayed_words_health).*$/gm,'');
 assert(!p.includes('last_tick=')&&!p.includes('last_completed_at='));
 p=replaceOnce(p,'users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()]','users uuid[]:=ARRAY['+ids(0)+']');
 p=replaceOnce(p,'  failed:=false;\n  BEGIN PERFORM pg_temp.backgammon_rpc(users[1],format(\'SELECT public.backgammon_configure',`  IF mode_i=0 AND draw_i=0 THEN
   v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_capabilities(%L)',g));
   PERFORM pg_temp.backgammon_assert(v->>'enabled'='false','Multiplayer hidden');
   v:=pg_temp.backgammon_rpc(users[1],'SELECT public.delayed_capabilities()');
   PERFORM pg_temp.backgammon_assert(NOT EXISTS(SELECT FROM jsonb_array_elements(v->'games') x WHERE x->>'id'='backgammon'),'Async hidden');
   failed:=false;
   BEGIN PERFORM pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_configure(%L,%L,2,''backgammon'',''{"ante_amount":5}'',%L)',g,ids[1],offer));
   EXCEPTION WHEN insufficient_privilege THEN failed:=SQLERRM='backgammon:admission_closed';END;
   PERFORM pg_temp.backgammon_assert(failed,'cannot create a live game while closed');
   failed:=false;
   BEGIN PERFORM pg_temp.backgammon_rpc(users[1],format('SELECT public.delayed_create(%L,%L,false,''[{"game":"backgammon","stake":5}]'')',gen_random_uuid(),users[2]));
   EXCEPTION WHEN OTHERS THEN failed:=SQLERRM='backgammon:async_closed';END;
   PERFORM pg_temp.backgammon_assert(failed,'cannot create an Async game while closed');
   ${enable}
  END IF;
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_configure`);
 p=replaceOnce(p,'  IF mode_i=1 THEN PERFORM pg_temp.backgammon_assert',`  PERFORM pg_temp.backgammon_assert((SELECT count(*)=2 AND bool_and(p.chips=sn.chips
    AND sn.chips=(CASE WHEN p.user_id=users[1] THEN 8 ELSE -8 END)*(1-draw_i))
   FROM private.delayed_settlements a JOIN public.players p ON p.game_id=a.game_id
   JOIN public.session_player_snapshots sn ON sn.dealer_game_id=a.dealer_game_id AND sn.player_id=p.id AND sn.user_id=p.user_id
   JOIN public.game_results gr ON gr.id=a.result_id AND gr.game_id=a.game_id AND gr.dealer_game_id=a.dealer_game_id
   WHERE a.match_id=parent AND a.organizer_delta=8*(1-draw_i) AND a.opponent_delta=-a.organizer_delta
   AND (gr.player_chip_changes->>p.id::text)::int=sn.chips AND gr.is_chopped=(draw_i=1)), 'parent chips, result and final snapshots');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=1-draw_i AND coalesce(bool_and(unmatched_deltas='{}' AND (transfers#>>'{0,amount}')::int=8),true)
    FROM public.gameplay_transfer_batches WHERE game_id=parent),'net transfer batches');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=2*mode_i AND coalesce(bool_and(amount=(CASE WHEN profile_id=users[1] THEN 8 ELSE -8 END)*(1-draw_i)),true)
    FROM public.player_transactions WHERE source_game_id=parent AND transaction_type='SessionResult'),'exact posted identities');
  IF mode_i=1 THEN PERFORM pg_temp.backgammon_assert`);
 p=replaceOnce(p,'  UPDATE private.backgammon_matches SET state=jsonb_set',`  PERFORM pg_temp.backgammon_assert((SELECT count(*)=1 FROM public.gameplay_transfer_batches b
    WHERE b.dealer_game_id=d AND b.game_id=g AND jsonb_array_length(b.transfers)=1 AND b.transfers#>>'{0,from,playerId}'=loser::text
     AND b.transfers#>>'{0,to,playerId}'=winner::text AND (b.transfers#>>'{0,amount}')::int=20
     AND (b.opening_balances->>('player:'||winner))::int=100 AND (b.opening_balances->>('player:'||loser))::int=100
     AND (b.closing_balances->>('player:'||winner))::int=120 AND (b.closing_balances->>('player:'||loser))::int=80),'receipt endpoints');
  UPDATE private.backgammon_matches SET state=jsonb_set`);
 const gameplay=replaceOnce(fixtures[2],'users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()]','users uuid[]:=ARRAY['+ids(2)+']');
 return [p,fixtures[1],gameplay].join('\n');
}
// Only the fixture runners know which synthetic identities they created.
const noResidue=(mode==='verify' ? '' : `
 (SELECT count(*) FROM auth.users WHERE id IN (${ids(0)},${ids(2)})) AS auth_rows,
 (SELECT count(*) FROM public.profiles WHERE id IN (${ids(0)},${ids(2)})) AS profiles,
 (SELECT count(*) FROM public.players WHERE user_id IN (${ids(0)},${ids(2)})) AS players,
 (SELECT count(*) FROM public.player_transactions WHERE profile_id IN (${ids(0)},${ids(2)})) AS ledger_rows,
 (SELECT count(*) FROM private.delayed_matches WHERE organizer IN (${ids(0)},${ids(2)})) AS invitations,
 (SELECT count(*) FROM public.platform_notifications WHERE registration_user_id IN (${ids(0)},${ids(2)})) AS registration_notices,
 (SELECT count(*) FROM private.push_events WHERE registration_user_id IN (${ids(0)},${ids(2)})) AS registration_pushes,
 (SELECT count(*) FROM public.session_player_snapshots WHERE user_id IN (${ids(0)},${ids(2)})) AS snapshots,`)+`
 (SELECT count(*) FROM public.game_results WHERE game_type='backgammon') AS results,
 (SELECT count(*) FROM private.delayed_children WHERE game_type='backgammon') AS children`;
const audit = `SELECT clock_timestamp() checked_at, current_setting('server_version') AS pg,
 (SELECT jsonb_agg(jsonb_build_array(version,name)) FROM supabase_migrations.schema_migrations WHERE name LIKE '%backgammon%') AS history,
 (SELECT jsonb_agg(jsonb_build_array(enabled,admission_enabled,async_enabled,real_qualified)) FROM private.backgammon_release) AS flags,
 (SELECT count(*) FROM private.backgammon_matches) AS live,
 (SELECT count(*) FROM private.backgammon_requests) AS requests,
 (SELECT jsonb_object_agg(ref.fn,md5(replace(pg_get_functiondef(ref.fn::regprocedure),chr(13),''))) FROM
   (VALUES ${values([...shared.map(x=>x.fn),...functions].map(f=>[f]))}) ref(fn)) AS installed,
 (SELECT jsonb_build_array(last_outcome,last_completed_at,consecutive_partial_failures) FROM private.game_recovery_dispatch_state WHERE singleton) AS live_tick,
 (SELECT jsonb_build_array(enabled,last_tick) FROM private.delayed_words_health WHERE singleton) AS async_tick,
 (SELECT jsonb_agg(to_jsonb(detail)) FROM (SELECT j.jobname,j.active,j.schedule,d.start_time,d.end_time,d.status
 FROM cron.job j JOIN cron.job_run_details d ON j.jobid=d.jobid WHERE j.jobname='delayed-words-recovery' ORDER BY d.start_time DESC LIMIT 3) detail) AS jobs,
 ${noResidue};`;
let output;
if(mode==='undo')output='-- Transaction required. Forward-only compensating migration for 20261219185421.\n'+undo;
else if(mode==='verify')output=`BEGIN READ ONLY;
${receipt}
${pinned}
${closed}
${unchanged}
${health}
${reverse(false)}
ROLLBACK;
${audit}`;
else{
 const before=mode==='before';
 output=`BEGIN;
SET LOCAL lock_timeout='750ms';
SET LOCAL statement_timeout='12s';
SET LOCAL idle_in_transaction_session_timeout='15s';
${before?'':receipt}
${health}
${unchanged}
${before?pristine+'\n'+candidate:''}
SET LOCAL lock_timeout='750ms';
${pinned}
${closed}
${reverse(false)}
SAVEPOINT bg_fixtures;
${proof()}
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO bg_fixtures;
${closed}
${unchanged}
SAVEPOINT bg_rehearsal;
${undo}
ROLLBACK TO bg_rehearsal;
${closed}
${reverse(false)}
ROLLBACK;
${before?`SELECT clock_timestamp() checked_at, to_regclass('private.backgammon_matches') AS candidate_table,
 (SELECT count(*) FROM public.game_defaults WHERE game_type='backgammon') AS defaults,
 (SELECT count(*) FROM (VALUES ${values(shared.map(x=>[x.fn,x.hash]))}) ref(fn,h)
   WHERE md5(replace(pg_get_functiondef(ref.fn::regprocedure),chr(13),''))=ref.h) AS original_owners,
 ${noResidue};`:audit}`;
 assert(!/^\s*(COMMIT|END TRANSACTION)\b/im.test(output));
}
process.stdout.write(output.trim()+'\n');
