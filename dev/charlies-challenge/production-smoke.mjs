// Read-only production verification: no synthetic runs or scores.
import {chromium} from '@playwright/test';import fs from 'node:fs';import assert from 'node:assert/strict';
import {login,origin} from '../canasta/hosted-support.mjs';
const sha=process.argv[2];assert.match(sha??'',/^[a-f0-9]{40}$/);const manifests=[];
for(const host of [origin,'https://ptown-poker.vercel.app']){const r=await fetch(host+'/build-manifest.json',{cache:'no-store'});assert.equal(r.status,200);const m=await r.json();assert.equal(m.buildId,sha);manifests.push({host,sha:m.buildId});}
const auth=await login();let browser;const errors=[],boards=[];
try{const actor=auth.clients[0];const api=async(body,token=actor.token)=>{const r=await fetch(origin+'/api/arcade',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({game:'charlies-challenge',...body})});return {status:r.status,body:await r.json()};};
for(const difficulty of ['simple','standard','challenge'])for(const window of ['30','all']){const r=await api({op:'leaderboard',difficulty,window});assert.equal(r.status,200);assert.equal(r.body.difficulty,difficulty);assert.equal(r.body.admission,true);boards.push({window,difficulty,count:r.body.rows.length});}
assert.equal((await api({op:'leaderboard'},null)).status,401);
browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await context.addInitScript(s=>localStorage.setItem('sb-xvhmbuppghwmwpwrkzao-auth-token',JSON.stringify(s)),actor.session);
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);await page.goto(origin+'/arcade',{waitUntil:'domcontentloaded'});const link=page.locator('a[href="/arcade/charlies-challenge"]');await link.waitFor();assert.equal(await link.count(),1);await link.scrollIntoViewIfNeeded();await link.click();
await page.getByRole('button',{name:'Begin the challenge'}).waitFor();assert.equal(await page.locator('.cc-hero-choice').count(),4);assert.equal(await page.locator('select').inputValue(),'simple');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'dev/charlies-challenge/evidence/production-selection.png'});
await page.getByRole('button',{name:'Charlie’s Challenge rules and info',exact:true}).click();await page.getByRole('dialog').getByRole('heading',{name:'How to play',exact:true}).waitFor();await page.keyboard.press('Escape');assert.deepEqual(errors,[]);
fs.writeFileSync('dev/charlies-challenge/evidence/production.json',JSON.stringify({sha,manifests,boards,errors,gameplayWrites:0},null,2));console.log('PASS production aliases, authenticated difficulty boards, admission, unauthenticated denial, Arcade tile, four heroes, Simple default and Rules');
}finally{await browser?.close();await auth.close();}
