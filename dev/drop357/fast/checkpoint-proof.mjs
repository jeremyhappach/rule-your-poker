// Disposable loopback databases only. Compare canonical timeout of the same deal
// before either award, after 3s and after both checkpoints.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { createFixture } from './fixture.mjs';

process.env.DROP357_CASE = 'spade';
const { installDeck } = await import('./repeat-checks.mjs');
const play = (lane, slot) => ({ type: 'place', items: [lane, slot] });
const pass = { type: 'pass', items: [] };
const carry = (...items) => ({ type: 'carry', items });
const moves = [
  play(0,0), pass, play(1,1), pass, play(2,2), play(0,1), play(0,2),
  carry(0,0), play(1,2), play(1,3), play(1,4),
  play(2,3), play(2,4), play(2,5), play(2,6), carry(1,0,2),
];
const evidence = [];
async function qualify(mode) {
  const arcade = mode === 'arcade';
  const f = await createFixture({realMoney: mode === 'real'});
  const {db, actor, peer} = f;
  const one = async (sql, params = []) => (await db.query(sql, params)).rows[0].v;
  let child = f.child;
  const observe = async () => arcade ? f.arcadeState(actor,child) : (await f.state(actor)).board;
  try {
    assert.match(await one('SELECT current_database() v'), /^drop357_fast_fixture_[0-9a-f]{32}$/);
    if (arcade) {
      await db.query("UPDATE private.arcade_rulesets SET enabled=false WHERE game='357-drop' AND enabled");
      await db.query("UPDATE private.arcade_rulesets SET enabled=true WHERE id='357-drop/7'");
      await db.query("UPDATE private.arcade_recovery_state SET failure=null,last_completed_at=clock_timestamp()");
      child = (await one("SELECT public.arcade_start($1,$2,'357-drop') v",[actor,randomUUID()])).id;
      assert.equal((await observe()).phase, 'intro');
      const prefix = [47,0,42,2,39,34,16,8,21,40,43,11,49,44];
      const deck = [...prefix,...Array.from({length:52},(_,i)=>i).filter(i=>!prefix.includes(i))];
      const updated = await db.query(`UPDATE private.arcade_runs SET state=
        jsonb_set(jsonb_set(state,'{deck}',$2::jsonb),'{current}',$2::jsonb->0)
        WHERE id=$1 AND state->>'phase'='intro' AND state->>'placements'='0'`,[child,JSON.stringify(deck)]);
      assert.equal(updated.rowCount,1);
    } else {
      const s = await f.state(actor);
      await f.state(actor,{op:'action',game:'357-drop',childId:child,flowVersion:s.flowVersion,
        revision:s.revision,segment:s.segment,requestId:randomUUID(),intent:{type:'start'}});
      await installDeck(f,actor);
    }
    await sleep(2600);
    const opening = await observe();
    const roundId = opening.fastRound;
    assert.ok(roundId);
    const endpoint = arcade ? f.arcadeFast : f.fast;
    const request = (n,op='checkpoint') => ({op,child,roundId,actions:moves.slice(0,n)});
    const send = (count,final) => one('SELECT drop357_fast.'+(arcade?'arcade_finish':'finish')+'($1,$2,$3,$4,$5) v',
      [child,actor,roundId,JSON.stringify(moves.slice(0,count)),final]);
    const stored = () => one('SELECT to_jsonb(t) v FROM drop357_fast.rounds t WHERE id=$1',[roundId]);
    const fingerprint = () => one(arcade
      ? `SELECT jsonb_build_array(to_jsonb(r),(SELECT count(*) FROM private.arcade_command_receipts WHERE run_id=$1),
          (SELECT count(*) FROM private.arcade_results WHERE run_id=$1)) v FROM private.arcade_runs r WHERE id=$1`
      : `SELECT jsonb_build_array(to_jsonb(c),(SELECT count(*) FROM private.delayed_commands WHERE child_id=$1),
          (SELECT count(*) FROM private.delayed_settlements WHERE match_id=c.match_id)) v FROM private.delayed_children c WHERE id=$1`,[child]);
    const original = await fingerprint();
    await assert.rejects(endpoint(peer,request(7)));
    for (const n of [1,6,8,10,12,16]) await assert.rejects(endpoint(actor,request(n)),/invalid_checkpoint/);
    await assert.rejects(endpoint(actor,request(7,'finish')),/incomplete_round/);
    assert.deepEqual(await fingerprint(),original);
    assert.equal((await stored()).actions,null);
    // Force a failure after the canonical commit call but before saving the prefix.
    // Neither the accepted board nor its command receipt may survive alone.
    await db.query('BEGIN');
    try {
      await db.query(`CREATE FUNCTION pg_temp.reject_checkpoint() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'fixture:checkpoint_failure'; END $$;
        CREATE TRIGGER reject_checkpoint BEFORE UPDATE OF saved_board ON drop357_fast.rounds
        FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_checkpoint()`);
      await db.query('SAVEPOINT checkpoint_write');
      await assert.rejects(send(7,false),/fixture:checkpoint_failure/);
      await db.query('ROLLBACK TO SAVEPOINT checkpoint_write');
      assert.deepEqual(await fingerprint(),original);
      assert.equal((await stored()).actions,null);
    } finally { await db.query('ROLLBACK'); }
    const rows = [];
    for (const [n,score] of [[0,0],[7,372],[11,2722]]) {
      if (n) {
        const body = request(n);
        const replies = await Promise.all([endpoint(actor,body),endpoint(actor,body)]);
        assert.deepEqual(replies,[{roundId,ack:n},{roundId,ack:n}]);
        const before = await fingerprint();
        await assert.rejects(endpoint(actor,{...body,actions:[pass,...body.actions.slice(1)]}),/journal_conflict/);
        await assert.rejects(endpoint(actor,request(n+1)),/invalid_checkpoint/);
        assert.deepEqual(await fingerprint(),before);
      }
      const current = await observe();
      assert.equal(current.fastRound,roundId);
      assert.equal(current.deadline,opening.deadline);
      assert.equal(current.score,score);
      assert.equal((await endpoint(actor,{op:'open',child,roundId})).ack,n);
      const record = await stored();
      assert.equal(record.receipt,null);
      assert.deepEqual(record.actions ?? [],moves.slice(0,n));
      if (!arcade) {
        const opponent = await f.state(peer);
        assert.equal(opponent.totals[actor],0);
        assert.equal(opponent.pendingResults[actor] ?? 0,0);
      }
      // Advance only the synthetic deadline. The normal reducers still read
      // the database clock. Roll back each branch to the same live round.
      await db.query('BEGIN');
      try {
        const deadline = Number(await one('SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1 v'));
        if (arcade) await db.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{deadline}',to_jsonb($2::bigint)) WHERE id=$1",[child,deadline]);
        else await db.query("UPDATE private.delayed_children SET state=jsonb_set(state,array['parts',$2,'board','deadline'],to_jsonb($3::bigint)) WHERE id=$1",[child,actor,deadline]);
        await db.query(`UPDATE drop357_fast.rounds SET
          initial=jsonb_set(initial,'{deadline}',to_jsonb($2::bigint)),
          saved_board=jsonb_set(saved_board,'{deadline}',to_jsonb($2::bigint)) WHERE id=$1`,[roundId,deadline]);
        const before = await fingerprint();
        if (n) assert.deepEqual(await send(7,false),{roundId,ack:n});
        for (const count of [7,11,16].filter(count=>count>n)) {
          await db.query('SAVEPOINT late');
          await assert.rejects(send(count,count===16),/357:expired/);
          await db.query('ROLLBACK TO SAVEPOINT late');
        }
        assert.deepEqual(await fingerprint(),before);
        const board = arcade ? await observe() : (await f.state(actor)).ownResults[0].board;
        assert.equal(board.result.reason,'timeout');
        assert.equal(board.result.roundScore,score);
        assert.equal(board.result.allBonus,0);
        assert.equal(board.result.timeBonus,0);
        assert.deepEqual(board.laneResults,current.laneResults);
        const retired = await fingerprint();
        await db.query('SAVEPOINT retired');
        await assert.rejects(send(16,true),/357:round_changed|357:expired/);
        await db.query('ROLLBACK TO SAVEPOINT retired');
        assert.deepEqual(await fingerprint(),retired);
        assert.equal((await stored()).receipt,null);
        rows.push({acceptedMoves:n,timeoutScore:score,bonus:0,lateExtensionRejected:true});
      } finally { await db.query('ROLLBACK'); }
      assert.deepEqual(await stored(),record);
    }
    const [a,b]=await Promise.all([endpoint(actor,request(16,'finish')),endpoint(actor,request(16,'finish'))]);
    assert.deepEqual(a,b);
    assert.equal(a.roundScore,372+2350+1584+500+a.result.timeBonus);
    const terminal=await fingerprint();
    assert.equal((await endpoint(actor,request(7))).ack,16);
    assert.deepEqual(await fingerprint(),terminal);
    const result={mode,rows,checkpointRollback:true,duplicateSafe:true,deadlinePreserved:true,fullScore:a.roundScore};
    console.log(JSON.stringify(result));
    evidence.push(result);
  } finally { await f.close(); }
}
for (const mode of ['fake','real','arcade']) await qualify(mode);
writeFileSync('qualification.local/drop357-fast/checkpoint-proof.json',JSON.stringify(evidence,null,2)+'\n');
