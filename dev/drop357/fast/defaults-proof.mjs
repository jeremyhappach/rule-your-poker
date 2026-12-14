import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { createFixture } from './fixture.mjs';

const f = await createFixture({ legacy: true });
const { db, actor, peer } = f;
const fast = 'friendly_fast';
const enforced = 'server_enforced';
const sessions = [];
const checks = [];
const check = (label) => { checks.push(label); console.log('PASS', label); };
const value = async (conn, sql, args = []) => (await conn.query(sql, args)).rows[0].v;
const line = { game: '357-drop', stake: 1 };
async function session(id) {
  const client = await f.connectIndependent();
  sessions.push(client);
  await client.query("SET statement_timeout = '12s'");
  await client.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]);
  await client.query('SET ROLE authenticated');
  return client;
}
const setting = (client, mode = null, revision = null) =>
  value(client, 'SELECT public.drop357_play_default($1,$2) v', [mode, revision]);
const create = (client, request = randomUUID(), lineup = [line], real = false) =>
  value(client, 'SELECT public.delayed_create($1,$2,$3,$4::jsonb) v', [request, peer, real, JSON.stringify(lineup)]);
const children = async (match) => (await db.query(
  'SELECT id FROM private.delayed_children WHERE match_id=$1 ORDER BY ordinal', [match],
)).rows.map((row) => row.id);
const modeOf = (id, kind = 'async') =>
  value(db, 'SELECT drop357_play.captured_mode($1,$2) v', [kind, id]);
const capture = (id) => value(db,
  "SELECT jsonb_build_array(mode,setting_revision) v FROM drop357_play.captures WHERE game_id=$1", [id]);
const count = () => value(db, 'SELECT count(*)::int v FROM drop357_play.captures');
const admit = (id, who) => value(db, 'SELECT drop357_fast.admit($1,$2) v', [id, who]);
async function waitForLock(waiter, blocker) {
  const until = Date.now() + 4500;
  while (Date.now() < until) {
    if (await value(db, 'SELECT $1::int=ANY(pg_blocking_pids($2)) v', [blocker.processID, waiter.processID])) return;
    await delay(25);
  }
  throw Error('Expected concurrent transactions to block on the same settings row');
}

