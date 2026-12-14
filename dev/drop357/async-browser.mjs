import {chromium,expect} from '@playwright/test';
import {createReviewServer} from '../async-combined/review-server.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const polish=process.argv.includes('--carry-scores')?await import('./gameplay-polish.mjs'):null;
const out=resolve('qualification.local/drop357-async');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15449,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),evidence=[];
const transport="async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw new DelayedRequestError(v.error,r.status);return v;}export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{constructor(message,status){super(message);this.status=status;}};export const definitiveDelayedRejection=e=>e instanceof DelayedRequestError&&[400,403,404,409,422].includes(e.status)&&e.message.startsWith('delayed:');export const gameName=g=>g==='357-drop'?'357 Drop':g;export const signed=String;export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null,error:null})};return q;},channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};";
try{for(const opponentFirst of polish?[true]:[true,false])for(const count of polish?[1]:[1,2]){
 const page=await browser.newPage({viewport:count===1?{width:390,height:844}:{width:820,height:1180},isMobile:true,hasTouch:true,reducedMotion:polish?'no-preference':'reduce'});
 page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(60000);
 const errors=[],requests=[],seen=new Set(),receipts=new Map(),latencies=[];let own=0,opponent=opponentFirst?1:0,revision=1,segment=1,active=null,finalSeen=false,finaleSeen=false,loseReply=true;
 const attempts=[],future=new Date(Date.now()+86400000).toISOString(),rules={version:'357-drop/7',rounds:3,durationMs:120000,allFilledMs:4000};
 const round=()=>Math.min(3,Math.min(own,opponent)+1),terminal=()=>own===3&&opponent===3,playable=()=>own<3&&own<round();
 const resultBoard=(n,at)=>({...initial(n,at),phase:'stage_complete',score:n*1000,banked:n*1000,current:null,laneResults:[{vector:[1,15,7],selected:[0,1,2],natural:true,points:627,bonus:125,score:752,category:'Pair',completedAt:at},null,null],result:{reason:'timeout',base:1000,allBonus:0,timeBonus:0,score:n*1000,roundScore:1000,scoreBefore:(n-1)*1000,completedAt:at,remainingMs:0},deadline:at+5000});
 const initial=(n,at)=>({roundId:'child:me:'+n,round:n,rounds:3,ruleset:'357-drop/7',allFilledMs:4000,score:(n-1)*1000,banked:(n-1)*1000,phase:'playing',lanes:[[12,25,null],[null,null,null,null,null],[null,null,null,null,null,null,null]],laneResults:[null,null,null],carryChoices:[null,null],current:5,stockLeft:49,passesLeft:3,placements:2,startedAt:at,deadline:at+120000,result:null,completion:null});
 const events=()=>Array.from({length:Math.min(own,opponent)},(_,i)=>({id:'other-'+(i+1),kind:'attempt',actor:'other',actorName:'Opponent',round:i+1,score:1000,at:new Date().toISOString(),receipt:{game:'357-drop',rules},board:polish?polish.completed(initial(i+1,1000),1000):resultBoard(i+1,1000),seen:seen.has('other-'+(i+1))}));
 const snapshot=()=>({id:'child',matchId:'match',game:'357-drop',flowVersion:'delayed/sealed/1',config:rules,revision,segment,actor:playable()?'me':'other',round:round(),board:active,totals:{me:own*1000,other:seen.size*1000},pendingResults:{other:Math.max(0,opponent-seen.size)},terminal:terminal(),held:false,expiresAt:future,serverAt:Date.now(),ownResults:attempts,winner:null,result:terminal()?{reason:'draw',winner:null,delta:0}:null});
 const home=()=>({id:'match',status:terminal()?'settled':'active',policyVersion:'delayed/sealed/1',revision,realMoney:false,offerHash:'fixture',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'Opponent'}],createdAt:new Date().toISOString(),acceptedAt:new Date().toISOString(),invitationExpiresAt:future,held:false,net:0,completed:terminal()?1:0,exposure:3,unsettled:terminal()?0:3,receipt:terminal()?{match_id:'match'}:null,reviewsComplete:finalSeen,finaleViewed:finaleSeen,serverAt:Date.now(),lineup:[{id:'child',ordinal:1,game:'357-drop',stake:3,config:rules,starter:'me',actor:playable()?'me':'other',segment,revision,terminal:terminal(),flowVersion:'delayed/sealed/1',round:round(),regularRounds:3,regularComplete:terminal(),playable:playable(),completedRounds:{me:own,other:opponent},expiresAt:future,playableDeadline:future,scores:{me:own*1000,other:seen.size*1000},pendingResults:{other:Math.max(0,opponent-seen.size)},reviewCount:events().filter(e=>!e.seen).length+Number(terminal()&&!finalSeen),viewed:finalSeen,result:finalSeen?{winner:null,delta:0}:null},...(count===2?[{id:'sibling',ordinal:2,game:'take-two',stake:1,config:{},flowVersion:'delayed/sealed/1',round:1,terminal:false,viewed:true,playable:false,completedRounds:{me:0,other:0},scores:{me:0,other:0},expiresAt:future,reviewCount:0}]:[])]});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
  if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:transport});
  if(url.pathname!=='/fixture-review-api')return route.continue();
  const body=route.request().postDataJSON();requests.push(body);let value;
  if(body.name==='delayed_home'||body.name==='delayed_history_detail')value=home();
  else if(body.name==='delayed_lobby')value={serverAt:Date.now(),matches:[home()],badge:{basis:'actionable-matches/1',count:finaleSeen?0:1,version:revision}};
  else if(body.name==='delayed_reviews')value={orderedReviews:true,events:[...events(),...(terminal()?[{id:'final',kind:'child',round:0,seen:finalSeen,receipt:{game:'357-drop',winner:null,reason:'draw'}}]:[])],terminal:terminal(),actor:playable()?'me':'other',segment,revision,started:!!active,expiresAt:future,held:false,serverAt:Date.now()};
  else if(body.name==='delayed_review_begin'){assert(events().some(e=>e.id===body.args.p_event));value={elapsed:0,seen:seen.has(body.args.p_event)};}
  else if(body.name==='delayed_review_ack'){if(body.args.p_event==='final'){assert.equal(seen.size,3);finalSeen=true;}else seen.add(body.args.p_event);value=null;}
  else if(body.name==='delayed_finale_ack'){finaleSeen=true;value=null;}
  else if(body.op==='state')value=snapshot();
  else if(body.op==='action'){
   if(receipts.has(body.requestId))value=snapshot();
   else if(body.intent.type==='start'){active=initial(round(),Date.now());if(polish)active=polish.carryStart(active);revision++;value=snapshot();receipts.set(body.requestId,true);}
   else if(polish&&body.intent.type==='carry'){
    assert(active);const first=body.intent.items[0]===0;
    if(first){assert.deepEqual(body.intent.items,[0,2]);assert.equal(active.carryChoices[0],null);active=polish.acceptFirst(active);}
    else {assert.deepEqual(body.intent.items,[1,1,4]);const at=Date.now(),saved=polish.completed(active,at);
     own=1;attempts.push({round:1,score:1000,at,result:saved.result,board:saved});active=null;segment++;}
    revision++;receipts.set(body.requestId,true);value=snapshot();
    if(first&&loseReply){loseReply=false;return route.fulfill({status:503,json:{error:'Lost accepted carry reply'}});}
   }
   else if(body.intent.type==='place'){
    const n=round();assert(active);own=n;attempts.push({round:n,score:1000,at:Date.now()-15000,result:resultBoard(n,Date.now()-15000).result,board:resultBoard(n,Date.now()-15000)});active=null;revision++;segment++;
    value=snapshot();receipts.set(body.requestId,true);
    if(loseReply){loseReply=false;return route.fulfill({status:503,json:{error:'Simulated lost committed response'}});}
   }else throw Error('Unexpected intent '+JSON.stringify(body));
  }else value=[];
  return route.fulfill({json:value});
 });
 const lobbyPath=count===1?'/delayed':'/delayed/match';
 const openCard=async()=>{if(new URL(page.url()).pathname==='/delayed')await page.locator('.delayed-card-link').first().click();};
 await page.goto('http://127.0.0.1:15449/delayed/match');
 if(polish){
  try{evidence.push(await polish.exercise(page,requests));assert.deepEqual(errors,[]);}
  catch(error){console.error({url:page.url(),errors,screen:(await page.locator('body').innerText()).slice(0,900),inputs:await page.evaluate(()=>window.carryEvents?.slice(-12)),recent:requests.slice(-4)});throw error;}
  await page.close();continue;
 }
 for(let n=1;n<=3;n++){
  await openCard();await expect(page.getByRole('link',{name:'View Results',exact:true})).toHaveCount(0);
  try{await page.getByRole('link',{name:'Play Round '+n,exact:true}).click();}
  catch(error){console.log({opponentFirst,count,n,url:page.url(),errors,body:await page.locator('body').innerText(),last:requests.slice(-8)});throw error;}
  await expect(page.getByRole('button',{name:'Place in 3 lane slot 3'})).toBeVisible();
  const header=page.locator('.compact-gameplay-header');
  await expect(header.getByRole('meter',{name:'Round time remaining'})).toHaveCount(1);
  await expect(header.locator('.compact-gameplay-peer strong')).toHaveText(n===1?'—':((n-1)*1000).toLocaleString());
  await expect(header.getByText('Result Sealed',{exact:true})).toHaveCount(opponentFirst?1:0);
  assert(!requests.some(r=>r.name==='delayed_review_begin'&&r.args.p_event==='other-'+n));
  assert.equal(await page.getByRole('button',{name:/abandon/i}).count(),0);
  if(n===1){
   for(const size of [{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1180,height:820}]){
    await page.setViewportSize(size);const box=await page.locator('.drop357-board').boundingBox();assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=size.width+1&&box.y+box.height<=size.height+1);
    const hit=await page.getByRole('button',{name:'Place in 3 lane slot 3'}).evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});assert(hit);
    await page.screenshot({path:resolve(out,`board-${opponentFirst}-${count}-${size.width}.png`)});
   }
   await page.setViewportSize(count===1?{width:390,height:844}:{width:820,height:1180});
  }
  if(n===1){const starts=requests.filter(r=>r.intent?.type==='start').length;await page.reload();await expect(page.getByRole('button',{name:'Place in 3 lane slot 3'})).toBeVisible();assert.equal(requests.filter(r=>r.intent?.type==='start').length,starts);}
  const at=Date.now();await page.getByRole('button',{name:'Place in 3 lane slot 3'}).click();
  if(n===1){await expect(page.getByRole('button',{name:'Reconnect',exact:true})).toBeVisible();await page.getByRole('button',{name:'Reconnect',exact:true}).click();}
  await expect.poll(()=>own).toBe(n);latencies.push(Date.now()-at);
  if(!opponentFirst){await expect.poll(()=>new URL(page.url()).pathname).toBe(lobbyPath);assert(!seen.has('other-'+n));opponent=n;revision++;segment++;await page.reload();await openCard();
   await page.getByRole('link',{name:n===3?'View Results':'Play Round '+(n+1),exact:true}).click();
  }
  try{await expect.poll(()=>seen.has('other-'+n),{timeout:25000}).toBe(true);}catch(e){console.log({opponentFirst,count,n,url:page.url(),errors,body:await page.locator('body').innerText(),last:requests.slice(-8)});await page.screenshot({path:resolve(out,'failure.png')});throw e;}
  if(n<3){
   if(opponentFirst){await expect(page.getByRole('link',{name:'Play Round '+(n+1),exact:true})).toBeVisible();await page.getByRole('button',{name:'Back to Lobby',exact:true}).click();await expect.poll(()=>new URL(page.url()).pathname).toBe(lobbyPath);opponent=n+1;revision++;await page.reload();}
   else {
    const placement=page.getByRole('button',{name:'Place in 3 lane slot 3'});
    const turn=page.getByText('Your Turn: Round '+(n+1),{exact:true});
    await expect(placement.or(turn).first()).toBeVisible({timeout:15000});
    if(await turn.isVisible())await page.getByRole('button',{name:'OK',exact:true}).click();
    await expect(placement).toBeVisible();
    await page.goto('http://127.0.0.1:15449'+lobbyPath);
   }
  }
 }
 await expect(page.getByText('Game Complete',{exact:true})).toBeVisible();
 assert.equal(attempts.length,3);assert.equal(seen.size,3);assert.deepEqual(errors,[]);
 evidence.push({opponentFirst,gameCount:count,threeRounds:true,views:4,concealment:true,orderedPlayback:true,lostResponseRecovery:true,errors,latencies});await page.close();
}
writeFileSync(resolve(out,polish?'carry-scores.json':'browser.json'),JSON.stringify({runtime:'Windows Edge touch emulation; not physical iOS',evidence},null,2));console.log(polish?'PASS mobile carry and own-score route': 'PASS four complete three-round route scenarios, both finishing orders, both lobbies, lost response, 16 responsive layouts');
}finally{await browser.close();await server.close();}
