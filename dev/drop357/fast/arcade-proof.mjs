import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { createFixture } from './fixture.mjs';
import { serveFixture } from './server.mjs';

const f = await createFixture();
const { db, actor, peer } = f;
const loseFinals = process.argv.includes('--lost-finals');
const out = { passed:false, loseFinals, rounds:[], errors:[] };
let server, browser, page;
const release = Promise.withResolvers();
const value = async (sql,args=[]) => (await db.query(sql,args)).rows[0].v;
const counts = () => value(`SELECT jsonb_build_array(
  (SELECT count(*) FROM public.games),(SELECT count(*) FROM public.players),
  (SELECT count(*) FROM public.session_player_snapshots),(SELECT count(*) FROM private.delayed_settlements),
  (SELECT count(*) FROM public.gameplay_transfer_batches),(SELECT count(*) FROM public.player_transactions)) v`);
try {
  const before = await counts();
  await db.query("UPDATE private.arcade_rulesets SET enabled=false WHERE game='357-drop' AND enabled");
  await db.query("UPDATE private.arcade_rulesets SET enabled=true WHERE id='357-drop/7'");
  // The local clone has no scheduled worker. Exercise both sides of the normal
  // creation gate with the existing synthetic heartbeat, immediately before Play.
  await db.query("UPDATE private.arcade_recovery_state SET failure=null,last_completed_at=clock_timestamp()-interval '31 seconds'");
  async function fixtureHeartbeat() {
    await db.query("UPDATE private.arcade_recovery_state SET last_completed_at=clock_timestamp(),failure=null WHERE singleton");
  }
  server = await serveFixture(f,null,null,{arcade:true});
  browser = await chromium.launch({channel:'msedge',headless:true});
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await context.addCookies([server.cookie(actor)]);
  await context.route('**/*',route=>new URL(route.request().url()).origin===server.origin?route.continue():route.abort());
  page = await context.newPage();
  page.setDefaultTimeout(16000);
  page.on('pageerror',error=>out.errors.push(error.message));
  const button = name => page.getByRole('button',{name,exact:true});
  const place = (size,slot) => button('Place in '+size+' lane slot '+slot).click();
  await page.goto(server.origin+'/arcade',{timeout:60000});
  await page.getByRole('link',{name:'357 Drop leaderboard'}).click();
  const rejected = page.waitForResponse(res=>res.url().endsWith('/api/arcade') && res.request().postDataJSON().op==='start');
  await button('Play').click();
  assert.match((await (await rejected).json()).error,/arcade:recovery_unavailable/);
  await expect(page.getByText('New runs are temporarily unavailable. Please try again soon.')).toBeVisible();
  assert.equal(await value("SELECT count(*)::int v FROM private.arcade_runs WHERE user_id=$1",[actor]),0);
  out.staleRecoveryRejected=true;
  await fixtureHeartbeat();
  await button('Play').click();
  await expect(button('Place in 3 lane slot 1')).toBeEnabled();
  const run = new URL(page.url()).pathname.split('/').at(-1);
  const frozen = () => value("SELECT drop357_play.captured_mode('arcade',$1) v",[run]);
  assert.equal(await frozen(),'friendly_fast');
  // Changing the default while playing may only affect the next run.
  await db.query("UPDATE drop357_play.setting SET mode='server_enforced',revision=revision+1");
  const fingerprint = () => value(`SELECT jsonb_build_array(to_jsonb(r),
    (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM private.arcade_command_receipts c WHERE run_id=r.id),
    (SELECT jsonb_agg(to_jsonb(v) ORDER BY segment) FROM drop357_fast.rounds v WHERE arcade_run=r.id)) v
    FROM private.arcade_runs r WHERE id=$1`,[run]);
  for (let round=1;round<=3;round++) {
    const board = page.locator('.drop357-page[data-phase=playing][data-round="'+round+'"]');
    await board.waitFor({timeout:24000});
    await expect(button('Place in 3 lane slot 1')).toBeEnabled({timeout:10000});
    const roundId=(await f.arcadeState(actor,run)).fastRound;
    assert.ok(roundId);
    const final = {op:'finish',child:run,roundId};
    if(round===1) {
      await assert.rejects(f.arcadeFast(peer,{op:'open',roundId,child:run}));
      const original=await fingerprint();
      await assert.rejects(f.arcadeFast(peer,{...final,actions:[]}));
      await assert.rejects(f.arcadeFast(actor,{...final,actions:[]}));
      assert.deepEqual(await fingerprint(),original);
      const expired=Date.now()-1;
      await db.query('BEGIN');
      try {
        await db.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{deadline}',to_jsonb($2::bigint)) WHERE id=$1",[run,expired]);
        await db.query("UPDATE drop357_fast.rounds SET initial=jsonb_set(initial,'{deadline}',to_jsonb($2::bigint)) WHERE id=$1",[roundId,expired]);
        await db.query('SAVEPOINT late');
        await assert.rejects(db.query("SELECT drop357_fast.arcade_finish($1,$2,$3,'[{\"type\":\"pass\",\"items\":[]}]')",[run,actor,roundId]),/357:expired/);
        await db.query('ROLLBACK TO SAVEPOINT late');
      } finally { await db.query('ROLLBACK'); }
    }
    const start=server.events.length;
    let heldReply;
    if (round===2) {
      await page.route('**/api/arcade',async route=>{
        const body=route.request().postDataJSON();
        if(body.op!=='checkpoint' || body.roundId!==roundId || body.actions.length!==9)
          return route.continue();
        const response=await route.fetch();
        heldReply=await response.json();
        await release.promise;
        await route.fulfill({response});
      });
    }
    await page.locator('.drop357-pass').click();
    await place(3,1);
    if(round===1) {
      const beforeReload=await f.arcadeState(actor,run);
      const card=await page.locator('.drop357-lane').first().locator('[data-card-id]').first().getAttribute('data-card-id');
      await page.reload();
      await expect(button('Place in 3 lane slot 2')).toBeEnabled();
      assert.equal(await page.locator('.drop357-lane').first().locator('[data-card-id]').first().getAttribute('data-card-id'),card);
      await expect(page.locator('.drop357-pass')).toHaveText(/2/);
      const afterReload=await f.arcadeState(actor,run);
      assert.equal(afterReload.fastRound,roundId);
      assert.equal(afterReload.revision,beforeReload.revision);
      assert.equal(afterReload.deadline,beforeReload.deadline);
      out.reload={revision:afterReload.revision,elapsedServerMs:afterReload.serverAt-beforeReload.serverAt,
        remainingMs:afterReload.deadline-afterReload.serverAt,localActionsRestored:2};
    }
    await place(3,2); await place(3,3);
    await button('Carry 3 lane card 1').click(); await button('Drop carry into 5 lane slot 1').click();
    for(let slot=2;slot<=5;slot++) await place(5,slot);
    await expect.poll(async () => (await f.arcadeState(actor,run)).placements).toBe(7);
    if (round===1) {
      // Reconnect without local storage. The second accepted prefix restores both rows.
      const prior = await f.arcadeState(actor,run);
      await page.evaluate(async ({run,actor,roundId})=>{
        const {scope,journal}=await import('/dev/drop357/fast/round.ts');
        await journal.remove(scope(run,actor,roundId),roundId);
      }, {run,actor,roundId});
      await page.reload();
      await expect(button('Carry 5 lane card 1')).toBeEnabled({timeout:16000});
      const actual = await f.arcadeState(actor,run);
      assert.equal(actual.deadline,prior.deadline);
      assert.equal(actual.revision,prior.revision);
      assert.deepEqual(actual.laneResults,prior.laneResults);
      out.serverPrefixRestored = true;
    }
    await button('Carry 5 lane card 1').click(); await button('Drop carry into 7 lane slot 1').click();
    await button('Carry 5 lane card 3').click(); await button('Drop carry into 7 lane slot 2').click();
    for(let slot=3;slot<=6;slot++) await place(7,slot);
    if(round===2) await expect.poll(()=>heldReply?.ack).toBe(9);
    assert.deepEqual(server.events.slice(start).filter(e=>e.op==='action'||e.op==='finish'),[]);
    assert.equal(server.events.slice(start).filter(e=>e.op==='checkpoint').length,2);
    const finalReply=()=>page.waitForResponse(res=>res.url().endsWith('/api/arcade')&&res.request().postDataJSON().op==='finish');
    const lost=loseFinals && round>1;
    server.fault.loseFinal=lost;
    const pendingReply=finalReply();
    await place(7,7);
    const firstReply=await pendingReply;
    if (round===2) {
      release.resolve();
      out.finalWhileCheckpointReplyHeld=true;
    }
    assert.equal(firstReply.status(),lost?503:200);
    const saved=await f.arcadeState(actor,run);
    const receipt=saved.verifiedRounds.find(r=>r.roundId===roundId);
    assert.ok(receipt);
    if (lost) {
      await expect(page.getByRole('alert')).toBeVisible();
      const readJournal = () => page.evaluate(async ({run,actor,roundId})=>{
        const {scope,journal} = await import('/dev/drop357/fast/round.ts');
        return journal.read(scope(run,actor,roundId));
      },{run,actor,roundId});
      assert.deepEqual((await readJournal()).actions,receipt.actions);
      if (round===2) {
        const pendingRetry=finalReply();
        await button('Reconnect').click();
        const retried=await pendingRetry;
        assert.deepEqual(retried.request().postDataJSON(),firstReply.request().postDataJSON());
        assert.deepEqual(await retried.json(),receipt);
      } else {
        await page.reload();
        await expect(page).toHaveURL(new RegExp('/arcade/357-drop\\?result='),{timeout:22000});
      }
      await expect.poll(readJournal).toBeNull();
    } else assert.deepEqual(await firstReply.json(),receipt);
    assert.equal(receipt.actions.length,15);
    assert.equal(receipt.roundId,roundId);
    assert.deepEqual(saved.result,receipt.result);
    assert.equal(saved.result.roundScore,receipt.roundScore);
    assert.equal(saved.round,round);
    assert.equal(saved.status,round===3?'completed':'active');
    const original=await fingerprint();
    assert.deepEqual(await f.arcadeFast(actor,{...final,actions:receipt.actions}),receipt);
    await assert.rejects(f.arcadeFast(actor,{...final,actions:[...receipt.actions].reverse()}),/journal_conflict/);
    assert.deepEqual(await fingerprint(),original);
    const finishRequests=server.events.slice(start).filter(e=>e.op==='finish').length;
    assert.equal(finishRequests,lost && round===2?2:1);
    assert.equal(await value('SELECT count(*)::int v FROM private.arcade_command_receipts WHERE run_id=$1 AND request_id=$2',[run,roundId]),1);
    out.rounds.push({round,localActions:15,backgroundCheckpoints:2,blockingCallsBeforeFinal:0,finishRequests,acceptedSubmissions:1,
      recovery:lost?(round===2?'exact retry':'reload after commit'):'ordinary reply',score:receipt.roundScore});
  }
  const totals=await value("SELECT jsonb_build_array(count(*),max(score)) v FROM private.arcade_results WHERE run_id=$1 AND user_id=$2",[run,actor]);
  assert.deepEqual(totals,[1,out.rounds.reduce((n,r)=>n+r.score,0)]);
  assert.equal(await frozen(),'friendly_fast');
  await expect(page).toHaveURL(new RegExp('/arcade/357-drop\\?result='),{timeout:22000});
  await fixtureHeartbeat();
  await button('Play').click();
  await expect(button('Place in 3 lane slot 1')).toBeEnabled({timeout:12000});
  const next=new URL(page.url()).pathname.split('/').at(-1);
  assert.notEqual(next,run);
  assert.equal(await value("SELECT drop357_play.captured_mode('arcade',$1) v",[next]),'server_enforced');
  const response=page.waitForResponse(res=>res.url().endsWith('/api/arcade')&&res.request().postDataJSON().op==='action');
  await place(3,1);
  assert.equal((await response).status(),200);
  assert.deepEqual(await counts(),before);
  assert.deepEqual(out.errors,[]);
  Object.assign(out,{passed:true,restoredAfterReload:true,wrongActorRejected:true,deadlineRejected:true,finalScore:totals[1],leaderboardResults:totals[0],unchangedFinancialCounts:true,nextRunEnforced:true});
} catch(error) {
  out.error=String(error);
  out.screen=await page?.locator('body').innerText().catch(()=>null);
  out.recent=server?.events.slice(-8).map(({op,intent})=>({op,intent}));
  throw error;
} finally {
  release.resolve();
  await browser?.close();
  await server?.close();
  await f.close();
  writeFileSync(f.output+(loseFinals?'/arcade-retry-reload.json':'/arcade-eligibility.json'),JSON.stringify(out,null,2));
  console.log(JSON.stringify(out));
}
