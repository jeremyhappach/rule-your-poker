// Actual Async components and transport; isolated HTTP receipts, never production.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
import {initialSibling} from '../async-combined/sibling-completion-fixtures.mjs';

const variant=process.argv[2]??'after',before=variant==='before';
const root=process.cwd(),out=resolve('qualification.local/async-responsiveness'),origin='http://127.0.0.1:15483';
mkdirSync(out,{recursive:true});
const baseline='1831f56dc6bff22ad0992b2d5973cdc6860451c7';
const changed=['src/components/run21/Run21Felt.tsx','src/components/run21/run21.css','src/components/triTowers/TriTowersBoard.tsx','src/components/triTowers/triTowersScene.css','src/components/delayed/DelayedTurn.tsx'];
const originals=new Map(before?changed.map(path=>[path,execFileSync('git',['show',baseline+':'+path],{encoding:'utf8'})]):[]);
const server=await createServer({configFile:false,envFile:false,cacheDir:resolve(out,'cache-'+variant),plugins:[{
 name:'isolated-responsiveness',enforce:'pre',transform(source,id){
  const path=relative(root,id.split('?')[0]).replaceAll('\\','/');
  let code=originals.get(path)??source;
  if(path==='src/components/run21/Run21Felt.tsx')code=code.replace('const ref=useRef<HTMLSpanElement>(null);','window.__renders.run21++; const ref=useRef<HTMLSpanElement>(null);');
  if(path==='src/components/triTowers/TriTowersBoard.tsx')code=code.replace('const ref=useRef<HTMLSpanElement>(null),','window.__renders.tri++; const ref=useRef<HTMLSpanElement>(null),');
  return code===source?undefined:code;
 },configureServer(s){s.middlewares.use(async(req,res,next)=>{
  if(!req.url?.startsWith('/turn'))return next();
  res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/async-responsiveness/fixture.tsx"></script></body></html>'));
 });}
},react()],optimizeDeps:{entries:['dev/async-responsiveness/fixture.tsx']},resolve:{alias:[
 {find:'@/integrations/supabase/client',replacement:resolve('dev/run21-latency-20261204/transport.ts')},
 {find:'@',replacement:resolve('src')}
]},server:{host:'127.0.0.1',port:15483,strictPort:true}});
await server.listen();
const {moveBoardCard,presentBoardCard}=await server.ssrLoadModule('/src/lib/run21/board.ts');
const {standardDeck,duration}=await server.ssrLoadModule('/src/lib/run21/rules.ts');
const triRules={...JSON.parse(readFileSync('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',roundIntroMs:2500,holdMs:5000};
const browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
try{
 for(const game of ['run21','tri-towers']){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[],commands=[],receipts=new Map();let mutations=0;
  page.on('pageerror',e=>errors.push(e.message));
  const at=Date.now();let current={...initialSibling('run21',at),flowVersion:'delayed/sealed/1'};
  current.board.deadline=current.board.startedAt+duration(current.config);
  current.board.columns=Array.from({length:5},()=>[{rank:'2',suit:'spades'},{rank:'3',suit:'hearts'}]);
  const deck=standardDeck();
  if(game==='tri-towers')current={...current,game,config:triRules,board:{rules:triRules,phase:'playing',cards:Array.from({length:28},(_,i)=>i<18?null:i%13),removed:[],waste:4,stockRemaining:24,run:0,highRun:0,score:0,deadline:at+120000,result:null}};
  await page.addInitScript(()=>{window.channels=[];window.__renders={run21:0,tri:0};window.__samples=[];
   document.addEventListener('pointerdown',e=>{const el=e.target.closest('.run21-column,.tri-stock,.tri-card');if(!el)return;
    const row={at:performance.now(),selector:el.matches('.run21-column')?'.run21-column':el.matches('.tri-stock')?'.tri-stock':'[data-tri-card="'+el.dataset.triCard+'"]',style:getComputedStyle(el).boxShadow};window.__active=row;window.__samples.push(row);
    const check=()=>{if(el.dataset.pressed==='true'){row.pressFrame=performance.now();return;}if(performance.now()-row.at<200)requestAnimationFrame(check);};requestAnimationFrame(check);
   },true);
   document.addEventListener('click',()=>{if(window.__active)window.__active.click=performance.now();},true);
   const original=window.fetch;window.fetch=async(input,init)=>{
    if(!String(input).startsWith('/api/'))return original(input,init);
    const row=JSON.parse(init.body).op==='action'?window.__active:null;if(row)row.dispatch=performance.now();
    const response=await original(input,init);if(row)row.headers=performance.now();const json=response.json.bind(response);
    response.json=async()=>{const result=await json();if(row)row.body=performance.now();return result;};return response;
   };
   new MutationObserver(()=>{const row=window.__active;if(!row)return;const el=document.querySelector(row.selector);
    if(document.querySelector('[data-pending=true]')&&!row.pending)row.pending=performance.now();
    if(row.body&&!row.confirmed&&!document.querySelector('[data-pending=true]')){row.confirmed=performance.now();requestAnimationFrame(()=>row.paint=performance.now());}
   }).observe(document,{subtree:true,attributes:true,childList:true,characterData:true});
  });
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
   if(!['/api/delayed','/api/delayed-run21'].includes(url.pathname))return route.continue();
   const command=route.request().postDataJSON();
   if(command.op==='action'){
    commands.push(command);await new Promise(r=>setTimeout(r,450));
    if(!receipts.has(command.requestId)){
     assert.equal(command.revision,current.revision);assert.equal(command.segment,current.segment);
     if(game==='run21'){assert.equal(moveBoardCard(current.board,current.config,command.intent,Date.now()),null);presentBoardCard(current.board,deck);current.board.revision++;}
     else if(command.intent.type==='draw'){current.board={...current.board,waste:5,stockRemaining:current.board.stockRemaining-1,run:0};}
     else {const i=command.intent.index;assert.ok(!current.board.removed.includes(i));current.board={...current.board,removed:[...current.board.removed,i],waste:current.board.cards[i],run:current.board.run+1,score:current.board.score+1000};}
     current={...current,revision:current.revision+1,serverAt:Date.now()};receipts.set(command.requestId,structuredClone(current));mutations++;
    }
   }
   await route.fulfill({json:receipts.get(command.requestId)??current});
  });
  await page.goto(origin+'/turn');const control=page.locator(game==='run21'?'.run21-column:enabled':'.tri-stock:enabled').first();await control.waitFor();await page.waitForTimeout(500);
  const clock=()=>page.evaluate(()=>Number(document.querySelector('[data-run21-time-remaining]')?.getAttribute('data-run21-time-remaining')??document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')));
  const clockBefore=await clock();
  const idle=[];for(let i=0;i<3;i++){await page.evaluate(()=>window.__renders={run21:0,tri:0});await page.waitForTimeout(1000);idle.push(await page.evaluate(()=>({...window.__renders})));}
  const clockAfter=await clock();assert.ok(clockAfter<clockBefore);
  const unchanged=await page.locator(game==='run21'?'.run21-column-total':'.tri-stock-count').allTextContents();
  // Hold a real touch without releasing: feedback must never submit an action.
  const restShadow=await control.evaluate(el=>getComputedStyle(el).boxShadow);
  const box=await control.boundingBox(),cdp=await page.context().newCDPSession(page),touch={x:box.x+box.width/2,y:box.y+box.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});await page.waitForTimeout(100);
  const press=await control.evaluate(el=>({pressed:el.dataset.pressed,shadow:getComputedStyle(el).boxShadow,outline:getComputedStyle(el).outlineStyle}));assert.equal(commands.length,0);
  await page.screenshot({path:resolve(out,variant+'-'+game+'-press.png')});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForTimeout(50);assert.equal(commands.length,0);assert.equal(await control.getAttribute('data-pressed'),null);
  await control.tap();await page.waitForTimeout(70);
  assert.deepEqual(await page.locator(game==='run21'?'.run21-column-total':'.tri-stock-count').allTextContents(),unchanged);
  const pending=await control.evaluate(el=>({busy:el.getAttribute('aria-busy'),pending:el.dataset.pending,opacity:getComputedStyle(el.querySelector('.tri-card-art')??el).opacity}));
  if(!before&&game==='tri-towers'){assert.equal(pending.pending,'true');assert.equal(pending.busy,'true');}
  if(!before&&game==='run21'){assert.equal(press.pressed,'true');assert.notEqual(press.shadow,restShadow);}
  await page.screenshot({path:resolve(out,variant+'-'+game+'-pending.png')});
  await page.waitForFunction(()=>window.__samples.at(-1)?.confirmed!=null);await page.waitForTimeout(100);
  assert.equal(commands.length,1);assert.equal(mutations,1);
  if(game==='tri-towers'){
   await page.locator('[data-tri-card="19"]').tap();await page.waitForTimeout(50);await page.locator('[data-tri-card="20"]').tap();
   assert.ok(await page.locator('[data-tri-card="19"]').count());assert.ok(await page.locator('[data-tri-card="20"]').count());
   await page.locator('[data-tri-card="20"]').waitFor({state:'detached'});assert.deepEqual(commands.map(c=>c.intent),[{type:'draw'},{type:'remove',index:19},{type:'remove',index:20}]);assert.equal(mutations,3);
  }
  const samples=await page.evaluate(()=>window.__samples);
  const beforeKeyboard=commands.length;await control.focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>!document.querySelector('[data-pending=true]'));await page.waitForTimeout(550);assert.equal(commands.length,beforeKeyboard+1);assert.equal(mutations,commands.length);
  for(const viewport of [{width:844,height:390},{width:820,height:1180}]){
   await page.setViewportSize(viewport);await page.waitForTimeout(150);
   assert.ok(await page.locator(game==='run21'?'.run21-card':'.tri-card-art').first().evaluate(el=>el.getBoundingClientRect().width>0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.deepEqual(errors,[]);
  results.push({variant,game,environment:'Windows desktop Edge; touch emulation; NOT physical iPhone',viewports:['390x844','844x390','820x1180'],responseDelayMs:450,idleOneSecondCardRenders:idle,clockBefore,clockAfter,press,pending,commands:commands.length,mutations,keyboard:true,errors,samples});
  await page.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{writeFileSync(resolve(out,variant+'.json'),JSON.stringify(results,null,2));await browser.close();await server.close();}
