// Read-only production smoke: real Auth/API/browser, no synthetic scores.
import {chromium} from '@playwright/test';import fs from 'node:fs';import assert from 'node:assert/strict';
import {login,origin} from '../canasta/hosted-support.mjs';
fs.mkdirSync('dev/river-city-run/evidence',{recursive:true});
const sha=process.argv[2];assert.match(sha??'',/^[a-f0-9]{40}$/);const manifests=[];
for(const host of [origin,'https://ptown-poker.vercel.app']){const r=await fetch(host+'/build-manifest.json',{cache:'no-store'});assert.equal(r.status,200);const m=await r.json();assert.equal(m.buildId,sha);manifests.push({host,sha:m.buildId});}
const auth=await login();let browser;const passed=[],errors=[],boards=[];
const pass=s=>{passed.push(s);console.log('PASS '+s);};
try{const actor=auth.clients[0];const api=async(body,token=actor.token)=>{const r=await fetch(origin+'/api/arcade',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({game:'river-city-run',...body})});return {status:r.status,body:await r.json()};};
for(const courseId of ['the-boat','war-drive','main-ducks'])for(const window of ['30','all']){const r=await api({op:'leaderboard',courseId,window});assert.equal(r.status,200);assert.equal(r.body.courseId,courseId);assert.equal(r.body.admission,true);boards.push({window,courseId:r.body.courseId,count:r.body.rows.length});}
assert.equal((await api({op:'leaderboard',courseId:'future-course',window:'all'})).status,409);assert.equal((await api({op:'leaderboard',courseId:'the-boat',window:'all'},null)).status,401);pass('both production aliases, authenticated course-scoped boards, open admission, invalid course and unauthenticated denial');
browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await context.addInitScript(s=>localStorage.setItem('sb-xvhmbuppghwmwpwrkzao-auth-token',JSON.stringify(s)),actor.session);
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);await page.goto(origin+'/arcade',{waitUntil:'domcontentloaded'});
const link=page.locator('a[href="/arcade/river-city-run"]');await link.waitFor();assert.equal(await link.count(),1);await link.scrollIntoViewIfNeeded();await link.locator('img').evaluate(async el=>{await el.decode();});
const bounds=await link.locator('img').boundingBox();assert.ok(Math.abs(bounds.width/bounds.height-1466/564)<.02);await page.screenshot({path:'dev/river-city-run/evidence/production-lobby.png'});await link.click();
await page.getByRole('heading',{name:'River City Run',exact:true}).waitFor();const course=page.getByRole('button',{name:'Select The Boat'});await course.locator('img').evaluate(async el=>{await el.decode();});const tile=await course.locator('img').boundingBox();assert.ok(Math.abs(tile.width/tile.height-1466/564)<.02);await page.screenshot({path:'dev/river-city-run/evidence/production-courses.png'});await course.click();await page.getByRole('heading',{name:'The Boat',exact:true}).waitFor();
for(const label of ['All Time','Last 30 Days']){await page.getByRole('button',{name:label,exact:true}).click();await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Play'&&!b.disabled));}
await page.locator('.river-landmark').evaluate(async el=>{await el.decode();});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.getByRole('heading',{name:'The Boat',exact:true}).count(),1);await page.screenshot({path:'dev/river-city-run/evidence/production-leaderboard.png'});
await page.getByRole('button',{name:'The Boat rules and info',exact:true}).click();await page.getByRole('dialog').getByRole('heading',{name:'How to play',exact:true}).waitFor();await page.keyboard.press('Escape');assert.deepEqual(errors,[]);pass('portrait Originals tile, course tile, navigation, themed board, both periods, Rules and no horizontal overflow or browser errors');
await page.getByRole('button',{name:/Courses/}).click();
await page.getByRole('button',{name:'Select War Drive to Crusens'}).click();
await page.getByRole('heading',{name:'War Drive to Crusens',exact:true}).waitFor();
for(const label of ['All Time','Last 30 Days']){
 await page.getByRole('button',{name:label,exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>/^(Play|Resume)$/.test(b.textContent.trim())&&!b.disabled));
}
await page.locator('.war-banner img').evaluate(async el=>{await el.decode();});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await page.screenshot({path:'dev/river-city-run/evidence/production-war.png'});
assert.deepEqual(errors,[]);pass('War Drive selection, artwork, both ranking windows and portrait layout');
await page.getByRole('button',{name:/Courses/}).click();
await page.getByRole('button',{name:'Select Main Street to Duck’s'}).click();
await page.getByRole('heading',{name:'Main Street to Duck’s',exact:true}).waitFor();
for(const label of ['All Time','Last 30 Days']){
 await page.getByRole('button',{name:label,exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>/^(Play|Resume)$/.test(b.textContent.trim())&&!b.disabled));
}
await page.locator('.ducks-banner img').evaluate(async el=>{await el.decode();});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await page.screenshot({path:'dev/river-city-run/evidence/production-ducks.png'});
assert.deepEqual(errors,[]);pass('Main Street to Duck’s, artwork, both ranking windows and portrait layout');
fs.writeFileSync('dev/river-city-run/evidence/production.json',JSON.stringify({sha,manifests,boards,passed,errors,gameplayWrites:0},null,2));
}finally{await browser?.close();await auth.close();}
