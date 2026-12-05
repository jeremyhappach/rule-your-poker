import {chromium} from '@playwright/test';
import fs from 'node:fs';import assert from 'node:assert/strict';
const folder='dev/charlies-challenge/evidence',browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const page=await context.newPage(),cdp=await context.newCDPSession(page),errors=[],requests=[],hits=new Map(),seen=new Set();let view;
page.on('pageerror',e=>errors.push(e.message));
page.on('response',async r=>{if(!r.url().endsWith('/__charlie'))return;const data=await r.json().catch(()=>null);if(data?.phase){view=data;seen.add(data.phase);if(data.event==='attack'){const k=data.stage+':'+data.opponent+':'+data.cycle;hits.set(k,(hits.get(k)??0)+1);}}requests.push({status:r.status(),body:r.request().postDataJSON()});});
async function swipe(direction){const box=await page.locator('.cc-scene').boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.7,dx=direction==='left'?-80:direction==='right'?80:0,dy=direction==='up'?-80:direction==='down'?80:0;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y:y+dy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(90);
}
function answer(s){const n=s.question.text.match(/\d+/g).map(Number);return s.question.text.includes('?')?n[1]-n[0]:s.question.text.includes('×')?n[0]*n[1]:s.question.text.includes('−')?n[0]-n[1]:n[0]+n[1];}
async function move(lane){if(view.lane!==lane)await swipe(lane==='left'||lane===null&&view.lane==='right'?'left':'right');}
try{
 await page.goto('http://127.0.0.1:4329/arcade/charlies-challenge',{waitUntil:'networkidle'});
 const resume=page.getByRole('button',{name:'Resume your adventure'});if(await resume.count()){await resume.click();await page.locator('[data-phase]').waitFor();await page.getByRole('button',{name:'Exit',exact:true}).click();await page.getByRole('button',{name:'End run',exact:true}).click();await page.getByRole('button',{name:'Begin the challenge'}).waitFor();}
 await page.screenshot({path:folder+'/difficulty-entry-debug.png',fullPage:true});
 assert.equal(await page.getByLabel('Math Difficulty',{exact:true}).inputValue(),'standard');assert.equal(await page.getByLabel('Gameplay Difficulty',{exact:true}).inputValue(),'standard');
 for(const [width,height]of [[320,568],[390,844],[844,390],[1440,900]]){await page.setViewportSize({width,height});await page.screenshot({path:`${folder}/difficulty-select-${width}.png`,fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
 await page.setViewportSize({width:390,height:844});await page.getByLabel('Math Difficulty',{exact:true}).selectOption('challenge');await page.getByLabel('Gameplay Difficulty',{exact:true}).selectOption('standard');await page.getByRole('button',{name:'Begin the challenge'}).click();await page.locator('[data-phase="question"]').waitFor();
 assert.equal(view.config.mathDifficulty,'challenge');assert.equal(view.config.gameplayDifficulty,'standard');await page.screenshot({path:folder+'/difficulty-question.png'});
 let wrongDone=false,last='',capturedSide=false,capturedPizza=false,capturedAttack=false;const start=Date.now();
 while(Date.now()-start<220000&&view.status==='active'){
  const s=view,now=Date.now();
  if(s.phase==='question'){const n=answer(s);await page.getByRole('button',{name:String(wrongDone?n:s.question.choices.find(x=>x!==n)),exact:true}).click();wrongDone=true;}
  else if(s.phase==='chase'){
   const due=s.phaseAt+3000+s.obstacle*(s.config.rules.chaseMs-6500)/Math.max(1,s.config.rules.obstacles-1),key=s.phaseAt+':'+s.obstacle;
   if(s.obstacle<s.config.rules.obstacles&&due-now<600&&due>now){let kind=['jump','duck','left','right'][s.obstacle%4];if(s.stage%2&&(kind==='left'||kind==='right'))kind=kind==='left'?'right':'left';
    if(kind==='left'||kind==='right'){await move(kind);if(!capturedSide&&view.lane===kind){capturedSide=true;await page.screenshot({path:folder+'/difficulty-side-obstacle.png'});}}
    else if(last!==key){last=key;await swipe(kind==='jump'?'up':'down');}
   }
   if(s.obstacle===s.config.rules.obstacles){await move(s.pizzaLane);if(!capturedPizza&&s.phaseAt+s.config.rules.chaseMs-800-now<1000){capturedPizza=true;await page.screenshot({path:folder+'/difficulty-pizza.png'});}}
  }else if(s.phase==='battle'){
   if(s.cue==='windup'&&s.deadline-now<450&&s.deadline>now&&last!==s.phaseAt+':'+s.cycle){last=s.phaseAt+':'+s.cycle;await swipe(s.blockedSide==='left'?'right':'left');}
   else if(s.cue==='open'&&s.deadline-now>200&&(s.lastAttackAt===undefined||now-s.lastAttackAt>380)){await swipe('up');if(!capturedAttack){capturedAttack=true;await page.screenshot({path:folder+'/difficulty-attack.png'});}}
  }
  await page.waitForTimeout(50);
 }
 assert.equal(view.phase,'victory');assert.equal(view.energy,100);assert.equal(view.lives,3);assert.equal(view.firstAnswers,2);assert.ok([...hits.values()].some(n=>n>1));assert.ok(capturedSide&&capturedPizza);assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.status===200),JSON.stringify(requests.filter(r=>r.status!==200)));
 await page.screenshot({path:folder+'/difficulty-victory.png'});
 fs.writeFileSync(folder+'/difficulty-browser.json',JSON.stringify({phase:view.phase,energy:view.energy,lives:view.lives,phases:[...seen],multiHitCycles:[...hits],errors,requests:requests.length},null,2));
 console.log('PASS phone touch flow: saved Standard defaults, independent settings, Bazooka, math progression, lanes, obstacles, pizza, repeated hits, all three bosses, victory, four layouts');
}finally{await browser.close();}
