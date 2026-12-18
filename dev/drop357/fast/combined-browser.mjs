import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { touchDrag } from '../gameplay-polish.mjs';
import { createFixture } from './fixture.mjs';
import { serveFixture } from './server.mjs';

// Use the existing golden deal on both pristine intro boards, before the first playable card.
process.env.DROP357_CASE = 'spade';
const { installDeck } = await import('./repeat-checks.mjs');
const realMoney = process.argv.includes('--real-money');
const desktop = process.argv.includes('--desktop');
const fast = await createFixture({realMoney});
let enforced, server, browser;
const report = {
  passed: false, modes: {}, startedAt: new Date().toISOString(), addedResponseDelayMs: 600,
  browser: desktop ? 'Edge, 1280 x 850, mouse and touch' : 'Edge, 390 x 844, touch emulation', moneyMode: realMoney ? 'synthetic real money' : 'synthetic play money'
};
const button = (page, name) => page.getByRole('button', { name, exact: true });

function observeScoreFrames() {
  window.scoreFrames = [];
  window.rankWindow = {};
  const sample = () => {
    const pill = document.querySelector('.drop357-page .async-score-comparison [data-active=true] strong');
    const label = document.querySelector('.drop357-replay-award strong');
    const rank = document.querySelector('[data-lane="7"] .drop357-hand b');
    if (pill && !label && rank && !window.rankWindow.start) {
      window.rankWindow = { start: performance.now(), rank: rank.textContent };
    }
    if (!pill || !label) return;
    window.rankWindow.end ??= performance.now();
    const frame = {
      score: Number(pill.textContent.replaceAll(',', '')), label: label.textContent,
      amount: document.querySelector('[data-drop357-award]')?.textContent ?? null,
      faces: document.querySelectorAll('.drop357-slot [data-playing-card-face]').length
    };
    const previous = window.scoreFrames.at(-1);
    if (!previous || Object.keys(frame).some(k => previous[k] !== frame[k])) window.scoreFrames.push(frame);
  };
  new MutationObserver(sample).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
}

function verifyScoring(board, score, frames) {
  assert.equal(board.result.reason, 'filled');
  assert.deepEqual(board.carryChoices, [[0], [0, 2]]);
  assert.deepEqual(board.laneResults.map(l => l.score), [372, 2350, 1584]);
  assert.equal(board.laneResults[2].bonus, 264);
  assert.deepEqual(board.laneResults[2].selected, [0, 2, 3, 5, 6]);
  assert.equal(board.result.allBonus, 500);
  assert(board.result.timeBonus > 0);
  assert.equal(score, 372 + 2350 + 1584 + 500 + board.result.timeBonus);
  const ordered = [['3-card hand', 372], ['5-card hand', 2350], ['7-card hand', 1584], ['Time bonus', board.result.timeBonus], ['All filled', 500]];
  assert.deepEqual([...new Set(frames.map(f => f.label))], [...ordered.map(a => a[0]), 'Round complete']);
  assert(frames.every((f, i) => f.faces === 15 && (!i || frames[i - 1].score <= f.score)));
  assert.equal(frames[0].score, board.result.scoreBefore);
  assert.equal(frames.at(-1).score, score);
  let cumulative = 0;
  for (const [label, amount] of ordered) {
    const group = frames.filter(f => f.label === label);
    assert(group.every(f => f.amount === '+' + amount.toLocaleString('en-US')));
    assert(group.some(f => f.score > cumulative && f.score < cumulative + amount), label + ' incremental score');
    cumulative += amount;
    assert.equal(group.at(-1).score, cumulative, label + ' total');
  }
  return ordered;
}