try {
  // Only the generated database and its synthetic identities are touched.
  await db.query('UPDATE private.delayed_drop357_release SET enabled=true, real_qualified=false');
  await db.query('UPDATE private.delayed_sealed_release SET enabled=true');
  const admin = randomUUID();
  await db.query('INSERT INTO auth.users(id) VALUES ($1)', [admin]);
  await db.query('UPDATE public.account_access SET enabled=true, ever_enabled=true WHERE user_id=$1', [admin]);
  await db.query("INSERT INTO public.user_roles(user_id, role) VALUES ($1, 'admin')", [admin]);
  const manager = await session(admin);
  const organizer = await session(actor);
  const otherTab = await session(actor);
  const opponent = await session(peer);

  assert.deepEqual(await setting(manager), { mode: enforced, revision: 0 });
  await assert.rejects(setting(organizer), /357:admin_required/);
  await assert.rejects(setting(organizer, fast, 0), /357:admin_required/);
  await assert.rejects(organizer.query('SELECT * FROM drop357_play.captures'), /permission denied/);
  await assert.rejects(organizer.query('UPDATE drop357_play.setting SET revision=9'), /permission denied/);
  await assert.rejects(setting(manager, 'unknown', 0), /357:invalid_mode/);
  await db.query('UPDATE public.account_access SET enabled=false WHERE user_id=$1', [admin]);
  await assert.rejects(setting(manager), /account:access_disabled/);
  await db.query('UPDATE public.account_access SET enabled=true WHERE user_id=$1', [admin]);
  check('cold Server-Enforced default, only enabled admins can read or write');

  const coldRequest = randomUUID();
  const coldMatch = await create(organizer, coldRequest);
  const [cold] = await children(coldMatch);
  assert.deepEqual(await capture(cold), [enforced, 0]);
  assert.equal(await count(), 1);
  const [firstEligible] = await children(await create(organizer, randomUUID(), [{...line,stake:2}]));
  assert.deepEqual(await capture(firstEligible), [enforced, 0]);
  assert.deepEqual(await setting(manager, enforced, 0), { mode: enforced, revision: 1 });
  const enforcedMatch = await create(organizer);
  const [enforcedInvite] = await children(enforcedMatch);
  assert.deepEqual(await capture(enforcedInvite), [enforced, 1]);
  assert.deepEqual(await setting(manager, fast, 1), { mode: fast, revision: 2 });
  await assert.rejects(setting(manager, enforced, 1), /357:settings_changed/);
  assert.equal(await create(otherTab, coldRequest), coldMatch);
  assert.deepEqual(await capture(cold), [enforced, 0]);
  assert.equal(await modeOf(f.child), enforced);
  assert.equal(await admit(f.child, actor), null);
  const enforcedHash = await value(db, 'SELECT offer_hash v FROM private.delayed_matches WHERE id=$1', [enforcedMatch]);
  await opponent.query("SELECT public.delayed_respond($1,$2,$3,'accept')", [enforcedMatch, randomUUID(), enforcedHash]);
  assert.equal(await value(db, 'SELECT status v FROM private.delayed_matches WHERE id=$1', [enforcedMatch]), 'active');
  assert.equal(await admit(enforcedInvite, actor), null);
  assert.deepEqual(await capture(enforcedInvite), [enforced, 1]);
  assert.equal(await count(), 3);
  check('cold Server-Enforced across stakes, existing active game and enforced invitations keep enforced');

  for (const [item, error] of [
    [{ ...line, drop357Mode: fast }, /invalid_child/],
    [{ ...line, mode: enforced }, /invalid_child/],
    [{ ...line, triMode: fast }, /invalid_mode/],
    [{ ...line, config: { ...f.cfg, drop357Mode: fast } }, /unsupported_configuration/],
  ]) await assert.rejects(create(organizer, randomUUID(), [item]), error);
  // The Fast template lacks the generic dealer setup RPC. Exercise its exact
  // checked-in game-type guard separately, without installing any shared RPC.
  const dealerSql = readFileSync(
    'supabase/migrations/20261015212154_farkle_active_account_and_recovery_lock_order.sql', 'utf8',
  );
  const guard = dealerSql.slice(dealerSql.indexOf('CREATE OR REPLACE FUNCTION public.configure_dealer_game('))
    .match(/IF p_game_type NOT IN \([\s\S]*?configure_dealer_game:unsupported_game_type:%[\s\S]*?END IF;/)?.[0];
  assert.ok(guard);
  await assert.rejects(organizer.query(
    "DO $$ DECLARE p_game_type text := '357-drop'; BEGIN " + guard + " END $$",
  ), /unsupported_game_type:357-drop/);
  await assert.rejects(create(organizer, randomUUID(), [line], true), /admission_closed|real_money_closed/);
  assert.equal(await count(), 3);
  const [higherStake] = await children(await create(organizer, randomUUID(), [{ ...line, stake: 2 }]));
  assert.deepEqual(await capture(higherStake), [fast, 2]);
  await db.query('UPDATE private.delayed_drop357_release SET real_qualified=true');
  const realMatch=await create(organizer,randomUUID(),[{...line,stake:17}],true);
  const [realChild]=await children(realMatch);
  assert.deepEqual(await capture(realChild),[fast,2]);
  assert.equal(await value(db,"SELECT count(*)::int v FROM drop357_fast.actors WHERE child=$1 AND actor IN ($2,$3)",[realChild,actor,peer]),2);
  check('Async overrides reject, live SQL allowlist excludes 357 Drop, closed release still rejects real money, admitted real and play stakes inherit the same setting');

  // Finish the enforced source game through its canonical timeout reducer.
  // The existing helpers move only the synthetic board clocks.
  const helpers = readFileSync('supabase/drop357/async-proof.sql', 'utf8').replaceAll('\r', '');
  const sealed = readFileSync('supabase/delayed/sealed-proof.sql', 'utf8');
  await db.query(sealed.slice(sealed.indexOf('CREATE FUNCTION pg_temp.sealed_assert'), sealed.indexOf('CREATE FUNCTION pg_temp.sealed_fixture')));
  await db.query(helpers.slice(helpers.indexOf('CREATE FUNCTION pg_temp.drop_command'), helpers.indexOf('\nDO $$')));
  for (let round = 0; round < 3; round++) {
    for (const who of [actor, peer]) await db.query('SELECT pg_temp.drop_round($1,$2,false)', [enforcedInvite, who]);
  }
  // The shared reviews view needs a Words helper absent from this template.
  // Supply the draft builder's fields from the actual settled game and receipt.
  const history = await value(db, `SELECT jsonb_build_object('id',m.id,'status',m.status,
    'organizer',m.organizer,'opponent',m.opponent,'realMoney',m.real_money,'policyVersion',m.policy_version,
    'opponentEligible',private.delayed_human(m.opponent),'receipt',to_jsonb(s),
    'players',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',username)) FROM public.profiles
      WHERE id IN (m.organizer,m.opponent)),
    'lineup',(SELECT jsonb_agg(jsonb_build_object('game',game_type,'stake',stake,'config',config,'ordinal',ordinal)
      ORDER BY ordinal) FROM private.delayed_children WHERE match_id=m.id)) v
    FROM private.delayed_matches m JOIN private.delayed_settlements s ON s.match_id=m.id WHERE m.id=$1`, [enforcedMatch]);
  assert.equal(history.status, 'settled');
  await build({entryPoints: ['src/lib/delayed/runback.ts'], outfile: f.output + '/runback.mjs',
    format: 'esm', platform: 'node', bundle: true, tsconfig: 'tsconfig.app.json'});
  const { reconstructRunback } = await import('../../../' + f.output + '/runback.mjs');
  const draft = reconstructRunback(history, actor);
  assert.equal(draft.opponent.id, peer);
  const terms = draft.lineup.map(({ game, stake, config }) => ({ game, stake: Number(stake), config }));
  const fastRequest = randomUUID();
  const fastMatch = await create(organizer, fastRequest, terms, draft.realMoney);
  const [child] = await children(fastMatch);
  assert.notEqual(fastMatch, enforcedMatch);
  assert.notEqual(child, enforcedInvite);
  assert.deepEqual(await capture(enforcedInvite), [enforced, 1]);
  assert.deepEqual(await capture(child), [fast, 2]);
  assert.equal(await create(otherTab, fastRequest, terms), fastMatch);
  check('settled Enforced game and receipt reconstruct a fresh Fast runback with its original terms');
  assert.equal(await value(db, 'SELECT status v FROM private.delayed_matches WHERE id=$1', [fastMatch]), 'invited');
  const next = await setting(manager, enforced, 2);
  assert.equal(next.revision, 3);
  const [realEnforced]=await children(await create(organizer,randomUUID(),[line],true));
  assert.deepEqual(await capture(realEnforced),[enforced,3]);
  assert.deepEqual(await capture(realChild),[fast,2]);
  const hash = await value(db, 'SELECT offer_hash v FROM private.delayed_matches WHERE id=$1', [fastMatch]);
  const responseArgs = [fastMatch, randomUUID(), hash, 'accept'];
  const respond = () => value(opponent, 'SELECT public.delayed_respond($1,$2,$3,$4) v', responseArgs);
  const receipt = await respond();
  assert.deepEqual(await respond(), receipt);
  assert.equal(await value(db, 'SELECT status v FROM private.delayed_matches WHERE id=$1', [fastMatch]), 'active');
  const { delayedOperation } = await import('../../../' + f.output + '/delayed/service.mjs');
  const base = { game: '357-drop', flowVersion: 'delayed/sealed/1', childId: child };
  const state = () => delayedOperation(f.rpc, actor, { ...base, op: 'state' });
  const initial = await state();
  await delayedOperation(f.rpc, actor, { ...base, op: 'action', requestId: randomUUID(), revision: initial.revision,
    segment: initial.segment, intent: { type: 'start' } });
  await delay(2550);
  assert.equal((await state()).board.phase, 'playing');
  const roundId = await admit(child, actor);
  assert.ok(roundId);
  assert.equal(await admit(child, peer), null);
  const reconnect = await f.connectIndependent();
  try {
    assert.equal(await value(reconnect, 'SELECT drop357_fast.admit($1,$2) v', [child, actor]), roundId);
  } finally { await reconnect.end(); }
  await assert.rejects(db.query("UPDATE drop357_play.captures SET mode='server_enforced' WHERE game_id=$1", [child]), /immutable_mode/);
  assert.equal(await create(organizer, fastRequest, terms), fastMatch);
  assert.deepEqual(await capture(child), [fast, 2]);
  check('actual accept, duplicate accept, start and fresh connection reopen the original Fast round with enforced now selected');

  // Hold the actual creator transaction, then observe the admin blocked in PostgreSQL.
  await organizer.query('BEGIN');
  const multiMatch = await create(organizer, randomUUID(), [line, line]);
  const [changed] = await Promise.all([
    setting(manager, fast, 3),
    waitForLock(manager, organizer).finally(() => organizer.query('COMMIT')),
  ]);
  assert.deepEqual(changed, { mode: fast, revision: 4 });
  const multi = await children(multiMatch);
  assert.equal(multi.length, 2);
  for (const id of multi) assert.deepEqual(await capture(id), [enforced, 3]);
  check('creator first locks one revision for both children while an admin change waits');

  await manager.query('BEGIN');
  await setting(manager, enforced, 4);
  const [matches] = await Promise.all([
    Promise.all([create(organizer), create(otherTab)]),
    Promise.all([waitForLock(organizer, manager), waitForLock(otherTab, manager)])
      .finally(() => manager.query('COMMIT')),
  ]);
  assert.notEqual(matches[0], matches[1]);
  for (const id of matches) assert.deepEqual(await capture((await children(id))[0]), [enforced, 5]);
  const sharedRequest = randomUUID();
  const priorCount = await count();
  const same = await Promise.all([create(organizer, sharedRequest), create(otherTab, sharedRequest)]);
  assert.equal(same[0], same[1]);
  assert.equal(await count(), priorCount + 1);
  check('admin first serializes two creators at the committed revision, simultaneous duplicate creates pin once');

  await setting(manager, fast, 5);
  await db.query("UPDATE private.arcade_rulesets SET enabled=false WHERE game='357-drop' AND enabled");
  await db.query("UPDATE private.arcade_rulesets SET enabled=true WHERE id='357-drop/7'");
  await db.query("UPDATE private.arcade_recovery_state SET failure=null,last_completed_at=clock_timestamp(),claimed=true,token=$1,expires_at=clock_timestamp()+interval '1 minute'", [randomUUID()]);
  const arcadeRequest = randomUUID();
  const arcadeStart = () => value(db, "SELECT public.arcade_start($1,$2,'357-drop') v", [actor, arcadeRequest]);
  const run = await arcadeStart();
  assert.ok(run.id);
  assert.deepEqual(await capture(run.id), [fast, 6]);
  await setting(manager, enforced, 6);
  assert.equal((await arcadeStart()).id, run.id);
  assert.deepEqual(await capture(run.id), [fast, 6]);
  check('new v7 Arcade run inherits Fast and start retry retains its original capture');

  const evidence = { passed: true, checks, creationRaces: ['creator first', 'admin first', 'same request'],
    limits: ['disposable loopback PostgreSQL', 'generated participants in admitted synthetic real/play games',
      'live dealer setup checked through catalog and source SQL guard only',
      'settled runback used persisted history fields; full history UI was outside the fixture'] };
  writeFileSync(f.output + '/defaults-proof.json', JSON.stringify(evidence, null, 2) + '\n');
} finally {
  await Promise.all(sessions.map((c) => c.end()));
  await f.close();
}
