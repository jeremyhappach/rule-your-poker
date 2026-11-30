// Actual Async routes and components against isolated HTTP projections.
// No hosted gameplay, acknowledgements or financial writes.
import {chromium,expect} from '@playwright/test';
import {createReviewServer} from './review-server.mjs';
import {initialSibling,completedSibling} from './sibling-completion-fixtures.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/round-boundary');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15442,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const evidence=[];
try{
 for(const paired of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const requests=[],errors=[];let phase='playing2',seen=false,ackWrites=0,loseAck=paired;
  const at=Date.now(),future=new Date(at+3600000).toISOString();
  let snapshot={...initialSibling('run21',at),flowVersion:'delayed/sealed/1',round:2};
  const previous=completedSibling(snapshot,at).ownResults[0];
  const event={id:'opponent-round-2',kind:'attempt',actor:'other',actorName:'mcru81',round:2,score:50000,at:new Date(at).toISOString(),receipt:{game:'run21',rules:snapshot.config},board:previous.board,seen:false};
  function home(){const terminal=phase==='final',round=phase==='playing2'||phase==='waiting'?2:3;return {id:'match',status:terminal?'settled':'active',revision:50,policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],realMoney:false,held:false,net:0,completed:terminal?1:0,exposure:5,acceptedAt:new Date(at).toISOString(),invitationExpiresAt:future,serverAt:Date.now(),receipt:terminal?{}:null,reviewsComplete:false,lineup:[{id:'child',ordinal:1,game:'run21',stake:5,flowVersion:'delayed/sealed/1',round,terminal,viewed:false,playable:phase!=='waiting'&&!terminal,actor:phase==='waiting'?null:'me',completedRounds:{me:phase==='playing2'?1:2,other:paired?2:1},expiresAt:future,playableDeadline:future,reviewCount:phase==='ready3'&&!seen?1:terminal?1:0,scores:{me:50000,other:seen?50000:0},pendingResults:{other:seen?0:1},config:snapshot.config}]};}
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:
    "async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error);return v;}\n"+
    "export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;\n"+
    "export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'Hap'}})})})}),channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};"});
   if(url.pathname!=='/fixture-review-api')return route.continue();
   const body=route.request().postDataJSON();requests.push(body);let value;
   if(body.name==='delayed_home'||body.name==='delayed_history_detail')value=home();
   else if(body.name==='delayed_reviews')value={orderedReviews:true,events:phase==='playing2'||phase==='waiting'?[]:[{...event,seen},...(phase==='final'?[{id:'final',kind:'child',round:3,seen:false,receipt:{game:'run21',winner:null,reason:'normal'}}]:[])],terminal:phase==='final',actor:phase==='waiting'?'other':'me',segment:snapshot.segment,revision:snapshot.revision,started:phase==='playing2'||phase==='playing3',expiresAt:future,held:false,serverAt:Date.now()};
   else if(body.name==='delayed_review_begin')value={elapsed:0,seen};
   else if(body.name==='delayed_review_ack'){
    if(body.args.p_event==='opponent-round-2'&&!seen){seen=true;ackWrites++;}
    if(loseAck){loseAck=false;return route.fulfill({status:503,json:{error:'Simulated lost ACK reply'}});}
    value=null;
   }else if(body.op==='state')value={...snapshot,serverAt:Date.now()};
   else if(body.op==='action'){
    if(body.intent.type==='start'){
     assert.equal(phase,'ready3');assert(seen,'Round 3 cannot start before its preceding ACK');phase='playing3';
     snapshot={...initialSibling('run21',Date.now()),flowVersion:'delayed/sealed/1',round:3,segment:snapshot.segment,revision:49,ownResults:snapshot.ownResults};
    }else{
     assert.equal(body.intent.type,'collect');
     const completed=completedSibling(snapshot,Date.now());
     phase=phase==='playing3'?'final':paired?'ready3':'waiting';
     snapshot={...completed,flowVersion:'delayed/sealed/1',round:phase==='waiting'?2:3,terminal:phase==='final',actor:phase==='ready3'?'me':'other',segment:snapshot.segment+1,revision:snapshot.revision+1,ownResults:[...snapshot.ownResults,...completed.ownResults.map(r=>({...r,round:phase==='final'?3:2}))]};
    }
    value=snapshot;
   }else if(body.name==='notification_preferences')value={};
   else if(body.name==='notification_list')value=[];
   else if(body.name==='async_push_preference')value=false;
   else throw Error('Unexpected fixture request '+JSON.stringify(body));
   return route.fulfill({json:value});
  });
  await page.goto('http://127.0.0.1:15442/delayed/match/play/child?round=2');
  await page.getByRole('button',{name:/Take Win/}).click();
  await expect(page.getByRole('list',{name:'Match games'})).toBeVisible({timeout:15000});
  assert.equal(new URL(page.url()).search,'');assert(!requests.some(r=>r.name==='delayed_review_begin'||r.name==='delayed_review_ack'));
  if(!paired){
   await expect(page.getByText('Waiting for opponent.',{exact:true})).toBeVisible();
   await expect(page.getByRole('link',{name:/Play Round/})).toHaveCount(0);
  }else{
   await expect(page.getByText('Round 3 available',{exact:true})).toBeVisible();
   await expect(page.getByRole('link',{name:'View Round Results'})).toHaveCount(0);
   for(const width of [320,390,430,1024]){
    await page.setViewportSize({width,height:844});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'lobby overflow');
    await page.screenshot({path:resolve(out,'round-3-lobby-'+width+'.png'),fullPage:true});
   }
   await page.setViewportSize({width:390,height:844});
   // Restoring the old round URL must stop at the lobby without beginning review.
   await page.goto('http://127.0.0.1:15442/delayed/match/play/child?round=2');
   await expect(page.getByRole('link',{name:'Play Round 3'})).toBeVisible();
   assert(!requests.some(r=>r.name==='delayed_review_begin'));
   await page.getByRole('link',{name:'Play Round 3'}).click();
   await expect(page.getByText("Showing mcru81's Round 2 results",{exact:true})).toBeVisible();
   await expect(page.getByText('Your Round 3 is next',{exact:true})).toBeVisible();
   await page.screenshot({path:resolve(out,'opponent-round-2.png'),fullPage:true});
   assert(!seen);await page.reload(); // Interrupted review resumes without a gameplay start.
   await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible({timeout:15000});
   assert.equal(requests.filter(r=>r.intent?.type==='start').length,0);
   await page.getByRole('button',{name:'Retry',exact:true}).click();
   await expect(page.getByText('Your Round 3',{exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:/Take Win/})).toBeVisible({timeout:10000});
   assert.equal(ackWrites,1);assert.equal(requests.filter(r=>r.intent?.type==='start').length,1);
   await page.getByRole('button',{name:/Take Win/}).click();
   await expect(page.getByText('Game Complete',{exact:true})).toBeVisible({timeout:15000});
   await expect(page.getByRole('button',{name:'OK',exact:true})).toBeVisible();
   assert.equal(new URL(page.url()).search,'?review=child');
   await page.screenshot({path:resolve(out,'game-over.png'),fullPage:true});
  }
  assert.deepEqual(errors,[]);evidence.push({paired,passed:true,ackWrites,requests,errors});await page.close();
 }
 writeFileSync(resolve(out,'browser.json'),JSON.stringify({passed:true,scope:'Native Edge, actual client routes with synthetic HTTP authority; no hosted gameplay.',cases:evidence},null,2));
 console.log(JSON.stringify({passed:true,cases:evidence.map(({paired,ackWrites})=>({paired,ackWrites}))}));
}finally{await browser.close();await server.close();}
