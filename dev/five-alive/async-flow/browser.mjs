import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const output='qualification.local/five-alive-flow';mkdirSync(output,{recursive:true});
const client=resolve('dev/five-alive/async-flow/client.ts'),aliases=['@/integrations/supabase/client','@/lib/delayed/playingPresence','@/hooks/useIsAdmin','@/hooks/useAuthGuard','@/components/delayed/NotificationBell','@/components/GameplaySoundButton','@/components/delayed/PlayingNow'];
const server=await createServer({configFile:false,envFile:false,cacheDir:'node_modules/.vite-five-alive-flow',optimizeDeps:{entries:['dev/five-alive/async-flow/fixture.tsx']},plugins:[react(),{name:'fixture',configureServer(s){s.middlewares.use(async(req,res,next)=>{if(req.url.startsWith('/polish')){res.setHeader('Content-Type','text/html');res.end(await s.transformIndexHtml(req.url,'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/dev/five-alive/async-flow/fixture.tsx"></script></body></html>'));}else next();});}}],resolve:{alias:[...aliases.map(find=>({find,replacement:client})),{find:'@',replacement:resolve('src')}]},server:{hmr:false,host:'127.0.0.1',port:15434,strictPort:true}});

await server.listen();const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[];
try{for(const [scenario,width,height,route] of [['play',320,568,'play'],['play',390,844,'back'],['later',390,844,'play'],['play',844,390,'back'],['play',1280,800,'play'],['retry',390,844,'back']]){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 console.log('Checking',scenario,width,route);await page.goto('http://127.0.0.1:15434/polish?scenario='+scenario+(width===320?'&long=1':''));
 const initial=await page.evaluate(()=>window.__fiveAlive.round);await page.getByRole('link',{name:'Play Round '+initial,exact:true}).click();await page.getByLabel('Keyboard').waitFor();
 assert.equal(await page.getByRole('button',{name:'OK',exact:true}).count(),0);
 await page.evaluate(()=>{window.frames=[];window.monitor=true;const sample=()=>{const scores=[...document.querySelectorAll('.five-alive-score strong')].map(e=>Number(e.textContent.replaceAll(',','')));window.frames.push({scores,review:!!document.querySelector('.five-alive-review-label,.five-alive-review-intro'),title:document.querySelector('.async-winner-overlay')?.textContent??'',actions:!!document.querySelector('.async-round-actions'),award:!!document.querySelector('.five-alive-award')});if(window.monitor)requestAnimationFrame(sample);};requestAnimationFrame(sample);});
 await page.keyboard.type(await page.evaluate(()=>window.__fiveAlive.answer));await page.keyboard.press('Enter');
 await page.locator('.five-alive-award-total').waitFor();const total=scenario==='later'?2400:800;
 await page.locator('.five-alive-review-intro').waitFor();
 assert.equal(Number((await page.locator('.five-alive-score strong').first().innerText()).replaceAll(',','')),total);
 await page.getByRole('button',{name:'OK',exact:true}).click();
 const line=page.locator('.five-alive-score-line-compact');await line.waitFor();
 const fit=await line.evaluate(e=>({text:e.textContent,width:e.clientWidth,scroll:e.scrollWidth,height:e.getBoundingClientRect().height,bottom:e.getBoundingClientRect().bottom,line:parseFloat(getComputedStyle(e).lineHeight)}));
 assert(fit.bottom<=height,JSON.stringify(fit));assert(fit.scroll<=fit.width+1,JSON.stringify(fit));assert(fit.height<=fit.line+1,JSON.stringify(fit));assert(!fit.text.includes('guesses'));
 await page.screenshot({path:output+'/'+scenario+'-'+width+'-'+route+'.png'});
 assert.equal(await page.locator('[data-award-points]').count(),0);
 if(scenario==='retry'){await page.getByText('Unable to confirm viewing. Your result is still saved.').waitFor();assert.equal(await page.locator('.five-alive-score-line-compact').count(),1);await page.getByRole('button',{name:'Reconnect',exact:true}).click();}
 await page.getByRole('link',{name:'Play Round '+(initial+1),exact:true}).waitFor();
 const frames=await page.evaluate(()=>{window.monitor=false;return window.frames;});
 const counted=frames.findIndex(f=>f.scores[0]===total);assert(counted>=0);for(const f of frames.slice(counted)){if(!f.actions)assert.equal(f.scores.length,2,'Score boxes disappeared during transition');}for(const f of frames.slice(counted))if(f.scores.length)assert.equal(f.scores[0],total,JSON.stringify(f));
 assert(!frames.some(f=>/Your Turn|Your turn|Game Complete/.test(f.title)));
 const reveals=frames.filter(f=>f.review);assert(reveals.length>10);assert(reveals.every(f=>f.scores[0]===total));
 const opponent=reveals.map(f=>f.scores[1]);assert(opponent.some(n=>n>(scenario==='later'?800:0)&&n<(scenario==='later'?1584:392)));
 if(route==='play'){await page.getByRole('link',{name:'Play Round '+(initial+1),exact:true}).click();await page.getByLabel('Keyboard').waitFor();assert.equal(await page.getByRole('button',{name:'OK',exact:true}).count(),0);}
 else{await page.getByRole('button',{name:'Back to Lobby',exact:true}).click();await page.getByRole('heading',{name:'Async lobby destination'}).waitFor();}
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 const calls=await page.evaluate(()=>window.__fiveAlive.calls);assert.equal(calls.filter(c=>c.name==='game'&&c.args.op==='action').length,1);
 assert.equal(calls.filter(c=>c.name==='delayed_review_ack').length,scenario==='retry'?2:1);
 results.push({scenario,width,height,route,frames:frames.length,fit,errors});console.log('PASS',scenario,width,route);await page.close();
}writeFileSync(output+'/browser.json',JSON.stringify(results,null,2));}finally{await browser.close();await server.close();}
