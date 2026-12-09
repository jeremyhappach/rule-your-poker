// Real production component → HTTP fixture → real service → isolated PostgreSQL.
// Every non-loopback browser request is blocked.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {c,rpc,a,b,fixture,playing,val,clearOrder} from './proof';
import {delayedOperation} from '../../server/delayed/service';
const origin='http://127.0.0.1:15489',results:any[]=[];let props:any;
await c.query('BEGIN');
for(const who of [a,b]){
 await c.query('INSERT INTO auth.users(id) VALUES($1)',[who]);
 await c.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[who]);
 await c.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Browser fixture',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[who]);
}
await c.query("UPDATE private.delayed_sealed_release SET enabled=true;UPDATE private.delayed_release SET admission_enabled=true,real_qualified=true;UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp()");
const server=await createServer({configFile:false,envFile:false,cacheDir:resolve('qualification.local/tri-fast/vite-cache'),plugins:[{
 name:'tri-fast-fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{
  if(req.url?.startsWith('/turn')){
   res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>window.__fixture='+JSON.stringify(props)+';window.channels=[];</script><script type="module" src="/dev/tri-fast/browser-fixture.tsx"></script></body></html>'));
  }else next();
 });}
},react()],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/run21-latency-20261204/transport.ts')},{find:'@',replacement:resolve('src')}]},server:{host:'127.0.0.1',port:15489,strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 for(const mode of ['friendly_fast','server_enforced']){
  const f=await fixture(mode);await playing(f.child,a,true);props={...f,actor:a};
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors:string[]=[],requests:any[]=[];
  let drop=false,delay=600;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname!=='/api/delayed')return route.continue();
   const body=route.request().postDataJSON();requests.push(body);
   try{
    // Real SQL commits before the deliberately delayed or lost HTTP response.
    const value=await delayedOperation(rpc,a,body);
    if(body.op==='action'||body.op==='fast_checkpoint'){
     await new Promise(r=>setTimeout(r,delay));
     if(drop){drop=false;return route.abort('failed');}
    }
    await route.fulfill({json:value});
   }catch(e){await route.fulfill({status:409,json:{error:(e as Error).message}});}
  });
  await page.goto(origin+'/turn');
  try{await page.locator('[data-tri-card="18"]:enabled').waitFor({timeout:10000});}
  catch(e){console.log({errors,requests,body:await page.locator('body').innerText()});await page.screenshot({path:'qualification.local/tri-fast/browser-failure.png'});throw e;}
  if(mode==='friendly_fast')await page.waitForFunction(()=>!document.body.textContent?.includes('Preparing local play'));
  const measurements=[];
  for(const index of [18,19,20]){
   const start=Date.now();await page.locator('[data-tri-card="'+index+'"]').click();
   await page.waitForFunction(i=>!document.querySelector('[data-tri-card="'+i+'"]'),index);
   measurements.push(Date.now()-start);
  }
  if(mode==='friendly_fast'){
   assert(measurements.every(n=>n<450),'moves should not wait for 600ms server response');
   assert.equal(requests.filter(r=>r.op==='action').length,0);
   // An in-flight response and a lost response cannot block another local move.
   drop=true;await page.waitForTimeout(1100);
   await page.locator('[data-tri-card="21"]').click();await page.waitForFunction(()=>!document.querySelector('[data-tri-card="21"]'));
   await page.reload();await page.locator('[data-tri-towers]').waitFor();
   await page.waitForFunction(()=>!document.querySelector('[data-tri-card="21"]'));
   // Inspect actual IndexedDB journal: no plaintext deck, key or scores.
   const stored:any=await page.evaluate(()=>new Promise((resolve,reject)=>{const request=indexedDB.open('ptown-tri-fast-v1');request.onsuccess=()=>{const tx=request.result.transaction('rounds'),r=tx.objectStore('rounds').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);};}));
   assert(stored.length>0);assert(!/deck|secret|ciphertext|score/.test(JSON.stringify(stored)));
   delay=0;await page.waitForTimeout(2200);
   const accepted:any=await val('SELECT actions v FROM private.tri_fast_rounds WHERE child_id=$1 AND actor=$2',[f.child,a]);
   assert.equal(accepted.length,4);
   // Cross-tab append serialization uses real IDB transactions.
   const counts=await page.evaluate(async()=>{
    const {IndexedFastJournal}=await import('/src/lib/triTowers/fastJournal.ts');
    const store=new IndexedFastJournal(),id='cross-tab-fixture';await store.merge(id,[]);
    return (await Promise.allSettled([store.append(id,[],{type:'draw'}),new IndexedFastJournal().append(id,[],{type:'take_score'})])).map(r=>r.status);
   });
   assert.deepEqual(counts.sort(),['fulfilled','rejected']);
   // Actual browser storage failure leaves the board and server journal unchanged.
   await page.evaluate(()=>{IDBObjectStore.prototype.put=function(){throw new DOMException('Quota fixture','QuotaExceededError');};});
   await page.locator('[data-tri-card="22"]').click();await page.getByText('Quota fixture',{exact:false}).waitFor();
   assert.equal(await page.locator('[data-tri-card="22"]').count(),1);
  }else{
   assert(measurements.every(n=>n>=550));
   assert.equal(requests.filter(r=>r.op==='fast_checkpoint').length,0);
  }
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'qualification.local/tri-fast/'+mode+'.png'});
  results.push({mode,measurements,actionRequests:requests.filter(r=>r.op==='action').length,checkpoints:requests.filter(r=>r.op==='fast_checkpoint').length,errors});
  await page.close();
 }
 writeFileSync('qualification.local/tri-fast/browser-evidence.json',JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
}finally{await browser.close();await server.close();await c.query('ROLLBACK');await c.end();}
