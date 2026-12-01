import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=process.cwd(),out=resolve(root,'qualification.local/async-tri-outline'),origin='http://127.0.0.1:15470';
mkdirSync(out,{recursive:true});
const rules={...JSON.parse(readFileSync('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',roundIntroMs:2500,clearCelebrationMs:3000,holdMs:5000};
const server=await createServer({configFile:false,envFile:false,cacheDir:resolve(out,'cache'),plugins:[react(),{name:'fixture',configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url?.startsWith('/turn'))return next();s.transformIndexHtml(req.url,'<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/async-input-audio/entry.tsx"></script></body></html>').then(html=>{res.setHeader('Content-Type','text/html');res.end(html);});});}}],optimizeDeps:{entries:['dev/async-input-audio/entry.tsx']},resolve:{alias:[...['@/integrations/supabase/client','@/lib/delayed/client','@/lib/arcade/client'].map(find=>({find,replacement:resolve(root,'dev/async-input-audio/transport.ts')})),{find:'@',replacement:resolve(root,'src')}]},server:{host:'127.0.0.1',port:15470,strictPort:true}});
await server.listen();
const controlsOnly=process.argv.includes('--controls-only');
const browser=await chromium.launch({headless:true,channel:'msedge'}),results=controlsOnly?JSON.parse(readFileSync(resolve(out,'results.json'),'utf8')).filter(r=>!r.visual&&!r.keyboard&&r.mode==='async'):[];
async function run({delay,cpu,outline,repeat,mode='async',visual=false,keyboard=false}){
 const phase=repeat%2?'ready':'playing';
 let revision=1,board={rules,phase,cards:Array.from({length:28},(_,i)=>i<18?null:i%13),removed:[],waste:4,stockRemaining:24,run:0,highRun:0,score:0,deadline:Date.now()+120000,result:null};
 const commands=[],errors=[];
 const project=()=>mode==='arcade'?{id:'child',game:'tri-towers',ruleset:rules.version,revision,status:'active',serverAt:Date.now(),score:board.score,dueAt:board.deadline,events:[],view:{...board,roundId:'round',round:1,scorePresentation:null,event:{label:'Playing',points:0}}}:{id:'child',matchId:'match',game:'tri-towers',config:rules,revision,segment:1,actor:'me',round:1,board,totals:{me:0,other:0},terminal:false,held:false,expiresAt:new Date(Date.now()+3600000).toISOString(),serverAt:Date.now(),ownResults:[],winner:null,result:null};
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});await cdp.send('Performance.enable');
 await page.addInitScript(()=>{
  window.proof={events:[],taps:[],frames:[],longTasks:[],requests:[],enabled:false};
  const fetchOriginal=window.fetch;window.fetch=async(...args)=>{const body=args[1]?.body;let command;try{command=JSON.parse(body);}catch{}const request=command?.op==='action'?{index:command.intent.index,sent:performance.now()}:null;if(request)window.proof.requests.push(request);const response=await fetchOriginal(...args);if(request)request.response=performance.now();return response;};
  new PerformanceObserver(list=>{if(window.proof.enabled)window.proof.longTasks.push(...list.getEntries().map(e=>({at:e.startTime,ms:e.duration})));}).observe({type:'longtask',buffered:true});
  document.addEventListener('pointerdown',e=>{
   const el=e.target.closest('[data-tri-card]');if(!el||!window.proof.enabled)return;
   const tap={index:Number(el.dataset.triCard),at:performance.now()};window.proof.taps.push(tap);
   const initial=window.proof.initial[tap.index];
   const poll=()=>{const card=document.querySelector('[data-tri-card="'+tap.index+'"]');const at=performance.now();
    if(!card){tap.removal=at-tap.at;if(tap.visible==null)tap.visible=tap.removal;return;}
    const style=getComputedStyle(card);
    if(tap.visible==null&&(style.filter!==initial.filter||style.outlineStyle!==initial.outlineStyle||style.transform!==initial.transform))tap.visible=at-tap.at;
    if(card.dataset.pending==='true'&&tap.pending==null){tap.pending=at-tap.at;tap.pendingOutline=style.outlineStyle;tap.outlineWidth=style.outlineWidth;tap.pendingFilter=style.filter;tap.focusVisible=card.matches(':focus-visible');tap.active=card.matches(':active');}
    if(at-tap.at<8000)requestAnimationFrame(poll);
   };requestAnimationFrame(poll);
  },true);
  let last=performance.now();requestAnimationFrame(function frame(at){if(window.proof.enabled)window.proof.frames.push(at-last);last=at;requestAnimationFrame(frame);});
 });
 await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname!=='/fixture-api')return route.continue();const c=route.request().postDataJSON();if(c.op==='action'){
  commands.push(c.intent);await new Promise(r=>setTimeout(r,delay));const i=c.intent.index;
  if(c.intent.type==='remove'&&Math.abs(board.cards[i]%13-board.waste%13)===1&&!board.removed.includes(i)){revision++;board={...board,phase:'playing',removed:[...board.removed,i],waste:board.cards[i],score:board.score+1000,run:board.run+1};}
  else return route.fulfill({status:400,json:{error:'invalid fixture move'}});
 }return route.fulfill({json:project()});});
 await page.goto(origin+'/turn?mode='+mode+'&mute=1');await page.locator('[data-tri-card="18"]:not([disabled])').waitFor();
 if(outline&&mode==='async')await page.addStyleTag({content:'.async-turn .tri-card[data-pending=true]{outline:2px dashed #f5c32e;outline-offset:2px}'});
 await page.waitForTimeout(300);await page.evaluate(()=>{window.proof.initial=Object.fromEntries([...document.querySelectorAll('[data-tri-card]')].map(el=>{const s=getComputedStyle(el);return[el.dataset.triCard,{filter:s.filter,outlineStyle:s.outlineStyle,transform:s.transform}];}));window.proof.enabled=true;});
 const metric=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));const before=await metric();
 if(keyboard){await page.keyboard.press('Tab');await page.locator('[data-tri-card="18"]').focus();await page.keyboard.press('Enter');await page.waitForTimeout(60);const style=await page.locator('[data-tri-card="18"]').evaluate(el=>({focus:el.matches(':focus-visible'),outline:getComputedStyle(el).outlineStyle}));assert.deepEqual(style,{focus:true,outline:'solid'});}
 else{
  const positions=await page.locator('[data-tri-card]').evaluateAll(els=>[18,19,20,21].map(i=>{const b=els.find(e=>+e.dataset.triCard===i).getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2};}));
  for(const pos of positions){await page.touchscreen.tap(pos.x,pos.y);if(visual){await page.waitForTimeout(100);await page.screenshot({path:resolve(out,outline?'outline.png':'no-outline.png')});break;}await page.waitForTimeout(75);}
 }
 await page.waitForTimeout(delay*4+350);const after=await metric();
 const data=await page.evaluate(()=>{window.proof.enabled=false;return{taps:window.proof.taps,frames:window.proof.frames,longTasks:window.proof.longTasks,requests:window.proof.requests,removed:[18,19,20,21].filter(i=>!document.querySelector('[data-tri-card="'+i+'"]'))};});
 const expected=keyboard||visual?1:4;assert.equal(commands.length,expected);assert.equal(data.removed.length,expected);assert.deepEqual(errors,[]);
 if(mode==='arcade'){
  // Prove the new scoped selectors cannot match Arcade, independent of its press/focus cascade.
  assert.equal(await page.locator('.async-turn .tri-card').count(),0);
 }
 if(!keyboard&&mode==='async')for(const tap of data.taps){assert.ok(tap.visible!=null);if(tap.pending!=null)assert.equal(tap.pendingOutline,outline?'dashed':'none');}
 const timing={};for(const key of ['TaskDuration','ScriptDuration','RecalcStyleDuration','LayoutDuration','LayoutCount','RecalcStyleCount'])timing[key]=after[key]-before[key];
 const result={delay,cpu,outline,repeat,mode,phase,visual,keyboard,...data,timing,errors};results.push(result);console.log(JSON.stringify({delay,cpu,outline,repeat,mode,visual,keyboard,taps:data.taps}));await page.close();
}
try{
 if(!controlsOnly)for(const cpu of [1,4])for(const delay of [0,180,600])for(let repeat=0;repeat<4;repeat++)for(const outline of repeat%2?[false,true]:[true,false])await run({delay,cpu,outline,repeat});
 for(const outline of [true,false])await run({delay:600,cpu:1,outline,repeat:0,visual:true});
 await run({delay:600,cpu:1,outline:false,repeat:0,keyboard:true});
 await run({delay:600,cpu:1,outline:false,repeat:0,mode:'arcade'});
}finally{writeFileSync(resolve(out,'results.json'),JSON.stringify(results,null,2));await browser.close();await server.close();}
