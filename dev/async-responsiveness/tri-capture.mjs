// Local actual-component/transport proof. All HTTP receipts are simulated; no production access.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:15484',out=resolve('qualification.local/async-responsiveness');mkdirSync(out,{recursive:true});
const server=await createServer({configFile:false,envFile:false,cacheDir:resolve(out,'tri-capture-cache'),plugins:[react(),{name:'capture-fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{
 if(req.url!=='/capture')return next();res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/async-responsiveness/tri-capture.tsx"></script></body></html>'));
 });}}],optimizeDeps:{entries:['dev/async-responsiveness/tri-capture.tsx']},resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/run21-latency-20261204/transport.ts')},{find:'@',replacement:resolve('src')}]},server:{host:'127.0.0.1',port:15484,strictPort:true}});
await server.listen();const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[],commands=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>{window.channels=[];});
 const rules={...JSON.parse(readFileSync('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',holdMs:5000,roundIntroMs:2500};
 const at=Date.now();let current={id:'child',matchId:'match',game:'tri-towers',flowVersion:'delayed/sealed/1',config:rules,revision:1,segment:1,actor:'me',round:1,totals:{me:0,other:0},terminal:false,held:false,expiresAt:new Date(at+1200000).toISOString(),serverAt:at,ownResults:[],winner:null,result:null,board:{rules,phase:'playing',cards:Array.from({length:28},(_,i)=>i<18?null:i%13),removed:[],waste:4,stockRemaining:24,run:0,highRun:0,score:0,deadline:at+120000,result:null}};
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();if(url.pathname!=='/api/delayed')return route.continue();
  const body=route.request().postDataJSON(),serverId=crypto.randomUUID();
  if(body.op==='action'){
   commands.push({body,attemptId:route.request().headers()['x-ptown-attempt'],serverId});await new Promise(r=>setTimeout(r,450));
   assert.equal(body.revision,current.revision);assert.equal(body.segment,current.segment);
   if(body.intent.type==='draw')current.board={...current.board,waste:5,stockRemaining:current.board.stockRemaining-1};
   else if(body.intent.type==='remove')current.board={...current.board,removed:[...current.board.removed,body.intent.index],waste:current.board.cards[body.intent.index],score:current.board.score+1000};
   else if(body.intent.type==='take_score'){
    const now=Date.now(),result={reason:'take_score',scoreBefore:0,score:current.board.score+100,stageScore:current.board.score+100,timeBonus:100,stockBonus:0,completedAt:now};
    current={...current,segment:2,actor:'other',ownResults:[{round:1,score:result.score,at:now,result,board:{...current.board,phase:'stage_complete',deadline:now+5000,score:result.score,result}}],board:null};
   }else throw Error('Unexpected command');
   current={...current,revision:current.revision+1,serverAt:Date.now()};
  }
  await route.fulfill({headers:{'x-ptown-request-id':serverId},json:current});
 });
 await page.goto(origin+'/capture');await page.getByRole('button',{name:'Start Tri-Towers capture'}).click();await page.getByRole('button',{name:'Play fixture'}).click();
 const stock=page.locator('.tri-stock');await stock.waitFor();await stock.tap();await page.waitForTimeout(100);assert.equal(await stock.textContent(),'24');assert.equal(await stock.getAttribute('aria-busy'),'true');await page.waitForFunction(()=>document.querySelector('.tri-stock-count')?.textContent==='23');
 await page.locator('[data-tri-card="19"]').tap();await page.waitForTimeout(50);await page.locator('[data-tri-card="20"]').tap();assert.equal(await page.locator('[data-tri-card="20"]').count(),1);await page.locator('[data-tri-card="20"]').waitFor({state:'detached'});
 await page.getByRole('button',{name:'Take Score'}).tap();await page.getByRole('button',{name:'Start Tri-Towers capture'}).waitFor({timeout:15000});
 await page.getByText('View sanitized timings').click();const trace=JSON.parse(await page.getByLabel('Sanitized Tri-Towers timings').inputValue());assert.equal(trace.status,'game-unmounted');assert.equal(trace.actions.length,4);assert.equal(commands.length,4);
 for(const [index,row] of trace.actions.entries()){
  assert.equal(row.requestId,commands[index].body.requestId);assert.equal(row.attempts.length,1);assert.equal(row.attempts[0].attemptId,commands[index].attemptId);assert.equal(row.attempts[0].serverId,commands[index].serverId);
  for(const key of ['pointer','click','intentHandling','requestAdmission','feedbackDOM','admissionStart','accepted','confirmedDOM','paintOpportunity'])assert.equal(typeof row.marksMs[key],'number',key);
  assert.ok(row.attempts[0].durationsMs.fetchToHeaders>=450);assert.ok(row.frames.samples>0);
 }
 assert.ok(trace.actions[3].animations.some(m=>m.kind==='score'&&m.endMs!==null&&!m.interrupted));assert.ok(trace.actions[3].animations.some(m=>m.kind==='transition'));
 assert.doesNotMatch(JSON.stringify(trace),/"matchId"|"intent"|"cards"|"waste"|"playerName"/);assert.deepEqual(errors,[]);
 const frozen=await page.getByLabel('Sanitized Tri-Towers timings').inputValue();await page.waitForTimeout(200);assert.equal(await page.getByLabel('Sanitized Tri-Towers timings').inputValue(),frozen);
 await page.setViewportSize({width:820,height:1180});assert.ok(await page.getByRole('button',{name:'Download timings'}).isVisible());
 writeFileSync(resolve(out,'tri-capture-browser.json'),JSON.stringify({environment:'Desktop Edge touch emulation; NOT physical iPhone/iPad',responseDelayMs:450,commands:commands.length,errors,trace},null,2));console.log('PASS: 4 commands, exact correlation, pending values preserved, full DOM/paint and score/transition trace, stopped on unmount, phone/tablet controls.');
}finally{await browser.close();await server.close();}
