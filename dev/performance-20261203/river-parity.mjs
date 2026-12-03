import {createReviewServer} from '../../dev/async-combined/review-server.mjs';
import {chromium} from '@playwright/test';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {freshState,distanceAt,createCasino,beginDeal,advanceCasino,blackjackAct} from '../../src/lib/riverCityRun/core.mjs';
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:15475',out='qualification.local/performance-audit-20261203';
const baseline=process.argv[2];if(!baseline)throw Error('Supply the baseline checkout path');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15475,cacheDir:out+'/parity-cache'}),browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
try{
 for(const size of [{width:390,height:844},{width:820,height:1180}]){
  const hashes=[];
  for(const root of [baseline,process.cwd()]){
   const page=await browser.newPage({viewport:size,deviceScaleFactor:2,isMobile:true,hasTouch:true});
   await page.addInitScript(()=>{window.rafCalls=0;window.messages=[];const original=requestAnimationFrame;window.requestAnimationFrame=cb=>original(at=>{window.rafCalls++;cb(at)});addEventListener('message',e=>{if(e.data.river)window.messages.push(e.data)});});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/review-health');
   const html=readFileSync(root+'/src/lib/riverCityRun/presentation.txt','utf8').replace('__CORE_URL__',origin+'/src/lib/riverCityRun/core.mjs');
   await page.evaluate(html=>{document.body.innerHTML='';document.body.style.margin='0';const iframe=document.createElement('iframe');iframe.style.cssText='width:100vw;height:100vh;border:0;display:block';iframe.srcdoc=html;document.body.append(iframe);},html);
   const frame=page.frames()[1];await frame.locator('#scene').waitFor();await page.waitForTimeout(100);
   const samples=[];
   for(const [t,extra] of [[0,{}],[8,{}],[24,{x:-2.6}],[52,{airborne:true,jumpStart:51.7,jumpBase:0}],[80,{duckStart:79.8}],[120,{skidStart:119.7,skidUntil:120.8}],[179,{groundHeight:0}]]){
    const road={...freshState(),phase:'finished',t,distance:distanceAt(t),...extra};
    await page.evaluate(view=>document.querySelector('iframe').contentWindow.postMessage({river:true,kind:'snapshot',view},location.origin),{id:'test',status:'active',serverAt:1000,startedAt:1000,road});
    await page.waitForTimeout(100);
    const png=await frame.evaluate(()=>document.querySelector('canvas').toDataURL());
    samples.push(createHash('sha256').update(png).digest('hex'));
   }
   if(root===process.cwd()){
    const send=async(road,casino)=>{await page.evaluate(view=>document.querySelector('iframe').contentWindow.postMessage({river:true,kind:'snapshot',reconcile:true,view},location.origin),{id:'test',status:'active',serverAt:Date.now(),startedAt:Date.now(),road,casino});await page.waitForTimeout(100);};
    await send({...freshState(),phase:'running'});
    await frame.locator('#scene').focus();await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(()=>window.messages.some(m=>m.kind==='intent'&&m.intent.direction==='left'&&m.intent.sequence===1));
    await frame.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
    const hidden=await frame.evaluate(()=>window.rafCalls);await page.waitForTimeout(150);assert.equal(await frame.evaluate(()=>window.rafCalls),hidden);
    await frame.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(100);assert.ok(await frame.evaluate(()=>window.rafCalls)>hidden);
    const road={...freshState(),phase:'casino'},casino=createCasino(1000);
    await send(road,casino);await frame.locator('#allIn').click();await page.waitForTimeout(600);assert.equal(await frame.locator('#availableChips').textContent(),'0');
    const idle=await frame.evaluate(()=>window.rafCalls);await page.waitForTimeout(200);assert.equal(await frame.evaluate(()=>window.rafCalls),idle);
    beginDeal(casino,100,'10 10 Q 8'.split(' ').map(rank=>({rank,suit:'♠'})));for(let i=0;i<200;i++)advanceCasino(casino,.01);
    const projected=structuredClone(casino);delete projected.shoe;projected.dealer[1]={hidden:true};await send(road,projected);
    assert.equal(await frame.locator('#dealerCards [aria-label="Face-down card"]').count(),1);assert.equal(await frame.locator('#dealerCards [aria-label="8 ♠"]').count(),0);
    blackjackAct(casino,'stand');for(let i=0;i<1000&&casino.phase!=='payout';i++)advanceCasino(casino,.01);assert.equal(casino.phase,'payout');
    const payout=structuredClone(casino);delete payout.shoe;await send(road,payout);
    const cards=await frame.locator('#dealerCards').innerHTML();await frame.evaluate(()=>{window.cardMutations=0;new MutationObserver(list=>window.cardMutations+=list.length).observe(document.getElementById('dealerCards'),{childList:true,subtree:true});});
    await page.waitForTimeout(1000);assert.equal(await frame.evaluate(()=>window.cardMutations),0);assert.equal(await frame.locator('#dealerCards').innerHTML(),cards);
    const done=await frame.evaluate(()=>window.rafCalls);await page.waitForTimeout(200);assert.equal(await frame.evaluate(()=>window.rafCalls),done);
    console.log(JSON.stringify({size,lifecycle:'keyboard, hidden/resume, idle wager count, private hole, stable payout cards, finite payout frames pass'}));
   }
   if(errors.length)throw Error(errors.join('\n'));hashes.push(samples);await page.close();
  }
  const row={size,equal:hashes[0].map((v,i)=>v===hashes[1][i])};results.push(row);console.log(JSON.stringify(row));
 }
}finally{writeFileSync(out+'/river-parity.json',JSON.stringify(results,null,2));await browser.close();await server.close();}
if(results.some(r=>r.equal.some(v=>!v)))throw Error('Canvas parity failed');
