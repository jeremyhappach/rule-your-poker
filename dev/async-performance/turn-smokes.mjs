// Native current routes with loopback projections. Chess and Five Alive use
// shared reducers. Words uses a fixed legal CAT receipt; no database proof claim.
import {createReviewServer} from '../async-combined/review-server.mjs';
import {chromium,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='qualification.local/async-performance';mkdirSync(out,{recursive:true});
const server=await createReviewServer({port:15468,preview:true,cacheDir:out+'/vite-turns'});await server.watcher.close();
const chess=await server.ssrLoadModule('/src/lib/chess/rules.ts'),five=await server.ssrLoadModule('/server/fiveAlive/rules.ts');
const browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
const selected=process.argv.slice(2).length?process.argv.slice(2):['chess','ptown-words','five-alive'];
const players=[{id:'me',userId:'me',name:'Viewer',seat:1,isBot:false},{id:'other',userId:'other',name:'Opponent',seat:2,isBot:false}];
const transport="async function send(body){const r=await fetch('/fixture-review-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v=await r.json();if(!r.ok)throw Error(v.error);return v;}export const delayedRpc=(name,args={})=>send({name,args});export const delayedRequest=send;export class DelayedRequestError extends Error{};export const gameName=g=>g;export const signed=String;export const supabase={auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})},rpc:async(name,args)=>({data:await send({name,args}),error:null,status:200}),from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'Viewer'}})})})}),channel:()=>{const c={on:()=>c,subscribe:cb=>{cb?.('SUBSCRIBED');return c;},presenceState:()=>({}),track:async()=>{},untrack:async()=>{}};return c;},removeChannel:async()=>{}};";
const deliveredTransport=transport.replace("from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{username:'Viewer'}})})})})","from:()=>{const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,maybeSingle:async()=>({data:{username:'Viewer'}}),then:(ok)=>Promise.resolve({data:[],error:null}).then(ok)};return q;}");
try{for(const game of selected){
 const evidence={game,scope:'current native route, isolated HTTP fixtures',device:'desktop Edge 390x844 touch emulation',requests:[],checks:[],errors:[]};results.push(evidence);
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page.setDefaultTimeout(25000);page.on('pageerror',e=>evidence.errors.push(e.message));
 await page.addInitScript(()=>{window.__frames=[];window.__long=[];let at=performance.now();function frame(t){window.__frames.push(t-at);at=t;requestAnimationFrame(frame);}requestAnimationFrame(frame);new PerformanceObserver(l=>window.__long.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});});
 const at=Date.now(),future=new Date(at+72*3600e3).toISOString(),seen=new Set();let revision=1,submitted=false,reviewRevision=1;
 let state=game==='chess'?{...chess.newChess({identity:{sessionId:'match',dealerGameId:'child',roundId:'child'},players,backgroundId:'',mode:'async'},at),opened:true,timingPolicy:'play-money-untimed/1',deadline:null}:game==='five-alive'?five.createSealedGame(['me','other'],[{word:'APPLE',difficulty:1},{word:'BREAD',difficulty:2},{word:'CRANE',difficulty:2}]):{identity:{sessionId:'match',dealerGameId:'child',roundId:'child'},rules:{version:'ptown-words/3',dictionaryId:'enable2k/1',dictionarySha256:'fixture',turnMs:259200000},players,viewerId:'me',activePlayerId:'me',board:Array(225).fill(null),rack:[...'CATRISE'].map((face,i)=>({id:i+1,face,value:1})),scores:{me:0,other:0},turn:1,deadline:at+259200000,canAct:true,paused:false,phase:'playing',bagCount:70,rackCounts:{me:7,other:7},pausedAt:null,finished:false,settlement:null,financial:{balances:{},resultId:null,batch:null},moves:[],event:{label:'Your turn',points:0}};
 function snapshot(){
  if(game==='chess')return {...state,id:'child',revision,serverAt:Date.now(),viewerId:'me',canAct:state.turnIndex===0&&state.phase==='playing',paused:false,pausedAt:null,finished:state.phase==='complete',settled:false,settlement:null,financial:{balances:{}}};
  if(game==='ptown-words')return {...state,revision,serverAt:Date.now()};
  const view=five.sealedProjection(state,'me');view.opponentScore=view.revealed.reduce((sum,pair,i)=>sum+(seen.has('word'+(i+1))?pair.opponent.score:0),0);
  return {id:'child',revision,reviewRevision,orderedReviews:true,segment:view.round,terminal:view.completed,status:view.completed?'settled':'active',wordReviews:view.revealed.map((_,i)=>({id:'word'+(i+1),round:i+1,seen:seen.has('word'+(i+1))})),view:{...view,roundId:'child:'+view.round}};
 }
 function home(){const v=game==='five-alive'?snapshot().view:null;return {id:'match',status:'active',revision,organizer:'me',opponent:'other',players,realMoney:false,held:false,net:0,completed:0,exposure:3,unsettled:3,acceptedAt:new Date(at).toISOString(),serverAt:Date.now(),lineup:[{id:'child',ordinal:1,game,stake:3,round:v?.round??1,actor:game==='chess'?state.players[state.turnIndex].id:game==='ptown-words'?state.activePlayerId:'me',terminal:false,playable:game==='five-alive'?!v.current?.completed:!submitted,viewed:true,reviewCount:0,expiresAt:future,config:state.rules,untimed:game==='chess',completedRounds:v?{me:v.ownFinished,other:v.opponentFinished}:undefined}]};}
 await page.route('**/*',async route=>{const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();if(url.pathname.endsWith('/dev/async-combined/review-transport.ts'))return route.fulfill({contentType:'text/javascript',body:deliveredTransport});
  if(!['/fixture-review-api','/api/chess'].includes(url.pathname))return route.continue();const b=route.request().postDataJSON(),start=performance.now();let value;
  try{
   if(b.name==='delayed_home'||b.name==='delayed_history_detail')value=home();
   else if(b.name==='delayed_reviews')value={orderedReviews:true,terminal:false,actor:home().lineup[0].actor,segment:1,revision,started:false,events:[],held:false,serverAt:Date.now(),expiresAt:future};
   else if(b.name==='delayed_review_begin')value={seen:seen.has(b.args.p_event)};
   else if(b.name==='delayed_review_ack'){seen.add(b.args.p_event);reviewRevision++;value=null;}
   else if(b.name==='ptown_words_preview')value={points:6,invalidWords:[],words:[{word:'CAT',points:6}]};
   else if(b.name==='notification_preferences')value={};else if(b.name==='notification_list')value=[];else if(b.name==='async_push_preference')value=false;
   else if(b.name==='delayed_words_action'){
    assert.equal(b.args.p_action,'place');const items=b.args.p_items;assert.equal(items.map(i=>i.letter).join(''),'CAT');
    const now=Date.now();state={...state,board:state.board.map((tile,square)=>{const p=items.find(i=>i.square===square);return p?{...state.rack.find(t=>t.id===p.tileId),letter:p.letter}:tile;}),rack:state.rack.filter(t=>!items.some(i=>i.tileId===t.id)),scores:{me:6,other:0},activePlayerId:'other',canAct:false,turn:2,moves:[{turn:1,playerId:'me',action:'place',points:6,count:3,words:[{word:'CAT',points:6,square:112,direction:1}]}],movePresentation:{version:1,turn:1,playerId:'me',squares:[112,113,114],startedAt:now,announceAt:now+1200,readyAt:now+2200,flipMs:200,focusMs:600,noticeMs:1000},event:{label:'CAT',points:6}};revision++;submitted=true;value=snapshot();
   }else if(b.op==='action'){
    if(game==='chess')state=chess.playChess(state,'me',b.intent,Date.now());else state=five.submitSealedGuess(state,'me',b.intent.word,()=>true);
    revision++;submitted=true;value=snapshot();
   }else if(b.op==='state'||['delayed_chess_inspect','delayed_words_inspect','delayed_words_snapshot'].includes(b.name))value=snapshot();
   else throw Error('Unexpected request '+JSON.stringify(b));
   evidence.requests.push({op:b.name??b.intent?.type??b.op,ms:performance.now()-start});await route.fulfill({json:value});
  }catch(e){evidence.errors.push(e.message);await route.fulfill({status:400,json:{error:e.message}});}
 });
 try{
  const opened=performance.now();await page.goto('http://127.0.0.1:15468/delayed/match/play/child?round=1');
  if(game==='chess'){
   await expect(page.getByRole('button',{name:'e2 White Pawn',exact:true})).toBeEnabled();evidence.openMs=performance.now()-opened;
   const start=performance.now();await page.getByRole('button',{name:'e2 White Pawn',exact:true}).click();await page.locator('[data-square="e4"]').click();await page.waitForURL('**/delayed/match');evidence.submitToLobbyMs=performance.now()-start;
   assert.equal(state.moves[0].to,'e4');evidence.checks.push('legal e2-e4, move presentation, lobby return');
   state=chess.playChess(state,'other',{type:'open'},Date.now());state=chess.playChess(state,'other',{type:'move',from:'e7',to:'e5'},Date.now());revision++;submitted=false;
   await page.goto('http://127.0.0.1:15468/delayed/match/play/child');await expect(page.getByRole('button',{name:'g1 White Knight',exact:true})).toBeEnabled();await page.getByRole('button',{name:'g1 White Knight',exact:true}).click();await page.locator('[data-square="f3"]').click();await page.waitForURL('**/delayed/match');evidence.checks.push('next explicit turn, opponent move presentation, second move return');
  }else if(game==='ptown-words'){
   await expect(page.locator('.words-rack button').first()).toBeEnabled();evidence.openMs=performance.now()-opened;
   for(let i=0;i<3;i++){await page.locator('.words-rack button[data-tile-id="'+(i+1)+'"]').click();await page.locator('[data-square="'+(112+i)+'"]').click();}
   const start=performance.now();await page.getByRole('button',{name:/^Submit Word/}).click();await page.waitForURL('**/delayed/match',{timeout:35000});evidence.submitToLobbyMs=performance.now()-start;assert.equal(state.moves[0].words[0].word,'CAT');evidence.checks.push('rack selection, three tile placements, word submission, tile/score reveal, lobby return');
  }else{
   await expect(page.locator('.five-alive-keyboard button').first()).toBeEnabled({timeout:30000});evidence.openMs=performance.now()-opened;
   async function guess(word){await expect(page.locator('.five-alive-keyboard button').first()).toBeEnabled({timeout:30000});await page.keyboard.type(word);await page.keyboard.press('Enter');}
   await guess('STARE');await page.locator('[data-reveal]').first().waitFor();await expect(page.locator('[data-reveal]')).toHaveCount(0,{timeout:15000});
   const start=performance.now();await guess('APPLE');await page.waitForURL('**/delayed/match',{timeout:35000});evidence.submitToLobbyMs=performance.now()-start;assert.equal(seen.size,0);
   state=five.submitSealedGuess(state,'other','APPLE',()=>true);revision++;submitted=false;
   await page.goto('http://127.0.0.1:15468/delayed/match/play/child?round=2');await page.getByText('Viewing Opponent’s Word 1 results',{exact:true}).waitFor();await expect(page.locator('.five-alive-keyboard button').first()).toBeEnabled({timeout:40000});assert(seen.has('word1'));
   state=five.submitSealedGuess(state,'other','BREAD',()=>true);revision++;
   // Fresh read delivers the peer's revision but no current-word result.
   await page.evaluate(()=>window.dispatchEvent(new Event('online')));await expect(page.locator('.five-alive-keyboard button').first()).toBeEnabled();
   await guess('BREAD');await page.waitForURL('**/delayed/match',{timeout:35000});assert(!seen.has('word2'));
   evidence.checks.push('incorrect guess reveal','own-first submission and lobby return','explicit next-round inline opponent result','peer-first submission defers new result until next explicit entry');
  }
  const perf=await page.evaluate(()=>({frames:window.__frames,long:window.__long}));perf.frames.sort((a,b)=>a-b);evidence.frameP95=perf.frames[Math.floor(perf.frames.length*.95)];evidence.longTasks=perf.long;assert.deepEqual(evidence.errors,[]);evidence.status='PASS';
 }catch(e){evidence.status='FAIL';evidence.failure=e.message;evidence.body=(await page.locator('body').innerText()).slice(-5000);}
 await page.screenshot({path:out+'/'+game+'-smoke.png'});await page.close();writeFileSync(out+'/turn-smokes.json',JSON.stringify(results,null,2));console.log(JSON.stringify(evidence));
}}finally{await browser.close();await server.close();}
if(results.some(r=>r.status!=='PASS'))process.exitCode=1;