async function verifyMoves(f, local, actions, prefinal) {
  let moves;
  if (local) {
    assert.equal(prefinal, 2);
    assert.deepEqual(actions.map(a => a.op), ['checkpoint', 'checkpoint', 'finish']);
    assert.deepEqual(actions.map(a => a.actions.length), [7, 11, 16]);
    for (const a of actions.slice(0, 2)) assert.deepEqual(a.actions, actions[2].actions.slice(0, a.actions.length));
    const receipts = (await f.db.query('SELECT actions FROM drop357_fast.rounds WHERE child=$1 AND actor=$2 AND receipt IS NOT NULL', [f.child, f.actor])).rows;
    assert.equal(receipts.length, 1);
    assert.deepEqual(receipts[0].actions, actions[2].actions);
    assert.deepEqual(receipts[0].actions.filter(a => a.type === 'carry').map(a => a.items), [[0, 0], [1, 0, 2]]);
    moves = receipts[0].actions;
  } else {
    const carries = actions.filter(a => a.intent?.type === 'carry');
    const first = carries.filter(a => a.intent.items[0] === 0), last = carries.filter(a => a.intent.items[0] === 1);
    assert.equal(first.length, 2);
    assert.deepEqual(first[0], first[1]);
    assert.equal(last.length, 1);
    const count = await f.db.query('SELECT count(*)::int n FROM private.delayed_commands WHERE child_id=$1 AND actor=$2 AND request_id=ANY($3::uuid[])',
      [f.child, f.actor, [first[0].requestId, last[0].requestId]]);
    assert.equal(count.rows[0].n, 2);
    moves = [...new Map(actions.map(r => [r.requestId, r.intent])).values()];
  }
  const counts = Object.fromEntries(['place', 'pass', 'carry'].map(type => [type, moves.filter(move => move.type === type).length]));
  assert.deepEqual(counts, { place: 12, pass: 2, carry: 2 });
  return counts;
}

