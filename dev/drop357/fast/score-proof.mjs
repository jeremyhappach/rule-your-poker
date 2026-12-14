import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { createFixture } from './fixture.mjs';

const fixture = await createFixture();
const report = { passed: false, compared: {}, categories: {}, wildCounts: {}, seeds: [], errors: [] };
let browser, page;

// The scorer observes printed ranks, whether all suits match, and whether the
// nonwild suits match. Enumerate physical five-card hands to collect a witness
// for every reachable combination of those inputs. Rank-first iteration gives
// a stable multiset key without sorting millions of temporary arrays.
function fiveCardClasses() {
  const deck = Array.from({ length: 52 }, (_, i) => (i >> 2) + 13 * (i % 4));
  const examples = new Map();
  let physicalHands = 0;
  function visit(start, hand, ranks, suits, fixedSuits) {
    if (hand.length === 5) {
      physicalHands++;
      const flush = (suits & (suits - 1)) === 0;
      const wildFlush = (fixedSuits & (fixedSuits - 1)) === 0;
      const key = ranks * 4 + Number(flush) * 2 + Number(wildFlush);
      if (!examples.has(key)) examples.set(key, hand.slice());
      return;
    }
    for (let i = start; i <= deck.length - (5 - hand.length); i++) {
      const card = deck[i],
        rank = card % 13,
        suit = 1 << Math.floor(card / 13);
      hand.push(card);
      visit(i + 1, hand, ranks * 13 + rank, suits | suit, rank === 3 ? fixedSuits : fixedSuits | suit);
      hand.pop();
    }
  }
  visit(0, [], 0, 0, 0);
  assert.equal(physicalHands, 2598960);
  report.fiveCardPhysicalHandsGrouped = physicalHands;
  return [...examples.values()];
}

function seedDeck(seed) {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  let state = seed;
  for (let i = 51; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const index = Math.floor((state / 4294967296) * (i + 1));
    [deck[i], deck[index]] = [deck[index], deck[i]];
  }
  return deck;
}

const orderedSql = `with inputs as (
  select n,array(select jsonb_array_elements_text(hand)::int) cards
  from jsonb_array_elements($1::jsonb) with ordinality h(hand,n)
) select private.drop357_v7_lane(cards,cardinality(cards),$2) award from inputs order by n`;

// The previous envelope computed this complete set when opening a round.
// Only the independent test process receives the SQL answers.
const lookupSql = `with recursive hands(cards,mask,pos) as (
  select array[]::int[],0,0
  union all select cards||($1::int[])[i+1],mask|(1<<i),i+1
  from hands cross join lateral generate_series(pos,14) i where cardinality(cards)<5
) select cards, private.drop357_v7_lane(cards,cardinality(cards),$2) award
from hands where cardinality(cards) in (3,5) order by mask`;

async function compare(group, hands, answers) {
  const categories = (report.categories[group] ??= {});
  const counts = (report.wildCounts[group] ??= {});
  for (let start = 0; start < hands.length; start += 512) {
    const batch = hands.slice(start, start + 512);
    const expected =
      answers?.slice(start, start + batch.length) ??
      (await fixture.db.query(orderedSql, [JSON.stringify(batch), fixture.cfg])).rows.map((x) => x.award);
    const actual = await page.evaluate(
      (batch) => batch.map((cards) => window.rowScoring.scoreCompletedRow(cards, window.pinnedRules)),
      batch,
    );
    for (let i = 0; i < batch.length; i++) {
      assert.deepEqual(actual[i], expected[i], group + ' cards ' + batch[i].join(','));
      const { category } = actual[i];
      categories[category] = (categories[category] ?? 0) + 1;
      const wilds = batch[i].filter((c) => (c % 13) + 2 === batch[i].length).length;
      counts[wilds] = (counts[wilds] ?? 0) + 1;
    }
  }
  report.compared[group] = (report.compared[group] ?? 0) + hands.length;
}

