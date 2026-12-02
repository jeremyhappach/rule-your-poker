// Actual client routes against isolated HTTP fixtures. Hosted authority is
// qualified separately by round-flow-proof.mjs and rollback-contained SQL.
import {chromium,expect} from '@playwright/test';
import {createReviewServer} from './review-server.mjs';
import {initialSibling,completedSibling} from './sibling-completion-fixtures.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/round-flow');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15442,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const evidence=[];
const scenarios=[...['run21','tri-towers'].flatMap(game=>[false,true].map(opponentFirst=>({game,opponentFirst,bonus:'neither'}))),...['play','skip','opponent','both'].map(bonus=>({game:'tri-towers',opponentFirst:true,bonus}))];
try{for(const {game,opponentFirst,bonus} of scenarios){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const requests=[],errors=[],seen=new Set();let phase='ready2',round=2,finalSeen=false,loseAck=false,bonusOpen=false;
 const ownBonus=['play','skip'].includes(bonus),competitiveBonus=bonus==='both',regularRounds=game==='run21'?3:2;
 const future=new Date(Date.now()+3600000).toISOString();
 const rules={...JSON.parse(readFileSync('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',roundIntroMs:2500,clearCelebrationMs:3000};
 function initial(at){if(game==='run21')return {...initialSibling(game,at),round};
  return {id:'child',matchId:'match',game,config:rules,revision:47,segment:1,actor:'me',round,board:{rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i),removed:Array.from({length:27},(_,i)=>i),waste:0,stockRemaining:6,run:7,highRun:9,score:39200,deadline:at+120000},totals:{me:0,other:0},terminal:false,held:false,expiresAt:future,serverAt:at,ownResults:[],winner:null,result:null};
 }
 function complete(value,at){if(game==='run21')return {...completedSibling(value,at).ownResults[0],round};
  const result={score:45780,scoreBefore:0,stageScore:45780,timeBonus:580,stockBonus:6000,reason:'cleared',completedAt:at};
  return {round,score:45780,at,result,board:{...value.board,phase:'stage_complete',removed:Array.from({length:28},(_,i)=>i),score:45780,deadline:at+8000,result}};
 }
 let snapshot={...initial(Date.now()),flowVersion:'delayed/sealed/1',board:null};
 const saved=complete(initial(Date.now()),Date.now());
 const events=[1,2].map(n=>({id:'opponent-'+n,kind:'attempt',actor:'other',actorName:'mcru81',round:n,score:saved.score,at:new Date().toISOString(),receipt:{game,rules:snapshot.config},board:saved.board,seen:false}));
 const terminal=()=>phase==='final'||ownBonus&&bonusOpen;
 const playable=()=>phase!=='waiting'&&phase!=='final';
 const eligible=()=>events.filter(e=>phase==='final'||e.round<round);
 function paired(){
  if(game==='run21'){phase='ready3';round=3;}
  else {phase=ownBonus||competitiveBonus?'bonus':'final';bonusOpen=ownBonus;round=3;}
  snapshot={...snapshot,round,terminal:terminal(),actor:playable()?'me':'other',bonusAvailable:bonusOpen,optionalBonus:bonusOpen?{actor:'me',choice:'pending'}:undefined};
 }
 function home(){return {id:'match',status:terminal()?'settled':'active',revision:snapshot.revision,policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],realMoney:false,held:false,net:0,completed:terminal()?1:0,exposure:5,acceptedAt:new Date().toISOString(),invitationExpiresAt:future,serverAt:Date.now(),receipt:terminal()?{}:null,reviewsComplete:finalSeen,lineup:[{id:'child',ordinal:1,game,stake:5,flowVersion:'delayed/sealed/1',round,regularRounds,regularComplete:round>regularRounds,terminal:terminal(),bonusAvailable:bonusOpen,viewed:finalSeen,playable:playable(),actor:playable()?'me':null,completedRounds:{me:Math.max(1,...snapshot.ownResults.map(r=>r.round)),other:opponentFirst||round>2?2:1},expiresAt:future,playableDeadline:future,reviewCount:eligible().filter(e=>!seen.has(e.id)).length+Number(terminal()&&!finalSeen),scores:{me:snapshot.totals.me,other:seen.size*saved.score},pendingResults:{other:eligible().some(e=>!seen.has(e.id))?1:0},result:finalSeen?{winner:'me',delta:5}:null,config:snapshot.config}]};}
 page.on('pageerror',e=>errors.push(e.message));
 // Preserve every appearance, including a title that leaves and returns. A set
 // of labels hid the production regression where the turn preceded its review.
 await page.addInitScript(()=>{window.flowTransitions=[];const last={};new MutationObserver(()=>{
  const current={title:document.querySelector('.async-winner-overlay strong')?.textContent??null,
   gameplay:[...document.querySelectorAll('[data-tri-card="27"],button')].some(el=>!el.closest('.async-result-review')&&(el.matches('[data-tri-card]')||el.textContent?.includes('Take Win'))),
   lobby:!!document.querySelector('[aria-label="Match games"]'),
   play3:[...document.querySelectorAll('a,button')].some(el=>/^Play Round 3$/.test(el.textContent??''))};
  for(const [kind,value] of Object.entries(current)){if(value&&value!==last[kind])window.flowTransitions.push({kind,value,at:performance.now()});last[kind]=value;}
 }).observe(document,{childList:true,subtree:true,characterData:true});});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
  if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:
   "async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error);return v;}\n"+
   "export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;\n"+
   "export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'Hap'}})})})}),channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};"});
  if(url.pathname!=='/fixture-review-api')return route.continue();
  const body=route.request().postDataJSON();requests.push(body);let value;
  // Exercise route/home/review/state loading independently, as on a phone.
  if(['delayed_home','delayed_reviews'].includes(body.name)||body.op==='state'||body.intent?.type==='start')await new Promise(resolve=>setTimeout(resolve,150));
  if(body.name==='delayed_home'||body.name==='delayed_history_detail')value=home();
  else if(body.name==='delayed_reviews')value={orderedReviews:true,events:[...eligible().map(e=>({...e,seen:seen.has(e.id)})),...(terminal()?[{id:'final',kind:'child',round:0,seen:finalSeen,receipt:{game,winner:bonus==='opponent'?'other':'me',reason:'normal'}}]:[])],terminal:terminal(),bonusAvailable:bonusOpen,actor:playable()?'me':'other',segment:snapshot.segment,revision:snapshot.revision,started:!!snapshot.board,expiresAt:future,held:false,serverAt:Date.now()};
  else if(body.name==='delayed_review_begin'){assert(eligible().some(e=>e.id===body.args.p_event));value={elapsed:0,seen:seen.has(body.args.p_event)};}
  else if(body.name==='delayed_review_ack'){
   await page.evaluate(event=>window.flowTransitions.push({kind:'ack',value:event,at:performance.now()}),body.args.p_event);
   if(body.args.p_event==='final'){assert.equal(seen.size,events.length);assert(!bonusOpen);finalSeen=true;}else seen.add(body.args.p_event);
   if(loseAck){loseAck=false;return route.fulfill({status:503,json:{error:'Simulated lost ACK reply'}});}value=null;
  }else if(body.name==='delayed_finale_ack')value=null;
  else if(body.op==='state')value={...snapshot,serverAt:Date.now()};
  else if(body.op==='action'){
   if(body.intent.type==='start'){
    await page.evaluate(value=>window.flowTransitions.push({kind:'start',value,at:performance.now()}),round);
    assert(seen.has('opponent-'+(round-1)),'earlier result precedes the next round');
    phase='playing'+round;snapshot={...initial(Date.now()),flowVersion:'delayed/sealed/1',revision:snapshot.revision+1,segment:snapshot.segment,ownResults:snapshot.ownResults,terminal:terminal(),bonusAvailable:bonusOpen,optionalBonus:snapshot.optionalBonus};
   }else if(body.intent.type==='bonus_skip'){
    assert(seen.has('opponent-2'));bonusOpen=false;phase='final';snapshot={...snapshot,terminal:true,bonusAvailable:false,actor:'other',segment:snapshot.segment+1,revision:snapshot.revision+1,optionalBonus:{actor:'me',choice:'skip'}};
   }else if(body.intent.type==='bonus_play'){
    assert(seen.has('opponent-2'));snapshot={...snapshot,revision:snapshot.revision+1,optionalBonus:{actor:'me',choice:'play'}};
   }else{
    assert.deepEqual(body.intent,game==='run21'?{type:'collect'}:{type:'remove',index:27});const attempt=complete(snapshot,Date.now());
    snapshot={...snapshot,board:null,segment:snapshot.segment+1,revision:snapshot.revision+1,totals:{me:attempt.score,other:seen.size*saved.score},ownResults:[...snapshot.ownResults,attempt],serverAt:Date.now()};
    if(round===2){if(opponentFirst)paired();else {phase='waiting';snapshot={...snapshot,actor:'other'};}}
    else {phase='final';bonusOpen=false;if(!ownBonus)events.push({...events[0],id:'opponent-3',round:3});round=4;snapshot={...snapshot,round,terminal:true,bonusAvailable:false,actor:'other'};}
   }value=snapshot;
  }else if(body.name==='notification_preferences')value={};else if(body.name==='notification_list')value=[];else if(body.name==='async_push_preference')value=false;
  else throw Error('Unexpected fixture request '+JSON.stringify(body));
  return route.fulfill({json:value});
 });
 const submit=()=>game==='run21'?page.getByRole('button',{name:/Take Win/}).click():page.locator('[data-tri-card="27"]').click();
 await page.goto('http://127.0.0.1:15442/delayed/match');
 await expect(page.getByRole('link',{name:'View Results',exact:true})).toHaveCount(0);
 await page.getByRole('link',{name:'Play Round 2'}).click();
 await expect(page.getByText("Showing mcru81's Round 1 results",{exact:true})).toBeVisible();
 assert(!(await page.evaluate(()=>window.flowTransitions)).some(e=>e.kind==='gameplay'||e.value==='Your Turn: Round 2'),'Round 1 review must precede both the Round 2 intro and gameplay');
 await expect.poll(async()=>page.evaluate(()=>window.flowTransitions.some(e=>e.kind==='gameplay')),{timeout:15000}).toBe(true);
 const entry=await page.evaluate(()=>window.flowTransitions);
 assert.equal(entry.filter(e=>e.value==='Your Turn: Round 2').length,1,'Round 2 intro appears once');
 assert(entry.findIndex(e=>e.kind==='ack'&&e.value==='opponent-1')<entry.findIndex(e=>e.value==='Your Turn: Round 2'),'review ACK precedes intro');
 assert(entry.findIndex(e=>e.value==='Your Turn: Round 2')<entry.findIndex(e=>e.kind==='gameplay'),'intro precedes playable board');
 await submit();
 if(opponentFirst){
  await expect(page.getByRole('button',{name:'View Opponent’s Round 2',exact:true})).toBeVisible({timeout:15000});
  await expect(page.getByRole('link',{name:'Back to Match Lobby',exact:true})).toBeVisible();
  await page.waitForTimeout(1500);
 }else{
  await expect(page.getByRole('list',{name:'Match games'})).toBeVisible({timeout:15000});
  await expect(page.getByText('Waiting for opponent.',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:/^(Play Round|View Results)/})).toHaveCount(0);
 }
 assert.deepEqual([...seen],['opponent-1']);assert(!requests.some(r=>r.name==='delayed_review_begin'&&r.args.p_event==='opponent-2'));
 for(const width of [320,390,430,1024]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:resolve(out,game+'-'+opponentFirst+'-'+bonus+'-post-round.png'),fullPage:true});
 if(!opponentFirst){paired();await page.reload();}
 if(game==='run21'){
  if(opponentFirst){
   await page.getByRole('button',{name:'View Opponent’s Round 2',exact:true}).click();
   await expect(page.getByText("Showing mcru81's Round 2 results",{exact:true})).toBeVisible();
   await expect(page.getByRole('link',{name:'Play Round 3',exact:true})).toBeVisible({timeout:15000});
   await expect(page.getByRole('link',{name:'Back to Async Lobby',exact:true})).toBeVisible();
   assert(!(await page.evaluate(()=>window.flowTransitions)).some(e=>e.value==='Your Turn: Round 3'));
  }
  await page.getByRole('link',{name:'Play Round 3',exact:true}).click();
  if(!opponentFirst)await expect(page.getByText("Showing mcru81's Round 2 results",{exact:true})).toBeVisible();
  await submit();await expect(page.getByRole('button',{name:'View Opponent’s Round 3',exact:true})).toBeVisible({timeout:15000});
 }else if(opponentFirst&&bonus==='neither'){
  await page.getByRole('link',{name:'Back to Match Lobby',exact:true}).click();
  await expect(page.getByRole('list',{name:'Match games'})).toBeVisible();assert(!seen.has('opponent-2'));
 }
 const useLobby=game==='tri-towers'&&(!opponentFirst||bonus==='neither');
 if(useLobby){
  await expect(page.getByRole('link',{name:'Start Round 3',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'View Results',exact:true})).toHaveCount(0);
 }
 const finalRound=game==='run21'?3:2;
 const continuationStart=await page.evaluate(()=>window.flowTransitions.length);
 loseAck=opponentFirst;
 if(useLobby)await page.getByRole('link',{name:'Start Round 3',exact:true}).click();
 else await page.getByRole('button',{name:'View Opponent’s Round '+finalRound,exact:true}).click();
 await expect(page.getByText("Showing mcru81's Round "+finalRound+' results',{exact:true})).toBeVisible();
 if(opponentFirst){await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible({timeout:25000});await page.getByRole('button',{name:'Retry',exact:true}).click();}
 if(ownBonus){
  await expect(page.getByRole('button',{name:'Play Bonus',exact:true})).toBeVisible({timeout:15000});assert(seen.has('opponent-2'));assert(!finalSeen);
  assert(!(await page.evaluate(start=>window.flowTransitions.slice(start),continuationStart)).some(e=>e.kind==='gameplay'||e.value==='Your Turn: Round 3'),'sole qualifier receives the choice before a bonus intro or board');
  await page.getByRole('button',{name:bonus==='play'?'Play Bonus':'Skip Bonus',exact:true}).click();if(bonus==='play')await submit();
 }else if(competitiveBonus){
  await expect(page.getByText('Your Turn: Round 3',{exact:true})).toBeVisible({timeout:15000});
  await expect(page.getByText('Bonus Round',{exact:true})).toBeVisible();
  await expect(page.locator('[data-tri-towers]')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Play Bonus',exact:true})).toHaveCount(0);
  await submit();assert(!requests.some(r=>r.intent?.type?.startsWith('bonus_')));
  await expect(page.getByRole('button',{name:'View Opponent’s Round 3',exact:true})).toBeVisible({timeout:15000});
  assert(!seen.has('opponent-3'));await page.getByRole('button',{name:'View Opponent’s Round 3',exact:true}).click();
 }
 await expect(page.getByText('Game Complete',{exact:true})).toBeVisible({timeout:25000});assert(!finalSeen);
 const continuation=await page.evaluate(start=>window.flowTransitions.slice(start),continuationStart);
 if(competitiveBonus){
  const titles=continuation.filter(e=>e.value==='Your Turn: Round 3'),start=continuation.find(e=>e.kind==='start'&&e.value===3);
  assert.equal(titles.length,1,'one bonus introduction');assert(start&&start.at-titles[0].at>=rules.roundIntroMs-100,'readable bonus introduction finishes before Start');
  assert(continuation.findIndex(e=>e.kind==='ack'&&e.value==='opponent-2')<continuation.indexOf(titles[0]),'Round 2 review precedes bonus introduction');
 }
 assert(!continuation.some(e=>e.kind==='lobby'||e.kind==='play3'),'review continues directly without a lobby detour or second Round 3 action');
 if(bonus==='opponent')assert(!requests.some(r=>r.name==='delayed_review_begin'&&r.args.p_event==='opponent-3'));
 await expect(page.getByRole('button',{name:'OK',exact:true})).toHaveCount(0);await expect(page.locator('.async-finale')).toBeVisible({timeout:15000});await expect(page.getByRole('link',{name:'Back to Lobby',exact:true})).toBeVisible({timeout:15000});
 await page.goto('http://127.0.0.1:15442/delayed/match');await expect(page.getByRole('link',{name:'View Results',exact:true})).toHaveCount(0);
 assert.equal(seen.size,events.length);assert.deepEqual(errors,[]);evidence.push({game,opponentFirst,bonus,passed:true,entry,continuation,requests,errors});console.log('PASS',game,opponentFirst,bonus);await page.close();
 }writeFileSync(resolve(out,'browser.json'),JSON.stringify({passed:true,scope:'Actual client routes with synthetic HTTP authority; not hosted gameplay.',cases:evidence},null,2));
}finally{await browser.close();await server.close();}