async function runRound(f) {
  const local = f.frozenMode === 'friendly_fast';
  const result = report.modes[f.frozenMode] = {};
  const context = await browser.newContext({ viewport: desktop ? { width: 1280, height: 850 } : { width: 390, height: 844 }, isMobile: !desktop, hasTouch: true });
  await context.addCookies([server.cookie(f.actor)]);
  await context.route('**/*', route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.inputTrace = [];
    for (const name of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'touchend']) {
      document.addEventListener(name, e => {
        const button = e.target.closest?.('button');
        const point = e.changedTouches?.[0] ?? e;
        const hit = document.elementFromPoint(point.clientX, point.clientY)?.closest('button');
        window.inputTrace.push([Math.round(performance.now()), name, button?.getAttribute('aria-label') ?? button?.innerText,
        button?.disabled, hit?.getAttribute('aria-label'), e.defaultPrevented]);
      }, true);
    }
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const place = (lane, n) => button(page, 'Place in ' + lane + ' lane slot ' + n);
  const source = (lane, n) => button(page, 'Carry ' + lane + ' lane card ' + n);
  const target = (lane, n) => button(page, 'Drop carry into ' + lane + ' lane slot ' + n);
  const undo = button(page, 'Undo carry in 7 lane slot 2');
  const drag = await touchDrag(page);
  const requests = [];
  let lostCarry = false;
  const held = Promise.withResolvers();
  let firstReply, secondReply;
  if (local) await page.route('**/api/delayed', async route => {
    const body = route.request().postDataJSON();
    if (body.op !== 'checkpoint') return route.continue();
    const reply = await route.fetch();
    if (body.actions.length === 7) {
      firstReply = await reply.json();
      await held.promise;
    } else secondReply = await reply.json();
    await route.fulfill({response:reply});
  });
  page.on('request', req => {
    if (req.method() === 'POST' && ['/api/delayed'].includes(new URL(req.url()).pathname))
      requests.push(req.postDataJSON());
  });
  if (!local) await page.route('**/api/delayed', async route => {
    const input = route.request().postDataJSON();
    if (lostCarry || input.intent?.type !== 'carry') return route.continue();
    lostCarry = true;
    const committed = await route.fetch();
    assert.equal(committed.status(), 200);
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Synthetic reply lost after commit' }) });
  });
  const gameplay = () => requests.filter(r => r.op === 'checkpoint' || r.op === 'finish' || (r.op === 'action' && r.intent?.type !== 'start'));
  try {
    await page.goto(server.origin + '/delayed/' + f.match, { timeout: 60000 });
    await page.getByRole('link', { name: 'Play Round 1', exact: true }).click();
    await expect(place(3, 1)).toBeEnabled({ timeout: 18000 });
    const start = await f.state(f.actor);
    assert.equal(Boolean(start.board.fastRound), local);
    const deadline = start.board.deadline;
    await place(3, 1).tap();
    await page.locator('.drop357-pass').tap();
    await place(5, 2).tap();
    await page.locator('.drop357-pass').tap();
    await place(7, 3).tap();
    await place(3, 2).tap();
    await place(3, 3).tap();
    await expect(source(3, 1)).toBeEnabled();
    if (local) await expect.poll(() => gameplay().length).toBe(1);
    await expect(button(page, 'Confirm')).toHaveCount(0);
    const before = gameplay().length;
    await drag(source(3, 1), page.locator('.drop357-label').last());
    await drag(source(3, 1), target(5, 1), true);
    assert.equal(gameplay().length, before);
    await expect(target(5, 1).locator('[data-card-id]')).toHaveCount(0);
    if (desktop) await source(3, 1).dblclick();
    else if (local) {
      await source(3, 1).tap();
      await source(3, 1).tap();
    } else await drag(source(3, 1), target(5, 1));
    if (!local) {
      await expect(button(page, 'Reconnect')).toBeVisible();
      await button(page, 'Reconnect').click();
    }
    await expect(source(3, 1)).toHaveCount(0);
    await expect(place(5, 3)).toBeEnabled();
    const inherited = page.locator('[data-lane="5"] .drop357-slot').nth(0);
    await expect(inherited.locator('[data-card-id]')).toHaveCount(1);
    async function fill(lane, slot) {
      await place(lane, slot).tap();
      await expect(page.locator('[data-lane="' + lane + '"] .drop357-slot').nth(slot - 1).locator('[data-card-id]')).toHaveCount(1);
    }
    for (const slot of [3, 4, 5]) await fill(5, slot);
    await expect(source(5, 3)).toBeEnabled();
    for (const slot of [4, 5, 6, 7]) await fill(7, slot);
    await expect(source(5, 3)).toBeEnabled();
    const beforeStage = gameplay().length;
    await source(5, 3).tap();
    await source(5, 3).tap();
    await button(page, 'Undo carry in 7 lane slot 1').tap();
    await expect(target(7, 1)).toBeEnabled();
    await source(5, 3).click();
    await target(7, 2).click();
    await undo.tap();
    await drag(source(5, 3), target(7, 2));
    await expect(undo).toBeEnabled();
    await undo.tap();
    await expect(target(7, 2)).toBeEnabled();
    await drag(source(5, 3), target(7, 2));
    await expect(undo).toBeEnabled();
    await drag(source(5, 3), target(7, 1));
    await expect(undo).toBeEnabled();
    assert.equal(gameplay().length, beforeStage);
    if (local) {
      await expect.poll(() => secondReply?.ack).toBe(11);
      assert.equal(firstReply?.ack, 7);
      const accepted = await f.state(f.actor);
      assert.deepEqual(accepted.board.laneResults.slice(0, 2).map(r=>r.score), [372,2350]);
      assert.equal(accepted.ownResults.length, 0);
      assert.equal((await f.state(f.peer)).totals[f.actor],0);
      held.resolve();
      result.secondRowWhileFirstReplyHeld = true;
      await context.setOffline(true);
      // Confirmed offline play is locked until the authoritative reconnect read.
      await expect(undo).toBeDisabled();
      await context.setOffline(false);
      await expect(undo).toBeEnabled();
      await undo.tap();
      await drag(source(5, 3), target(7, 2));
      await expect(undo).toBeEnabled();
    }
    await page.reload();
    await expect(undo).toBeEnabled({ timeout: 18000 });
    const resumed = await f.state(f.actor);
    assert.equal(resumed.board.deadline, deadline);
    assert.equal(resumed.board.roundId, start.board.roundId);
    assert.equal(resumed.board.fastRound, start.board.fastRound);
    assert.equal(gameplay().length, beforeStage);
    const lanes = page.locator('.drop357-lane-result strong');
    assert.deepEqual(await lanes.allTextContents(), ['372', '2,350']);
    await page.evaluate(observeScoreFrames);
    const prefinal = gameplay().length;
    if (desktop) await source(5, 1).dblclick();
    else {
      await source(5, 1).tap();
      await source(5, 1).tap();
    }
    await expect(page.getByText('Round complete', { exact: true })).toBeVisible({ timeout: 18000 });
    const reading = await page.evaluate(() => window.rankWindow);
    assert.equal(reading.rank, 'Flush');
    result.rankVisibleMs = Math.round(reading.end - reading.start);
    assert(result.rankVisibleMs >= 1900 && result.rankVisibleMs < 2400, JSON.stringify(reading));
    const frames = await page.evaluate(() => window.scoreFrames);
    result.firstFrame = frames[0];
    const saved = (await f.state(f.actor)).ownResults;
    assert.equal(saved.length, 1);
    const board = saved[0].board, score = saved[0].score;
    assert.equal(board.result.remainingMs, deadline - board.result.completedAt);
    const ordered = verifyScoring(board, score, frames);
    const counts = await verifyMoves(f, local, gameplay(), prefinal);
    const countAtScore = gameplay().length;
    const other = await browser.newPage();
    await other.context().addCookies([server.cookie(f.peer)]);
    await other.route('**/*', route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
    await other.goto(server.origin + '/delayed/' + f.match);
    const hidden = other.locator('.delayed-scoreboard [data-player-id="' + f.actor + '"]');
    await expect(hidden.getByText('Result sealed', { exact: true })).toBeVisible();
    await expect(hidden.locator('strong')).toHaveText('0');
    await other.close();
    assert.equal(gameplay().length, countAtScore);
    assert.deepEqual(errors, []);
    Object.assign(result, {
      passed: true, round: 1, deadlinePreserved: true, stagedReload: true, undo: true,
      invalidAndDuplicateDropsIgnored: true, lostCarryReplyRetried: lostCarry, offlineStageRestored: local,
      prefinalGameplayRequests: prefinal, gameplayRequests: countAtScore, committedActions: counts, committedCarryChoices: board.carryChoices,
      awards: ordered, score, scoreFrames: frames.length, allOwnFaces: 15, opponentResultSealed: true
    });
  } catch (error) {
    result.error = String(error);
    result.screen = await page.locator('body').innerText().catch(() => null);
    result.inputTrace = await page.evaluate(() => window.inputTrace.slice(-36)).catch(() => []);
    result.frames = await page.evaluate(() => window.scoreFrames ?? []).catch(() => []);
    result.operations = gameplay().map(r => r.intent?.type ?? r.op);
    throw error;
  } finally { held.resolve(); await context.close(); }
}
try {
  enforced = await createFixture({ mode: 'server_enforced', realMoney });
  server = await serveFixture(fast, { installDeck }, enforced);
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const f of [fast, enforced]) {
    try { await runRound(f); } catch (error) { console.error(error); }
  }
  assert(Object.values(report.modes).every(mode => mode.passed), 'both Play Round 1 flows must pass');
  report.passed = true;
} finally {
  writeFileSync(fast.output + '/combined-play-round-one'+(realMoney?'-real':'')+'.json', JSON.stringify(report, null, 2));
  await browser?.close();
  try { await server?.close(); }
  finally { await enforced?.close(); await fast.close(); }
  console.log(JSON.stringify({ passed: report.passed, modes: Object.keys(report.modes) }));
}
