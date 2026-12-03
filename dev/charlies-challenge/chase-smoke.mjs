import {chromium} from '@playwright/test';
import fs from 'node:fs';import assert from 'node:assert/strict';
const full=!process.argv.includes('--first'),hero=process.argv.find(x=>x.startsWith('--hero='))?.split('=')[1]??'blue';
const folder='dev/charlies-challenge/evidence';
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const page=await context.newPage(),cdp=await context.newCDPSession(page),errors=[],requests=[],seen=[],windows=[];
let view,windupAt=0,lastCue='';const events=[],returns=[],scrolling=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',async r=>{if(!r.url().endsWith('/__charlie'))return;const data=await r.json().catch(()=>null);if(data?.phase){view=data;events.push({id:`charlie:${data.id}:${data.eventId}`,event:data.event,phase:data.phase,at:Date.now()});const key=data.phase+':'+data.stage+':'+data.cycle+':'+data.cue;if(key!==lastCue){lastCue=key;seen.push(key);if(data.phase==='battle'&&data.cue==='windup')windupAt=Date.now();if(data.phase==='battle'&&data.cue==='open'&&windupAt)windows.push(Date.now()-windupAt);}}requests.push({status:r.status(),intent:r.request().postDataJSON()?.intent});});
page.setDefaultTimeout(15000);
async function swipe(direction){
 const box=await page.locator('.cc-scene').boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.75;
 const dx=direction==='left'?-90:direction==='right'?90:0,dy=direction==='up'?-90:direction==='down'?90:0;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let i=1;i<=3;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/3,y:y+dy*i/3}]});await page.waitForTimeout(25);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function answer(wrong=false){const [a,op,b]=view.question.text.split(' '),n=op==='+'?+a+(+b):op==='−'?+a-(+b):+a*(+b);await page.getByRole('button',{name:String(wrong?view.question.choices.find(v=>v!==n):n),exact:true}).click();}
