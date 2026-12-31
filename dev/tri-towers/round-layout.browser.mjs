import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react-swc';

const server=await createServer({configFile:false,cacheDir:'qualification.local/tri-layout/vite',plugins:[react()],
 resolve:{alias:{'@':resolve('src')}},define:{__BUILD_HASH__:'"local"',__APP_BUILD_SHA__:'"local"',__BUILD_TIMESTAMP__:'"local"',__RUN21_APP_TEST_LANE__:false},
 server:{host:'127.0.0.1',port:15543,hmr:false,watch:null}});
let browser;
try{
 await server.listen();
 const url=server.resolvedUrls.local[0];
 const html=await server.transformIndexHtml('/','<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="/dev/tri-towers/round-layout.tsx"></script>');
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({isMobile:true,hasTouch:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const target=route.request().url();
  if(target===url)return route.fulfill({contentType:'text/html',body:html});
  return target.startsWith(url)?route.continue():route.abort();
 });
 await page.goto(url);
 await page.waitForFunction(()=>typeof window.project==='function');
 const geometry=()=>page.evaluate(()=>['.tri-shared-board','.tri-gameplay-top','.tri-tableau','.tri-deck-row','.tri-stock','.tri-waste','.tri-take-slot'].map(selector=>{
  const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();
  return {selector,x,y,width,height};
 }));
 const tap=async(selector,intent)=>{
  await page.locator(selector).tap();
  assert.deepEqual(await page.evaluate(()=>window.lastIntent),intent);
 };
 let checks=0;
 for(const [width,height] of [[320,568],[390,844],[844,390],[820,1180],[1180,820],[1440,900]]){
  await page.setViewportSize({width,height});
  for(const mode of ['Async','Arcade','Live']){
   const show=async(...args)=>page.evaluate(async args=>{
    window.lastIntent=null;
    window.project(...args);
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
   },[mode,...args]);
   let initial;
   for(const round of [1,2,3]){
    await show('intro',round);
    initial??=await geometry();
    const stable=async phase=>assert.deepEqual(await geometry(),initial,[width,height,mode,round,phase].join(' '));
    await stable('intro');
    await show('ready',round);
    await stable('ready');
    assert.equal(await page.locator('.tri-take-score').count(),0);
    await tap('.tri-stock',{type:'draw'});
    await stable('pending draw');
    await show('playing',round);
    await stable('timer and Take Score');
    assert.ok(await page.getByLabel('Round time remaining',{exact:true}).isVisible());
    await tap('[data-tri-card="18"]',{type:'remove',index:18});
    await show('playing',round,true);
    await stable('first removal');
    await tap('.tri-take-score',{type:'take_score'});
    for(const elapsed of [0,2400,4990]){
     await show('stage_complete',round,true,elapsed);
     await stable('score '+elapsed);
    }
    checks++;
   }
  }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',checks,'Tri-Towers round layouts with deck, card and Take Score taps');
}finally{await browser?.close();await server.close();}
