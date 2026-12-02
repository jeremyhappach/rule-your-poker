import {chromium} from '@playwright/test';
import fs from 'node:fs';import assert from 'node:assert/strict';
const full=process.argv.includes('--full'),hero=process.argv.find(x=>x.startsWith('--hero='))?.split('=')[1]??'blue';
const folder='dev/charlies-challenge/evidence';
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const page=await context.newPage(),cdp=await context.newCDPSession(page),errors=[],requests=[],seen=[],windows=[];
let view,windupAt=0,lastCue='';
page.on('pageerror',e=>errors.push(e.message));
page.on('response',async r=>{if(!r.url().endsWith('/__charlie'))return;const data=await r.json().catch(()=>null);if(data?.phase){view=data;const key=data.phase+':'+data.stage+':'+data.cycle+':'+data.cue;if(key!==lastCue){lastCue=key;seen.push(key);if(data.phase==='battle'&&data.cue==='windup')windupAt=Date.now();if(data.phase==='battle'&&data.cue==='open'&&windupAt)windows.push(Date.now()-windupAt);}}requests.push({status:r.status(),intent:r.request().postDataJSON()?.intent});});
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
 await page.goto('http://127.0.0.1:4327/arcade/charlies-challenge',{waitUntil:'networkidle'});
 const resume=page.getByRole('button',{name:'Resume your adventure'});
 if(await resume.count()){
  await resume.click();await page.locator('[data-phase]').waitFor();
  await page.getByRole('button',{name:'Exit',exact:true}).click();await page.getByRole('button',{name:'End run',exact:true}).click();await page.getByRole('button',{name:'Begin the challenge'}).waitFor();
 }
 await page.locator('.cc-hero-choice').nth(['blue','red','purple','orange'].indexOf(hero)).click();
 await page.getByRole('button',{name:'Begin the challenge'}).click();await page.locator('[data-phase="question"]').waitFor();
 assert.equal(view.ruleset,'charlies-challenge/2');assert.equal(view.energy,100);assert.equal(view.lives,3);
 await page.screenshot({path:folder+'/vertical-question-'+hero+'.png'});
 let wrongDone=!full,lastAction='',start=Date.now(),chaseCaptured=false,dodgeCaptured=false,attackCaptured=false;
 const xPositions=[];
 while(Date.now()-start<240000&&view?.status==='active'){
  const s=view;
  if(!full&&s.bosses===1)break;
  if(s.phase==='question'){await answer(!wrongDone);wrongDone=true;}
  else if(s.phase==='chase'){
   if(!chaseCaptured){chaseCaptured=true;await page.screenshot({path:folder+'/vertical-walk-'+hero+'.png'});assert.equal(await page.getByRole('button',{name:/Jump|Duck/}).count(),0);}
   const due=s.phaseAt+1800+s.obstacle*(s.config.rules.chaseMs-3100)/Math.max(1,s.config.rules.obstacles-1),key=s.phaseAt+':'+s.obstacle;
   if(s.obstacle<s.config.rules.obstacles&&due-Date.now()<700&&due>Date.now()&&key!==lastAction){lastAction=key;await swipe(s.obstacle%2===0?'up':'down');await page.waitForTimeout(100);await page.screenshot({path:folder+`/vertical-${s.obstacle%2===0?'jump':'duck'}-${hero}.png`});}
  }else if(s.phase==='battle'){
   const key=s.phaseAt+':'+s.cycle+':'+s.cue;
   if(s.cue==='windup'&&key!==lastAction){
    lastAction=key;assert.equal(await page.getByRole('button',{name:'Dodge',exact:true}).count(),0);
    const before=await page.locator('.cc-avatar').boundingBox();await swipe(s.blockedSide==='left'?'right':'left');await page.waitForTimeout(240);
    const after=await page.locator('.cc-avatar').boundingBox();if(before&&after)xPositions.push(Math.abs(after.x-before.x));
    if(!dodgeCaptured||s.stage===2){dodgeCaptured=true;await page.screenshot({path:folder+`/vertical-dodge-${s.stage}-${s.cycle}-${hero}.png`});}
   }else if(s.cue==='open'&&key!==lastAction){lastAction=key;await page.getByRole('button',{name:'Attack',exact:true}).click();if(!attackCaptured){attackCaptured=true;await page.waitForTimeout(100);await page.screenshot({path:folder+'/vertical-attack-'+hero+'.png'});}}
  }
  await page.waitForTimeout(60);
 }
 assert.equal(view.bosses,full?3:1);if(full){assert.equal(view.phase,'victory');assert.equal(view.firstAnswers,2);}
 assert.equal(view.energy,100);assert.equal(view.lives,3);assert.ok(xPositions.some(x=>x>60),'dodge must translate visibly into another lane');
 assert.ok(windows.every(x=>x>=2000),JSON.stringify(windows));assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.status===200),JSON.stringify(requests.filter(r=>r.status!==200)));
 assert.equal(await page.evaluate(()=>window.scrollY),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:folder+'/vertical-finish-'+hero+'.png'});
 fs.writeFileSync(folder+`/vertical-${full?'full':'first'}-${hero}.json`,JSON.stringify({seen,windows,xPositions,errors,requests,final:view},null,2));
 console.log('PASS '+(full?'full game, Bazooka, three bosses':'first math gate, chase and boss')+': real touch gestures, 100 energy, 3 lives, visible lane movement, >=2s observed tells, no scroll, no browser/API errors');
}catch(error){fs.writeFileSync(folder+'/vertical-browser-failure.json',JSON.stringify({error:String(error),errors,requests,view},null,2));await page.screenshot({path:folder+'/vertical-failure.png'}).catch(()=>{});throw error;}finally{await browser.close();}
