// Native Edge, real Async routes/components, isolated read-only HTTP fixtures.
import {chromium,expect} from '@playwright/test';
import {createReviewServer} from './review-server.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/match-navigation');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15436,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const requests=[],errors=[],metrics=[],at=Date.now(),future=new Date(at+3600000).toISOString();
const child=(id,patch={})=>({id,ordinal:1,game:'run21',stake:5,actor:'other',terminal:false,viewed:true,playable:false,expiresAt:future,playableDeadline:future,opponentPlayableDeadline:future,scores:{me:100,other:0},...patch});
const home=(id,patch={})=>({id,status:'active',revision:1,organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],realMoney:false,held:false,net:0,completed:0,exposure:5,acceptedAt:new Date(at).toISOString(),invitationExpiresAt:future,serverAt:at,lineup:[child(id+'-game')],...patch});
const homes=[
 home('waiting'),
 home('single',{lineup:[child('single-game',{actor:'me',playable:true})]}),
 home('both',{policyVersion:'delayed/sealed/1',lineup:[child('both-game',{flowVersion:'delayed/sealed/1',actor:null,playable:true,opponentPlayable:true})]}),
 home('reviews',{policyVersion:'delayed/sealed/1',lineup:[child('reviews-game',{flowVersion:'delayed/sealed/1',actor:null,playable:true,opponentPlayable:true,reviewCount:3,pendingResults:{other:5}})]}),
 home('finale',{status:'settled',receipt:{},reviewsComplete:true,finaleViewed:false,completed:1,lineup:[child('finale-game',{terminal:true,viewed:true,result:{delta:0}})]}),
 home('invite',{status:'invited',acceptedAt:null,organizer:'other',opponent:'me'}),
];
const completed=home('completed',{status:'settled',receipt:{},reviewsComplete:true,finaleViewed:true,completed:1,lineup:[child('completed-game',{terminal:true,viewed:true,result:{delta:5,winner:'me'}})]});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
  if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:
   "async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json();}\n"+
   "export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;\n"+
   "export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'Hap'}})})})}),channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),untrack:async()=>{}};return c;},removeChannel:async()=>{}};"
  });
  if(url.pathname!=='/fixture-review-api')return route.continue();
  const body=route.request().postDataJSON();requests.push(body);let value;
  if(body.name==='delayed_lobby')value={matches:homes,serverAt:Date.now(),badge:{basis:'actionable-matches/1',count:5,version:Date.now()*1000}};
  else if(body.name==='delayed_home'||body.name==='delayed_history_detail')value=[...homes,completed].find(h=>h.id===body.args.p_match);
  else if(body.name==='delayed_history')value=[{id:'completed',opponent:'mcru81',completedAt:new Date(at).toISOString(),startedAt:new Date(at-86400000).toISOString(),count:1,net:5,realMoney:false}];
  else if(body.name==='notification_preferences')value={invitations:true,asyncDefault:true,quietEnabled:false};
  else if(body.name==='async_push_preference')value=false;
  else if(body.name==='notification_list')value=[];
  else throw Error('Unexpected navigation write/read '+JSON.stringify(body));
  return route.fulfill({json:value});
 });
 for(const width of [320,390,430,1024]){
  await page.setViewportSize({width,height:844});await page.goto('http://127.0.0.1:15436/delayed');
  await expect(page.getByRole('link',{name:'View This Match',exact:true})).toHaveCount(6);
  assert.equal(await page.locator('.midnight-match .delayed-actions a').count(),6);
  await expect(page.getByText('3 results to view',{exact:true})).toBeVisible();
  await expect(page.getByText('Turns - You: 1, mcru81: 1').first()).toBeVisible();
  const measured=await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,order:[...document.querySelectorAll('[data-match-id]')].map(e=>e.dataset.matchId),ctas:[...document.querySelectorAll('.midnight-match .delayed-actions a')].map(e=>({href:e.getAttribute('href'),height:e.getBoundingClientRect().height}))}));
  assert(!measured.overflow);assert.equal(measured.order.at(-1),'waiting');assert(measured.ctas.every(c=>c.height>=44&&!c.href.includes('?')&&!c.href.includes('/play/')),JSON.stringify(measured));metrics.push(measured);
  await page.screenshot({path:resolve(out,'lobby-'+width+'.png'),fullPage:true});
 }
 for(const h of homes){
  await page.goto('http://127.0.0.1:15436/delayed');
  await page.locator('[data-match-id="'+h.id+'"]').getByRole('link',{name:'View This Match'}).click();
  await expect(page.getByRole('region',{name:'Match Info'})).toBeVisible();
  assert.equal(new URL(page.url()).pathname,'/delayed/'+h.id);assert.equal(new URL(page.url()).search,'');
  await expect(page.getByRole('list',{name:'Match games'})).toBeVisible();
  if(h.id==='reviews')await expect(page.getByRole('link',{name:'View Round Results'})).toBeVisible();
  if(h.id==='both')await expect(page.getByRole('link',{name:'Play Next Round'})).toBeVisible();
 }
 await page.goto('http://127.0.0.1:15436/delayed');
 await page.getByRole('tab',{name:'Completed',exact:true}).click();
 await page.getByRole('link',{name:'View This Match'}).click();
 await expect(page.getByRole('region',{name:'Match Info'})).toBeVisible();assert.equal(new URL(page.url()).pathname,'/delayed/completed');
 await page.locator('.async-completed-toggle').click();
 await expect(page.getByRole('link',{name:'View Game Results'})).toHaveAttribute('href','/delayed/completed?history=1&game=completed-game');
 assert(!requests.some(r=>r.name?.includes('ack')||r.op));assert.deepEqual(errors,[]);
 const receipt={passed:true,metrics,entered:homes.map(h=>h.id).concat('completed'),writes:0,errors,scope:'Desktop Edge, synthetic local HTTP fixtures; no production gameplay.'};
 writeFileSync(resolve(out,'browser.json'),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));
}finally{await browser.close();await server.close();}
