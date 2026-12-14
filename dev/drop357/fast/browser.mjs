import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { createFixture } from './fixture.mjs';
import { serveFixture } from './server.mjs';

const qualification = process.env.DROP357_CASE ? await import('./repeat-checks.mjs') : null;
const f = await createFixture({realMoney:process.argv.includes('--real-money')});
let control;
const reloadFinal = process.argv.includes('--reload-final');
const loseFinal = reloadFinal || process.argv.includes('--lose-final');
const report = { passed: false, addedResponseDelayMs: 600, samples: [], entry: [], errors: [] };
if (qualification) report.case = process.env.DROP357_CASE;
report.realMoney=f.realMoney;
report.startedAt = new Date().toISOString();
let browser, server;
const face = (c) =>
  ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'][c % 13] +
  '-' +
  ['♣', '♦', '♥', '♠'][Math.floor(c / 13)];
const printed = (sel) => sel.locator('[data-card-id]');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const slot = (page, n, s) => button(page, 'Place in ' + n + ' lane slot ' + s);
async function enter(who) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await ctx.addCookies([server.cookie(who)]);
  await ctx.route('**/*', (route) =>
    new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort(),
  );
  const page = await ctx.newPage();
  page.setDefaultTimeout(18000);
  page.on('pageerror', (e) => {
    report.errors.push(e.message);
    console.error('page', e.message);
  });
  await openFromHome(page, who === f.actor ? 'local' : 'enforced', 'cold');
  return { page, ctx };
}
async function openFromHome(page, mode, cache) {
  // A fresh checkout compiles the fixture route before the match home exists.
  // Entry timing starts at Play Round 1, after the link is visible.
  await page.goto(server.origin + '/delayed/' + (mode==='enforced'?control.match:f.match), {timeout:60000});
  const play = page.getByRole('link', { name: 'Play Round 1', exact: true });
  await play.waitFor();
  const opening =
    mode === 'local' && qualification
      ? page.waitForResponse(
          (res) =>
            res.url() === server.origin + '/api/delayed' && res.request().postDataJSON().op === 'open',
        )
      : null;
  const start = performance.now();
  try {
    await play.click();
  } catch (e) {
    console.error('Match home:', await page.locator('body').innerText(), server.events.slice(-8));
    throw e;
  }
  await page.waitForFunction(() =>
    document.querySelector('button[aria-label="Place in 3 lane slot 1"]:enabled'),
  );
  const entry = {
    mode,
    cache,
    clickToPlayableMs: performance.now() - start,
  };
  if (opening) {
    const response = await opening;
    await response.finished();
    entry.transfer = await qualification.transfer(response);
    const event = server.events.filter((e) => e.op === 'open').at(-1);
    assert.equal(entry.transfer.bodyBytes, event.encodedBytes);
    entry.jsonBytes = event.bytes;
    entry.prepareMs = event.serviceMs;
    if (cache === 'cold' && qualification.isWorst) qualification.retainEnvelope(await response.json());
  }
  report.entry.push(entry);
}
const actions = (who) =>
  server.events.filter(
    (e) =>
      e.who === who &&
      (e.op === 'finish' || (e.op === 'action' && ['place', 'carry', 'pass'].includes(e.intent))),
  );
const snapshot = async (page) =>
  page.evaluate(() => ({
    current: document.querySelector('.drop357-current [data-card-id]')?.getAttribute('data-card-id'),
    slots: [...document.querySelectorAll('.drop357-slot')].map(
      (s) => s.querySelector('[data-card-id]')?.getAttribute('data-card-id') ?? null,
    ),
    passes: document.querySelector('.drop357-pass')?.textContent,
  }));
async function tap(page, el) {
  const box = await el.boundingBox();
  assert(box);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}
