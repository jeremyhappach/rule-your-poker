// Two viewer projections of one match; loopback-only, with no hosted writes.
import {chromium,expect} from '@playwright/test';
import {createReviewServer} from './review-server.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/final-flow');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15443,preview:true,cacheDir:resolve(out,'cards-vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const players=[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],scores={me:123,other:456},rounds={me:1,other:2};
const games=['run21','tri-towers','quintzee','boxdrop','take-two','crib-lab','chucky-showdown','mega-card-golf','ptown-words','five-alive'];
const errors=[],requests=[],evidence=[],pages=[];
try{
 for(const viewer of ['me','other']){
  const peer=viewer==='me'?'other':'me',name=id=>players.find(p=>p.id===id).name;
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});pages.push(page);
  page.on('pageerror',e=>errors.push(e.message));
  const home={id:'match',status:'active',revision:1,policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',players,realMoney:false,net:0,completed:0,exposure:10,serverAt:Date.now(),acceptedAt:new Date().toISOString(),lineup:games.map((game,i)=>({id:game,ordinal:i+1,game,stake:1,flowVersion:'delayed/sealed/1',round:2,terminal:false,viewed:true,playable:false,actor:null,completedRounds:rounds,scores,pendingResults:{[peer]:1},expiresAt:new Date(Date.now()+3600000).toISOString(),reviewCount:0}))};
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname.endsWith('/dev/async-combined/review-auth.ts'))return route.fulfill({contentType:'text/javascript',body:'export const useAuthGuard=()=>({user:{id:'+JSON.stringify(viewer)+'},isReady:true});'});
   if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:`
    async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json();}
    export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;
    export const supabase={from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null,error:null})};return q;},channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};
   `});
   if(url.pathname!=='/fixture-review-api')return route.continue();
   const body=route.request().postDataJSON();requests.push({viewer,...body});let value;
   if(body.name==='delayed_home')value=home;
   else if(body.name==='notification_preferences')value={};
   else if(body.name==='notification_list')value=[];
   else if(body.name==='async_push_preference')value=false;
   else if(body.op==='state'&&body.game==='five-alive')value={id:'five-alive',revision:1,wordReviews:[{round:1,seen:true}],view:{ownScore:scores[viewer],ownFinished:rounds[viewer],opponentFinished:rounds[peer],round:2,revealed:[{own:{score:scores[viewer]},opponent:{score:scores[peer]}}]}};
   else throw Error('Unexpected read '+JSON.stringify(body));
   return route.fulfill({json:value});
  });
  await page.goto('http://127.0.0.1:15443/delayed/match');
  await expect(page.locator('.delayed-game-card')).toHaveCount(games.length);
  for(const width of [320,390,430,1024]){
   await page.setViewportSize({width,height:844});
   for(const game of games){
    const card=page.locator('[data-child-id="'+game+'"]'),panels=card.locator('.delayed-scoreboard>div');
    await expect(panels).toHaveCount(2);
    await expect(panels.nth(0).locator('strong')).toHaveText(String(scores[viewer]));
    await expect(panels.nth(1).locator('strong')).toHaveText(String(scores[peer]));
    await expect(panels.nth(0)).toContainText(game==='five-alive'?'You':name(viewer));await expect(panels.nth(1)).toContainText(name(peer));
    if(!['ptown-words','five-alive'].includes(game)){
     await expect(panels.nth(0).locator('small')).toHaveText(rounds[viewer]+' '+(rounds[viewer]===1?'round':'rounds')+' completed');
     await expect(panels.nth(1).locator('small')).toHaveText(rounds[peer]+' '+(rounds[peer]===1?'round':'rounds')+' completed');
     await expect(panels.nth(0).locator('.async-pending')).toHaveCount(0);await expect(panels.nth(1).locator('.async-pending')).toHaveCount(1);
    }
    const [left,right]=await Promise.all([panels.nth(0).boundingBox(),panels.nth(1).boundingBox()]);assert(left.x<right.x);
   }
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
   await page.screenshot({path:resolve(out,'cards-'+viewer+'-'+width+'.png'),fullPage:true});evidence.push({viewer,width,games:games.length,passed:true});
  }
 }
 assert.equal(pages.length,2);assert.deepEqual(errors,[]);assert(!requests.some(r=>r.name?.includes('ack')||r.op&&r.op!=='state'));
 writeFileSync(resolve(out,'cards.json'),JSON.stringify({passed:true,evidence,errors,scope:'Both viewers of one synthetic match in native Edge; isolated HTTP, not hosted accounts.'},null,2));
 console.log('PASS two viewers, ten game cards, four widths: 80 panel-pair checks');
}finally{await browser.close();await server.close();}
