import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {c,rpc,scalar,users,seed,live} from './fast-proof';
import {fixture,ready} from './fast-async-proof';
import {arcadeOperation} from '../../server/arcade/service';
import {delayedOperation} from '../../server/delayed/service';
const origin='http://127.0.0.1:15493',results:any[]=[];let props:any;
await c.query('BEGIN');await seed();
const server=await createServer({configFile:false,envFile:false,cacheDir:resolve('qualification.local/run21-fast/browser-cache'),plugins:[{
 name:'run21-fast-fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(req.url?.startsWith('/turn')){
  res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>window.__fixture='+JSON.stringify(props)+';</script><script type="module" src="/dev/run21/fast-fixture.tsx"></script></body></html>'));
 }else next();});}
},react()],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/tri-fast/all-modes-transport.ts')},{find:'@',replacement:resolve('src')}]},server:{host:'127.0.0.1',port:15493,strictPort:true}});
await server.listen();const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const kind of ['async','arcade','live']){
 await c.query('SAVEPOINT browser_case');await c.query("UPDATE private.run21_play_default SET mode='friendly_fast'");
 let who=users[0],id:string,liveFixture:Awaited<ReturnType<typeof live>>|undefined;
 if(kind==='async'){const f=await fixture('friendly_fast');id=f.child;await ready(id,who);props={kind,id,match:f.match,actor:who};}
 else if(kind==='arcade'){
  await c.query("UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp()");
  const s:any=await arcadeOperation(rpc,who,'Proof',{op:'start',game:'run21',requestId:crypto.randomUUID()});id=s.id;
  await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,startedAt}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-3000)) WHERE id=$1",[id]);props={kind,id,actor:who};
 }else{
  liveFixture=await live(false,false,true,true);const f=liveFixture!;await f.authority.recoverOne(f.game);
  const row=await f.read(),r=row.state.rounds.at(-1),pid=r.active_player_id;who=users[f.players.indexOf(pid)];f.setClock(r.boards[pid].startedAt);
  id=f.dg;props={kind,id,game:f.game,actor:who};
 }
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors:string[]=[],sent:any[]=[];
 page.setDefaultTimeout(15000);let delay=600,drop=false,offline=false;
 page.on('pageerror',e=>errors.push(e.message));
 const handler=async(route:any)=>{
  const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
  if(!url.pathname.startsWith('/api/')&&!url.pathname.startsWith('/__run21/'))return route.continue();
  if(offline)return route.abort('failed');
  const body=route.request().method()==='POST'?route.request().postDataJSON():null;
  try{
   let value:any;
   if(url.pathname==='/api/fixture-rpc'){value=await rpc(body.name,body.args??{});}
   else if(kind==='async')value=await delayedOperation(rpc,who,body);
   else if(kind==='arcade')value=await arcadeOperation(rpc,who,'Proof',body);
   else {
    const f=liveFixture!,after=Number(url.searchParams.get('after')??0);
    value=url.pathname.endsWith('/fast')?await f.authority.fast(f.game,who,body.actions,after):url.pathname.endsWith('/action')?await f.authority.act(f.game,who,body,after):url.pathname.endsWith('/receipt')?await f.authority.receipt(f.game,who,body,after):await f.authority.read(f.game,who,after,f.dg);
    if(url.pathname.endsWith('/events'))return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify(value)+'\n\n'});
   }
   if(body?.intent||body?.actions){sent.push(...structuredClone(body.actions??[body]));await new Promise(r=>setTimeout(r,delay));if(drop){drop=false;return route.abort('failed');}}
   await route.fulfill({json:value});
  }catch(e){console.log('Route rejection',kind,body,(e as Error).message);await route.fulfill({status:409,json:{error:(e as Error).message}});}
 };
 await page.context().route('**/*',handler);
 await page.goto(origin+'/turn');
 const column=page.getByRole('button',{name:/Place in column 1, total 0/});await column.waitFor();
 await page.waitForFunction(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent!==null&&b.getAttribute('aria-label')?.startsWith('Place in column 1'));return b&&!b.disabled;},null,{timeout:15000});
 const elapsed=await page.evaluate(async()=>{
  const button=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')?.startsWith('Place in column 1'))!;
  const before=button.getAttribute('aria-label'),start=performance.now();button.click();
  while(performance.now()-start<500){const b=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')?.startsWith('Place in column 2'));if(b&&!b.disabled&&button.getAttribute('aria-label')!==before)return performance.now()-start;await new Promise(r=>requestAnimationFrame(r));}
  return performance.now()-start;
 });
 // Current card has advanced and the next column remains actionable before response.
 await page.waitForTimeout(80);
 const second=page.getByRole('button',{name:/Place in column 2, total 0/});if(await second.isDisabled())console.log(await page.locator('body').innerText());assert.equal(await second.isDisabled(),false);
 await second.click();await page.waitForFunction(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('ptown-run21-actions-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const rows:any[]=await new Promise((resolve,reject)=>{const r=db.transaction('commands').objectStore('commands').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();return rows.some(r=>r.queue?.length>=2);
 },null,{timeout:15000});
 assert(elapsed<400,kind+' local response waited for network');
 await page.reload();await page.getByRole('button',{name:/Place in column 1, total (?!0)/}).waitFor();
 await page.waitForFunction(()=>![...document.querySelectorAll('[role=alert]')].some(e=>e.textContent?.includes('saved plays')),null,{timeout:15000});
 await page.waitForTimeout(1500);assert.equal(new Set(sent.map(x=>x.requestId)).size,2);
 // The original IDs survive reload, even if the first response was lost during it.
 for(const request of sent)assert.deepEqual(request,sent.find(x=>x.requestId===request.requestId));
 for(const failure of ['quota','abort']){
  await page.evaluate(failure=>{
   const original=IDBObjectStore.prototype.put;(window as any).__restorePut=()=>{IDBObjectStore.prototype.put=original;};
   IDBObjectStore.prototype.put=function(...args:any[]){
    if(String(args[0]?.requestId).startsWith('run21-fast:')){
     if(failure==='quota')throw new DOMException('Storage full','QuotaExceededError');
     const request=original.apply(this,args as any);this.transaction.abort();return request;
    }return original.apply(this,args as any);
   };
  },failure);
  await page.getByRole('button',{name:/Place in column 3, total 0/}).click();
  await page.getByRole('alert').filter({hasText:'not saved or sent'}).waitFor();
  assert.equal(new Set(sent.map(x=>x.requestId)).size,2);
  await page.evaluate(()=>(window as any).__restorePut());
  await page.getByRole('button',{name:'Reconnect',exact:true}).click();
  await page.waitForFunction(()=>![...document.querySelectorAll('[role=alert]')].some(e=>e.textContent?.includes('not saved or sent')),null,{timeout:15000});
 }
 drop=true;
 await page.getByRole('button',{name:/Place in column 3, total 0/}).click();
 await page.waitForTimeout(1600);await page.reload();
 await page.getByRole('button',{name:/Place in column 3, total (?!0)/}).waitFor();
 await page.waitForTimeout(800);assert.equal(new Set(sent.map(x=>x.requestId)).size,3);
 // Unsent local action exists only on this browser. Another device must receive
 // exactly the accepted three-action board, never the provisional fourth card.
 offline=true;await page.getByRole('button',{name:/Place in column 4, total 0/}).click();
 await page.getByRole('alert').filter({hasText:'plays are saved'}).waitFor();
 offline=false;const device=await browser.newContext({viewport:{width:390,height:844}});await device.route('**/*',handler);
 const remote=await device.newPage();await remote.goto(origin+'/turn');await remote.getByRole('button',{name:/Place in column 4, total 0/}).waitFor();
 assert.equal(new Set(sent.map(x=>x.requestId)).size,3);await device.close();
 // Clearing the journal cannot manufacture an acceptance; fresh mount uses DB.
 await page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('ptown-run21-actions-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});await new Promise<void>((resolve,reject)=>{const tx=db.transaction('commands','readwrite');tx.objectStore('commands').clear();tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});db.close();});
 await page.reload();await page.getByRole('button',{name:/Place in column 4, total 0/}).waitFor();assert.equal(new Set(sent.map(x=>x.requestId)).size,3);
 errors.splice(0,errors.length,...errors.filter(e=>!e.includes('Failed to fetch')));
 assert.deepEqual(errors,[]);results.push({kind,localMs:elapsed,requests:sent.length,uniqueActions:3,reload:'same immutable IDs',storage:'quota and transaction abort block dispatch',lostResponse:'original ID recovered',otherDevice:'accepted prefix only',clearedStorage:'unaccepted fourth move absent'});
 console.log('PASS browser',kind,results.at(-1));
 await page.close();liveFixture?.authority.dispose();await c.query('ROLLBACK TO browser_case');
 }
 writeFileSync('qualification.local/run21-fast/browser.json',JSON.stringify(results,null,2));
}finally{await browser.close();await server.close();await c.query('ROLLBACK');await c.end();}
