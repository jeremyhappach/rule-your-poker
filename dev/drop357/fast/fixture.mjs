import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { connect } from '../../async-words/local.mjs';

const output = 'qualification.local/drop357-fast';
export async function createFixture({ legacy = false, mode = 'friendly_fast', realMoney = false } = {}) {
  mkdirSync(output, { recursive: true });
  await build({
    entryPoints: ['server/delayed/service.ts', 'server/drop357Fast.ts'],
    outdir: output,
    format: 'esm',
    outExtension: { '.js': '.mjs' },
    platform: 'node',
    bundle: true,
  });
  const { delayedOperation } = await import('../../../' + output + '/delayed/service.mjs');
  const { drop357Journal,drop357State } = await import('../../../' + output + '/drop357Fast.mjs');
  const name = 'drop357_fast_fixture_' + randomUUID().replaceAll('-', '');
  const admin = await connect('postgres');
  assert.match(name, /^drop357_fast_fixture_[0-9a-f]{32}$/);
  let db,
    created = false;
  async function close() {
    await db?.end();
    if (created) await admin.query('DROP DATABASE ' + name);
    await admin.end();
  }
  try {
    await admin.query('CREATE DATABASE ' + name + ' TEMPLATE tri_fast_1796857249445');
    created = true;
    db = await connect(name);

    await db.query('UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp()');
    await db.query(
      'UPDATE private.delayed_recovery_state SET enabled=true,last_success=clock_timestamp(),failure=NULL',
    );
    const actor = randomUUID(), peer = randomUUID();
    for (const id of [actor, peer]) {
      await db.query('INSERT INTO auth.users(id) VALUES($1)', [id]);
      await db.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1', [
        id,
      ]);
      await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1', [id]);
    }
    const cfg = (await db.query('select private.drop357_v7_rules() v')).rows[0].v;
    const defaults = readFileSync(new URL('../../../supabase/migrations/20261214201950_drop357_fast_rounds.sql', import.meta.url), 'utf8');
    if (!legacy) {
      await db.query(defaults);
      await db.query('UPDATE drop357_play.setting SET mode=$1', [mode]);
    }
    // Existing coordinator gates and the ordinary create/accept entry points,
    // exercised only for generated accounts inside the uniquely named clone.
    await db.query('UPDATE private.delayed_drop357_release SET enabled=true, real_qualified=$1', [realMoney]);
    await db.query('UPDATE private.delayed_sealed_release SET enabled=true');
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [actor]);
    const match = (await db.query('SELECT public.delayed_create($1,$2,$3,$4) id', [
      randomUUID(), peer, realMoney, JSON.stringify([{game:'357-drop',stake:1}])
    ])).rows[0].id;
    const offer = (await db.query('SELECT offer_hash FROM private.delayed_matches WHERE id=$1', [match])).rows[0];
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [peer]);
    await db.query("SELECT public.delayed_respond($1,$2,$3,'accept')", [match, randomUUID(), offer.offer_hash]);
    await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
    const child = (await db.query('SELECT id FROM private.delayed_children WHERE match_id=$1', [match])).rows[0].id;
    if (legacy) await db.query(defaults);
    if (legacy) {
      assert.equal((await db.query('SELECT mode FROM drop357_play.setting')).rows[0].mode,'server_enforced');

    }
    const frozenMode = (await db.query("SELECT drop357_play.captured_mode('async',$1) mode", [child])).rows[0].mode;
    const rpc = async (name, args) => {
      assert.match(name, /^[a-z0-9_]+$/);
      const keys = Object.keys(args);
      for (const k of keys) assert.match(k, /^p_[a-z_]+$/);
      return (
        await db.query(
          'select public.' + name + '(' + keys.map((k, i) => k + '=> $' + (i + 1)).join(',') + ') v',
          Object.entries(args).map(([k,v])=>k==='p_actions'?JSON.stringify(v):v),
        )
      ).rows[0].v;
    };
    async function state(
      who,
      body = { op: 'state', game: '357-drop', flowVersion: 'delayed/sealed/1', childId: child },
    ) {
      assert.equal(body.childId, child);
      assert([actor, peer].includes(who));
      return delayedOperation(rpc,who,body);
    }
    const fastEndpoint = (kind) => async (who, body) => {
      const connection = await connect(name);
      try {
        const { child: id, ...fields } = body;
        const input = { game: '357-drop', ...fields, [kind==='async'?'childId':'runId']: id };
        const gateway = async (name,args) => {
          assert.equal(name, 'drop357_fast_round');
          const keys=Object.keys(args);
          const sql = 'select public.drop357_fast_round('+keys.map((k,i)=>k+'=> $'+(i+1)).join(',')+') v';
          return (await connection.query(sql,keys.map(k=>k==='p_actions'?JSON.stringify(args[k]):args[k]))).rows[0].v;
        };
        return await (kind==='async'?delayedOperation(gateway,who,input):drop357Journal(gateway,who,kind,input));
      } finally { await connection.end(); }
    };
    const fast=fastEndpoint('async'), arcadeFast=fastEndpoint('arcade');
    async function arcadeState(who,runId) {
      const board=(await rpc('arcade_drop357_step',{p_actor:who,p_run:runId})).projection;
      const meta=await drop357State(rpc,who,'arcade',runId,board);
      const verified=await db.query(
        'SELECT receipt FROM drop357_fast.rounds WHERE arcade_run=$1 AND actor=$2 AND receipt IS NOT NULL ORDER BY segment',[runId,who]);
      return {...board,...meta,verifiedRounds:verified.rows.map(row=>row.receipt)};
    }
    return {
      db,
      child,
      actor,
      peer,
      match,
      cfg,
      realMoney,
      frozenMode,
      arcadeState,
      arcadeFast,
      rpc,
      state,
      fast,
      close,
      output,
      connectIndependent: () => connect(name),
    };
  } catch (e) {
    await close();
    throw e;
  }
}
