import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {initialSibling,completedSibling} from '../async-combined/sibling-completion-fixtures.mjs';

const out='qualification.local/run21-20261204',origin='http://127.0.0.1:15479';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
mkdirSync(out,{recursive:true});
let current,deck,scenario={},calls=[],receipts=new Map(),mutations=0;
let moveBoardCard,presentBoardCard;
const root=process.cwd();
const server=await createServer({configFile:false,envFile:false,cacheDir:out+'/vite-cache',plugins:[react(),{
 name:'offline-latency-fixture',enforce:'pre',transform(source,id){
  // Controlled stalls exist only in this offline fixture transform, never shipped code.
  const busy=key=>`{const hold=window.scenario?.${key}??0;const until=performance.now()+hold;while(performance.now()<until){}}`;
  if(id.endsWith('/src/components/delayed/DelayedTurn.tsx'))return source.replace("if(value.game==='run21')run21CaptureMark(command?.requestId,'admissionStart');",`if(value.game==='run21'){run21CaptureMark(command?.requestId,'admissionStart');if(command)${busy('admissionMs')}}`);
  if(id.endsWith('/src/components/run21/Run21Felt.tsx'))return source.replace('const feedback=useRef',`if(captureRequestId&&window.__heldRender!==captureRequestId){window.__heldRender=captureRequestId;${busy('renderMs')}}const feedback=useRef`);
 },configureServer(s){s.middlewares.use(async(req,res,next)=>{
  if(req.url==='/fixture-activity'){await pause(3000);res.end('{}');return;}
  if(['/api/delayed','/api/delayed-run21'].includes(req.url)){
   let raw='';for await(const c of req)raw+=c;const body=JSON.parse(raw);calls.push(body);
   const action=body.op==='action';await pause(action?150:0);
   if(action&&!receipts.has(body.requestId)){
    assert.equal(body.revision,current.revision);assert.equal(body.segment,current.segment);
    assert.equal(moveBoardCard(current.board,current.config,body.intent,Date.now()),null);
    presentBoardCard(current.board,deck);current.board.revision++;current.revision++;mutations++;
    receipts.set(body.requestId,structuredClone(current));
   }
   if(action&&scenario.drop&&!scenario.dropped){scenario.dropped=true;res.setHeader('Content-Type','application/json');res.write('{');await pause(100);res.destroy();return;}
   await pause(action?(scenario.headersMs??0):0);
   res.setHeader('Content-Type','application/json');res.flushHeaders();
   await pause(action?(scenario.bodyMs??100):0);
   res.end(JSON.stringify({...receipts.get(body.requestId)??current,serverAt:Date.now()}));return;
  }
  if(req.url?.startsWith('/review')){const html=await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/run21-latency-20261204/fixture.tsx"></script></body></html>');res.setHeader('Content-Type','text/html');res.end(html);return;}
  next();
 });}
}],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve(root,'dev/run21-latency-20261204/transport.ts')},{find:'@',replacement:resolve(root,'src')}]},server:{host:'127.0.0.1',port:15479,strictPort:true}});
await server.listen();
const rules=await server.ssrLoadModule('/src/lib/run21/rules.ts');
const board=await server.ssrLoadModule('/src/lib/run21/board.ts');
({moveBoardCard,presentBoardCard}=board);
let browser;const results=[];
try{
 for(const settings of [{name:'baseline',count:6},{name:'tap-stall',tapMs:2000},{name:'pending-stall',pendingMs:2000},{name:'session-stall',sessionMs:2000},{name:'headers-stall',headersMs:2000},{name:'body-stall',bodyMs:2100},{name:'admission-stall',admissionMs:2000},{name:'render-stall',renderMs:2000},{name:'lost-response',drop:true}].filter(s=>!process.argv[2]||process.argv[2].split(',').includes(s.name))){
  browser=await chromium.launch({channel:'msedge',headless:true});
  scenario={...settings};calls=[];receipts=new Map();mutations=0;
  const at=Date.now();current={...initialSibling('run21',at),flowVersion:'delayed/sealed/1'};
  deck=rules.standardDeck().sort((a,b)=>['A','2','3','4','5','6','7','8','9','10','J','Q','K'].indexOf(a.rank)-['A','2','3','4','5','6','7','8','9','10','J','Q','K'].indexOf(b.rank));
  current.board=board.emptyBoard('me',current.config);current.board.startedAt=at-5000;current.board.deadline=at+120000;presentBoardCard(current.board,deck);
  const page=await browser.newPage({viewport:{width:820,height:1180},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.addInitScript(()=>{
   window.channels=[];window.rows=[];
   Object.defineProperty(navigator,'standalone',{value:true});
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text;if(window.failClipboard)throw Error('fixture-denied');}}});
   Object.defineProperty(navigator,'share',{configurable:true,value:async value=>{window.shared=value.text;}});
   const setItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key.startsWith('ptown:async-turn:request:')){const until=performance.now()+(window.scenario?.pendingMs??0);while(performance.now()<until){}}return setItem.call(this,key,value);};
   document.addEventListener('click',event=>{if(event.target.closest('.run21-column')){const until=performance.now()+(window.scenario?.tapMs??0);while(performance.now()<until){}}},true);
   const original=window.fetch;
   window.fetch=async(input,init)=>{const row=window.active;if(String(input).startsWith('/api/')){
    row?.events.push(['dispatch',performance.now()]);
    const response=await original(input,init);row?.events.push(['headers',performance.now()]);
    const json=response.json.bind(response);response.json=async()=>{const result=await json();row?.events.push(['json',performance.now()]);return result;};return response;
   }return original(input,init);};
   document.addEventListener('pointerdown',e=>{if(e.target.closest('.run21-column')){window.active={events:[['tap',performance.now()]]};window.rows.push(window.active);}},true);
   new MutationObserver(()=>{const row=window.active;if(!row)return;const pending=!!document.querySelector('[data-pending=true]');if(pending&&!row.pending){row.pending=true;row.events.push(['pendingRender',performance.now()]);}if(document.body.textContent.includes('Confirming')&&!row.confirming){row.confirming=true;row.events.push(['confirmingRender',performance.now()]);}if(row.pending&&!pending&&document.querySelector('.run21-column:enabled')){row.events.push(['finalDOM',performance.now()]);requestAnimationFrame(()=>{row.events.push(['nextFrame',performance.now()]);});window.active=null;}}).observe(document,{subtree:true,childList:true,attributes:true});
  });
  const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.goto(origin+'/review');await page.getByRole('button',{name:'Profile Settings'}).click();await page.getByRole('tab',{name:'Admin',exact:true}).click();await page.getByRole('button',{name:'Start one-round capture'}).click();await page.getByText('Run21 capture active').first().waitFor();
  await page.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('button',{name:'Play fixture round'}).click();await page.locator('.run21-column:enabled').first().waitFor();
  await page.evaluate(s=>{window.scenario=s;},settings);
  const readsAtReady=calls.filter(b=>b.op==='state').length;
  for(let i=0;i<(settings.count??1);i++){
   const choices=current.board.columns.map((cards,index)=>({index,value:rules.total(cards,current.config.target).value,next:rules.total([...cards,current.board.current],current.config.target)})).filter(c=>c.value<21&&!c.next.bust).sort((a,b)=>a.value-b.value);
   await page.locator('.run21-column').nth(choices[0].index).tap();
   if(settings.drop){await page.getByRole('button',{name:/Reconnect/i}).waitFor();await page.getByRole('button',{name:/Reconnect/i}).click();}
   await page.waitForFunction(()=>!document.querySelector('[data-pending=true]')&&!!document.querySelector('.run21-column:enabled'));
   await page.waitForTimeout(100);
  }
  const capture=await page.evaluate(()=>({rows:window.rows,channels:window.channels,stored:Object.keys(sessionStorage)}));
  const actions=calls.filter(b=>b.op==='action');
  assert.equal(mutations,settings.count??1);assert.equal(actions.length,settings.drop?2:settings.count??1);
  if(settings.drop)assert.deepEqual(actions[0],actions[1]);
  assert.equal(calls.filter(b=>b.op==='state').length,readsAtReady);
  assert.equal(capture.channels.filter(n=>n.startsWith('delayed-turn')).length,1);
  assert.deepEqual(errors,[]);
  // Deliver an authoritative completed-round fixture through the existing online read.
  current={...completedSibling(current,Date.now()),revision:current.revision+1};await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>!document.body.textContent.includes('Run21 capture active'));
  await page.getByRole('button',{name:'Profile Settings'}).click();await page.getByRole('tab',{name:'Admin',exact:true}).click();
  await page.getByRole('button',{name:'Copy timings',exact:true}).click();await page.getByText('Timings copied.',{exact:true}).waitFor();
  const diagnostic=JSON.parse(await page.evaluate(()=>window.copied));
  assert.equal(diagnostic.status,'complete');assert.equal(diagnostic.placements.length,settings.count??1);
  for(const row of diagnostic.placements){assert.ok(row.marksMs.confirmedDOM>=row.marksMs.admitted);assert.ok(row.marksMs.paintOpportunity>=row.marksMs.confirmedDOM);}
  const first=diagnostic.placements[0],attempt=first.attempts.at(-1);
  const checked=settings.tapMs?first.durationsMs.tapToClick:settings.pendingMs?first.durationsMs.clickToPending:settings.sessionMs?attempt.durationsMs.session:settings.headersMs?attempt.durationsMs.fetchToHeaders:settings.bodyMs?attempt.durationsMs.bodyAndJSON:settings.admissionMs?first.durationsMs.admission:settings.renderMs?first.durationsMs.admissionToDOM:null;
  if(checked!==null)assert.ok(checked>=1900,JSON.stringify(first));
  if(settings.drop){assert.equal(first.attempts.length,2);assert.equal(first.attempts[0].outcome,'failed');}
  assert.ok(!JSON.stringify(diagnostic).match(/fixture-admin|offline-fixture-only|hearts|spades|Opponent|access_token/));
  await page.evaluate(()=>window.failClipboard=true);await page.getByRole('button',{name:'Copy timings',exact:true}).click();await page.getByText(/Clipboard unavailable/).waitFor();await page.getByRole('button',{name:'Share timings',exact:true}).click();assert.equal(await page.evaluate(()=>window.shared),JSON.stringify(diagnostic,null,2));
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download timings',exact:true}).click();const downloaded=await downloadPromise;assert.equal(downloaded.suggestedFilename(),'run21-timings.txt');
  if(settings.name==='baseline')await page.screenshot({path:out+'/diagnostics-tablet.png'});
  await page.getByRole('button',{name:'Clear capture',exact:true}).click();await page.getByText('Capture cleared.',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Copy timings',exact:true}).isDisabled(),true);
  const result={scenario:settings.name,cpuThrottle:4,viewport:'820x1180',standaloneEmulated:true,physicalIPad:false,simulatedDelays:settings,mutations,actionRequests:actions.length,stateReads:readsAtReady,turnSubscriptions:1,errors,diagnostic};
  results.push(result);console.log(JSON.stringify(result));await page.close();await browser.close();
 }
}finally{writeFileSync(out+'/capture-harness'+(process.argv[2]?'-'+process.argv[2]:'')+'.json',JSON.stringify(results,null,2));await browser?.close();await server.close();}