async function verifyAwardReload(page, size, carryLabel) {
  const awards = page.locator('.drop357-lane-result strong');
  const before = {
    board: await snapshot(page),
    awards: await awards.allTextContents(),
    log: await saved(page),
  };
  await expect(button(page, carryLabel)).toBeEnabled();
  await page.reload();
  await expect(button(page, carryLabel)).toBeEnabled();
  assert.deepEqual(
    { board: await snapshot(page), awards: await awards.allTextContents(), log: await saved(page) },
    before,
  );
  assert.equal(actions(f.actor).length, 0);
  (report.reloadedAwardLanes ??= []).push(size);
}
async function measure(page, who, kind, el, closingLane) {
  const previous = (await snapshot(page)).current;
  assert(previous);
  const target =
    kind === 'place'
      ? await el.evaluate((slot) => [...document.querySelectorAll('.drop357-slot')].indexOf(slot))
      : null;
  await page.evaluate(
    ({ previous, target, closingLane }) => {
      window.bench = {};
      document.addEventListener(
        'pointerdown',
        (event) => {
          const start = performance.now();
          window.bench.pointer =
            event.target.closest('button')?.getAttribute('aria-label') ??
            event.target.textContent?.slice(0, 40);
          window.bench.pointerAt = Date.now();
          const tick = () => {
            const current = document
              .querySelector('.drop357-current [data-card-id]')
              ?.getAttribute('data-card-id');
            const placed =
              target === null
                ? null
                : document.querySelectorAll('.drop357-slot')[target]?.querySelector('[data-card-id]');
            if (placed?.getAttribute('data-card-id') === previous && window.bench.paint === undefined)
              window.bench.paint = performance.now() - start;
            const canCarry =
              !closingLane ||
              document.querySelector(
                '[data-lane="' + closingLane + '"] button[data-carry-choice="true"]:enabled',
              );
            if (
              current &&
              current !== previous &&
              !document.querySelector('.drop357-pass')?.disabled &&
              canCarry
            )
              window.bench.ms = performance.now() - start;
            else if (performance.now() - start < 10000) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        },
        { capture: true, once: true },
      );
    },
    { previous, target, closingLane },
  );
  const before = actions(who).length;
  const eventStart = server.events.length;
  const startWall = Date.now();
  try {
    await tap(page, el);
    await page.waitForFunction(() => window.bench.ms !== undefined);
  } catch (error) {
    report.interruptedTap = {
      kind,
      startWall,
      endWall: Date.now(),
      previous,
      client: await snapshot(page),
      observed: await page.evaluate(() => window.bench),
      disabled: await el.isDisabled(),
      events: server.events.slice(eventStart).map((e) => ({ op: e.op, intent: e.intent })),
    };
    throw error;
  }
  const requests = actions(who).length - before;
  assert.equal(requests, who === f.actor ? 0 : 1);
  const { ms, paint } = await page.evaluate(() => window.bench);
  if (kind === 'place') assert(Number.isFinite(paint));
  report.samples.push({
    mode: who === f.actor ? 'local' : 'enforced',
    kind,
    closingLane,
    ms,
    operationsDuringTap: server.events
      .slice(eventStart)
      .filter((event) => event.who === who)
      .map((event) => event.op),
    knownPaintMs: paint,
    requests,
  });
}
async function saved(page) {
  return page.evaluate(async () => {
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open('ptown-run21-actions-v1', 1);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    return await new Promise((ok, no) => {
      const r = db.transaction('commands').objectStore('commands').getAll();
      r.onsuccess = () => {
        db.close();
        ok(r.result);
      };
      r.onerror = () => no(r.error);
    });
  });
}
try {
  control = await createFixture({mode:'server_enforced',realMoney:f.realMoney});
  server = await serveFixture(f, qualification, control);
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const { page: enforced, ctx: peerContext } = await enter(control.peer);
  for (const [type, n, s] of [
    ['place', 3, 1],
    ['pass'],
    ['place', 5, 2],
    ['pass'],
    ['place', 7, 3],
    ['place', 3, 2],
  ]) {
    await measure(
      enforced,
      control.peer,
      type,
      type === 'pass' ? enforced.locator('.drop357-pass') : slot(enforced, n, s),
    );
  }
  await enforced.close();
  const { page, ctx } = await enter(f.actor);
  const stale = await ctx.newPage();
  await openFromHome(stale, 'local', 'warm');
  await page.bringToFront();
  await measure(page, f.actor, 'place', slot(page, 3, 1));
  await stale.bringToFront();
  await tap(stale, slot(stale, 7, 7));
  await expect(stale.getByRole('alert')).toContainText('another tab');
  await stale.close();
  report.staleTabRejected = true;
  await measure(page, f.actor, 'pass', page.locator('.drop357-pass'));
  await measure(page, f.actor, 'place', slot(page, 5, 2));
  const before = await snapshot(page),
    log = (await saved(page))[0];
  assert.deepEqual(Object.keys(log).sort(), ['actions', 'requestId']);
  assert.equal(log.actions.length, 3);
  for (const m of log.actions) assert.deepEqual(Object.keys(m).sort(), ['items', 'type']);
  await page.reload();
  await expect(slot(page, 7, 3)).toBeEnabled();
  assert.deepEqual(await snapshot(page), before);
  report.reloadReplayed = log.actions.length;
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'commands') {
        IDBObjectStore.prototype.put = original;
        throw new DOMException('Fixture quota', 'QuotaExceededError');
      }
      return original.apply(this, args);
    };
  });
  await tap(page, slot(page, 7, 3));
  await expect(page.getByRole('alert')).toContainText('quota');
  assert.deepEqual(await snapshot(page), before);
  assert.equal((await saved(page))[0].actions.length, 3);
  await button(page, 'Reconnect').click();
  await expect(slot(page, 7, 3)).toBeEnabled();
  report.failedDurabilityLeavesBoardUnchanged = true;
  await ctx.setOffline(true);
  await measure(page, f.actor, 'pass', page.locator('.drop357-pass'));
  await measure(page, f.actor, 'place', slot(page, 7, 3));
  const offlineRow = loseFinal && !reloadFinal;
  if (!offlineRow) await ctx.setOffline(false);
  const attempts = [];
  if (reloadFinal) {
    // Both network attempts for 3s disappear before reaching the server.
    // Reload must resubmit the saved prefix, without any of the later moves.
    await page.route('**/api/delayed', async route => {
      const body = route.request().postDataJSON();
      if (body.op !== 'checkpoint') return route.continue();
      attempts.push(body);
      if (attempts.length <= 2) return route.abort('failed');
      return route.continue();
    });
  }
  await measure(page, f.actor, 'place', slot(page, 3, 2));
  await measure(page, f.actor, 'place', slot(page, 3, 3), qualification ? 3 : undefined);
  if (offlineRow) {
    assert.equal((await f.state(f.actor)).board.placements, 0);
    await ctx.setOffline(false);
    await expect.poll(async () => (await f.state(f.actor)).board.placements).toBe(5);
    report.offlineRowRecovered = true;
    // Drop the 5s response after SQL has already accepted the row.
    await page.route('**/api/delayed', async route => {
      const body = route.request().postDataJSON();
      if (body.op !== 'checkpoint') return route.continue();
      attempts.push(body);
      if (attempts.length > 1) return route.continue();
      const reply = await route.fetch();
      assert.equal(reply.status(),200);
      return route.fulfill({status:503,json:{error:'Simulated missing checkpoint reply'}});
    });
  }
  if (reloadFinal) {
    await expect.poll(() => attempts.length).toBe(2);
    assert.equal((await f.state(f.actor)).board.placements,0);
    await verifyAwardReload(page, 3, 'Carry 3 lane card 1');
    await expect.poll(() => attempts.length).toBe(3);
    assert.deepEqual(attempts[0],attempts[1]);
    assert.deepEqual(attempts[1],attempts[2]);
    report.reloadedUnsentCheckpoint = true;
  }
  await button(page, 'Carry 3 lane card 1').click();
  await button(page, 'Drop carry into 5 lane slot 1').click();
  await expect(button(page, 'Carry 3 lane card 1')).toHaveCount(0);
  await expect(printed(page.locator('[data-lane="5"] .drop357-slot').nth(0))).toHaveCount(1);
  for (const s of [3, 4, 5])
    await measure(page, f.actor, 'place', slot(page, 5, s), qualification && s === 5 ? 5 : undefined);
  if (offlineRow) {
    await expect.poll(() => attempts.length).toBe(2);
    assert.deepEqual(attempts[0],attempts[1]);
    report.retriedLostCheckpoint = true;
  }
  if (reloadFinal) await verifyAwardReload(page, 5, 'Carry 5 lane card 1');
  await button(page, 'Carry 5 lane card 1').click();
  await button(page, 'Drop carry into 7 lane slot 1').click();
  await button(page, 'Carry 5 lane card 3').click();
  await button(page, 'Drop carry into 7 lane slot 2').click();
  await expect(button(page, 'Carry 5 lane card 3')).toHaveCount(0);
  await expect(printed(page.locator('[data-lane="7"] .drop357-slot').nth(1))).toHaveCount(1);
  for (const s of [4, 5, 6]) await measure(page, f.actor, 'place', slot(page, 7, s));
  const draft = await f.state(f.actor);
  assert.equal(draft.board.placements, 8);
  assert.equal(draft.board.passesLeft, 1);
  assert.equal(actions(f.actor).length, 0);
  report.beforeFinalBlockingRequests = actions(f.actor).length;
  report.backgroundCheckpoints = server.events.filter(e => e.who === f.actor && e.op === 'checkpoint').length;
  assert.equal(report.backgroundCheckpoints, offlineRow ? 3 : 2);
  const localBoard = await snapshot(page),
    localAwards = await page.locator('.drop357-lane-result strong').allTextContents();
  const prefinal = (await saved(page))[0];
  server.fault.loseFinal = loseFinal;
  await page.evaluate(() => {
    document.addEventListener(
      'pointerdown',
      () => {
        window.finalTapAt = performance.now();
      },
      { once: true, capture: true },
    );
  });
  const finalResponse = page.waitForResponse(
    (res) => res.url() === server.origin + '/api/delayed' && res.request().postDataJSON().op === 'finish',
  );
  await slot(page, 7, 7).click();
  const reply = await finalResponse;
  await reply.finished();
  if (loseFinal) await expect(page.getByRole('alert')).toBeVisible();
  else await expect.poll(async () => (await saved(page)).length).toBe(0);
  const finalEvent = actions(f.actor)[0];
  const tapEpoch = await page.evaluate(() => performance.timeOrigin + window.finalTapAt);
  const timing = reply.request().timing();
  report.tapToFirstFinalReplyMs = timing.startTime + timing.responseEnd - tapEpoch;
  report.tapToFirstServerCommitMs = finalEvent.committedAt - tapEpoch;
  assert(
    report.tapToFirstServerCommitMs >= 0 &&
      report.tapToFirstFinalReplyMs >= report.tapToFirstServerCommitMs - 2,
  );
  const accepted = await f.state(f.actor),
    verified = accepted.ownResults[0].board;
  if (qualification && !loseFinal) {
    report.finalTransfer = await qualification.transfer(reply);
    assert.equal(report.finalTransfer.bodyBytes, finalEvent.encodedBytes);
    report.finalServer = {
      serviceMs: finalEvent.serviceMs,
      commitToWriteMs: finalEvent.writeAt - finalEvent.committedAt,
      jsonBytes: finalEvent.bytes,
      writeToReplyMs: timing.startTime + timing.responseEnd - finalEvent.writeAt,
    };
  }
  const totalActions = prefinal.actions.length + 1;
  const actualSlots = verified.lanes.flat().map(face);
  assert.deepEqual(localBoard.slots.slice(0, -1), actualSlots.slice(0, -1));
  assert.equal(localBoard.current, actualSlots.at(-1));
  assert.deepEqual(
    localAwards,
    verified.laneResults.slice(0, 2).map((r) => r.score.toLocaleString('en-US')),
  );
  const beforeRequests = actions(f.actor).length;
  assert.equal(beforeRequests, 1);
  if (loseFinal) {
    assert.equal((await saved(page))[0].actions.length, totalActions);
    if (reloadFinal) {
      await page.reload();
      await expect.poll(async () => (await saved(page)).length).toBe(0);
      await page.goto(server.origin + '/delayed/' + f.match);
    } else await button(page, 'Reconnect').click();
    await expect.poll(async () => (await saved(page)).length).toBe(0);
  }
  if (qualification)
    await qualification.checkResult({
      f,
      page,
      verified,
      actions: [...prefinal.actions, { type: 'place', items: [2, 6] }],
      report,
    });
  const retryCount = loseFinal && !reloadFinal ? 1 : 0;
  assert.equal(actions(f.actor).length, 1 + retryCount);
  assert.equal((await f.state(f.actor)).ownResults.length, 1);
  const peerState = await f.state(f.peer);
  assert.equal(peerState.totals[f.actor], 0);
  assert.equal(peerState.ownResults.length, 0);
  assert.equal(peerState.pendingResults[f.actor], 1);
  await peerContext.addCookies([server.cookie(f.peer)]);
  const peerHome = await peerContext.newPage();
  await peerHome.goto(server.origin + '/delayed/' + f.match);
  const sealedScore = peerHome.locator('.delayed-scoreboard [data-player-id="' + f.actor + '"]');
  await expect(sealedScore.locator('strong')).toHaveText('0');
  await expect(sealedScore.getByText('Result sealed', { exact: true })).toBeVisible();
  report.peerResultSealed = true;
  report.final = {
    localActions: totalActions,
    normalSubmissions: 1,
    simulatedLostReplyRetries: retryCount,
    reloadedAfterLostReply: reloadFinal,
    acceptedAttempts: 1,
    displayedLaneParity: true,
    ownRoundScore: accepted.ownResults[0].score,
    unreviewedPeerVisibleScore: 0,
  };
  report.offlineMoves = offlineRow ? 4 : 2;
  report.initialEncryptedEnvelope = server.events
    .filter((e) => e.op === 'open')
    .map((e) => ({ bytes: e.bytes, serverMs: e.serviceMs }));
  assert.deepEqual(report.errors, []);
  report.passed = true;
  console.log(JSON.stringify(report));
} catch (error) {
  report.error = String(error);
  report.lastOperations = server?.events.slice(-8).map(({op,intent}) => ({op,intent}));
  throw error;
} finally {
  report.endedAt = new Date().toISOString();
  writeFileSync(
    f.output + (reloadFinal ? '/browser-reloaded.json' : loseFinal ? '/browser-lost.json' : '/browser.json'),
    JSON.stringify(report, null, 2),
  );
  await browser?.close();
  try { await server?.close(); }
  finally {
    await control?.close();
    await f.close();
  }
}
