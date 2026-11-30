// Isolated authenticated HTTP fixtures exercise the real routed UI. No production writes.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const dir='qualification.local/async-three-fixes/browser';mkdirSync(dir,{recursive:true});
const token=randomUUID(),me='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const match='44444444-4444-4444-8444-444444444444',child='33333333-3333-4333-8333-333333333333';
const players=[{id:me,userId:me,name:'Viewer',seat:1,isBot:false},{id:other,userId:other,name:'Opponent',seat:2,isBot:false}];
const streams=new Set(),requests=[],errors=[],results=[];
let game,view,seen=false,finalSeen=false,finaleSeen=false,bonus=false,terminal=false,reviewEvents=[],wordsFixture;
const rules={...JSON.parse(readFileSync('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',holdMs:5000,roundIntroMs:2500,clearCelebrationMs:3000};
const expires=()=>new Date(Date.now()+3600000).toISOString();
function reset(g){game=g;seen=false;finalSeen=false;finaleSeen=false;bonus=false;terminal=false;requests.length=0;reviewEvents=[];}
function home(){const completed=terminal;return {id:match,status:completed?'settled':'active',policyVersion:game==='ptown-words'?'delayed/1':'delayed/sealed/1',revision:1000+requests.length,
 realMoney:true,organizer:me,opponent:other,players,completed:completed?1:0,exposure:5,unsettled:completed?0:5,net:completed?5:0,
 createdAt:new Date().toISOString(),acceptedAt:new Date().toISOString(),receipt:completed?{match_id:match}:null,reviewsComplete:completed&&finalSeen,
 finaleViewed:finaleSeen,runbackEligible:false,serverAt:Date.now(),held:false,
 lineup:[{id:child,ordinal:1,game,stake:5,config:view?.config??view?.rules??{},actor:me,revision:view?.revision??1,segment:view?.segment??1,
 terminal,viewed:finalSeen,flowVersion:game==='ptown-words'?undefined:'delayed/sealed/1',bonusAvailable:bonus,playable:!terminal||bonus,
 reviewCount:reviewEvents.filter(e=>!e.seen).length+(terminal&&!finalSeen?1:0),expiresAt:expires(),startedAt:null,scores:view?.totals??view?.scores??{[me]:2400,[other]:2400},
 result:finalSeen?{winner:me,delta:5,reason:'normal'}:null}]};}
function reviews(){return {events:[...reviewEvents,...terminal?[{id:'final',kind:'child',actor:null,round:0,seen:finalSeen,receipt:{game,winner:me,stake:5,reason:'normal'}}]:[]],
 orderedReviews:game!=='ptown-words',revealedThrough:seen?5:0,turnReviewId:game==='ptown-words'?'opponent':undefined,bonusAvailable:bonus,
 terminal,actor:me,segment:view?.segment??1,revision:view?.revision??1,started:false,held:false,serverAt:Date.now(),expiresAt:expires()};}
function emit(){for(const s of streams)s.write('data: '+JSON.stringify({table:'delayed_match_updates',eventType:'UPDATE',new:{user_id:me,match_id:match,revision:1000+requests.length}})+'\n\n');}
const server=await createServer({configFile:false,envFile:false,cacheDir:'qualification.local/async-three-fixes/vite',plugins:[react(),{name:'async-polish-fixture',configureServer(s){
 s.middlewares.use(async(req,res,next)=>{
  const url=new URL(req.url,'http://local');if(!url.pathname.startsWith('/__delayed_route/')&&url.pathname!=='/api/delayed')return next();
  if((req.headers.authorization?.replace(/^Bearer /,'')??url.searchParams.get('token'))!==token){res.writeHead(401);res.end('{}');return;}
  const op=url.pathname.split('/').at(-1);if(op==='events'){res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});res.write(': ready\n\n');streams.add(res);req.on('close',()=>streams.delete(res));return;}
  let raw='';for await(const part of req)raw+=part;const q=JSON.parse(raw||'{}');requests.push({op,...q});let data=null,error=null;
  if(op==='auth')data={session:{user:{id:me,email:'fixture@local.test'},access_token:token,refresh_token:token,expires_at:Math.floor(Date.now()/1000)+3600}};
  else if(op==='rpc'){
   if(['delayed_home','delayed_history_detail'].includes(q.name))data=home();
   else if(q.name==='delayed_lobby')data=[home()];
   else if(q.name==='delayed_reviews')data=reviews();
   else if(q.name==='delayed_review_begin')data={elapsed:0,seen:q.args.p_event==='final'?finalSeen:seen};
   else if(q.name==='delayed_review_ack'){
    if(q.args.p_event==='final'){assert(!bonus,'Final ACK before bonus choice');finalSeen=true;}
    else {seen=true;reviewEvents=reviewEvents.map(e=>({...e,seen:true}));if(game==='five-alive'){view={...view,reviewRevision:view.reviewRevision+1,wordReviews:view.wordReviews.map(e=>({...e,seen:true})),view:{...view.view,opponentScore:2400}};}}
   }else if(q.name==='delayed_finale_ack'){assert(finalSeen&&!bonus);finaleSeen=true;}
   else if(['delayed_words_inspect','delayed_words_snapshot'].includes(q.name))data={...view,serverAt:Date.now()};
   else if(q.name==='delayed_words_action'){assert.equal(q.args.p_action,'begin_turn');view={...view,revision:view.revision+1,playDeadline:Date.now()+300000};data={...view,serverAt:Date.now()};}
   else if(q.name==='platform_notification_center')data={items:[],unread:0};
   else if(q.name==='get_account_access')data={enabled:true};
   else if(q.name==='delayed_activity')data={matches:0,games:0};
  }else if(op==='read')data=q.single?null:[];
  else if(op==='delayed'){
   if(q.op==='action'){
    assert.equal(game,'tri-towers');view={...view,revision:view.revision+1};
    if(q.intent.type==='bonus_skip'){bonus=false;view={...view,bonusAvailable:false,optionalBonus:{actor:me,choice:'skip'}};}
    else if(q.intent.type==='bonus_play')view={...view,optionalBonus:{actor:me,choice:'play'}};
    else if(q.intent.type==='start')view={...view,board:{rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i),removed:[],waste:30,stockRemaining:23,run:0,highRun:0,score:81620,deadline:Date.now()+100000}};
    else if(q.intent.type==='take_score'){bonus=false;const at=Date.now(),result={score:81620,scoreBefore:81620,stageScore:0,timeBonus:0,stockBonus:0,reason:'take_score',completedAt:at};view={...view,bonusAvailable:false,board:null,segment:view.segment+1,ownResults:[{round:3,score:0,at,result,board:{...view.board,phase:'stage_complete',deadline:at+5000,result}}]};}
    else throw Error('Unexpected intent '+q.intent.type);
   }
   res.setHeader('Content-Type','application/json');res.end(JSON.stringify({...view,serverAt:Date.now()}));return;
  }
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify({data,error}));
 });s.middlewares.use((req,res,next)=>{if(req.url?.startsWith('/delayed'))req.url='/dev/async-words/route.html';next();});}}],
 resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/async-words/route-client.ts')},{find:'@',replacement:resolve('src')}]},define:{__DEV__:true,__RUN21_APP_TEST_LANE__:false},server:{host:'127.0.0.1',port:15459,strictPort:true,hmr:false}});
