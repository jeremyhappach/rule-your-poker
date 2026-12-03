import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {writeFileSync,mkdirSync} from 'node:fs';
const root=process.cwd(),out=resolve(root,'qualification.local/performance-audit-20261203'),origin='http://127.0.0.1:15473';
mkdirSync(out,{recursive:true});
const server=await createServer({configFile:false,envFile:false,root,cacheDir:resolve(out,'cache'),plugins:[react(),{name:'audit',configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url?.startsWith('/audit'))return next();s.transformIndexHtml(req.url,'<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/performance-20261203/scene-entry.tsx"></script></body></html>').then(html=>{res.setHeader('Content-Type','text/html');res.end(html);});});}}],optimizeDeps:{entries:['dev/performance-20261203/scene-entry.tsx']},resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve(root,'dev/arcade-lobby/mockSupabase.ts')},{find:'@',replacement:resolve(root,'src')}]},server:{host:'127.0.0.1',port:15473,strictPort:true,hmr:false,watch:null}});
await server.listen();const browser=await chromium.launch({headless:true,channel:'msedge'}),results=[];
const stats=a=>{a.sort((a,b)=>a-b);return{n:a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1)}};
try{for(const size of [{name:'phone',width:390,height:844},{name:'tablet',width:820,height:1180}])for(const [game,phase] of [['charlie','question'],['charlie','chase'],['river','running'],['river','casino']]){
 const context=await browser.newContext({viewport:size,deviceScaleFactor:2,isMobile:true,hasTouch:true});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await page.addInitScript(()=>{window.audit={frames:[],raf:0,mutations:0,fills:0};const native=requestAnimationFrame;window.requestAnimationFrame=cb=>native.call(window,t=>{window.audit.raf++;cb(t)});const fill=CanvasRenderingContext2D.prototype.fill;CanvasRenderingContext2D.prototype.fill=function(...args){window.audit.fills++;return fill.apply(this,args)};let last=0;native(function tick(at){if(last)window.audit.frames.push(at-last);last=at;native(tick)});new MutationObserver(list=>{window.audit.mutations+=list.length}).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});});
 const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');if(Number(process.argv[3])>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.argv[3])});
 await page.goto(origin+'/audit?game='+game+'&phase='+phase);if(game==='river'){await page.getByRole('button',{name:'Select The Boat'}).click();await page.getByRole('button',{name:'Play',exact:true}).click();await page.frameLocator('iframe').locator('#scene').waitFor();}else await page.locator('.cc-game').waitFor();
 await page.waitForTimeout(1200);const frame=game==='river'?page.frames()[1]:page.mainFrame();
 for(const variant of ['baseline']){
  if(variant==='no-sprite-filter')await page.addStyleTag({content:'.cc-gameplay-sprite{filter:none!important}'});
  await frame.evaluate(()=>{window.audit={frames:[],raf:0,mutations:0,fills:0};if(window.commits)window.commits=[];});
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));const before=await metrics();await page.waitForTimeout(2500);const after=await metrics();
  const data=await frame.evaluate(()=>({audit:window.audit,commits:window.commits??[],canvas:document.querySelector('canvas')?{w:document.querySelector('canvas').width,h:document.querySelector('canvas').height}:null,phase:document.querySelector('.cc-game')?.dataset.phase}));
  const result={size:size.name,game,phase,variant,frames:stats(data.audit.frames),raf:data.audit.raf,mutations:data.audit.mutations,fills:data.audit.fills,commits:data.commits.length,reactMs:stats(data.commits.map(c=>c.duration)),canvas:data.canvas,metrics:Object.fromEntries(['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount'].map(k=>[k,after[k]-before[k]])),errors};results.push(result);console.log(JSON.stringify(result));
 }
 await page.evaluate(()=>window.unmount());const afterUnmount=await page.evaluate(()=>window.audit.raf);await page.waitForTimeout(500);console.log(JSON.stringify({game,phase,afterUnmountRaf:(await page.evaluate(()=>window.audit.raf))-afterUnmount,iframes:await page.locator('iframe').count()}));await context.close();
}}finally{writeFileSync(resolve(out,'scene-'+(process.argv[2]??'current')+'-cpu'+(process.argv[3]??'1')+'.json'),JSON.stringify({environment:'Windows Edge headless, actual dev components, synthetic local state, no real iOS hardware or network timing',results},null,2));await browser.close();await server.close();}
