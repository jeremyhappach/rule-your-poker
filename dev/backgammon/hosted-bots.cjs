// Generate SQL only. Run the full output in one connection on the qualified
// project. The scheduled worker is exercised directly inside the savepoint.
// Hosted real-money admission and shared scheduler heartbeats are never changed.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {randomUUID,createHash}=require('node:crypto');
const baseline=require('./hosted-baseline.json');
const mode=process.argv[2];
assert(['before','after'].includes(mode));
const before=mode==='before';
const read=f=>fs.readFileSync('supabase/'+f,'utf8').replaceAll('\r','').trimEnd()+'\n';
const file='20261219215603_backgammon_multiplayer_bots.sql';
const migration=read('migrations/'+file);
const digest=createHash('sha256').update(migration).digest('hex');
const common=execFileSync(process.execPath,['dev/backgammon/hosted.cjs','verify'],{encoding:'utf8'});
// The intervening Hill Country migration (20261219215350) added only
// Golf visibility and turn-window branches. Both the old and new hashes
// were checked by reversing its five exact substitutions in memory.
const installed=new Map([
  ['ae702b0012ef5301b40fa14ed2220c8b','fcfbee660aafb3c700978cec06ca2327'], // public.delayed_home_before_reviews(uuid)
  ['87b2649fc6dc4a2685195c436f4574e7','aa005fad8a713a6d24e24d600c9638e0'], // public.delayed_match_record(uuid,uuid)
  ['c5d9343e4ded2233edfd49af7ad7c144','0be0c76369d322bc4d5224466fda2999'], // private.delayed_notify(uuid)
  ['033f7419f7622575b1ddb9ba9d94aa00','bea4038a548fd0293dac3fd961161ee1'], // public.delayed_reviews(uuid)
  ['3e1c6714f434b0ea44cdea3bd7e6b6eb','cdb1bd91df9c31ab6807c0eb84d645d3'], // private.delayed_turn_window()
]);
const shared=common.slice(common.indexOf('DO $unchanged$'),common.indexOf('DO $restore$')).replace(/[0-9a-f]{32}/g,h=>installed.get(h)??h);
assert(shared.includes('DO $health$'));
const users=Array.from({length:6},()=>"'"+randomUUID()+"'::uuid");
const ids=users.join(',');
const originals=Object.entries(baseline.installed.functions).filter(([name])=>!['private.bg_seed','public.backgammon_configure','public.backgammon_capabilities','private.megatouch_begin'].includes(name.split('(')[0]));
assert.equal(originals.length,28);
const unchanged=`DO $unchanged_owners$
BEGIN
 IF EXISTS(SELECT FROM (VALUES ${originals.map(([fn,hash])=>"('"+fn+"','"+(installed.get(hash)??hash)+"')").join(',\n')}) ref(fn,hash)
 WHERE md5(replace(pg_get_functiondef(ref.fn::regprocedure),chr(13),'')) IS DISTINCT FROM ref.hash)
 THEN RAISE EXCEPTION 'unrelated function drift';END IF;
END $unchanged_owners$;`;
let offset=0;
const fixtures=['proof','rules','gameplay','bots'].map(name=>read('backgammon/'+name+'.sql')).join('\n')
 .replace(/^UPDATE private\.(game_recovery_dispatch_state|delayed_words_health|backgammon_release) SET .*$/gm,'')
 .replace('FOR mode_i IN 0..1','FOR mode_i IN 0..0')
 .replaceAll('users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()]',()=>{
  offset+=2;
  return 'users uuid[]:=ARRAY['+users.slice(offset-2,offset).join(',')+']';
 });
assert.equal(offset,6);
assert(!/real_qualified\s*=|last_completed_at\s*=|last_tick\s*=|^\s*COMMIT\b/im.test(fixtures));
assert(fixtures.includes('FOR mode_i IN 0..0'));
const receipt=`DO $receipt$
BEGIN
 IF NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations
 WHERE version='${file.split('_')[0]}' AND name='backgammon_multiplayer_bots'
 AND encode(sha256(convert_to(array_to_string(statements,chr(10)),'UTF8')),'hex')='${digest}')
 THEN RAISE EXCEPTION 'bot migration mismatch'; END IF;
END $receipt$;`;
const check=`DO $closed$
BEGIN
 IF NOT EXISTS(SELECT FROM private.backgammon_release WHERE singleton AND enabled AND admission_enabled AND async_enabled
  AND NOT real_qualified AND NOT bots_enabled) THEN RAISE EXCEPTION 'unexpected release flags'; END IF;
 IF EXISTS(SELECT FROM pg_proc WHERE pronamespace='private'::regnamespace AND proname IN
  ('bg_bot_ready','bg_bot_value','bg_bot_intent','bg_bot_step','bg_drive_bots') AND
  (has_function_privilege('authenticated',oid,'EXECUTE') OR has_function_privilege('anon',oid,'EXECUTE')))
 THEN RAISE EXCEPTION 'browser bot access'; END IF;
END $closed$;`;
process.stdout.write(`BEGIN;
SET LOCAL lock_timeout='900ms';
SET LOCAL statement_timeout='18s';
SET LOCAL idle_in_transaction_session_timeout='20s';
${shared}
${unchanged}
${before?migration:receipt}
${check}
SAVEPOINT fixtures;
${fixtures}
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO fixtures;
${check}
${unchanged}
ROLLBACK;
SELECT clock_timestamp() checked_at, (SELECT to_jsonb(r) FROM private.backgammon_release r WHERE singleton) release,
 (SELECT count(*) FROM auth.users WHERE id IN (${ids})) accounts,
 (SELECT count(*) FROM public.profiles WHERE id IN (${ids})) profiles,
 (SELECT count(*) FROM public.players WHERE user_id IN (${ids})) players,
 (SELECT count(*) FROM public.session_player_snapshots WHERE user_id IN (${ids})) snapshots,
 (SELECT count(*) FROM public.player_transactions WHERE profile_id IN (${ids})) transactions,
 (SELECT count(*) FROM private.delayed_matches WHERE organizer IN (${ids})) invites,
 (SELECT count(*) FROM public.platform_notifications WHERE registration_user_id IN (${ids})) notices,
 (SELECT count(*) FROM private.push_events WHERE registration_user_id IN (${ids})) pushes,
 (SELECT count(*) FROM private.backgammon_matches WHERE state ? 'bot') bot_matches,
 (SELECT count(*) FROM public.game_results WHERE game_type='backgammon') results,
 (SELECT count(*) FROM private.backgammon_requests WHERE actor IN (${ids})) requests,
 (SELECT count(*) FROM cron.job WHERE jobname='backgammon-bot-recovery' AND active) jobs,
 (SELECT count(*) FROM pg_proc WHERE pronamespace='private'::regnamespace AND proname IN
  ('bg_bot_ready','bg_bot_value','bg_bot_intent','bg_bot_step','bg_drive_bots')) functions;
`);