await server.listen();console.log('Fixture server ready');wordsFixture=(await server.ssrLoadModule('/src/lib/delayed/wordsFinalReview.fixture.ts')).finalWordsFixture;
console.log('Fixtures loaded');const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const root='http://127.0.0.1:15459',route=root+'/delayed/'+match;
async function page(){const p=await browser.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));return p;}
const acks=()=>requests.filter(r=>r.name==='delayed_review_ack').map(r=>r.args.p_event);
async function finishGame(p){await p.getByText('Game Complete',{exact:true}).waitFor();assert(!finalSeen);await p.getByRole('button',{name:'OK',exact:true}).click();await p.waitForURL(route+'?finale=1');await p.getByRole('img',{name:/wins the match/}).waitFor();await p.getByRole('button',{name:'OK',exact:true}).click();await p.getByRole('link',{name:'Back to Lobby',exact:true}).click();await p.waitForURL(root+'/delayed');assert(finalSeen&&finaleSeen);}
try{
 assert.equal((await fetch(root+'/__delayed_route/rpc',{method:'POST',body:'{}'})).status,401);
 for(const action of ['pass','exchange']){
  console.log('Words '+action);reset('ptown-words');const f=wordsFixture();const move={...f.snapshot.moves[2],action,count:action==='pass'?0:3,points:0,words:[]};
  view={...f.snapshot,phase:'playing',finished:false,terminal:undefined,movePresentation:undefined,activePlayerId:me,canAct:true,playDeadline:null,deadline:Date.now()+3600000,bagCount:70,moves:[move]};
  reviewEvents=[{...f.events[2],id:'opponent',receipt:{...f.events[2].receipt,move},board:view}];
  const p=await page();await p.goto(route+'/play/'+child+'?token='+token);await p.getByRole('dialog').waitFor();
  assert((await p.getByRole('dialog').textContent()).includes(action==='pass'?'passed':'exchanged 3 tiles'));
  await p.waitForFunction(()=>!document.querySelector('[role="dialog"]'));await p.waitForFunction(()=>document.querySelector('.words-rack')?.getAttribute('data-actionable')==='true');
  assert.deepEqual(acks(),['opponent']);assert.equal(requests.filter(r=>r.name==='delayed_words_action').length,1);
  await p.getByRole('button',{name:'History',exact:true}).click();await p.getByText(new RegExp('Opponent: '+(action==='pass'?'PASS':'EXCHANGED'))).waitFor();
  await p.screenshot({path:dir+'/words-'+action+'-history.png'});await p.getByRole('link',{name:'Match Home',exact:true}).first().click();await p.waitForURL(route);
  results.push('Words '+action+': one review, one turn admission, retained History, Match Home');await p.close();
 }
 console.log('Five Alive');reset('five-alive');const word={answer:'APPLE',difficulty:1,score:800,solved:true,completed:true,guesses:[{word:'APPLE',feedback:Array(5).fill('correct')}]};
 view={id:child,revision:30,segment:3,status:'active',terminal:false,orderedReviews:true,reviewRevision:100,wordReviews:[1,2].map(round=>({id:'word-'+round,round,seen:true})),view:{round:3,completed:false,ownFinished:3,opponentFinished:2,ownScore:1600,opponentScore:1600,ownResult:word,current:{completed:true,waiting:true},revealed:[1,2].map(()=>({own:word,opponent:word}))}};
 let p=await page();await p.goto(route+'/play/'+child+'?token='+token);await p.getByText('Waiting on opponent.',{exact:true}).waitFor();
 terminal=true;view={...view,revision:31,segment:4,status:'settled',terminal:true,reviewRevision:101,wordReviews:[...view.wordReviews,{id:'word-3',round:3,seen:false}],view:{...view.view,completed:true,opponentFinished:3,ownScore:2400,ownResult:undefined,current:null,revealed:[1,2,3].map(()=>({own:word,opponent:word}))}};emit();
 await p.getByText('Game Complete',{exact:true}).waitFor();assert.deepEqual(acks(),['word-3']);assert.equal(view.revision,31);await p.screenshot({path:dir+'/five-alive-game-result.png'});
 await finishGame(p);assert.deepEqual(acks(),['word-3','final']);await p.goto(route);await p.getByRole('button',{name:/Five Alive/}).waitFor();
 results.push('Five Alive realtime final word -> opponent review -> ACK-only score refresh -> game result -> final ACK -> finale -> lobby');await p.close();
 for(const choice of ['skip','play','ineligible']){
  console.log('TriTowers '+choice);reset('tri-towers');terminal=true;bonus=choice!=='ineligible';
  view={id:child,matchId:match,game,config:rules,flowVersion:'delayed/sealed/1',revision:208,reviewRevision:1,segment:5,actor:me,round:3,board:null,totals:{[me]:81620,[other]:64770},terminal:true,bonusAvailable:bonus,optionalBonus:bonus?{actor:me,choice:'pending'}:undefined,held:false,expiresAt:expires(),ownResults:[],winner:me,result:{winner:me}};
  reviewEvents=[{id:'opponent',kind:'attempt',actor:other,round:2,score:30000,seen:false,receipt:{game,rules},board:null}];
  p=await page();await p.goto(route+'?review='+child+'&token='+token);if(choice==='ineligible'){await finishGame(p);assert.deepEqual(acks(),['opponent','final']);results.push('TriTowers ineligible: opponent review -> final result/ACK -> finale/lobby');await p.close();continue;}await p.getByRole('button',{name:'Skip Bonus'}).waitFor();assert.deepEqual(acks(),['opponent']);assert.equal(finalSeen,false);
  await p.screenshot({path:dir+'/tri-bonus-'+choice+'.png'});await p.reload();await p.getByRole('button',{name:'Skip Bonus'}).waitFor();
  await p.getByRole('button',{name:choice==='skip'?'Skip Bonus':'Play Bonus'}).click();
  if(choice==='play'){await p.getByRole('button',{name:'Take Score',exact:true}).waitFor();assert.equal(finalSeen,false);await p.getByRole('button',{name:'Take Score',exact:true}).click();}
  await finishGame(p);assert.deepEqual(acks(),['opponent','final']);
  results.push('TriTowers '+choice+': ordered review -> bonus despite terminal -> reload -> choice/gameplay -> final result/ACK -> finale/lobby');await p.close();
 }
 assert.deepEqual(errors,[]);writeFileSync(dir+'/evidence.json',JSON.stringify({passed:true,scope:'real routed UI with isolated authenticated HTTP fixtures; no production mutation',results,errors},null,2));console.log(JSON.stringify({passed:true,results}));
}catch(error){writeFileSync(dir+'/failure.json',JSON.stringify({error:String(error),requests,view,errors},null,2));console.error(error);throw error;}finally{await browser.close();for(const s of streams)s.end();await server.close();}
