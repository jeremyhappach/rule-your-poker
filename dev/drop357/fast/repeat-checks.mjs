import assert from 'node:assert/strict';
import { expect } from '@playwright/test';

const name = process.env.DROP357_CASE;
assert(['spade', 'heart', 'worst'].includes(name));
export const isWorst = name === 'worst';
let initialEnvelope;
export const retainEnvelope = (envelope) => {
  initialEnvelope = envelope;
};

// Synthetic input only: both archived prototypes receive the same legal deck
// before either can freeze or expose a playable round. No dealer is replaced.
export async function installDeck(f, who) {
  const prefix = isWorst
    ? [0, 4, 3, 6, 39, 1, 12, 11, 16, 29, 43, 23, 49, 44]
    : [47, 0, 42, 2, 39, 34, 16, 8, 21, 40, 43, 11, 49, name === 'spade' ? 44 : 31];
  const deck = [...prefix, ...Array.from({ length: 52 }, (_, i) => i).filter((c) => !prefix.includes(c))];
  assert.equal(new Set(deck).size, 52);
  const updated = await f.db.query(
    `update private.delayed_children set state=
    jsonb_set(jsonb_set(state,array['parts',$2,'board','deck'],$3::jsonb),
              array['parts',$2,'board','current'],$3::jsonb->0)
    where id=$1 and current_database() ~ '^drop357_fast_fixture_[0-9a-f]{32}$'
    and state#>>array['parts',$2,'board','phase']='intro'
    and state#>>array['parts',$2,'board','placements']='0'
    and not exists(select from drop357_fast.rounds where child=$1 and actor=$2::text::uuid)`,
    [f.child, who, JSON.stringify(deck)],
  );
  assert.equal(updated.rowCount, 1, 'synthetic untouched intro board');
  return f.state(who);
}

export async function transfer(response) {
  assert.equal(await response.headerValue('content-encoding'), 'gzip');
  const sizes = await response.request().sizes();
  const length = Number(await response.headerValue('content-length'));
  assert.equal(sizes.responseBodySize, length, 'browser encoded bytes versus server Content-Length');
  const { requestStart, responseStart, responseEnd } = response.request().timing();
  assert(responseStart >= requestStart && responseEnd >= responseStart);
  return {
    encoding: 'gzip',
    bodyBytes: length,
    headersBytes: sizes.responseHeadersSize,
    requestToFirstByteMs: responseStart - requestStart,
    downloadMs: responseEnd - responseStart,
  };
}

const expectedSeven =
  name === 'spade'
    ? {
        category: 'Flush',
        vector: [5, 12, 10, 7, 6, 2],
        natural: true,
        points: 1320,
        bonus: 264,
        score: 1584,
        selected: [0, 2, 3, 5, 6],
      }
    : {
        category: 'Flush',
        vector: [5, 15, 12, 10, 6, 2],
        natural: false,
        points: 1350,
        bonus: 0,
        score: 1350,
        selected: [0, 2, 3, 5, 6],
      };
export async function checkResult({ f, page, verified, actions, report }) {
  report.case = name;
  const awards = verified.laneResults.map(({ completedAt, ...award }) => award);
  report.officialAwards = awards;
  assert.equal(f.cfg.version, '357-drop/7');
  if (!isWorst) {
    assert.deepEqual(awards, [
      {
        category: 'Pair',
        vector: [1, 10, 5],
        natural: true,
        points: 310,
        bonus: 62,
        score: 372,
        selected: [0, 1, 2],
      },
      {
        category: 'Quads',
        vector: [7, 10, 3],
        natural: false,
        points: 2350,
        bonus: 0,
        score: 2350,
        selected: [0, 1, 2, 3, 4],
      },
      expectedSeven,
    ]);
    assert.deepEqual(verified.lanes[2], [47, 8, 39, 43, 11, 49, name === 'spade' ? 44 : 31]);
    // Verify the post-submit rendering from the authoritative result.
    const row = page.locator('[data-lane="7"]');
    await expect(row.locator('.drop357-lane-result strong')).toHaveText(
      expectedSeven.score.toLocaleString('en-US'),
      { timeout: 4000 },
    );
    const selected = await row
      .locator('.drop357-slot')
      .evaluateAll((nodes) => nodes.flatMap((n, i) => (n.dataset.selected === 'true' ? [i] : [])));
    assert.deepEqual(selected, expectedSeven.selected);
    assert.equal(await row.getAttribute('data-natural'), String(expectedSeven.natural));
    assert.equal(await row.locator('.drop357-natty').count(), Number(expectedSeven.natural));
    report.renderedSeven = { score: expectedSeven.score, natural: expectedSeven.natural, selected };
  } else {
    report.localWorst = await page.evaluate(
      async ({ envelope, child, actor, actions, awards }) => {
        const { advance, openDeal, initialDraft } = await import('/dev/drop357/fast/round.ts');
        const { scoreCompletedRow } = await import('/dev/drop357/fast/laneScore.ts');
        const deal = await openDeal(envelope, child, actor, envelope.roundId);
        let draft = initialDraft(deal);
        const result = [];
        function time(fn) {
          const timings = [];
          let sink = 0;
          for (let i = 0; i < 20; i++) sink += fn();
          // Batch calls to resolve the lower-cost three-card path on a 0.1ms clock.
          for (let i = 0; i < 101; i++) {
            const start = performance.now();
            for (let j = 0; j < 10; j++) sink += fn();
            timings.push((performance.now() - start) / 10);
          }
          timings.sort((a, b) => a - b);
          return {
            batches: 101,
            callsPerBatch: 10,
            medianMs: timings[50],
            p95Ms: timings[95],
            maxBatchMeanMs: timings[100],
            sink,
          };
        }
        for (const move of actions) {
          const before = draft;
          draft = advance(deal, before, move);
          for (const i of [0, 1]) {
            if (before.board.laneResults[i] || !draft.board.laneResults[i]) continue;
            const cards = draft.board.lanes[i],
              actual = scoreCompletedRow(cards, deal.rules);
            for (const key of Object.keys(actual))
              if (JSON.stringify(actual[key]) !== JSON.stringify(awards[i][key]))
                throw Error('row component ' + key);
            const wilds = cards.filter((c) => (c % 13) + 2 === cards.length).length;
            const distinctFixed = new Set(
              cards.filter((c) => (c % 13) + 2 !== cards.length).map((c) => c % 13),
            ).size;
            if (wilds !== cards.length - 2 || distinctFixed !== 2)
              throw Error('expected maximal wild search');
            result.push({
              cards,
              wilds,
              distinctFixed,
              assignments: cards.length === 3 ? 13 : 455,
              award: actual,
              scorer: time(() => scoreCompletedRow(cards, deal.rules).score),
              reducer: time(() => advance(deal, before, move).board.laneResults[i].score),
            });
          }
        }
        if (draft.board.laneResults[2] !== null || !draft.complete)
          throw Error('seven-card scoring belongs to the server');
        return result;
      },
      { envelope: initialEnvelope, child: f.child, actor: f.actor, actions, awards },
    );
    assert.equal(report.localWorst.length, 2);
  }
}
