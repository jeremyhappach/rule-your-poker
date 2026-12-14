import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { build } from 'esbuild';
import { createFixture } from './fixture.mjs';

const realMoney = process.argv.includes('--real-money');
const filledTie = process.argv.includes('--filled-tie');
const f = await createFixture({realMoney}),
  { db, actor, peer, child, match } = f;
const place = (lane, slot) => ({ type: 'place', items: [lane, slot] });
const moves = [
  { type: 'pass', items: [] },
  place(1, 1),
  place(0, 0),
  place(2, 2),
  place(0, 1),
  place(0, 2),
  { type: 'carry', items: [0, 1] },
  place(1, 2),
  place(1, 3),
  place(1, 4),
  { type: 'carry', items: [1, 3, 0] },
  place(2, 3),
  place(2, 4),
  place(2, 5),
  place(2, 6),
];
const call = (id, actions = moves) => ({ op: 'finish', child, roundId: id, actions });
const evidence = { passed: false, realMoney, filledTie, rejections: [], rounds: [] };
// A fixed no-award example makes two completed three-round journals tie under
// the ordinary scorer and both players' real deadlines. Install only before admission.
async function setTieDeck(who, round) {
  const prefix = [1,2,0,26,19,35,34,23,38,41,4,21,12];
  const deck = [...prefix, ...Array.from({length:52},(_,i)=>i).filter(card=>!prefix.includes(card))];
  assert.equal(new Set(deck).size,52);
  const changed=await db.query(`UPDATE private.delayed_children
    SET state=jsonb_set(jsonb_set(state,array['parts',$2,'board','deck'],$4::jsonb),
      array['parts',$2,'board','current'],$4::jsonb->0)
    WHERE id=$1 AND current_database() ~ '^drop357_fast_fixture_[0-9a-f]{32}$'
      AND state#>>array['parts',$2,'board','phase']='intro'
      AND state#>>array['parts',$2,'board','placements']='0'
      AND (state#>>array['parts',$2,'board','round'])::int=$3
      AND NOT EXISTS(SELECT FROM drop357_fast.rounds WHERE child=$1 AND actor=$2::text::uuid
        AND (initial->>'round')::int=$3)`,[child,who,round,JSON.stringify(deck)]);
  assert.equal(changed.rowCount,1);
}
const outsideFixture = async () => (await db.query(`
  WITH own AS (SELECT id FROM private.delayed_matches WHERE organizer=$1 AND opponent=$2)
  SELECT (SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM private.arcade_runs r) arcade,
         (SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM private.delayed_children r WHERE match_id NOT IN (SELECT id FROM own)) children,
         (SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM public.games r WHERE id NOT IN (SELECT id FROM own)) games,
         (SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY id)::text) FROM public.players r WHERE game_id NOT IN (SELECT id FROM own)) seats,
         (SELECT md5(jsonb_agg(to_jsonb(r) ORDER BY to_jsonb(r))::text) FROM public.player_transactions r WHERE source_game_id IS NULL OR source_game_id NOT IN (SELECT id FROM own)) postings
  `,[actor,peer])).rows[0];
const fingerprint = async () =>
  (
    await db.query(
      `select md5(to_jsonb(c)::text) child,
 (select md5(to_jsonb(m)::text) from private.delayed_matches m where m.id=c.match_id) match,
 (select md5(jsonb_agg(x order by to_jsonb(x))::text) from private.delayed_commands x where child_id=c.id) commands,
 (select md5(jsonb_agg(x order by to_jsonb(x))::text) from private.delayed_settlements x where match_id=c.match_id) settlements,
 (select md5(jsonb_agg(x order by to_jsonb(x))::text) from public.players x where game_id=c.match_id) players,
 (select md5(jsonb_agg(x order by to_jsonb(x))::text) from public.session_player_snapshots x where game_id=c.match_id) snapshots,
 (select md5(jsonb_agg(x order by to_jsonb(x))::text) from public.gameplay_transfer_batches x where game_id=c.match_id) transfers,
 (select md5(jsonb_agg(x order by to_jsonb(x))::text) from public.player_transactions x where source_game_id=c.match_id) postings,
 (select md5(jsonb_agg(to_jsonb(t) order by id)::text) from drop357_fast.rounds t where child=c.id) receipts
 from private.delayed_children c where id=$1`,
      [child],
    )
  ).rows[0];
