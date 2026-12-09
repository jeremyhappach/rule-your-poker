import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {c,rpc,a,b,val} from './proof';
import {arcade,arcadeReady,live,liveReady,actor} from './admin-proof';
import {triLocalOperation} from '../../server/triFast';
import {arcadeOperation} from '../../server/arcade/service';
const origin='http://127.0.0.1:15489',results:any[]=[];let props:any;
await c.query('BEGIN');
for(const who of [a,b]){
 await c.query('INSERT INTO auth.users(id) VALUES($1)',[who]);
 await c.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[who]);
 await c.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Browser fixture',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[who]);
}
const server=await createServer({configFile:false,envFile:false,cacheDir:resolve('qualification.local/tri-fast/all-cache'),plugins:[{
 name:'tri-all-fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{
  if(req.url?.startsWith('/turn')){
   res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>window.__fixture='+JSON.stringify(props)+';</script><script type="module" src="/dev/tri-fast/all-modes-fixture.tsx"></script></body></html>'));
  }else next();
 });}
},react()],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/tri-fast/all-modes-transport.ts')},{find:'@',replacement:resolve('src')}]},server:{host:'127.0.0.1',port:15489,strictPort:true}});
await server.listen();const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 for(const kind of ['arcade','live'] as const)for(const mode of ['friendly_fast','server_enforced']){
  await c.query('SAVEPOINT browser_case');
  let id:string,who=a;
  if(kind==='arcade'){id=await arcade(mode);await arcadeReady(id,true);}
  else{const f=await live(mode);id=f.dealer;who=(await liveReady(id,true)).who;}
  {
   if(kind==='arcade')await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,phase}','\"ready\"') WHERE id=$1",[id]);
   else await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(state,'{phase}','\"ready\"') WHERE dealer_game_id=$1",[id]);
  }
  props={kind,id,actor:who};
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors:string[]=[],requests:any[]=[];
  page.setDefaultTimeout(15000);
  console.log('Checking',kind,mode);
  let delay=600,drop=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
   if(!url.pathname.startsWith('/api/'))return route.continue();
   const body=route.request().postDataJSON();requests.push({path:url.pathname,...body});
   try{
    let value:any;
    if(url.pathname==='/api/tri-fast')value=await triLocalOperation(rpc,who,body);
    else if(url.pathname==='/api/arcade')value=await arcadeOperation(rpc,who,'You',body);
    else{await actor(who);value=await rpc(body.name,body.args);}
    if(body.op==='checkpoint'||body.op==='action'||body.args?.p_action){
     await new Promise(r=>setTimeout(r,delay));if(drop){drop=false;return route.abort('failed');}
    }
    await route.fulfill({json:value});
   }catch(e){await route.fulfill({status:409,json:{error:(e as Error).message}});}
  });
  await page.goto(origin+'/turn',{waitUntil:'domcontentloaded'});
  try{await page.locator('.tri-stock:enabled').waitFor({timeout:12000});}
  catch(e){console.log({kind,mode,errors,body:await page.locator('body').innerText()});throw e;}
  assert.equal(await page.locator('.tri-discard-outline').count(),1);
  const startAt=Date.now();await page.locator('.tri-stock').click();
  await page.locator('.tri-waste .tri-upcard-flip').waitFor();
  const firstCardMs=Date.now()-startAt;assert(firstCardMs<450);
  console.log('First card',firstCardMs);
  await page.locator('[data-tri-card="18"]:enabled').waitFor();
  if(mode==='friendly_fast'){await page.locator('[data-tri-card="18"]').click();await page.waitForFunction(()=>!document.querySelector('[data-tri-card="18"]'));await page.locator('[data-tri-card="19"]:enabled').waitFor();}
  const measurements=[];
  for(const index of mode==='friendly_fast'?[19,20,21]:[18,19,20]){
   const start=Date.now();await page.locator('[data-tri-card="'+index+'"]').click();
   await page.waitForFunction(i=>!document.querySelector('[data-tri-card="'+i+'"]'),index);measurements.push(Date.now()-start);
  }
  if(mode==='friendly_fast'){
   assert(measurements.every(n=>n<450));assert.equal(requests.filter(r=>r.op==='action'||r.args?.p_action).length,1);
   drop=true;await page.waitForTimeout(1100);
   console.log('Recovering journal',kind);
   await page.locator('[data-tri-card="22"]').click();await page.waitForFunction(()=>!document.querySelector('[data-tri-card="22"]'));
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!document.querySelector('[data-tri-card="22"]')&&!!document.querySelector('[data-tri-card="23"]:enabled'));
   await page.waitForTimeout(1600);
   const accepted:any=await val('SELECT actions v FROM private.tri_local_rounds WHERE session_id=$1 AND actor=$2',[id,who]);assert.equal(accepted.length,5);
   // Preserve playing until acceptance, then use the normal count-up and sounds.
   const before=await page.locator('.tri-deck-row').boundingBox();
   await page.getByRole('button',{name:'Take Score',exact:true}).click();
   await page.waitForTimeout(150);assert.equal(await page.locator('[data-stage-result]').count(),0);
   assert.deepEqual(await page.locator('.tri-deck-row').boundingBox(),before);
   await page.locator('[data-stage-result]').waitFor();
   console.log('Accepted result',kind);
   await page.waitForFunction(()=>(window as any).__sounds.some((id:string)=>id.startsWith('tri-score:')));
   assert.equal(await page.locator('[data-centered=true]').count(),1);
  }else{assert(measurements.every(n=>n>=550));assert.equal(requests.filter(r=>r.path==='/api/tri-fast').length,0);}
  assert.deepEqual(errors,[]);results.push({kind,mode,firstCardMs,measurements,errors,scoreSound:await page.evaluate(()=>(window as any).__sounds)});
  await page.screenshot({path:'qualification.local/tri-fast/'+kind+'-'+mode+'.png'});await page.close();await c.query('ROLLBACK TO browser_case');
 }
 writeFileSync('qualification.local/tri-fast/all-browser-evidence.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results));
}finally{await browser.close();await server.close();await c.query('ROLLBACK');await c.end();}
