import {baseline} from './baseline.mjs';
import {connect} from '../async-words/local.mjs';
import {build} from 'vite';
import react from '@vitejs/plugin-react-swc';
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
const base='5e7a200bdf5f14c437bba69622ed7b10efdb62b2',results=process.env.AFTER_ONLY?JSON.parse(readFileSync('qualification.local/browser.json')).filter(r=>r.phase==='before'):[];
const browser=await chromium.launch({channel:'msedge'}),dbClient=await connect('p1_lobby_6e72');
const query=async(sql,args)=>(await dbClient.query(sql,args)).rows?.[0]?.v;
try{for(const phase of process.env.AFTER_ONLY?['after']:['before','after']){
 const outDir=resolve('qualification.local/browser-'+phase);
 if(!process.env.REUSE_BUILD)await build({configFile:false,publicDir:false,logLevel:'error',
  resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/async-lobby/transport.js')},{find:'@',replacement:resolve('src')}]},
  plugins:[react(),{name:'baseline',enforce:'pre',load(id){
   const path=relative('.',id).replaceAll('\\','/');
   if(phase==='before'&&/^src\/components\/delayed\/(AsyncHistory|NotificationBell|AsyncActivity)\.tsx$/.test(path))
    return execFileSync('git',['show',base+':'+path],{encoding:'utf8'});
  },transform(code,id){
   if(id.endsWith('/src/pages/Delayed.tsx'))return code.replace(/function MatchListContent\([^)]*\)\s*\{/,match=>match+' window.cardRenders=(window.cardRenders||0)+1;');
  }}],build:{outDir,cssCodeSplit:false,rollupOptions:{input:resolve('dev/async-lobby/browser.jsx'),output:{entryFileNames:'main.js',assetFileNames:'assets/[name][extname]'}}}});
 for(const size of [100,1000,10000]){
  const {data,times}=JSON.parse(readFileSync('qualification.local/'+phase+size+'.json'));
  const db=times.sort((a,b)=>a-b)[2];
  await query('begin');await query(baseline);await query("set local fixture.size='"+size+"'");
  await query(readFileSync('dev/async-lobby/fixture.sql','utf8'));
  if(phase==='after')await query(readFileSync('supabase/migrations/20261211010000_async_lobby_cards.sql','utf8'));
  // Replay the independent, empty notification read so it never queues behind
  // the lobby on the single rollback-only fixture connection.
  const t=performance.now(),notice=await query('select public.platform_notification_center() v'),noticeMs=performance.now()-t;
  const server=createServer(async(req,res)=>{
   if(req.url.startsWith('/rpc/')){
    res.setHeader('Content-Type','application/json');
    let body='';for await(const chunk of req)body+=chunk;
    const args=JSON.parse(body||'{}');
    let value,delay=120;
    if(req.url==='/rpc/delayed_lobby')value=await query('select public.delayed_lobby() v');
    else if(req.url==='/rpc/platform_notification_center'){value=notice;delay+=noticeMs;}
    else if(req.url==='/rpc/delayed_archive_page')value=await query('select public.delayed_archive_page($1,$2,$3) v',[args.p_profile,args.p_before,args.p_before_id]);
    else throw Error('Unexpected RPC '+req.url);
    return setTimeout(()=>res.end(JSON.stringify(value)),delay);
   }
   if(req.url==='/'||req.url==='/delayed'){res.setHeader('Content-Type','text/html');return res.end('<meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/style.css"><div id="root"></div><script type="module" src="/main.js"></script>');}
   const path=resolve(outDir,'.'+req.url);
   if(!path.startsWith(outDir+'\\')||!existsSync(path)){res.statusCode=404;return res.end();}
   res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'application/octet-stream');res.end(readFileSync(path));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{for(const mode of ['cold','warm'])for(let run=0;run<3;run++){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
   page.on('pageerror',e=>console.error(e.message));
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
   await page.addInitScript(()=>{
    window.start=0;window.cardRenders=0;window.frames=[];window.commits=0;
    new MutationObserver(()=>window.commits++).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});
    document.addEventListener('click',e=>{if(!e.target.closest('a[href="/delayed"]'))return;window.start=performance.now();window.events=[];window.commits=0;window.cardRenders=0;},true);
    function sample(){
     const cards=[...document.querySelectorAll('.midnight-match')];
     if(cards.length&&location.pathname==='/delayed'){
      const state=JSON.stringify([document.querySelector('a[href="/delayed"]')?.textContent,cards.map(c=>[c.dataset.turn,c.innerText,getComputedStyle(c).backgroundImage,c.querySelector('a')?.pathname])]);
      if(window.frames.at(-1)?.state!==state)window.frames.push({state,ms:performance.now()-window.start,commits:window.commits,renders:window.cardRenders});
     }
     requestAnimationFrame(sample);
    }requestAnimationFrame(sample);
   });
   await page.goto('http://127.0.0.1:'+server.address().port+(mode==='cold'?'/delayed':'/'));
   if(mode==='warm'){await page.waitForFunction(()=>window.events?.filter(([n])=>n==='end delayed_lobby').length>=2);await page.getByRole('link',{name:'Async (3)'}).click();}
   await page.waitForFunction(()=>window.frames.length>0);
   await page.waitForFunction(()=>window.events.filter(([n])=>n==='end delayed_lobby').length>= (window.start?1:2));
   await page.waitForTimeout(150);
   const result=await page.evaluate(()=>({frames:window.frames,events:window.events.map(([n,t])=>[n,Math.round(t-window.start)]),commits:window.commits,renders:window.cardRenders}));
   assert.equal(result.frames.length,1);
   const [badge,cards]=JSON.parse(result.frames[0].state);assert.equal(badge,'Async (3)');assert.equal(cards.length,5);
   for(const [i,[turn,label,color,path]] of cards.entries()){
    assert.equal(turn,i<3?'own':'opponent');assert.ok(label.includes(i<3?'You: 1, Peer: 0':'You: 0, Peer: 1'));
    assert.equal(color.includes('22, 60, 44'),i<3);assert.ok(data.matches.some(m=>path==='/delayed/'+m.id));
   }
   assert.ok(!result.events.some(([n])=>/history|archive|delayed_home/.test(n)));
   assert.ok(result.renders>0);
   await page.locator('.midnight-match a').first().click({trial:true});
   if(phase==='after'&&mode==='cold'&&!run){
    await page.getByRole('tab',{name:'Completed'}).click();
    const rows=page.locator('.delayed-history-card');
    await rows.nth(19).waitFor();assert.equal(await rows.count(),20);
    await page.getByText('Load older async matches').scrollIntoViewIfNeeded();
    await rows.nth(39).waitFor();assert.equal(await rows.count(),40);
    assert.equal(new Set(await rows.locator('a').evaluateAll(links=>links.map(l=>l.pathname))).size,40);
    await page.getByRole('tab',{name:/Active/}).click();
    assert.equal(await page.evaluate(()=>window.events.filter(([n])=>n==='delayed_archive_page').length),2);
   }
   results.push({phase,size,mode,db,noticeMs,...result});console.log(phase,size,mode,Math.round(result.frames[0].ms));
   writeFileSync('qualification.local/browser.json',JSON.stringify(results,null,2));await page.close();
  }}finally{server.closeAllConnections();server.close();await query('rollback');}
 }
}}finally{await dbClient.query('rollback');await dbClient.end();await browser.close();}
