import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {hillArcade} from '../../server/hillCountry/arcade.mjs';
import {checkSports} from './sports-browser.mjs';
const root=process.cwd(),owner='11111111-1111-4111-8111-111111111111';
const evidence='dev/kid-access/evidence';fs.mkdirSync(evidence,{recursive:true});
await build({entryPoints:['src/lib/charliesChallenge/core.ts'],outfile:evidence+'/charlie.mjs',bundle:true,platform:'node',format:'esm'});
const core=await import('./evidence/charlie.mjs');
await build({entryPoints:['server/kidAccess.ts'],outfile:evidence+'/kidAccess.mjs',bundle:true,platform:'node',format:'esm'});
const {kidApiAllowed}=await import('./evidence/kidAccess.mjs');
const {createRun,projectRun}=await import('../../src/lib/riverCityRun/authority.mjs');
let golf,savedStroke,denyStroke=true;
const golfOps=new Set();
async function golfRpc(name,p){
 assert.equal(name,'arcade_hill_country');
 assert.equal(p.p_actor,owner);
 const now=Date.now();
 if(p.p_action==='access')return {enabled:true,practice:false};
 if(p.p_action==='lobby')return {now,board:[],games:golf?.state.phase==='play'?
  [{id:golf.state.id,revision:golf.revision,name:golf.state.h.course,phase:'play',hole:golf.state.h.number}]:[]};
 if(p.p_action==='create')golf={state:p.p_state,revision:0};
 assert.equal(p.p_run,golf.state.id);
 if(p.p_action==='commit'||p.p_action==='stroke'||p.p_action==='abandon'){
  assert.equal(p.p_revision,golf.revision++);
  if(p.p_action==='abandon')golf.state.phase='abandoned';
  else golf.state=p.p_state;
 }
 return structuredClone({...golf,now,board:[]});
}
const vite=await createServer({configFile:false,root,cacheDir:evidence+'/vite',optimizeDeps:{entries:['dev/kid-access/preview.tsx']},plugins:[react(),{name:'kid-preview',configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url?.includes('.')||req.url?.startsWith('/@')||req.url?.startsWith('/node_modules'))return next();res.setHeader('Content-Type','text/html');void server.transformIndexHtml(req.url??'/', '<html><head><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body><div id="root"></div><script type="module" src="/dev/kid-access/preview.tsx"></script></body></html>').then(html=>res.end(html));});}}],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:path.join(root,'dev/kid-access/preview-client.ts')},{find:'@',replacement:path.join(root,'src')}]},server:{host:'127.0.0.1',port:5198,watch:{ignored:['**/*']}}});
await vite.listen();const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});const page=await browser.newPage({baseURL:vite.resolvedUrls.local[0],viewport:{width:390,height:844}}),failures=[];let charlie,river;
page.on('pageerror',e=>{failures.push(e.message);console.error('PAGE ERROR',e.message);});
await page.route('**/api/account-access',route=>route.fulfill({json:{ok:true}}));
await page.route('**/api/arcade',async route=>{const b=route.request().postDataJSON(),now=Date.now();let response;
 if(b.game==='hill-country'){
  assert.ok(!b.practice&&!b.multiplayer&&!b.frolf);
  assert.ok(kidApiAllowed('/api/arcade',b),'Kid gate denied '+b.op);
  golfOps.add(b.op);
  if(b.op==='stroke'){
   savedStroke??=b;
   assert.deepEqual(b,savedStroke,'Reload must reuse the exact pending swing');
   if(denyStroke)return route.fulfill({status:403,json:{error:'account:kids_only',redirect:'/kids'}});
  }
  response=await hillArcade(golfRpc,owner,b);
 }else if(b.op==='leaderboard')response={admission:true,courseId:'the-boat',rows:[],activeRun:null,personalBest:null,self:null};
 else if(b.game==='charlies-challenge'&&b.op==='defaults')response={mathDifficulty:'standard',gameplayDifficulty:'standard'};
 else if(b.game==='charlies-challenge'){
  if(b.op==='start')charlie=core.createRun(crypto.randomUUID(),owner,b.hero,b.gameplayDifficulty,now,undefined,b.version,b.mathDifficulty);
  if(b.op==='action')charlie=core.applyIntent(charlie,b.intent,now);
  response=core.project(charlie,0,now);
 }else{if(b.op==='start')river=createRun(crypto.randomUUID(),owner,now);response=projectRun(river,now,0);}
 await route.fulfill({json:response});
});
try{
 await checkSports(browser,owner,kidApiAllowed,evidence,vite.resolvedUrls.local[0]);
 if(!process.argv.includes('--frolf')){
 await page.goto('/game/'+owner);await page.getByRole('heading',{name:/Ready, set,/}).waitFor();assert.equal(new URL(page.url()).pathname,'/kids');
 for(const name of ['Settings','Preferences','Wallet','Notifications','Back to Arcade'])assert.equal(await page.getByRole('button',{name,exact:true}).count()+await page.getByRole('link',{name,exact:true}).count(),0);
 assert.equal(await page.locator('.kids-games>a').count(),6);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:evidence+'/kids-lobby-phone.png',fullPage:true});
 await page.getByRole('link',{name:/HERO TIME/}).click();await page.getByRole('button',{name:'Begin the challenge →'}).click();await page.locator('.cc-game').waitFor();assert.equal(await page.getByRole('button',{name:/Mute sounds|Unmute sounds/}).count(),0);
 await page.screenshot({path:evidence+'/charlie-phone.png',fullPage:true});
 await page.getByRole('link',{name:'Kids Arcade home'}).click();await page.getByRole('link',{name:/ON YOUR MARKS/}).click();await page.getByRole('button',{name:'Select The Boat'}).click();await page.getByRole('button',{name:'Play',exact:true}).click();await page.locator('iframe').waitFor();
 await page.screenshot({path:evidence+'/river-phone.png',fullPage:true});
 await page.getByRole('link',{name:'Kids Arcade home'}).click();
 await page.getByRole('link',{name:/P-Town Links/}).click();
 const course=page.getByRole('button',{name:/Mt. Hawley/});
 await course.waitFor();
 assert.equal(await page.locator('.links-destinations,.links-shell .delayed-bell').count(),0);
 await course.click();
 await page.getByRole('button',{name:'Tee Off'}).click();
 const tap=page.locator('#hvTap');
 await tap.waitFor();
 assert.ok(await tap.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1));
 await page.screenshot({path:evidence+'/links-phone.png'});
 await tap.click();await page.waitForTimeout(900);await tap.click();await page.waitForTimeout(1190);await tap.click();
 // Simulate the old gate until the page closes. Reopening should deliver
 // the stored command without another swing or a manual Resume.
 await page.locator('#notice').filter({hasText:'Reconnecting'}).waitFor();
 assert.equal(golf.revision,0);
 await page.goto('about:blank');
 denyStroke=false;
 await page.goto('/kids/hill-country');
 const second=page.locator('#hvStroke').filter({hasText:'Stroke 2'});
 await second.waitFor();
 assert.equal(golf.state.cards[0].lastAttempt,savedStroke.key);
 assert.equal(golf.state.cards[0].shots.length,1);
 assert.equal(golf.revision,1);
 await hillArcade(golfRpc,owner,savedStroke);
 assert.equal(golf.revision,1,'A late retry cannot save a second shot');
 await page.goto('/kids/hill-country?matches=1&mode=async&practice=1');
 await page.getByText('Resume round',{exact:true}).click();
 await second.waitFor();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Abandon'}).click();
 await course.waitFor();
 await page.getByRole('link',{name:'Back to Kids Corner'}).click();
 await page.getByRole('heading',{name:/Ready, set,/}).waitFor();
 assert.deepEqual(golfOps,new Set(['access','lobby','create','stroke','read','abandon']));
 await page.getByRole('link',{name:'Kids Arcade home'}).click();await page.evaluate(()=>window.kidFixture.toggle(false));await page.getByRole('link',{name:'Back to Arcade'}).waitFor();await page.getByRole('link',{name:'Back to Arcade'}).click();await page.getByText('Regular account navigation').waitFor();
 await page.evaluate(()=>window.kidFixture.toggle(true));await page.getByRole('heading',{name:/Ready, set,/}).waitFor();
 await page.setViewportSize({width:1280,height:960});
 assert.equal(await page.locator('.kids-game').evaluateAll(cards=>new Set(cards.map(el=>el.offsetTop)).size),2);
 await page.screenshot({path:evidence+'/kids-lobby-desktop.png',fullPage:true});
 await page.route('**/auth',route=>route.fulfill({contentType:'text/html',body:'<h1>Signed out</h1>'}));await page.getByRole('button',{name:'Log out',exact:true}).click();await page.getByRole('heading',{name:'Signed out'}).waitFor();assert.equal(await page.evaluate(()=>sessionStorage.getItem('kid-fixture-signout')),'yes');
 assert.equal(failures.length,0,failures.join('\n'));fs.writeFileSync(evidence+'/browser.json',JSON.stringify({passed:true,checks:['kid deep-link redirect','six-game allowlist','no account/settings/balance/notification controls','Charlie launch','River launch','Links solo swing, resume, abandon and return','Frolf, Bowling and Bullseye launch, play, resume and return on phone, iPad and desktop','live kid removal and enable','phone and desktop fit','logout clears page session and signs out'],errors:failures},null,2));console.log('PASS Kids Arcade browser qualification');
 }
}catch(error){console.error('PAGE',await page.locator('body').innerText());await page.screenshot({path:evidence+'/browser-failure.png',fullPage:true});throw error;}finally{await browser.close();await vite.close();}
