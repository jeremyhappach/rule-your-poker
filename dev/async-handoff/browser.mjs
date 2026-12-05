import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const output='qualification.local/async-handoff';mkdirSync(output,{recursive:true});
const client=resolve('dev/async-handoff/client.ts');
const server=await createServer({configFile:false,envFile:false,cacheDir:'node_modules/.vite-handoff',optimizeDeps:{entries:['dev/async-handoff/fixture.tsx']},plugins:[react(),{name:'fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(req.url.startsWith('/handoff')){res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/async-handoff/fixture.tsx"></script></body></html>'));}else next();});}}],resolve:{alias:[...['@/integrations/supabase/client','@/lib/delayed/playingPresence','@/hooks/useIsAdmin'].map(find=>({find,replacement:client})),{find:'@',replacement:resolve('src')}]},server:{hmr:false,host:'127.0.0.1',port:15432,strictPort:true}});
await server.listen();const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[];
try{
 for(const game of process.argv.includes('--nonfinal')?['tri-towers','run21']:process.argv.includes('--results')?['result']:['words','chess'])for(const [width,height] of [[390,844],[1280,800]])for(const delay of [0,1500]){
  const page=await browser.newPage({viewport:{width,height}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await page.goto(`http://127.0.0.1:15432/handoff?game=${game}&delay=${delay}`);
  if(['tri-towers','run21'].includes(game)){
   await page.getByText('Own completed round',{exact:true}).waitFor();
   await page.evaluate(()=>{window.__falseResults=[];new MutationObserver(()=>{if(/Game Complete|Tie ·/.test(document.body.innerText))window.__falseResults.push(document.body.innerText);}).observe(document.body,{childList:true,subtree:true});});
   await page.getByRole('link',{name:'Finish round',exact:true}).click();
   if(delay)assert(await page.getByText('Own completed round',{exact:true}).isVisible());
   await page.getByRole('heading',{name:'Async lobby',exact:true}).waitFor();
   assert.deepEqual(await page.evaluate(()=>window.__falseResults),[]);assert.deepEqual(errors,[]);
   assert.equal((await page.evaluate(()=>window.__handoff.calls)).filter(c=>/delayed_review_(begin|ack)/.test(c.name)).length,0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   results.push({game,width,height,delay,falseResults:0,reviewMutations:0});console.log('PASS nonfinal',game,width,delay);await page.close();continue;
  }
  if(game==='result'){
   await page.getByText('Game Complete',{exact:true}).waitFor();
   await page.evaluate(()=>{window.__loadingFlashes=[];new MutationObserver(()=>{if(/Loading saved result|Loading match finale/i.test(document.body.innerText))window.__loadingFlashes.push(document.body.innerText);}).observe(document.body,{childList:true,subtree:true});});
   await page.getByRole('button',{name:'OK',exact:true}).click();
   if(delay)assert(await page.getByText('Game Complete',{exact:true}).isVisible());
   await page.locator('.async-boxing img').waitFor({timeout:15000});
   assert(await page.locator('.async-boxing img').evaluate(el=>el.complete&&el.naturalWidth>0));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.deepEqual(await page.evaluate(()=>window.__loadingFlashes),[]);assert.deepEqual(errors,[]);
   assert.equal((await page.evaluate(()=>window.__handoff.calls)).filter(c=>c.name==='delayed_review_ack').length,1);
   await page.screenshot({path:`${output}/result-${width}-${delay}.png`});results.push({game,width,height,delay,loadingFlashes:0,childAcknowledgments:1});console.log('PASS result',width,delay);await page.close();continue;
  }
  const board=game==='words'?'.words-grid':'.chess-board',overlay=page.locator('.continuous-board-overlay');
  await overlay.getByText("Opponent's Turn",{exact:true}).waitFor({timeout:10000}).catch(async e=>{console.error(await page.locator('body').innerText());console.error(await page.evaluate(()=>window.__handoff));await page.screenshot({path:output+'/failure.png'});throw e;});await page.locator(board).evaluate(el=>el.dataset.retained='yes');
  assert.equal(await page.getByRole('button',{name:'OK',exact:true}).count(),0);
  assert.equal(await page.getByText('Recorded turn',{exact:true}).count(),0);
  assert.equal(await page.locator('[role=timer]').count(),0);
  const before=game==='words'?await page.locator('.words-cell.has-tile').count():await page.locator('[data-square=e2]').getAttribute('aria-label');
  await page.screenshot({path:`${output}/${game}-${width}-${delay}-opponent.png`});
  await overlay.getByText('Your Turn',{exact:true}).waitFor({timeout:25000});
  assert.equal(await page.locator(board).getAttribute('data-retained'),'yes');
  assert.equal((await page.evaluate(()=>window.__handoff.calls)).filter(c=>c.name==='delayed_words_action'||c.name==='chess-action').length,0);
  assert.equal(await page.locator('[role=timer]').count(),0);
  const geometry=await page.locator(board).evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,overflow:document.documentElement.scrollWidth>innerWidth};});assert(!geometry.overflow);assert(geometry.width>200&&geometry.height>200);
  await page.screenshot({path:`${output}/${game}-${width}-${delay}-yours.png`});
  await page.waitForFunction(()=>window.__handoff.calls.some(c=>c.name==='delayed_words_action'||c.name==='chess-action'),{timeout:12000});
  await page.waitForTimeout(350);const calls=await page.evaluate(()=>window.__handoff.calls);
  assert.equal(calls.filter(c=>c.name==='delayed_words_action'||c.name==='chess-action').length,1);
  if(game==='words'){assert.equal(calls.filter(c=>c.name==='delayed_review_ack').length,1);assert(calls.findIndex(c=>c.name==='delayed_review_ack')<calls.findIndex(c=>c.name==='delayed_words_snapshot'));assert.equal(await page.locator('.words-cell[data-square="125"].has-tile').count(),1);}
  assert.equal(await page.locator(board).getAttribute('data-retained'),'yes');assert.deepEqual(errors,[]);
  results.push({game,width,height,delay,before,geometry,commands:calls.filter(c=>c.name==='delayed_words_action'||c.name==='chess-action')});console.log('PASS',game,width,delay);await page.close();
 }
 writeFileSync(`${output}/${process.argv.includes('--nonfinal')?'nonfinal':process.argv.includes('--results')?'results':'browser'}.json`,JSON.stringify(results,null,2));
}finally{await browser.close();await server.close();}
