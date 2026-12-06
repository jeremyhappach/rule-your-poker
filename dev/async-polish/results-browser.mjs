import {chromium,expect} from '@playwright/test';
import {createReviewServer} from '../async-combined/review-server.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const out=resolve('qualification.local/async-result-polish');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15460,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),evidence=[];
const transport=`async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error('Fixture request failed');return r.json();}
export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const definitiveDelayedRejection=()=>false;export const gameName=g=>g;export const signed=String;
export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null,error:null})};return q;},channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};`;
try{
 for(const [width,height] of [[390,844],[844,390],[1280,800]])for(const scenario of ['mega-card-golf','357-drop','chucky-showdown','direct-finale']){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true}),calls=[],errors=[];
  await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+1000));page.on('pageerror',e=>errors.push(e.message));
  const game=scenario==='direct-finale'?'357-drop':scenario;
  const home={id:'match',policyVersion:'delayed/sealed/1',status:'settled',revision:1,organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'Opponent'}],realMoney:false,net:5,reviewsComplete:true,receipt:{match_id:'match'},serverAt:Date.now(),completed:1,unsettled:0,exposure:5,lineup:[{id:'child',ordinal:1,game,stake:5,terminal:true,regularComplete:true,flowVersion:'delayed/sealed/1',round:3,config:{course:{name:'Test course',holes:9}},holeResults:[],scores:{me:200,other:100},result:{winner:'me',delta:5}}]};
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:transport});
   if(url.pathname!=='/fixture-review-api')return route.continue();
   const body=route.request().postDataJSON();calls.push(body);let value;
   if(['delayed_home','delayed_history_detail'].includes(body.name))value=home;
   else if(body.name==='delayed_reviews')value={orderedReviews:true,events:[{id:'final',kind:'child',seen:false,receipt:{game,winner:'me'}}],terminal:true,actor:'me',segment:6,revision:1,serverAt:Date.now()};
   else if(['delayed_review_ack','delayed_finale_ack'].includes(body.name))value=null;
   else if(['is_admin','has_role'].includes(body.name))value=false;
   else throw Error('Unexpected fixture request '+JSON.stringify(body));
   return route.fulfill({json:value});
  });
  await page.goto('http://127.0.0.1:15460/review?mode='+(scenario==='direct-finale'?'finale':'child'),{waitUntil:'networkidle'});
  if(scenario!=='direct-finale'){
   await expect(page.getByText('Game Complete',{exact:true})).toBeVisible();
   await expect(page.locator('.mega-competition-scorecard,.async-score-comparison')).toHaveCount(0);
   await page.screenshot({path:resolve(out,`${scenario}-${width}.png`)});
   await page.getByRole('button',{name:'OK',exact:true}).click();
  }
  await expect(page.locator('.async-finale')).toHaveAttribute('data-phase','ring');
  const ok=page.getByRole('button',{name:'OK',exact:true});await expect(ok).toBeVisible();
  const box=await ok.boundingBox();assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
  assert.equal(calls.filter(c=>c.name==='delayed_finale_ack').length,0);
  await page.screenshot({path:resolve(out,`${scenario}-match-over-${width}.png`)});
  await ok.click();await expect(page.locator('.async-finale')).toHaveAttribute('data-phase','breakdown');
  await expect(page.getByRole('link',{name:'Return to Lobby'})).toBeVisible();
  await page.clock.fastForward(10000);
  assert.equal(calls.filter(c=>c.name==='delayed_finale_ack').length,1);
  assert.equal(calls.filter(c=>c.name==='delayed_review_ack').length,scenario==='direct-finale'?0:1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);evidence.push({scenario,width,height,acknowledgements:calls.filter(c=>c.name.endsWith('_ack')),errors});
  console.log('PASS',scenario,width);await page.close();
 }
 writeFileSync(resolve(out,'browser.json'),JSON.stringify({environment:'Windows Edge; actual result components; isolated fixture API; no production writes',evidence},null,2));
}finally{await browser.close();await server.close();}
