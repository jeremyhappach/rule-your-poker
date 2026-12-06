import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const output='qualification.local/async-polish';mkdirSync(output,{recursive:true});
const client=resolve('dev/async-polish/client.ts'),aliases=['@/integrations/supabase/client','@/lib/delayed/playingPresence','@/hooks/useIsAdmin','@/hooks/useAuthGuard','@/components/delayed/NotificationBell','@/components/GameplaySoundButton','@/components/delayed/PlayingNow'];
const server=await createServer({configFile:false,envFile:false,cacheDir:'node_modules/.vite-async-polish',optimizeDeps:{entries:['dev/async-polish/fixture.tsx']},plugins:[react(),{name:'fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(req.url.startsWith('/polish')){res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/async-polish/fixture.tsx"></script></body></html>'));}else next();});}}],resolve:{alias:[...aliases.map(find=>({find,replacement:client})),{find:'@',replacement:resolve('src')}]},server:{hmr:false,host:'127.0.0.1',port:15433,strictPort:true}});
console.log('Starting fixture');await server.listen();console.log('Fixture ready');const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[];
try{for(const [width,height] of [[390,844],[844,390],[1280,800]])for(const scenario of ['lobby','actions','play','review']){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
 console.log('Checking',scenario,width);await page.goto('http://127.0.0.1:15433/polish?scenario='+scenario+'&delay=200',{waitUntil:'domcontentloaded',timeout:60000});
 if(scenario==='lobby'){
  await page.locator('[data-child-id]').first().waitFor();assert.deepEqual(await page.locator('[data-child-id]').evaluateAll(els=>els.map(e=>e.dataset.childId)),['child','later','waiting']);
  for(const el of [page.getByRole('button',{name:'Back to Lobby'}),page.getByRole('link',{name:'Play Round 2'}).first()])assert((await el.boundingBox()).height>=48);
  await page.screenshot({path:output+'/lobby-'+width+'.png'});
 }else if(scenario==='actions'){
  const play=page.getByRole('link',{name:'Play Round 2'}),back=page.getByRole('button',{name:'Back to Lobby'});await play.waitFor();
  for(const el of [play,back]){const b=await el.boundingBox();assert(b.height>=48&&b.width>=48);}
  await page.screenshot({path:output+'/actions-'+width+'.png'});await back.click();await page.getByRole('heading',{name:'Async lobby destination'}).waitFor();
 }else{
  if(scenario==='review'){
   await page.getByText("Showing Opponent's Round 1 results",{exact:true}).waitFor();await page.getByRole('button',{name:'OK',exact:true}).click();
   await page.clock.runFor(9000);await page.getByRole('button',{name:'OK',exact:true}).waitFor();
   assert.equal((await page.evaluate(()=>window.__polish.calls)).filter(c=>c.args.intent?.type==='start').length,0);
   await page.getByRole('button',{name:'OK',exact:true}).click();
  }
  await page.waitForFunction(()=>window.__polish.calls.some(c=>c.args.intent?.type==='start'));await page.waitForTimeout(500);
  assert.equal(await page.getByRole('button',{name:'OK',exact:true}).count(),0);
  const calls=await page.evaluate(()=>window.__polish.calls);assert.equal(calls.filter(c=>c.args.intent?.type==='start').length,1);assert.equal(calls.filter(c=>c.name==='delayed_review_ack').length,scenario==='review'?1:0);
 }
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);results.push({scenario,width,height,errors});console.log('PASS',scenario,width);await page.close();
}writeFileSync(output+'/browser.json',JSON.stringify(results,null,2));}finally{await browser.close();await server.close();}