try {
  const bundled = await build({
    entryPoints: ['dev/drop357/fast/laneScore.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'rowScoring',
    platform: 'browser',
  });
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  page = await browser.newPage();
  await page.route('**/*', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>357 scoring proof</title>' }),
  );
  await page.goto('http://127.0.0.1/score-proof');
  await page.addScriptTag({ content: bundled.outputFiles[0].text });
  report.rejectedConfigChanges = await page.evaluate(async (config) => {
    window.pinnedRules = await window.rowScoring.verifiedLaneRules(config);
    const paths = [];
    function walk(value, path) {
      if (value !== null && typeof value === 'object')
        for (const [k, v] of Object.entries(value)) walk(v, [...path, k]);
      else paths.push(path);
    }
    walk(config, []);
    for (const path of paths) {
      const altered = structuredClone(config);
      const parent = path.slice(0, -1).reduce((v, k) => v[k], altered),
        k = path.at(-1);
      parent[k] = typeof parent[k] === 'number' ? parent[k] + 1 : String(parent[k]) + '-changed';
      let rejected = false;
      try {
        await window.rowScoring.verifiedLaneRules(altered);
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error('Accepted drift at ' + path.join('.'));
    }
    for (const cards of [[], [0, 1], [0, 0, 1], [-1, 0, 1], [0, 1, 52], [0, 1, 1.5], [0, 1, 2, 3, 4, 5, 6]]) {
      let rejected = false;
      try {
        window.rowScoring.scoreCompletedRow(cards, window.pinnedRules);
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error('Accepted malformed/non-preview row');
    }
    return paths.length;
  }, fixture.cfg);

  const threes = [];
  for (let a = 0; a < 52; a++)
    for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) threes.push([a, b, c]);
  assert.equal(threes.length, 22100);
  await compare('everyPhysicalThree', threes);
  // These are the exact nonterminal lanes in both paired Natty browser rounds.
  // Compare every projected field, including selected indices and bonus points.
  const paired = [
    [47, 34, 16],
    [47, 42, 8, 21, 40],
  ];
  report.pairedLocalAwards = (
    await fixture.db.query(orderedSql, [JSON.stringify(paired), fixture.cfg])
  ).rows.map((x) => x.award);
  await compare('pairedNattyRows', paired, report.pairedLocalAwards);
  await compare('everyFiveClass', fiveCardClasses());
  assert.equal(Object.keys(report.categories.everyFiveClass).length, 11);
  assert.deepEqual(Object.keys(report.wildCounts.everyFiveClass), ['0', '1', '2', '3', '4']);

  const named = JSON.parse(readFileSync('dev/drop357/natty-cases.json', 'utf8')).filter(
    (c) => c.lane === 3 || c.lane === 5,
  );
  for (const c of named) {
    const [actual] = (await fixture.db.query(orderedSql, [JSON.stringify([c.cards]), fixture.cfg])).rows;
    for (const key of ['category', 'points', 'bonus', 'natural'])
      assert.equal(actual.award[key], c[key], c.name);
    await compare('namedAndReversed', [c.cards, [...c.cards].reverse()], [actual.award, actual.award]);
  }
  for (const seed of [357, 12345, 20261211]) {
    const rows = (await fixture.db.query(lookupSql, [seedDeck(seed), fixture.cfg])).rows;
    assert.equal(rows.length, 3458);
    await compare(
      'legacyLookupSets',
      rows.map((x) => x.cards),
      rows.map((x) => x.award),
    );
    report.seeds.push(seed);
  }
  report.passed = true;
} catch (e) {
  report.errors.push(String(e));
  throw e;
} finally {
  await browser?.close();
  await fixture.close();
  writeFileSync(fixture.output + '/row-score-proof.json', JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify({
      passed: report.passed,
      compared: report.compared,
      configs: report.rejectedConfigChanges,
    }),
  );
}
