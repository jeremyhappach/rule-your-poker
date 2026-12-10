import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const server=await createServer({configFile:false,envFile:false,server:{host:'127.0.0.1',port:15491,strictPort:true},plugins:[{name:'durability-proof',configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url==='/durable-proof.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Durability proof</title>');}else next();});}}],resolve:{alias:{'@':resolve('src')}}});
await server.listen();const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const context=await browser.newContext(),page=await context.newPage();await page.goto('http://127.0.0.1:15491/durable-proof.html');
 for(const mode of ['async','arcade','live']){
  const result=await page.evaluate(async mode=>{
   const {IndexedActionJournal}=await import('/src/lib/run21/durableAction.ts'),journal=new IndexedActionJournal();
   const command={requestId:crypto.randomUUID(),revision:7,intent:{type:'place',column:2}},scope=mode+':proof';
   const put=IDBObjectStore.prototype.put;let sent=0,abortRejected=false,quotaRejected=false,committed=false;
   IDBObjectStore.prototype.put=function(...args){const request=put.apply(this,args);this.transaction.abort();return request;};
   try{await journal.save(scope,command);sent++;}catch{abortRejected=true;}finally{IDBObjectStore.prototype.put=put;}
   const afterAbort=await journal.read(scope);
   IDBObjectStore.prototype.put=function(){throw new DOMException('Quota exhausted','QuotaExceededError');};
   try{await journal.save(scope,command);sent++;}catch{quotaRejected=true;}finally{IDBObjectStore.prototype.put=put;}
   const afterQuota=await journal.read(scope);
   const transaction=IDBDatabase.prototype.transaction;
   IDBDatabase.prototype.transaction=function(...args){const tx=transaction.apply(this,args);tx.addEventListener('complete',()=>{committed=true;});return tx;};
   await journal.save(scope,command);const resolvedAfterCommit=committed;IDBDatabase.prototype.transaction=transaction;
   window.expected=command;
   return {abortRejected,quotaRejected,sent,afterAbort,afterQuota,resolvedAfterCommit,command,scope};
  },mode);
  assert.equal(result.abortRejected,true);assert.equal(result.quotaRejected,true);assert.equal(result.sent,0);assert.equal(result.afterAbort,null);assert.equal(result.afterQuota,null);assert.equal(result.resolvedAfterCommit,true);
  await page.reload();
  const restored=await page.evaluate(async scope=>{const {IndexedActionJournal}=await import('/src/lib/run21/durableAction.ts');return new IndexedActionJournal().read(scope);},result.scope);
  assert.deepEqual(restored,result.command);
  const other=await browser.newContext(),otherPage=await other.newPage();await otherPage.goto(page.url());
  assert.equal(await otherPage.evaluate(async scope=>{const {IndexedActionJournal}=await import('/src/lib/run21/durableAction.ts');return new IndexedActionJournal().read(scope);},result.scope),null);await other.close();
  const page2=await context.newPage();await page2.goto(page.url());
  const race=async(p,id)=>p.evaluate(async({scope,id})=>{const {IndexedActionJournal}=await import('/src/lib/run21/durableAction.ts');try{await new IndexedActionJournal().save(scope,{requestId:id,intent:{type:'pass'}});return 'saved';}catch{return 'conflict';}},{scope:mode+':race',id});
  const results=await Promise.all([race(page,'one'),race(page2,'two')]);assert.deepEqual(results.sort(),['conflict','saved']);
  const queueRace=async(p,id)=>p.evaluate(async({scope,id})=>{const {IndexedRun21Queue}=await import('/src/lib/run21/fastPlay.ts');try{await new IndexedRun21Queue().change(scope,0,row=>({...row,queue:[{requestId:id,roundKey:'round',revision:0,intent:{type:'pass'}}]}));return 'saved';}catch{return 'conflict';}},{scope:mode+':queue-race',id});
  assert.deepEqual((await Promise.all([queueRace(page,'one'),queueRace(page2,'two')])).sort(),['conflict','saved']);await page2.close();
  await page.reload();
  assert.equal(await page.evaluate(async scope=>{const {IndexedRun21Queue}=await import('/src/lib/run21/fastPlay.ts');return (await new IndexedRun21Queue().read(scope)).queue.length;},mode+':queue-race'),1);
  await page.evaluate(async({scope,command})=>{const {IndexedActionJournal}=await import('/src/lib/run21/durableAction.ts');const j=new IndexedActionJournal();await j.remove(scope,'wrong');if((await j.read(scope))?.requestId!==command.requestId)throw Error('wrong receipt deleted saved action');await j.save(scope,command);await j.remove(scope,command.requestId);if(await j.read(scope)!==null)throw Error('receipt did not clear');},result);
  console.log(mode+': actual IndexedDB commit, abort, quota, reload, immutable retry, other device and concurrent tabs passed');
 }
}finally{await browser.close();await server.close();}
