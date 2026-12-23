// node dev/audio-reliability/return-browser.mjs
// Real touch gestures, Web Audio nodes and game sounds. Lifecycle faults are injected.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium, devices} from '@playwright/test';
import {resolve} from 'node:path';

const bundle = await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import {AudioManager} from './src/lib/audio/audioManager';
    import {createElement} from 'react';
    import {createRoot} from 'react-dom/client';
    import {flushSync} from 'react-dom';
    import {preloadApprovedSounds} from './src/lib/audio/approvedSounds';
    import {useRun21PlacementAudio} from './src/hooks/useRun21PlacementAudio';
    import {useTriCardAudio} from './src/hooks/useTriCardAudio';
    import {boxingBellCue} from './src/lib/run21/boxingBell';
    import {sound} from './src/components/frolf/sound.mjs';
    function Board({move,draw}){
      const placement=move?{playerId:'test',requestId:String(move)}:null;
      useRun21PlacementAudio('test','run',[],1,true,null,{playerId:'test',placement});
      useTriCardAudio({userId:'test',scope:'tri',epoch:1,active:true,replay:false,
        view:{cards:[],removed:[],waste:draw,stockRemaining:12-draw,phase:'playing'}});
      return null;
    }
    const root=createRoot(document.createElement('div'));
    let move=0,draw=0;
    function render(game){
      if(game==='Run21')move++;
      if(game==='TriTowers')draw++;
      flushSync(()=>root.render(createElement(Board,{move,draw})));
    }
    window.fixture = {AudioManager,preloadApprovedSounds,render,boxingBellCue,sound};
  `},alias:{'@':resolve('src')},loader:{'.wav':'dataurl'},write:false,bundle:true,format:'iife',
  plugins:[{name:'isolated-audio',setup(api){
    api.onResolve({filter:/\/audio\/platformAudio$/},()=>({path:'manager',namespace:'test'}));
    api.onLoad({filter:/.*/,namespace:'test'},()=>({contents:
      'export const platformAudio = { follow: e => window.manager.follow(e), present: e => window.manager.present(e) };'}));
  }}]
});
const browser = await chromium.launch({channel:'msedge'});
try {
  const page = await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1});
  const errors = [];
  page.on('pageerror',e => errors.push(e.message));
  await page.route('**/*', route => route.request().resourceType()==='document'
    ? route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><button id="play">Play</button><button id="audio">Sound</button>'})
    : route.abort());
  await page.goto('https://isolated.invalid/');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.evaluate(async () => {
    const {AudioManager,preloadApprovedSounds,render,boxingBellCue,sound} = window.fixture;
    await preloadApprovedSounds();
    window.outputs=[]; window.contexts=[]; window.offset=0; window.resumes=0;
    const Native = AudioContext;
    window.AudioContext = class extends Native {
      constructor(){super();contexts.push(this);}
      createGain(){
        const gain=super.createGain(),connect=gain.connect.bind(gain);
        gain.connect=(destination,...args)=>{
          if(destination!==this.destination)return connect(destination,...args);
          const monitor=this.createAnalyser();
          monitor.fftSize=32768;
          connect(monitor);
          outputs.push(monitor);
          return monitor.connect(destination);
        };
        return gain;
      }
    };
    const nativeNow=performance.now.bind(performance);
    const now=performance.now=()=>nativeNow()+offset;
    window.manager=new AudioManager({
      createContext:()=>new AudioContext(),now,storage:()=>sessionStorage,document:()=>document,
      loadPreference:async()=>true,
      playbackSession:{activate(){},release(){},observe(stop,start){window.interrupt=stop;window.recover=start;return ()=>{};}}
    });
    manager.install();manager.setUser('test');
    render();
    window.controller=new AbortController();
    const frolf=sound(document.querySelector('#audio'),controller.signal);
    let id=0;
    document.querySelector('#play').onclick=()=>{
      const userId='test',startedAt=now();
      if(window.game==='Frolf'){frolf.unlock();frolf.play('release');return;}
      if(window.game==='Run21'||window.game==='TriTowers')render(window.game);
      else{
        manager.request({userId,id:'run21-bell:'+ ++id,expiresAt:startedAt+2000,cue:boxingBellCue});
      }
    };
  });
  async function play(game,reason){
    const before=await page.evaluate(name=>{window.game=name;return outputs.length;},game);
    await page.locator('#play').tap();
    await page.waitForFunction(i=>{
      const monitor=outputs[i];
      if(!monitor)return false;
      const data=new Float32Array(monitor.fftSize);
      monitor.getFloatTimeDomainData(data);
      return data.some(x=>Math.abs(x)>0.00001);
    },before,{timeout:4000});
    assert.equal(await page.evaluate(()=>outputs.length),before+1);
    console.log(game,reason,'one output with signal');
  }
  await play('Frolf','release');
  await page.evaluate(async()=>{
    const [platform,course]=contexts;
    controller.abort();
    if(course.state!=='closed')throw Error('Frolf graph survived exit');
    manager.acquireGameplay();
    await platform.suspend();
    platform.resume=()=>{resumes++;return new Promise(()=>{});};
    window.dispatchEvent(new Event('pageshow'));
    window.dispatchEvent(new Event('focus'));
  });
  await play('Run21','first tap after Frolf and a stuck resume');
  assert.deepEqual(await page.evaluate(()=>[resumes,contexts.filter(c=>c.state!=='closed').length]),[1,1]);
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pageshow'));
    window.dispatchEvent(new Event('app:page-resumed'));
  });
  await play('TriTowers','app switch');
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    offset+=45*60*1000;
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.evaluate(()=>fixture.render()); // Establish the recovered board without a sound.
  await play('Run21','simulated 45-minute lock and unlock');
  await page.evaluate(()=>{interrupt();recover();});
  await play('Bell','audio session recovery');
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await play('Run21','visible tap after missing pageshow');
  await page.evaluate(async()=>{await contexts.at(-1).close();});
  await play('TriTowers','closed device');
  const count=await page.evaluate(()=>{manager.setPreference('test',false);window.dispatchEvent(new Event('pageshow'));return outputs.length;});
  await page.locator('#play').tap();
  assert.deepEqual(await page.evaluate(()=>[outputs.length,contexts.filter(c=>c.state!=='closed').length]),[count,0]);
  assert.deepEqual(errors,[]);
  console.log('Muted return silent, no live contexts, no page errors.');
} finally {await browser.close();}
