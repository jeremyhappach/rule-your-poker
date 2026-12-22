// Actual client routes against isolated HTTP fixtures. Hosted authority is
// qualified separately by round-flow-proof.mjs and rollback-contained SQL.
import {chromium,expect} from '@playwright/test';
import {createReviewServer} from './review-server.mjs';
import {initialSibling,completedSibling} from './sibling-completion-fixtures.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/required-bonus');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15442,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const evidence=[];
const scenarios=[
 ...[1,2].flatMap(gameCount=>[false,true].map(opponentFirst=>({game:'run21',opponentFirst,finalFirst:opponentFirst,bonus:'neither',gameCount}))),
 ...[false,true].flatMap(opponentFirst=>['neither','play','skip','opponent','both'].flatMap(bonus=>(bonus==='both'?[false,true]:[true]).map(finalFirst=>({game:'tri-towers',opponentFirst,finalFirst,bonus,gameCount:opponentFirst?1:2})))),
 ...['quintzee','boxdrop'].flatMap(game=>[1,2].flatMap(gameCount=>[false,true].map(defer=>({game,gameCount,defer,opponentFirst:true,finalFirst:false,bonus:'both'})))),
 ...[1,2].map(gameCount=>({game:'tri-towers',gameCount,defer:true,opponentFirst:true,finalFirst:true,bonus:'both'}))
];
const selected=process.argv[2]===undefined?scenarios:process.argv[2].split(',').map(i=>scenarios[Number(i)]);
try{for(const {game,opponentFirst,finalFirst,bonus,gameCount,defer=false} of selected){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(15000);
 page.setDefaultNavigationTimeout(60000);
 console.log('START',game,gameCount,bonus,opponentFirst,finalFirst,'defer='+defer);
 const requests=[],errors=[],seen=new Set();let phase='ready2',round=2,finalSeen=false,finaleSeen=false,loseAck=false,bonusOpen=false;
 const ownBonus=['play','skip'].includes(bonus),competitiveBonus=bonus==='both',regularRounds=game==='run21'?3:2;
 const future=new Date(Date.now()+3600000).toISOString();
 const rules={...JSON.parse(readFileSync('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',roundIntroMs:2500,clearCelebrationMs:3000};
 function initial(at){if(game!=='tri-towers'){
  const v=initialSibling(game,at);if(game==='quintzee'||game==='boxdrop'){
   const before=round===2?45000:90000;v.totals.me=before;v.board={...v.board,scoreBefore:before,score:before};
  }return {...v,round};
 }
  return {id:'child',matchId:'match',game,config:rules,revision:47,segment:1,actor:'me',round,board:{rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i),removed:Array.from({length:27},(_,i)=>i),waste:0,stockRemaining:6,run:7,highRun:9,score:39200,deadline:at+120000},totals:{me:0,other:0},terminal:false,held:false,expiresAt:future,serverAt:at,ownResults:[],winner:null,result:null};
 }
 function complete(value,at){if(game!=='tri-towers'){
  const attempt={...completedSibling(value,at).ownResults[0],round};
  if(game==='quintzee'||game==='boxdrop'){
   attempt.score=45000;attempt.result={...attempt.result,stageScore:45000,scoreBefore:round===2?45000:90000,score:round===2?90000:135000};
   attempt.board={...attempt.board,score:attempt.result.score,result:attempt.result};
  }return attempt;
 }
  const result={score:45780,scoreBefore:0,stageScore:45780,timeBonus:580,stockBonus:6000,reason:'cleared',completedAt:at};
  return {round,score:45780,at,result,board:{...value.board,phase:'stage_complete',removed:Array.from({length:28},(_,i)=>i),score:45780,deadline:at+8000,result}};
 }
 let snapshot={...initial(Date.now()),flowVersion:'delayed/sealed/1',board:null};
 const saved=complete(initial(Date.now()),Date.now());
 if(game==='quintzee'||game==='boxdrop')snapshot.ownResults=[{...saved,round:1}];
 const events=[1,2].map(n=>({id:'opponent-'+n,kind:'attempt',actor:'other',actorName:'mcru81',round:n,score:saved.score,at:new Date().toISOString(),receipt:{game,rules:snapshot.config},board:saved.board,seen:false}));
 const terminal=()=>phase==='final'||ownBonus&&bonusOpen;
 const playable=()=>!phase.startsWith('waiting')&&phase!=='final';
 let opponentCompleted=opponentFirst?2:1;
 const addFinal=()=>{if(!events.some(e=>e.round===3))events.push({...events[0],id:'opponent-3',round:3});opponentCompleted=3;};
 const finishFinal=()=>{addFinal();phase='final';bonusOpen=false;round=4;snapshot={...snapshot,round,terminal:true,bonusAvailable:false,actor:'other',revision:snapshot.revision+1};};
 const eligible=()=>events.filter(e=>phase==='final'||e.round<round);
 function paired(){
  opponentCompleted=2;if((game==='run21'||competitiveBonus)&&finalFirst)addFinal();
  if(game==='run21'){phase='ready3';round=3;}
  else {phase=ownBonus||competitiveBonus?'bonus':'final';bonusOpen=ownBonus;round=3;}
  snapshot={...snapshot,round,terminal:terminal(),actor:playable()?'me':'other',bonusAvailable:bonusOpen,optionalBonus:bonusOpen?{actor:'me',choice:'pending'}:undefined};
 }
 function home(){return {id:'match',status:terminal()&&gameCount===1?'settled':'active',revision:snapshot.revision,policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],realMoney:false,held:false,net:0,completed:terminal()?1:0,exposure:5,acceptedAt:new Date().toISOString(),invitationExpiresAt:future,serverAt:Date.now(),receipt:terminal()&&gameCount===1?{}:null,reviewsComplete:finalSeen&&gameCount===1,lineup:[{id:'child',ordinal:1,game,stake:5,flowVersion:'delayed/sealed/1',segment:round+10,round,regularRounds,regularComplete:round>regularRounds,terminal:terminal(),bonusAvailable:bonusOpen,viewed:finalSeen,playable:playable(),actor:playable()?'me':null,completedRounds:{me:Math.max(1,...snapshot.ownResults.map(r=>r.round)),other:opponentCompleted},expiresAt:future,playableDeadline:future,reviewCount:eligible().filter(e=>!seen.has(e.id)).length+Number(terminal()&&!finalSeen),scores:{me:snapshot.totals.me,other:events.filter(e=>seen.has(e.id)).reduce((sum,e)=>sum+e.score,0)},pendingResults:{other:eligible().some(e=>!seen.has(e.id))?1:0},result:finalSeen?{winner:'me',delta:5}:null,config:snapshot.config},...(gameCount===2?[{id:'sibling',ordinal:2,game:'take-two',stake:1,flowVersion:'delayed/sealed/1',round:1,terminal:false,viewed:true,playable:false,completedRounds:{me:0,other:0},scores:{me:0,other:0},expiresAt:future,reviewCount:0}]:[])]};}
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
 // Preserve every appearance, including a title that leaves and returns. A set
 // of labels hid the production regression where the turn preceded its review.
 await page.addInitScript(()=>{window.flowTransitions=[];const last={};new MutationObserver(()=>{
  const current={title:document.querySelector('.async-winner-overlay strong')?.textContent??null,
   gameplay:[...document.querySelectorAll('[data-tri-card="27"],button')].some(el=>!el.closest('.async-result-review')&&(el.matches('[data-tri-card]')||el.textContent?.includes('Take Win')||el.textContent==='Take Score'||el.getAttribute('aria-label')==='Any: unfilled'&&!el.disabled)),
   lobby:!!document.querySelector('[aria-label="Match games"]'),
   play3:[...document.querySelectorAll('a,button')].some(el=>/^Play Round 3$/.test(el.textContent??''))};
  for(const [kind,value] of Object.entries(current)){if(value&&value!==last[kind])window.flowTransitions.push({kind,value,at:performance.now()});last[kind]=value;}
 }).observe(document,{childList:true,subtree:true,characterData:true});});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();
  if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:
   "async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error);return v;}\n"+
   "export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;\n"+
   "export const definitiveDelayedRejection=()=>false;export async function realChessTimer(){throw Error('Unexpected Chess settings request');}\n"+
   "export const supabase={rpc:async(name,args)=>({data:await send({name,args}),error:null}),from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null,error:null})};return q;},channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};"});
  if(url.pathname!=='/fixture-review-api')return route.continue();
  const body=route.request().postDataJSON();requests.push(body);let value;
  // Exercise route/home/review/state loading independently, as on a phone.
  if(['delayed_home','delayed_reviews'].includes(body.name)||body.op==='state'||body.intent?.type==='start')await new Promise(resolve=>setTimeout(resolve,150));
  if(body.name==='delayed_home'||body.name==='delayed_history_detail')value={...home(),runbackEligible:finaleSeen};
  else if(body.name==='delayed_lobby')value={serverAt:Date.now(),matches:[home()],badge:{basis:'actionable-matches/1',count:1,version:snapshot.revision}};
  else if(body.name==='delayed_reviews')value={orderedReviews:true,events:[...eligible().map(e=>({...e,seen:seen.has(e.id)})),...(terminal()?[{id:'final',kind:'child',round:0,seen:finalSeen,receipt:{game,winner:bonus==='opponent'?'other':'me',reason:'normal'}}]:[])],terminal:terminal(),bonusAvailable:bonusOpen,actor:playable()?'me':'other',segment:snapshot.segment,revision:snapshot.revision,started:!!snapshot.board,expiresAt:future,held:false,serverAt:Date.now()};
  else if(body.name==='delayed_review_begin'){assert(eligible().some(e=>e.id===body.args.p_event));value={elapsed:0,seen:seen.has(body.args.p_event)};}
  else if(body.name==='delayed_review_ack'){
   await page.evaluate(event=>window.flowTransitions.push({kind:'ack',value:event,at:performance.now()}),body.args.p_event);
   if(body.args.p_event==='final'){assert.equal(seen.size,events.length);assert(!bonusOpen);finalSeen=true;}else seen.add(body.args.p_event);
   if(loseAck){loseAck=false;return route.fulfill({status:503,json:{error:'Simulated lost ACK reply'}});}value=null;
  }else if(body.name==='delayed_finale_ack'){finaleSeen=true;value=null;}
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
    assert.deepEqual(body.intent,game==='run21'?{type:'collect'}:game==='quintzee'?{type:'score',items:[11]}:game==='boxdrop'?{type:'take_score'}:{type:'remove',index:27});const attempt=complete(snapshot,Date.now());
    snapshot={...snapshot,board:null,segment:snapshot.segment+1,revision:snapshot.revision+1,totals:{me:['quintzee','boxdrop'].includes(game)?snapshot.ownResults.reduce((sum,r)=>sum+r.score,attempt.score):attempt.score,other:seen.size*saved.score},ownResults:[...snapshot.ownResults,attempt],serverAt:Date.now()};
    if(round===2){if(opponentFirst)paired();else {phase='waiting';snapshot={...snapshot,actor:'other'};}}
    else if(ownBonus){phase='final';bonusOpen=false;round=4;snapshot={...snapshot,round,terminal:true,bonusAvailable:false,actor:'other'};}
    else if(finalFirst)finishFinal();else {phase='waiting3';snapshot={...snapshot,actor:'other'};}
   }value=snapshot;
  }else if(body.name==='notification_preferences')value={};else if(body.name==='notification_list')value=[];else if(body.name==='async_push_preference')value=false;
  else throw Error('Unexpected fixture request '+JSON.stringify(body));
  return route.fulfill({json:value});
 });
 const submit=()=>game==='run21'?page.getByRole('button',{name:/Take Win/}).click():game==='quintzee'?page.getByRole('button',{name:'Any: unfilled',exact:true}).click():game==='boxdrop'?page.getByRole('button',{name:'Take Score',exact:true}).click():page.locator('[data-tri-card="27"]').click();
 const lobbyPath=gameCount===1?'/delayed':'/delayed/match';
 const lobby=async()=>{await expect.poll(()=>new URL(page.url()).pathname+new URL(page.url()).search).toBe(lobbyPath);await expect(page.locator(gameCount===1?'a[href="/delayed/new"]':'.delayed-back')).toBeVisible().catch(async error=>{console.error('LOBBY',await page.locator('body').innerText());throw error;});};
 const card=async()=>{if(new URL(page.url()).pathname==='/delayed')await page.locator('.delayed-card-link').click();await expect(page.getByRole('list',{name:'Match games'})).toBeVisible({timeout:15000}).catch(async error=>{console.error('CARD',page.url(),await page.locator('body').innerText());throw error;});};
 await page.goto('http://127.0.0.1:15442/delayed/match',{waitUntil:'domcontentloaded'});
 await expect(page.getByRole('link',{name:'View Results',exact:true})).toHaveCount(0);
 await page.getByRole('link',{name:'Play Round 2'}).click();
 await expect(page.getByText("Showing mcru81's Round 1 results",{exact:true})).toBeVisible();
 assert(!(await page.evaluate(()=>window.flowTransitions)).some(e=>e.kind==='gameplay'||e.value==='Your Turn: Round 2'),'Round 1 reveal precedes intro and gameplay');
 if(game==='quintzee')await page.getByRole('button',{name:'Start',exact:true}).click({timeout:15000});
 await expect.poll(async()=>page.evaluate(()=>window.flowTransitions.some(e=>e.kind==='gameplay')),{timeout:15000}).toBe(true);
 const entry=await page.evaluate(()=>window.flowTransitions);
 if(game==='run21'||game==='tri-towers'){
  assert.equal(entry.filter(e=>e.value==='Your Turn: Round 2').length,1);
  assert(entry.findIndex(e=>e.kind==='ack'&&e.value==='opponent-1')<entry.findIndex(e=>e.value==='Your Turn: Round 2'));
  assert(entry.findIndex(e=>e.value==='Your Turn: Round 2')<entry.findIndex(e=>e.kind==='gameplay'));
 }
 assert(!requests.some(r=>r.name==='delayed_review_begin'&&r.args.p_event==='opponent-2'),'same-round result remains sealed during play');
 const continuationStart=await page.evaluate(()=>window.flowTransitions.length);
 await submit();
 if(!opponentFirst){
  await lobby();assert.deepEqual([...seen],['opponent-1']);
  assert(!requests.some(r=>r.name==='delayed_review_begin'&&r.args.p_event==='opponent-2'));
  paired();await page.reload();await card();
  const label=game==='run21'?'Play Round 3':ownBonus||competitiveBonus?'Start Round 3':'View Results';
  const gameCard=page.locator('.delayed-game-card').first();
  await expect(gameCard.getByRole('link',{name:/^(Play Round|Start Round|View Results)/})).toHaveCount(1);
  await gameCard.getByRole('link',{name:label,exact:true}).click();
 }
 await expect(page.getByRole('button',{name:/View Opponent|View Results/})).toHaveCount(0);
 await expect(page.getByText("Showing mcru81's Round 2 results",{exact:true})).toBeVisible({timeout:15000});
 if(game==='run21'){
  if(opponentFirst){
   await expect(page.getByRole('link',{name:'Play Round 3',exact:true})).toBeVisible({timeout:15000});
   await expect(page.getByRole('link',{name:'Return to Lobby',exact:true})).toHaveAttribute('href',lobbyPath);
   assert(!(await page.evaluate(()=>window.flowTransitions)).some(e=>e.value==='Your Turn: Round 3'));
   await page.getByRole('link',{name:'Return to Lobby',exact:true}).click();await lobby();await card();
   await page.getByRole('link',{name:'Play Round 3',exact:true}).click();
  }
  await expect.poll(async()=>page.evaluate(()=>window.flowTransitions.some(e=>e.value==='Your Turn: Round 3')),{timeout:15000}).toBe(true);
  loseAck=opponentFirst&&gameCount===1;
  assert(!requests.some(r=>r.name==='delayed_review_begin'&&r.args.p_event==='opponent-3'),'Round 3 stays sealed before its submission');
  await submit();
 }else if(ownBonus){
  await expect(page.getByRole('button',{name:'Play Bonus Round',exact:true})).toBeVisible({timeout:15000});assert(seen.has('opponent-2'));assert(!finalSeen);
  assert(!(await page.evaluate(()=>window.flowTransitions)).some(e=>e.value==='Your Turn: Round 3'),'sole qualifier receives the choice before a bonus intro');
  await page.getByRole('button',{name:bonus==='play'?'Play Bonus Round':'Skip',exact:true}).click();if(bonus==='play')await submit();
 }else if(competitiveBonus){
  await expect(page.getByRole('button',{name:'Play Bonus Round',exact:true})).toBeVisible({timeout:25000});
  await expect(page.getByRole('link',{name:'Return to Lobby',exact:true})).toHaveAttribute('href',lobbyPath);
  await expect(page.getByRole('button',{name:'Skip',exact:true})).toHaveCount(0);
  assert(seen.has('opponent-2'));assert.equal(snapshot.board,null);
  assert.equal(requests.filter(r=>r.intent?.type==='start').length,1,'no bonus Start before consent');
  await page.screenshot({path:resolve(out,`${game}-${gameCount}-${defer?'defer':'play'}-choice.png`)});
  const begins=requests.filter(r=>r.name==='delayed_review_begin').length,acks=requests.filter(r=>r.name==='delayed_review_ack').length;
  if(defer){
   await page.getByRole('link',{name:'Return to Lobby',exact:true}).click();await lobby();await page.reload();await lobby();
   assert.equal(snapshot.board,null);assert.equal(requests.filter(r=>r.intent?.type==='start').length,1);
   await card();await page.getByRole('link',{name:'Start Round 3',exact:true}).click();
  }else await page.getByRole('button',{name:'Play Bonus Round',exact:true}).click();
  if(game==='quintzee'){
   const start=page.getByRole('button',{name:'Start',exact:true});
   await expect(start).toBeEnabled();
   await expect(page.getByRole('button',{name:/Die \d:/})).toHaveCount(0);
   assert.equal(snapshot.board,null);
   assert.equal(requests.filter(r=>r.intent?.type==='start').length,1,'Quintzee waits for the board Start');
   await start.click();
  }
  await expect.poll(()=>requests.filter(r=>r.intent?.type==='start').length,{timeout:15000}).toBe(2);
  if(defer){
   assert.equal(requests.filter(r=>r.name==='delayed_review_begin').length,begins,'no Round 2 replay on return');
   assert.equal(requests.filter(r=>r.name==='delayed_review_ack').length,acks,'no duplicate Round 2 ACK');
   await expect(page.getByRole('button',{name:'Play Bonus Round',exact:true})).toHaveCount(0);
  }
  await expect.poll(()=>snapshot.board?.deadline??0).toBeGreaterThan(Date.now());
  assert(snapshot.board?.deadline>Date.now(),'gameplay clock begins after consent');
  await submit();assert(!requests.some(r=>r.intent?.type?.startsWith('bonus_')));
 }
 if(game==='run21'||competitiveBonus){
  if(!finalFirst){
   await lobby();assert(!seen.has('opponent-3'));finishFinal();await page.reload();await card();
   await expect(page.getByRole('link',{name:/^(Play Round|Start Round)/})).toHaveCount(0);
   await page.getByRole('link',{name:'View Results',exact:true}).click();
  }
  await expect(page.getByText("Showing mcru81's Round 3 results",{exact:true})).toBeVisible({timeout:15000});
  await expect(page.getByText('Game Complete',{exact:true})).toHaveCount(0);
  if(loseAck){await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible({timeout:15000});await page.getByRole('button',{name:'Retry',exact:true}).click();}
 }
 await expect(page.getByText('Game Complete',{exact:true})).toBeVisible({timeout:25000});assert(!finalSeen);
 const continuation=await page.evaluate(()=>window.flowTransitions);
 if(game==='tri-towers'&&competitiveBonus&&finalFirst){
  const titles=continuation.filter(e=>e.value==='Your Turn: Round 3'),start=continuation.find(e=>e.kind==='start'&&e.value===3);
  assert.equal(titles.length,1);assert(start&&start.at-titles[0].at>=rules.roundIntroMs-100,'readable bonus intro precedes Start');
  assert(continuation.findIndex(e=>e.kind==='ack'&&e.value==='opponent-2')<continuation.indexOf(titles[0]));
 }
 if(game==='tri-towers'&&opponentFirst&&!defer&&(!competitiveBonus||finalFirst))assert(!continuation.slice(continuationStart).some(e=>e.kind==='lobby'||e.kind==='play3'),'reveal and bonus/ending stay together');
 if(bonus==='opponent')assert(!requests.some(r=>r.name==='delayed_review_begin'&&r.args.p_event==='opponent-3'));
 await page.getByRole('button',{name:'OK',exact:true}).click();
 if(gameCount===1){
  const finale=page.locator('.async-finale');
  await finale.getByRole('button',{name:'OK',exact:true}).click();
  await expect(finale.getByRole('link',{name:'Run It Back'})).toHaveAttribute('href',/runback=match/);
  await finale.getByRole('link',{name:'Return to Lobby',exact:true}).click();await lobby();
 }
 else {await lobby();await expect(page.locator('.async-finale')).toHaveCount(0);}
 assert.equal(seen.size,events.length);assert.deepEqual(errors,[]);
 evidence.push({game,opponentFirst,finalFirst,bonus,gameCount,defer,passed:true,entry,continuation,requests,errors});
 writeFileSync(resolve(out,'browser.json'),JSON.stringify({passed:false,scope:'Actual client routes with isolated HTTP authority; not hosted gameplay.',cases:evidence},null,2));
 console.log('PASS',game,opponentFirst,finalFirst,bonus,gameCount,'defer='+defer);await page.close();
 }writeFileSync(resolve(out,'browser.json'),JSON.stringify({passed:true,scope:'Actual client routes with isolated HTTP authority; not hosted gameplay.',cases:evidence},null,2));
}catch(error){console.error(error);throw error;}finally{
 for(const context of browser.contexts())for(const page of context.pages())await page.unrouteAll({behavior:'ignoreErrors'});
 await browser.close();await server.close();
}