try{
 await page.addInitScript(()=>{
 window.__sound={requests:[],nodes:[],current:null};
 for(const [method,kind] of [['createOscillator','tone'],['createBufferSource','noise']]){const original=AudioContext.prototype[method];AudioContext.prototype[method]=function(...args){const node=original.apply(this,args),start=node.start;node.start=function(...a){window.__sound.nodes.push({id:window.__sound.current,kind,state:this.context.state,at:performance.timeOrigin+performance.now()});return start.apply(this,a);};return node;};}
});
 await page.goto('http://127.0.0.1:4327/arcade/charlies-challenge',{waitUntil:'networkidle'});
 await page.evaluate(async()=>{const {platformAudio}=await import('/src/lib/audio/platformAudio.ts');platformAudio.install();platformAudio.setUser('00000000-cccc-4000-8000-000000000001');await new Promise(r=>setTimeout(r,50));platformAudio.setPreference('00000000-cccc-4000-8000-000000000001',true);const request=platformAudio.request.bind(platformAudio);platformAudio.request=e=>{window.__sound.current=e.id;window.__sound.requests.push({id:e.id,duration:e.cue.durationMs,window:e.expiresAt-performance.now(),at:performance.timeOrigin+performance.now()});return request(e);};});
 const resume=page.getByRole('button',{name:'Resume your adventure'});
 if(await resume.count()){
  await resume.click();await page.waitForTimeout(250);if(await page.getByRole('button',{name:'Begin the challenge'}).count()){}else{await page.locator('[data-phase]').waitFor();
  await page.getByRole('button',{name:'Exit',exact:true}).click();await page.getByRole('button',{name:'End run',exact:true}).click();await page.getByRole('button',{name:'Begin the challenge'}).waitFor();}
 }
 await page.locator('.cc-hero-choice').nth(['blue','red','purple','orange'].indexOf(hero)).click();
 await page.getByRole('button',{name:'Begin the challenge'}).click();await page.locator('[data-phase="question"]').waitFor();
 assert.equal(view.ruleset,'charlies-challenge/3');assert.equal(view.energy,100);assert.equal(view.lives,3);
 await page.screenshot({path:folder+'/vertical-question-'+hero+'.png'});
 let wrongDone=!full,lastAction='',start=Date.now(),chaseCaptured=false,dodgeCaptured=false,attackCaptured=false;
 const xPositions=[],crossings=[],pizzas=[];let crossing=null,pizzaStage=-1;
 while(Date.now()-start<300000&&view?.status==='active'){
  const s=view;
  if(!full&&s.bosses===1)break;
  if(s.phase==='question'){await answer(!wrongDone);wrongDone=true;}
  else if(s.phase==='chase'){
   if(crossing&&Date.now()>crossing.at+150&&Date.now()<crossing.at+650){
    const object=page.locator('[data-obstacle-index="'+crossing.index+'"]');assert.equal(await object.count(),1,'obstacle must visibly exit after crossing');assert.equal(await object.getAttribute('data-passed'),'true');
    const action=await page.locator('.cc-avatar').getAttribute('data-action');assert.equal(action,crossing.index%2?'duck':'jump');
    await page.screenshot({path:folder+'/chase-crossing-'+crossing.index+'-'+s.stage+'.png'});crossings.push(crossing);crossing=null;
   }
   const pizzaAt=s.phaseAt+s.config.rules.chaseMs-800;
   if(Date.now()>pizzaAt-2300&&Date.now()<pizzaAt-1900&&pizzaStage!==s.stage){pizzaStage=s.stage;assert.equal(await page.locator('.cc-pizza-approach[data-collected="false"]').count(),1);pizzas.push({stage:s.stage,lead:pizzaAt-Date.now()});await page.screenshot({path:folder+'/chase-pizza-ahead-'+s.stage+'.png'});}
   if(s.event==='pizza'&&Date.now()<pizzaAt+500){assert.equal(await page.locator('.cc-pizza-approach[data-collected="true"]').count(),1);assert.notEqual(await page.locator('.cc-avatar').getAttribute('data-action'),'duck');}
   if(!chaseCaptured){chaseCaptured=true;const ground=await page.locator('.cc-world-ground').boundingBox(),haze=await page.locator('.cc-world-haze').boundingBox();await page.waitForTimeout(350);const later=await page.locator('.cc-world-ground').boundingBox(),laterHaze=await page.locator('.cc-world-haze').boundingBox();assert.ok(later.y-ground.y>5);assert.ok(laterHaze.y-haze.y>0&&laterHaze.y-haze.y<later.y-ground.y);scrolling.push({ground:later.y-ground.y,haze:laterHaze.y-haze.y});await page.screenshot({path:folder+'/vertical-walk-'+hero+'.png'});assert.equal(await page.getByRole('button',{name:/Jump|Duck/}).count(),0);}
   const due=s.phaseAt+3000+s.obstacle*(s.config.rules.chaseMs-6500)/Math.max(1,s.config.rules.obstacles-1),key=s.phaseAt+':'+s.obstacle;
   if(s.obstacle<s.config.rules.obstacles&&due-Date.now()<700&&due>Date.now()&&key!==lastAction){lastAction=key;crossing={at:due,index:s.obstacle};await swipe(s.obstacle%2===0?'up':'down');await page.waitForTimeout(100);await page.screenshot({path:folder+`/vertical-${s.obstacle%2===0?'jump':'duck'}-${hero}.png`});}
  }else if(s.phase==='battle'){
   const key=s.phaseAt+':'+s.cycle+':'+s.cue;
   if(s.cue==='windup'&&key!==lastAction){
    lastAction=key;const count=requests.filter(r=>r.intent).length;await swipe('up');assert.equal(requests.filter(r=>r.intent).length,count,'up is ignored during the dodge warning');assert.equal(await page.getByRole('button',{name:'Dodge',exact:true}).count(),0);
    const before=await page.locator('.cc-avatar').boundingBox();await swipe(s.blockedSide==='left'?'right':'left');await page.waitForTimeout(240);
    const after=await page.locator('.cc-avatar').boundingBox();if(before&&after)xPositions.push(Math.abs(after.x-before.x));
    await page.waitForTimeout(800);assert.notEqual(await page.locator('.cc-avatar').getAttribute('data-lane'),'center','hold through the center threat');
    if(!dodgeCaptured||s.stage===2){dodgeCaptured=true;await page.screenshot({path:folder+`/vertical-dodge-${s.stage}-${s.cycle}-${hero}.png`});}
   }else if(s.cue==='open'&&key!==lastAction){lastAction=key;assert.equal(await page.getByRole('button',{name:'Attack',exact:true}).count(),0);const count=requests.filter(r=>r.intent).length;await swipe('down');await swipe('left');assert.equal(requests.filter(r=>r.intent).length,count,'only up attacks during the opening');await page.waitForTimeout(650);assert.equal(await page.locator('.cc-avatar').getAttribute('data-lane'),'center');returns.push({stage:s.stage,cycle:s.cycle});await swipe('up');if(!attackCaptured){attackCaptured=true;await page.waitForTimeout(100);await page.screenshot({path:folder+'/vertical-attack-'+hero+'.png'});}}
  }
  await page.waitForTimeout(60);
 }
 assert.equal(view.bosses,full?3:1);if(full){assert.equal(view.phase,'victory');assert.equal(view.firstAnswers,2);}
 assert.equal(view.energy,100);assert.equal(view.lives,3);assert.ok(xPositions.some(x=>x>60),'dodge must translate visibly into another lane');
 assert.ok(windows.every(x=>x>=2000),JSON.stringify(windows));assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.status===200),JSON.stringify(requests.filter(r=>r.status!==200)));
 assert.equal(await page.evaluate(()=>window.scrollY),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:folder+'/vertical-finish-'+hero+'.png'});
 assert.equal(crossings.length,full?6:2);assert.equal(pizzas.length,full?3:1);assert.ok(pizzas.every(p=>p.lead>=1900));
 const sounds=await page.evaluate(()=>window.__sound);for(const event of (full?['dodge','attack','defeat','victory','chase']:['dodge','attack','defeat','chase'])){const ids=events.filter(e=>e.event===event).map(e=>e.id);assert.ok(sounds.nodes.some(n=>ids.includes(n.id)&&n.state==='running'),'native audio missing for '+event);}
 for(const r of sounds.requests)assert.ok(r.window>=r.duration+200,'cue window must fit the complete sound');
 const correctIds=events.filter(e=>e.event==='chase').map(e=>e.id);assert.ok(correctIds.some(id=>sounds.nodes.filter(n=>n.id===id&&n.kind==='tone').length===3));
 const dodgeIds=events.filter(e=>e.event==='dodge').map(e=>e.id);assert.ok(dodgeIds.some(id=>sounds.nodes.some(n=>n.id===id&&n.kind==='noise')));
 const attackIds=events.filter(e=>e.event==='attack').map(e=>e.id);assert.ok(attackIds.some(id=>sounds.nodes.filter(n=>n.id===id&&n.kind==='tone').length===2),'attack has a distinct resonant knock');assert.ok(dodgeIds.every(id=>sounds.nodes.filter(n=>n.id===id&&n.kind==='tone').length===0),'dodge stays an airy swish');
 fs.writeFileSync(folder+'/chase-smoke-'+(full?'full':'first')+'.json',JSON.stringify({scrolling,returns,crossings,pizzas,sounds,events,errors,final:view},null,2));
 fs.writeFileSync(folder+`/vertical-${full?'full':'first'}-${hero}.json`,JSON.stringify({seen,windows,xPositions,errors,requests,final:view},null,2));
 console.log('PASS '+(full?'full game, Bazooka, three bosses':'first math gate, chase and boss')+': real touch gestures, 100 energy, 3 lives, visible lane movement, >=2s observed tells, no scroll, no browser/API errors');
}catch(error){fs.writeFileSync(folder+'/vertical-browser-failure.json',JSON.stringify({error:String(error),errors,requests,view,sounds:await page.evaluate(()=>window.__sound),events,returns,scrolling},null,2));await page.screenshot({path:folder+'/vertical-failure.png'}).catch(()=>{});throw error;}finally{await browser.close();}
