import {chromium,expect} from '@playwright/test';
import {createReviewServer} from '../async-combined/review-server.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/competitive-replay');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15459,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),evidence=[];
const transport="async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error);return v;}export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g==='357-drop'?'357 Drop':'Chucky Showdown';export const signed=String;export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null,error:null})};return q;},channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};";
const chuckyOnly=process.argv.includes('--chucky-only');
try{for(const [game,bonus] of chuckyOnly?[['chucky-showdown',false]]:[['357-drop',false],['357-drop',true],['chucky-showdown',false]]){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
 await page.addInitScript(()=>{window.scoreSamples=[];new MutationObserver(()=>{const active=document.querySelector('.async-score-comparison [data-active=true] strong'),mine=document.querySelector('.async-score-comparison [data-active=false] strong');if(active&&mine)window.scoreSamples.push([Number(active.textContent.replaceAll(',','')),Number(mine.textContent.replaceAll(',',''))]);}).observe(document,{subtree:true,childList:true,characterData:true});});
 const errors=[],calls=[],seen=new Set();let round=2,finalSeen=false,finaleSeen=false,releaseAck;
 const award=game==='357-drop'?840+(bonus?547:0):1234,after=()=>1000*(round-1)+award,own=()=>game==='chucky-showdown'?after()-100:bonus?after():after()+100;
 const future=new Date(Date.now()+86400000).toISOString(),rules={version:game==='357-drop'?'357-drop/7':'chucky-showdown/1',rounds:3};
 const board=()=>game==='357-drop'?{ruleset:'357-drop/7',roundId:'saved',round,rounds:3,banked:999999,score:999999,phase:'stage_complete',lanes:[[12,25,5],[1,2,3,4,5],[1,2,3,4,5,6,7]],laneResults:[120,240,480].map(score=>({score,points:score,bonus:0,vector:[1,2,3],selected:[0,1,2],natural:false,category:'Pair',completedAt:100})),carryChoices:[[0],[0,1]],current:null,passesLeft:1,placements:12,stockLeft:38,startedAt:0,deadline:10000,allFilledMs:4000,result:{reason:bonus?'filled':'timeout',score:999999,scoreBefore:999000,roundScore:award,base:840+(bonus?500:0),allBonus:bonus?500:0,timeBonus:bonus?47:0,completedAt:100,remainingMs:10000}}:{round,roundId:'saved',phase:'round_over',since:100,due:2450,cracks:2,uses:[2,1,0,2,1,0,2],score:999999,result:{score:award,completedAt:100},config:{}};
 const winner=()=>own()===after()?null:own()>after()?'me':'other';
 const event=()=>({id:'current'+round,kind:'attempt',actor:'other',actorName:'Opponent',round,score:award,at:new Date().toISOString(),receipt:{game,rules},board:board(),seen:seen.has(round)});
 const home=()=>({id:'match',policyVersion:'delayed/sealed/1',status:round===3?'settled':'active',revision:round,offerHash:'fixture',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'Opponent'}],createdAt:new Date().toISOString(),acceptedAt:new Date().toISOString(),invitationExpiresAt:future,realMoney:false,net:own()===after()?0:own()>after()?5:-5,reviewsComplete:finalSeen,finaleViewed:finaleSeen,receipt:round===3?{match_id:'match'}:null,completed:round===3?1:0,unsettled:round===3?0:5,exposure:5,serverAt:Date.now(),lineup:[{id:'child',ordinal:1,game,stake:5,config:rules,terminal:round===3,regularComplete:round===3,regularRounds:3,round:Math.min(round+1,3),playable:round<3,flowVersion:'delayed/sealed/1',actor:'me',completedRounds:{me:round,other:round},scores:{me:own(),other:seen.has(round)?after():1000*(round-1)},pendingResults:{other:seen.has(round)?0:1},reviewCount:seen.has(round)?0:1,expiresAt:future,result:round===3&&finalSeen?{winner:winner(),delta:5}:null}]});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
  if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:transport+'export const definitiveDelayedRejection=()=>false;'});
  if(url.pathname!=='/fixture-review-api')return route.continue();const b=route.request().postDataJSON();calls.push(b);let value;
  if(b.name==='delayed_home'||b.name==='delayed_history_detail')value=home();
  else if(b.name==='delayed_reviews')value={orderedReviews:true,events:[...Array.from({length:round-1},(_,i)=>({...event(),id:'prior'+i,round:i+1,score:1000,board:null,seen:true})),event(),...(round===3?[{id:'final',kind:'child',seen:finalSeen,receipt:{game,winner:winner()}}]:[])],terminal:round===3,actor:'me',revision:round,segment:round*2,expiresAt:future,serverAt:Date.now()};
  else if(b.name==='delayed_review_begin')value={elapsed:0,seen:false};
  else if(b.name==='delayed_review_ack'){if(round===2)await new Promise(resolve=>{releaseAck=resolve;});if(b.args.p_event==='final')finalSeen=true;else seen.add(round);value=null;}
  else if(b.name==='delayed_finale_ack'){finaleSeen=true;value=null;}
  else if(b.name==='delayed_lobby')value={matches:[home()],badge:{basis:'actionable-matches/1',count:1,version:1}};
  else value=[];
  return route.fulfill({json:value});
 });
 await page.goto('http://127.0.0.1:15459/review?mode=child&postRound=2');
 const active=page.locator('.async-score-comparison [data-active=true] strong'),mine=page.locator('.async-score-comparison [data-active=false] strong');
 await expect(active).toBeVisible();await expect(mine).toHaveText(own().toLocaleString());
 if(game==='357-drop')await expect(page.locator('[data-lane][data-revealed=false]')).toHaveCount(2);
 await expect.poll(async()=>Number((await active.innerText()).replaceAll(',',''))).toBeGreaterThan(1000);await expect(mine).toHaveText(own().toLocaleString());
 if(bonus){await expect(page.getByText('All filled',{exact:true})).toBeVisible();await expect(page.locator('.drop357-replay-flight')).toBeVisible();await page.screenshot({path:resolve(out,'completion-flight.png')});}
 await expect(active).toHaveText(after().toLocaleString(),{timeout:15000});await expect.poll(()=>typeof releaseAck,{timeout:10000}).toBe('function');
 const samples=await page.evaluate(()=>window.scoreSamples);assert(samples.some(([value])=>value===1000));assert(samples.some(([value])=>value>1000&&value<after()));assert(samples.every(([,value])=>value===own()));
 for(const size of [{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1180,height:820}]){
  await page.setViewportSize(size);const box=await page.locator('.async-score-comparison').boundingBox();assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=size.width+1&&box.y+box.height<=size.height+1);
  if(game==='chucky-showdown')assert(await page.locator('.chucky-round-result').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'Round details must fit without clipping');
  const cells=await page.locator('.async-score-comparison .tri-score-pill').evaluateAll(elements=>elements.map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,width:r.width,opacity:Number(s.opacity),parentOpacity:Number(getComputedStyle(e.closest('.tri-score-cell')).opacity),filter:s.filter};}));assert.equal(cells.length,2);assert(cells[0].x+cells[0].width<=cells[1].x+1);assert(cells[0].opacity<cells[1].opacity);assert.equal(cells[0].parentOpacity,1);assert.equal(cells[1].opacity,1);
  await page.screenshot({path:resolve(out,`${game}-${bonus}-${size.width}.png`)});
 }
 assert(!seen.has(2));releaseAck();await expect(page.getByRole('link',{name:'Play Round 3',exact:true})).toBeVisible();assert(seen.has(2));
 round=3;await page.goto('http://127.0.0.1:15459/review?mode=child&postRound=3');await expect(active).toBeVisible();await expect(active).toHaveText(after().toLocaleString(),{timeout:15000});
 await expect(page.getByText('Game Complete',{exact:true})).toBeVisible({timeout:10000});await expect(page.getByLabel('Final scores')).toHaveCount(0);await expect(page.locator('.async-score-comparison')).toHaveCount(0);
 await expect(page.locator('.async-finale')).toBeVisible({timeout:12000});assert(finalSeen);assert(!calls.some(c=>c.op==='action'));
 await expect.poll(()=>finaleSeen,{timeout:12000}).toBe(true);assert.deepEqual(errors,[]);
 evidence.push({game,bonus,layouts:4,staticOwnScore:true,priorOpponentScore:true,incremental:true,consistentGameComplete:true,directMatchFinale:true,errors});console.log('PASS',game,'bonus='+bonus);await page.close();
}
writeFileSync(resolve(out,chuckyOnly?'browser-chucky-landscape.json':'browser.json'),JSON.stringify({environment:'Windows Edge touch emulation; native route components, isolated fixture API; acknowledgment response held only for responsive captures',evidence},null,2));console.log('PASS',evidence.length*4,'phone/tablet layouts, score playback and direct finales');
}finally{await browser.close();await server.close();}
