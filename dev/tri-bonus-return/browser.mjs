import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const output='qualification.local/tri-bonus-return';mkdirSync(output,{recursive:true});
const client=resolve('dev/tri-bonus-return/client.ts');
const server=await createServer({configFile:false,envFile:false,cacheDir:'node_modules/.vite-tri-bonus',optimizeDeps:{entries:['dev/tri-bonus-return/fixture.tsx']},plugins:[react(),{name:'fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(req.url.startsWith('/delayed')){res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/tri-bonus-return/fixture.tsx"></script></body></html>'));}else next();});}}],resolve:{alias:[...['@/integrations/supabase/client','@/lib/delayed/playingPresence','@/hooks/useIsAdmin','@/hooks/useAuthGuard'].map(find=>({find,replacement:client})),{find:'@',replacement:resolve('src')}]},server:{hmr:false,host:'127.0.0.1',port:15435,strictPort:true}});
await server.listen();const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[];
try{
 for(const [width,height] of [[390,844],[1280,800]])for(const scenario of [{count:1,delay:1000},{count:2,delay:1000},{count:1,delay:300,fail:true}]){
  const page=await browser.newPage({viewport:{width,height}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:15435/delayed/match?review=child&postRound=2&count=${scenario.count}&delay=${scenario.delay}${scenario.fail?'&fail=1':''}`);
  await page.locator('.tri-shared-board').waitFor();
  await page.evaluate(()=>{window.__flashes=[];window.__board=document.querySelector('.tri-shared-board');new MutationObserver(()=>{if(/Loading saved result|Loading match|Game Complete|Tie ·/.test(document.body.innerText))window.__flashes.push(document.body.innerText);}).observe(document.body,{subtree:true,childList:true});});
  await page.getByRole('button',{name:'Take Score',exact:true}).click();
  await page.waitForFunction(()=>window.__bonus.calls.filter(c=>c.name==='delayed_home').length>=2,{timeout:20000});
  assert(await page.locator('.tri-shared-board').evaluate(el=>el===window.__board));
  if(scenario.fail){await page.getByText('Unable to prepare saved results. Retry safely.').waitFor();assert(await page.locator('.tri-shared-board').isVisible());await page.getByRole('button',{name:/Reconnect|Retry/}).click();}
  if(scenario.count===1)await page.getByText('vs. Opponent',{exact:true}).waitFor({timeout:15000});else await page.locator('.delayed-match-home').waitFor({timeout:15000});
  assert.deepEqual(await page.evaluate(()=>window.__flashes),[]);assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>window.__bonus.calls.filter(c=>c.name==='turn:action').length),1);
  assert.equal(await page.evaluate(()=>window.__bonus.calls.filter(c=>/delayed_review_(begin|ack)/.test(c.name)).length),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:`${output}/${width}-${scenario.count}-${scenario.fail?'retry':'slow'}.png`});
  results.push({width,height,...scenario,loadingFlashes:0,commands:1});console.log('PASS',width,scenario);await page.close();
 }
 writeFileSync(`${output}/results.json`,JSON.stringify(results,null,2));
}finally{await browser.close();await server.close();}
