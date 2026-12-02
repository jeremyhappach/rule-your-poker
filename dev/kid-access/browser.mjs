import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const root=process.cwd(),owner='11111111-1111-4111-8111-111111111111';
const evidence='dev/kid-access/evidence';fs.mkdirSync(evidence,{recursive:true});
await build({entryPoints:['src/lib/charliesChallenge/core.ts'],outfile:evidence+'/charlie.mjs',bundle:true,platform:'node',format:'esm'});
const core=await import('./evidence/charlie.mjs');
const {createRun,projectRun}=await import('../../src/lib/riverCityRun/authority.mjs');
const vite=await createServer({configFile:false,root,plugins:[react(),{name:'kid-preview',configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url?.includes('.')||req.url?.startsWith('/@')||req.url?.startsWith('/node_modules'))return next();res.setHeader('Content-Type','text/html');void server.transformIndexHtml(req.url??'/', '<html><head><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body><div id="root"></div><script type="module" src="/dev/kid-access/preview.tsx"></script></body></html>').then(html=>res.end(html));});}}],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:path.join(root,'dev/kid-access/preview-client.ts')},{find:'@',replacement:path.join(root,'src')}]},server:{host:'127.0.0.1',port:5198,strictPort:true,watch:{ignored:['**/*']}}});
await vite.listen();const browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),failures=[];let charlie,river;
page.on('pageerror',e=>{failures.push(e.message);console.error('PAGE ERROR',e.message);});
await page.route('**/api/account-access',route=>route.fulfill({json:{ok:true}}));
await page.route('**/api/arcade',async route=>{const b=route.request().postDataJSON(),now=Date.now();let response;
 if(b.op==='leaderboard')response={admission:true,courseId:'the-boat',rows:[],activeRun:null,personalBest:null,self:null};
 else if(b.game==='charlies-challenge'){
  if(b.op==='start')charlie=core.createRun(crypto.randomUUID(),owner,b.hero,b.difficulty,now);
  if(b.op==='action')charlie=core.applyIntent(charlie,b.intent,now);
  response=core.project(charlie,0,now);
 }else{if(b.op==='start')river=createRun(crypto.randomUUID(),owner,now);response=projectRun(river,now,0);}
 await route.fulfill({json:response});
});
try{
 await page.goto('http://127.0.0.1:5198/game/'+owner);await page.getByRole('heading',{name:/Ready, set,/}).waitFor();assert.equal(new URL(page.url()).pathname,'/kids');
 for(const name of ['Settings','Preferences','Wallet','Notifications','Back to Arcade'])assert.equal(await page.getByRole('button',{name,exact:true}).count()+await page.getByRole('link',{name,exact:true}).count(),0);
 assert.equal(await page.locator('.kids-games>a').count(),2);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:evidence+'/kids-lobby-phone.png',fullPage:true});
 await page.getByRole('link',{name:/HERO TIME/}).click();await page.getByRole('button',{name:'Begin the challenge →'}).click();await page.locator('.cc-game').waitFor();assert.equal(await page.getByRole('button',{name:/Mute sounds|Unmute sounds/}).count(),0);
 await page.screenshot({path:evidence+'/charlie-phone.png',fullPage:true});
 await page.getByRole('link',{name:'Kids Arcade home'}).click();await page.getByRole('link',{name:/ON YOUR MARKS/}).click();await page.getByRole('button',{name:'Select The Boat'}).click();await page.getByRole('button',{name:'Play',exact:true}).click();await page.locator('iframe').waitFor();
 await page.screenshot({path:evidence+'/river-phone.png',fullPage:true});
 await page.getByRole('link',{name:'Kids Arcade home'}).click();await page.evaluate(()=>window.kidFixture.toggle(false));await page.getByRole('link',{name:'Back to Arcade'}).waitFor();await page.getByRole('link',{name:'Back to Arcade'}).click();await page.getByText('Regular account navigation').waitFor();
 await page.evaluate(()=>window.kidFixture.toggle(true));await page.getByRole('heading',{name:/Ready, set,/}).waitFor();
 await page.setViewportSize({width:1280,height:800});await page.screenshot({path:evidence+'/kids-lobby-desktop.png',fullPage:true});
 await page.route('**/auth',route=>route.fulfill({contentType:'text/html',body:'<h1>Signed out</h1>'}));await page.getByRole('button',{name:'Log out',exact:true}).click();await page.getByRole('heading',{name:'Signed out'}).waitFor();assert.equal(await page.evaluate(()=>sessionStorage.getItem('kid-fixture-signout')),'yes');
 assert.equal(failures.length,0,failures.join('\n'));fs.writeFileSync(evidence+'/browser.json',JSON.stringify({passed:true,checks:['kid deep-link redirect','two-game allowlist','no account/settings/balance/notification controls','Charlie launch','River launch','live kid removal and enable','phone and desktop fit','logout clears page session and signs out'],errors:failures},null,2));console.log('PASS Kids Arcade browser qualification');
}catch(error){console.error('PAGE',await page.locator('body').innerText());await page.screenshot({path:evidence+'/browser-failure.png',fullPage:true});throw error;}finally{await browser.close();await vite.close();}
