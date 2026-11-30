import {chromium,expect} from '@playwright/test';
import {createReviewServer} from './review-server.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/lobby-attention');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15437,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const at=Date.now(),future=new Date(at+3600000).toISOString(),errors=[],requests=[],metrics=[];
const empty={invitation:false,turnChildIds:[],reviewCount:0,finale:false};let open=true;
const child=(id,patch={})=>({id,ordinal:1,game:'chess',stake:3,actor:'other',terminal:false,viewed:true,playable:false,opponentPlayable:true,expiresAt:future,playableDeadline:future,opponentPlayableDeadline:future,scores:{me:0,other:0},...patch});
const home=(id,patch={})=>({id,status:'active',revision:1,organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:id}],realMoney:true,held:false,net:0,completed:0,exposure:3,acceptedAt:new Date(at).toISOString(),createdAt:new Date(at).toISOString(),invitationExpiresAt:future,serverAt:Date.now(),receipt:null,attention:empty,lineup:[child(id+'-game')],...patch});
const waiting=['mcru81','Bobbalouie','TheOG'].map(id=>home(id));
const bonus=()=>home('completed-bonus',{status:'settled',revision:open?2:3,completed:1,finaleViewed:true,reviewsComplete:true,receipt:{},players:[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],attention:{...empty,turnChildIds:open?['bonus']:[]},lineup:[child('bonus',{game:'tri-towers',flowVersion:'delayed/sealed/1',terminal:true,playable:open,bonusAvailable:open,reviewCount:0,result:{delta:3,winner:'me'}})]});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
  if(url.pathname==='/dev/async-combined/review-fixture.tsx')return route.fulfill({contentType:'text/javascript',body:'import "/dev/async-combined/lobby-attention-fixture.tsx";'});
  if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:
   "async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json();}\n"+
   "export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;\n"+
   "export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'Hap'}})})})}),channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),untrack:async()=>{}};return c;},removeChannel:async()=>{}};"
  });
  if(url.pathname!=='/fixture-review-api')return route.continue();
  const body=route.request().postDataJSON();requests.push(body);let value;
  if(body.name==='delayed_lobby')value={matches:[...waiting,...(open?[bonus()]:[])],serverAt:Date.now(),badge:{basis:'actionable-matches/1',count:Number(open),version:Date.now()*1000}};
  else if(body.name==='delayed_home'||body.name==='delayed_history_detail')value=body.args.p_match==='completed-bonus'?bonus():waiting.find(h=>h.id===body.args.p_match);
  else if(body.name==='delayed_history')value=[{id:'completed-bonus',opponent:'mcru81',completedAt:new Date(at).toISOString(),startedAt:new Date(at).toISOString(),count:1,net:3,realMoney:true}];
  else if(body.name==='notification_preferences')value={invitations:true,asyncDefault:true,quietEnabled:false};
  else if(body.name==='async_push_preference')value=false;
  else if(body.name==='notification_list')value=[];
  else throw Error('Unexpected request '+JSON.stringify(body));
  return route.fulfill({json:value});
 });
 for(const width of [320,390,430,1024]){
  await page.setViewportSize({width,height:844});await page.goto('http://127.0.0.1:15437/delayed');
  await expect(page.getByRole('link',{name:'Async (1)',exact:true})).toBeVisible();
  await expect(page.getByText('Tri-Towers bonus awaiting Play or Skip')).toBeVisible();
  await expect(page.getByRole('link',{name:'View This Match',exact:true})).toHaveCount(4);
  assert.equal(await page.locator('[data-match-id]').first().getAttribute('data-match-id'),'completed-bonus');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert(!overflow);metrics.push({width,overflow});
  await page.screenshot({path:resolve(out,'lobby-'+width+'.png'),fullPage:true});
 }
 await page.getByRole('tab',{name:'Completed',exact:true}).click();
 await expect(page.getByText('Tri-Towers bonus awaiting Play or Skip')).toBeVisible();
 await page.getByRole('link',{name:'View This Match',exact:true}).click();
 await expect(page.getByRole('list',{name:'Match games'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Optional bonus · Play or Skip'})).toHaveAttribute('href','/delayed/completed-bonus/play/bonus');
 // Completion is proven through actual SQL authority separately. This HTTP
 // snapshot represents its committed response, including already-seen results.
 open=false;await page.getByRole('link',{name:'← All matches',exact:true}).click();
 await expect(page.getByRole('link',{name:'Async',exact:true})).not.toHaveAttribute('data-activity','true');
 await expect(page.getByRole('link',{name:'View This Match',exact:true})).toHaveCount(3);
 await page.reload();await expect(page.getByRole('link',{name:'Async',exact:true})).not.toHaveAttribute('data-activity','true');
 await expect(page.getByRole('link',{name:'View This Match',exact:true})).toHaveCount(3);
 await page.getByRole('tab',{name:'Completed',exact:true}).click();
 await expect(page.getByText('Tri-Towers bonus awaiting Play or Skip')).toHaveCount(0);
 await page.getByRole('link',{name:'View This Match',exact:true}).click();
 await expect(page.getByRole('link',{name:'Optional bonus · Play or Skip'})).toHaveCount(0);
 assert.deepEqual(errors,[]);assert(!requests.some(r=>r.op||r.name.includes('ack')));
 const receipt={passed:true,metrics,errors,scope:'Native Edge real provider/lobby/Match Home, isolated HTTP snapshots; SQL separately proves committed actions. Pending bonus survives refresh; completion returns to zero and stays zero after refresh.'};
 writeFileSync(resolve(out,'browser.json'),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));
}finally{await browser.close();await server.close();}
