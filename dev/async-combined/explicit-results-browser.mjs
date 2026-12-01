// Actual Async routes with isolated HTTP authority. No hosted state is changed.
import {chromium,expect} from '@playwright/test';
import {createReviewServer} from './review-server.mjs';
import {initialSibling,completedSibling} from './sibling-completion-fixtures.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('qualification.local/explicit-results');mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15442,preview:true,cacheDir:resolve(out,'vite')});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const evidence=[];
try{
 for(const game of ['run21','tri-towers'])for(const opponentFirst of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const requests=[],errors=[],seen=new Set();let phase='ready2',round=2,ackWrites=0,loseAck=opponentFirst,finalSeen=false;
  const future=new Date(Date.now()+3600000).toISOString(),matchEnds=opponentFirst;
  const rules={...JSON.parse(readFileSync('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',roundIntroMs:2500,clearCelebrationMs:3000};
  function initial(at){if(game==='run21')return {...initialSibling(game,at),round};
   return {id:'child',matchId:'match',game,config:rules,revision:47,segment:1,actor:'me',round,board:{rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i),removed:Array.from({length:27},(_,i)=>i),waste:0,stockRemaining:6,run:7,highRun:9,score:39200,deadline:at+120000},totals:{me:0,other:0},terminal:false,held:false,expiresAt:future,serverAt:at,ownResults:[],winner:null,result:null};
  }
  function complete(value,at){if(game==='run21')return completedSibling(value,at).ownResults[0];
   const result={score:45780,scoreBefore:0,stageScore:45780,timeBonus:580,stockBonus:6000,reason:'cleared',completedAt:at};
   return {round,score:45780,at,result,board:{...value.board,phase:'stage_complete',removed:Array.from({length:28},(_,i)=>i),score:45780,deadline:at+8000,result}};
  }
  let snapshot={...initial(Date.now()),flowVersion:'delayed/sealed/1',board:null};
  const saved=complete(initial(Date.now()),Date.now());
  const events=[{id:'opponent-2',kind:'attempt',actor:'other',actorName:'mcru81',round:2,score:saved.score,at:new Date().toISOString(),receipt:{game,rules:snapshot.config},board:saved.board,seen:false}];
  function home(){const terminal=phase==='final';return {id:'match',status:terminal&&matchEnds?'settled':'active',revision:50,policyVersion:'delayed/sealed/1',organizer:'me',opponent:'other',players:[{id:'me',name:'Hap'},{id:'other',name:'mcru81'}],realMoney:false,held:false,net:0,completed:terminal?1:0,exposure:5,acceptedAt:new Date().toISOString(),invitationExpiresAt:future,serverAt:Date.now(),receipt:terminal&&matchEnds?{}:null,reviewsComplete:finalSeen,lineup:[{id:'child',ordinal:1,game,stake:5,flowVersion:'delayed/sealed/1',round,terminal,viewed:finalSeen,playable:!terminal&&phase!=='waiting',actor:phase==='waiting'?null:'me',completedRounds:{me:phase==='ready2'?1:2,other:opponentFirst||phase==='ready3'||terminal?2:1},expiresAt:future,playableDeadline:future,reviewCount:phase==='ready2'||phase==='playing2'||phase==='waiting'?0:events.filter(e=>!seen.has(e.id)).length+Number(terminal&&!finalSeen),scores:{me:snapshot.totals.me,other:[...seen].length?saved.score:0},pendingResults:{other:seen.size?0:1},result:finalSeen?{winner:null,delta:0}:null,config:snapshot.config}]};}
  await page.addInitScript(()=>{window.entryLabels=[];new MutationObserver(()=>{for(const el of document.querySelectorAll('.async-winner-overlay strong'))if(!window.entryLabels.includes(el.textContent))window.entryLabels.push(el.textContent);}).observe(document,{childList:true,subtree:true,characterData:true});});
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
   else if(body.name==='delayed_reviews')value={orderedReviews:true,events:phase==='ready2'||phase==='playing2'||phase==='waiting'?[]:[...events.map(e=>({...e,seen:seen.has(e.id)})),...(phase==='final'?[{id:'final',kind:'child',round:0,seen:finalSeen,receipt:{game,winner:null,reason:'normal'}}]:[])],terminal:phase==='final',actor:phase==='waiting'?'other':'me',segment:snapshot.segment,revision:snapshot.revision,started:!!snapshot.board,expiresAt:future,held:false,serverAt:Date.now()};
   else if(body.name==='delayed_review_begin')value={elapsed:0,seen:seen.has(body.args.p_event)};
   else if(body.name==='delayed_review_ack'){
    if(body.args.p_event==='final'){assert.equal(seen.size,events.length);finalSeen=true;}
    else if(!seen.has(body.args.p_event)){seen.add(body.args.p_event);ackWrites++;}
    if(loseAck){loseAck=false;return route.fulfill({status:503,json:{error:'Simulated lost ACK reply'}});}
    value=null;
   }else if(body.name==='delayed_finale_ack')value=null;
   else if(body.op==='state')value={...snapshot,serverAt:Date.now()};
   else if(body.op==='action'){
    if(body.intent.type==='start'){
     assert(phase==='ready2'||phase==='ready3');phase='playing'+round;
     snapshot={...initial(Date.now()),flowVersion:'delayed/sealed/1',revision:snapshot.revision+1,segment:snapshot.segment,ownResults:snapshot.ownResults};
     await new Promise(resolve=>setTimeout(resolve,250));
    }else{
     assert.deepEqual(body.intent,game==='run21'?{type:'collect'}:{type:'remove',index:27});
     const submittedRound=round,attempt={...complete(snapshot,Date.now()),round};
     phase=round===3?'final':opponentFirst?(game==='tri-towers'?'final':'ready3'):'waiting';
     if(phase!=='waiting')round=3;
     if(submittedRound===3)events.push({...events[0],id:'opponent-3',round:3});
     snapshot={...snapshot,round,terminal:phase==='final',actor:phase==='ready3'?'me':'other',board:null,segment:snapshot.segment+1,revision:snapshot.revision+1,totals:{me:attempt.score,other:0},ownResults:[...snapshot.ownResults,attempt],serverAt:Date.now()};
    }
    value=snapshot;
   }else if(body.name==='notification_preferences')value={};
   else if(body.name==='notification_list')value=[];
   else if(body.name==='async_push_preference')value=false;
   else throw Error('Unexpected fixture request '+JSON.stringify(body));
   return route.fulfill({json:value});
  });
  const noImplicitReview=()=>assert(!requests.some(r=>r.name==='delayed_review_begin'||r.name==='delayed_review_ack'));
  const submit=()=>game==='run21'?page.getByRole('button',{name:/Take Win/}).click():page.locator('[data-tri-card="27"]').click();
  await page.goto('http://127.0.0.1:15442/delayed/match');
  await page.getByRole('link',{name:'Play Round 2'}).click();await submit();
  await expect(page.getByRole('list',{name:'Match games'})).toBeVisible({timeout:15000});
  noImplicitReview();assert.equal(new URL(page.url()).search,'');
  const entryLabels=await page.evaluate(()=>window.entryLabels);
  assert(entryLabels.includes('Your Turn: Round 2'));assert(!entryLabels.some(t=>/Showing|^Your Round|^Your turn!/.test(t)),JSON.stringify(entryLabels));
  if(!opponentFirst){
   await expect(page.getByText('Waiting for opponent.',{exact:true})).toBeVisible();
   phase=game==='tri-towers'?'final':'ready3';round=3;snapshot={...snapshot,terminal:phase==='final',round,actor:phase==='final'?'other':'me'};
   await page.reload();await expect(page.getByRole('link',{name:'View Results',exact:true})).toBeVisible();noImplicitReview();
  }
  if(game==='run21'&&opponentFirst){
   // Starting a successor does not consume its preceding pending result.
   await page.getByRole('link',{name:'Play Round 3'}).click();await submit();
   await expect(page.getByRole('link',{name:'View Results',exact:true})).toBeVisible({timeout:15000});noImplicitReview();
  }
  for(const width of [320,390,430,1024]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:resolve(out,`${game}-${opponentFirst}-lobby.png`),fullPage:true});
  await page.goto('http://127.0.0.1:15442/delayed/match/play/child?round=2');
  await expect(page.getByRole('link',{name:'View Results',exact:true})).toBeVisible();noImplicitReview();
  const starts=requests.filter(r=>r.intent?.type==='start').length;
  await page.getByRole('link',{name:'View Results',exact:true}).click();
  await expect(page.getByText("Showing mcru81's Round 2 results",{exact:true})).toBeVisible();
  if(opponentFirst){
   await page.reload();await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible({timeout:15000});
   await page.getByRole('button',{name:'Retry',exact:true}).click();
  }
  if(phase==='final'){
   await expect(page.getByText('Game Complete',{exact:true})).toBeVisible({timeout:20000});assert(!finalSeen);
   await page.screenshot({path:resolve(out,`${game}-${opponentFirst}-game-over.png`)});
   await page.getByRole('button',{name:'OK',exact:true}).click();
   if(matchEnds){await expect(page.locator('.async-finale')).toBeVisible();await page.getByRole('button',{name:'OK',exact:true}).click();await expect(page.getByRole('link',{name:'Back to Lobby',exact:true})).toBeVisible();}
   else await expect(page.getByRole('list',{name:'Match games'})).toBeVisible();
  }else await expect(page.getByRole('link',{name:'Play Round 3'})).toBeVisible({timeout:15000});
  assert.equal(requests.filter(r=>r.intent?.type==='start').length,starts);assert.equal(ackWrites,events.length);assert.deepEqual(errors,[]);
  evidence.push({game,opponentFirst,matchEnds,passed:true,entryLabels,ackWrites,requests,errors});await page.close();
 }
 writeFileSync(resolve(out,'browser.json'),JSON.stringify({passed:true,scope:'Native Edge actual client routes and isolated HTTP authority; not hosted gameplay.',cases:evidence},null,2));
 console.log(JSON.stringify({passed:true,cases:evidence.map(({game,opponentFirst,ackWrites})=>({game,opponentFirst,ackWrites}))}));
}finally{await browser.close();await server.close();}