async function reject(label, fn) {
  const before = await fingerprint();
  await assert.rejects(fn);
  assert.deepEqual(await fingerprint(), before, label);
  evidence.rejections.push(label);
}
try {
  await build({
    entryPoints: ['dev/drop357/fast/round.ts'],
    outfile: f.output + '/projection.mjs',
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  const { advance, initialDraft, openDeal, openRound, closedRow } = await import('../../../' + f.output + '/projection.mjs');
  const sealed = readFileSync('supabase/delayed/sealed-proof.sql', 'utf8').replaceAll('\r', '');
  const drop = readFileSync('supabase/drop357/async-proof.sql', 'utf8').replaceAll('\r', '');
  await db.query(
    sealed.slice(
      sealed.indexOf('CREATE FUNCTION pg_temp.sealed_assert'),
      sealed.indexOf('CREATE FUNCTION pg_temp.sealed_fixture'),
    ),
  );
  await db.query(drop.slice(drop.indexOf('CREATE FUNCTION pg_temp.drop_command'), drop.indexOf('\nDO $$')));
  await db.query('create temp table sealed_actors(a uuid,b uuid)');
  await db.query('insert into sealed_actors values($1,$2)', [actor, peer]);
  await db.query(
    sealed.slice(sealed.indexOf('CREATE FUNCTION pg_temp.sealed_finance'), sealed.indexOf('\nDO $$')),
  );
  const unrelatedBefore=await outsideFixture();
  let previousReceipt;
  let actorTotal=0, peerTotal=0;
  for (let round = 1; round <= 3; round++) {
    let s = await f.state(actor);
    const started = await f.state(actor, {
      op: 'action',
      game: '357-drop',
      flowVersion: s.flowVersion,
      childId: child,
      revision: s.revision,
      segment: s.segment,
      requestId: randomUUID(),
      intent: { type: 'start' },
    });
    if (filledTie) await setTieDeck(actor, round);
    const {play_deadline} = (await db.query(
      "SELECT (state#>>array['parts',$2,'board','playDeadline'])::bigint play_deadline FROM private.delayed_children WHERE id=$1",
      [child, actor],
    )).rows[0];
    await sleep(2550);
    s = await f.state(actor);
    const trace = {
      round, startedAt: started.serverAt, observedAt: s.serverAt,
      startedPhase: started.board?.phase, observedPhase: s.board?.phase ?? null,
      playDeadline: Number(play_deadline),
      ownResults: s.ownResults.map(a => ({round:a.round, reason:a.board?.result?.reason})),
    };
    (evidence.boardReads ??= []).push(trace);
    const id = s.board?.fastRound;
    assert.ok(id, 'Missing active round after start: '+JSON.stringify(trace));
    const initial = (await db.query('select initial from drop357_fast.rounds where id=$1', [id])).rows[0]
      .initial;
    assert.equal(initial.deck.length, 52);
    assert.equal(new Set(initial.deck).size, 52);
    assert.equal(initial.round, round);
    const envelope = await f.fast(actor, { op: 'open', roundId: id, child });
    const deal = await openDeal(envelope, child, actor, id);
    if (round === 1) {
      await assert.rejects(openDeal(envelope, child, peer, id));
      await assert.rejects(openDeal({ ...envelope, ack: 1 }, child, actor, id));
      const corrupt = Buffer.from(envelope.ciphertext, 'base64');
      corrupt[0] ^= 1;
      await assert.rejects(
        openDeal({ ...envelope, ciphertext: corrupt.toString('base64') }, child, actor, id),
      );
    }
    assert.deepEqual(deal.deck, initial.deck);
    assert.deepEqual(Object.keys(deal).sort(), ['actor', 'board', 'child', 'deck', 'id', 'rules']);
    assert.deepEqual(deal.rules, initial.config);
    assert.deepEqual(
      Object.keys(deal.board).sort(),
      Object.keys(s.board)
        .filter((k) => k !== 'fastRound')
        .sort(),
    );
    if (previousReceipt) {
      const before = await fingerprint();
      assert.deepEqual(
        await f.fast(actor, call(previousReceipt.roundId, previousReceipt.actions)),
        previousReceipt,
      );
      assert.deepEqual(await fingerprint(), before);
    }
    if (round === 1) {
      await reject('other actor cannot open', () => f.fast(peer, { op: 'open', roundId: id, child }));
      await reject('other actor cannot submit', () => f.fast(peer, call(id)));
      await reject('unknown round', () => f.fast(actor, call(randomUUID())));
      await reject('changed child', () => f.fast(actor, { ...call(id), child: randomUUID() }));
      await reject('client score', () => f.fast(actor, { ...call(id), score: 5000 }));
      await reject('client timestamp', () =>
        f.fast(
          actor,
          call(
            id,
            moves.map((v, i) => (i === 2 ? { ...v, at: 1 } : v)),
          ),
        ),
      );
      await reject('malformed slot', () =>
        f.fast(
          actor,
          call(
            id,
            moves.map((v, i) => (i === 2 ? place(0, '0') : v)),
          ),
        ),
      );
      await reject('occupied slot', () =>
        f.fast(
          actor,
          call(
            id,
            moves.map((v, i) => (i === 4 ? place(0, 0) : v)),
          ),
        ),
      );
      await reject('carry before lane closes', () =>
        f.fast(actor, call(id, [moves[6], ...moves.filter((_, i) => i !== 6)])),
      );
      await reject('duplicate carry indices', () =>
        f.fast(
          actor,
          call(
            id,
            moves.map((v, i) => (i === 10 ? { type: 'carry', items: [1, 0, 0] } : v)),
          ),
        ),
      );
      await reject('excess passes', () =>
        f.fast(actor, call(id, [...Array(4).fill(moves[0]), ...moves.slice(1, -1)])),
      );
      await reject('partial final', () => f.fast(actor, call(id, moves.slice(0, -1))));
      await reject('actions after finish', () => f.fast(actor, call(id, [...moves, place(0, 1)])));
      await reject('per-move legacy write on trial board', () =>
        f.state(actor, { op: 'action', game: '357-drop', childId: child, intent: place(0, 0) }),
      );
      // Move only this disposable fixture's deadline. Read the actual server clock and verify normal recovery.
      await db.query('begin');
      try {
        const expired = Date.now() - 500;
        await db.query(
          "update private.delayed_children set state=jsonb_set(state,array['parts',$2,'board','deadline'],to_jsonb($3::bigint)) where id=$1",
          [child, actor, expired],
        );
        await db.query(
          "update drop357_fast.rounds set initial=jsonb_set(initial,'{deadline}',to_jsonb($2::bigint)) where id=$1",
          [id, expired],
        );
        await db.query('savepoint expired');
        await assert.rejects(
          db.query('select drop357_fast.finish($1,$2,$3,$4)', [child, actor, id, JSON.stringify(moves)]),
          /357:expired/,
        );
        await db.query('rollback to savepoint expired');
        const timeout = await f.state(actor);
        assert.equal(timeout.ownResults[0].board.result.reason, 'timeout');
        assert.equal(timeout.ownResults[0].score, 0);
        assert.equal(timeout.board, null, 'expired turn retires its playable board');
        evidence.expiredBoard = { board:timeout.board, reason:timeout.ownResults[0].board.result.reason, score:timeout.ownResults[0].score };
        evidence.deadline = 'late unsent round rejected; canonical timeout of accepted board';
      } finally {
        await db.query('rollback');
      }
    }
    // The peer inherits the same Fast mode. Their independently issued deck
    // and committed score remain sealed from the other participant.
    const peerStart=await f.state(peer);
    await f.state(peer,{op:'action',game:'357-drop',flowVersion:peerStart.flowVersion,childId:child,
      revision:peerStart.revision,segment:peerStart.segment,requestId:randomUUID(),intent:{type:'start'}});
    if (filledTie) await setTieDeck(peer, round);
    await sleep(2550);
    const peerBoard=await f.state(peer),peerId=peerBoard.board.fastRound;
    assert(peerId && peerId!==id);
    const peerEnvelope=await f.fast(peer,{op:'open',child,roundId:peerId});
    await openDeal(peerEnvelope,child,peer,peerId);
    await assert.rejects(f.fast(actor,{op:'open',child,roundId:peerId}));
    // Exercise full catch-up, second checkpoint first and both successful sends.
    const checkpoint = (key, actions) => ({ ...call(key, actions), op: 'checkpoint' });
    if (round === 3) await f.fast(peer,checkpoint(peerId,moves.slice(0,6)));
    if (round >= 2) {
      await f.fast(peer,checkpoint(peerId,moves.slice(0,10)));
      const beforeOld = await fingerprint();
      assert.equal((await f.fast(peer,checkpoint(peerId,moves.slice(0,6)))).ack,10);
      assert.deepEqual(await fingerprint(),beforeOld);
    }
    peerTotal+=(await f.fast(peer,call(peerId))).roundScore;
    assert.equal((await f.state(actor)).totals[peer],0);
    const ordered =
      filledTie || round === 1
        ? moves
        : round === 2
          ? moves.filter((m) => m.type === 'place').concat(moves.filter((m) => m.type === 'carry'))
          : [moves[0], moves[0], ...moves];
    const boundaries = [];
    let preview = initialDraft(deal);
    for (const [index, move] of ordered.entries()) {
      const next = advance(deal,preview,move);
      if (closedRow(preview,next)) {
        const prefix = ordered.slice(0,index+1);
        const body = checkpoint(id,prefix);
        const replies = await Promise.all([f.fast(actor,body), f.fast(actor,body)]);
        for (const reply of replies) assert.deepEqual(reply,{roundId:id,ack:prefix.length});
        const visible = await f.state(actor);
        assert.equal(visible.board.deadline,initial.deadline);
        assert.equal(visible.board.fastRound,id);
        assert.equal(visible.ownResults.length,round-1);
        assert.equal(visible.board.score,next.board.score);
        assert.equal((await f.state(peer)).totals[actor],0);
        const reopened=await openRound(await f.fast(actor,{op:'open',child,roundId:id}),child,actor,id);
        assert.deepEqual(reopened.accepted,prefix);
        assert.deepEqual(reopened.deal.deck,deal.deck);
        const completedAt=visible.board.laneResults[boundaries.length].completedAt;
        boundaries.push({length:prefix.length,completedAt,closedBy:move.type});
        await reject('changed checkpoint',()=>f.fast(actor,checkpoint(id,[...prefix].reverse())));
      }
      preview=next;
    }
    assert.equal(boundaries.length,2);
    if (!filledTie && round === 2) assert.equal(boundaries[1].closedBy,'carry');
    if (round === 3) {
      await db.query(`create function pg_temp.fail_trial() returns trigger language plpgsql as $$begin
        if new.status='session_ended' then raise exception 'fixture:financial_failure';end if;return new;end$$;
        create trigger trial_settlement_failure before update on public.games for each row execute function pg_temp.fail_trial()`);
      await reject('canonical settlement failure rolls back journal and gameplay', () =>
        f.fast(actor, call(id, ordered)),
      );
      await db.query('drop trigger trial_settlement_failure on public.games');
    }
    // Cover both extremes of legal passes and a final carry after the last stock placement.
    const receipts = await Promise.all([f.fast(actor, call(id, ordered)), f.fast(actor, call(id, ordered))]);
    assert.deepEqual(receipts[0], receipts[1]);
    const receipt = receipts[0];
    actorTotal+=receipt.roundScore;
    let reference = initial,
      draft = initialDraft(deal);
    for (const [index,m] of ordered.entries()) {
      reference = (
        await db.query("select public.delayed_drop357_core($1,$2,'reduce',$3,$4,$5,$6,$7,$8) b", [
          child,
          actor,
          round,
          initial.banked,
          reference,
          m.type,
          m.items,
          boundaries.find(b => index < b.length)?.completedAt ?? receipt.acceptedAt,
        ])
      ).rows[0].b;
      draft = advance(deal, draft, m);
      assert.equal(draft.complete, reference.phase === 'stage_complete');
      for (const key of ['lanes', 'carryChoices', 'current', 'placements', 'passesLeft'])
        assert.deepEqual(draft.board[key], reference[key], key);
      assert.equal(draft.board.stockLeft, 52 - reference.cursor);
      for (let i = 0; i < 2; i++) {
        const lane = reference.laneResults[i];
        assert.deepEqual(draft.board.laneResults[i], lane ? { ...lane, completedAt: 0 } : null);
      }
      if (!draft.complete) assert.equal(draft.board.score, reference.score);
    }
    assert.deepEqual(receipt.result, reference.result);
    assert.equal(receipt.roundScore, reference.result.roundScore);
    const accepted = await f.state(actor),
      attempt = accepted.ownResults.find((a) => a.round === round);
    assert.deepEqual(attempt.board.lanes, reference.lanes);
    assert.equal(attempt.score, receipt.roundScore);
    assert.deepEqual(attempt.board.laneResults, reference.laneResults);
    assert.equal((await f.state(peer)).totals[actor], 0, 'unreviewed owner score stays sealed');
    await reject('changed accepted journal, round ' + round, () =>
      f.fast(actor, call(id, [...moves].reverse())),
    );
    const before = await fingerprint();
    assert.deepEqual(await f.fast(actor, call(id, ordered)), receipt);
    assert.equal((await f.fast(actor,checkpoint(id,ordered.slice(0,boundaries[0].length)))).ack,ordered.length);
    assert.deepEqual(await fingerprint(), before);
    evidence.rounds.push({
      round,
      localStepsCompared: ordered.length,
      boundaries,
      concurrentExactDuplicates: true,
      referenceResult: true,
      score: receipt.roundScore,
      terminal: accepted.terminal,
    });
    previousReceipt = receipt;
  }
  await db.query('begin');
  try {
    await db.query('select pg_temp.sealed_finance($1,$2)', [match,realMoney]);
    await db.query('commit');
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
  const outcome = (await db.query('SELECT winner,organizer_delta FROM private.delayed_outcomes WHERE child_id=$1',[child])).rows[0];
  const expected = Math.sign(actorTotal-peerTotal);
  if (filledTie) assert.deepEqual([actorTotal,peerTotal],[0,0]);
  assert.equal(outcome.winner,expected===0?null:expected>0?actor:peer);
  assert.equal(Number(outcome.organizer_delta),expected); // one-chip synthetic stake
  evidence.outcome={actorTotal,peerTotal,organizerDelta:expected};
  // Equal clocks expiring on unsubmitted rounds exercise the canonical zero-credit
  // and tie path in each routing mode, including real-mode zero postings.
  for (const mode of ['friendly_fast','server_enforced']) {
    await db.query('UPDATE drop357_play.setting SET mode=$1,revision=revision+1',[mode]);
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[actor]);
    const tied=(await db.query('SELECT public.delayed_create($1,$2,$3,$4) id',
      [randomUUID(),peer,realMoney,JSON.stringify([{game:'357-drop',stake:1}])])).rows[0].id;
    const hash=(await db.query('SELECT offer_hash FROM private.delayed_matches WHERE id=$1',[tied])).rows[0].offer_hash;
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[peer]);
    await db.query("SELECT public.delayed_respond($1,$2,$3,'accept')",[tied,randomUUID(),hash]);
    const tc=(await db.query('SELECT id FROM private.delayed_children WHERE match_id=$1',[tied])).rows[0].id;
    assert.equal((await db.query("SELECT drop357_play.captured_mode('async',$1) mode",[tc])).rows[0].mode,mode);
    for (let i=0;i<3;i++) for (const who of [actor,peer]) await db.query('SELECT pg_temp.drop_round($1,$2,false)',[tc,who]);
    const tie=(await db.query('SELECT winner,organizer_delta FROM private.delayed_outcomes WHERE child_id=$1',[tc])).rows[0];
    assert.equal(tie.winner,null);
    assert.equal(Number(tie.organizer_delta),0);
    await db.query('BEGIN');
    try {
      await db.query('SELECT pg_temp.sealed_finance($1,$2)',[tied,realMoney]);
      await db.query('COMMIT');
    } catch(error) { await db.query('ROLLBACK'); throw error; }
  }
  evidence.timeoutTieParity=['friendly_fast','server_enforced'];
  assert.deepEqual(await outsideFixture(),unrelatedBefore);
  evidence.unrelatedRowsUnchanged=Object.keys(unrelatedBefore);
  evidence.settlement =
    'canonical balanced transfer, chip changes, final player snapshots and one replayable settlement';
  evidence.passed = true;
  console.log(JSON.stringify(evidence));
} finally {
  await f.close();
  const file = 'proof'+(realMoney?'-real':'')+(filledTie?'-filled-tie':'')+'.json';
  writeFileSync(f.output+'/'+file, JSON.stringify(evidence, null, 2));
}
