import fs from 'node:fs';import assert from 'node:assert/strict';import {chromium} from '@playwright/test';
import {createRun,applyIntent,advance,project} from './evidence/bundle/src/lib/charliesChallenge/core.mjs';
const browser=await chromium.launch({channel:'msedge',headless:true}),context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),cdp=await context.newCDPSession(page),errors=[],actions=[],cases=[];
page.on('pageerror',e=>errors.push(e.message));let state,revision=0;
await page.route('**/__charlie',async route=>{const b=route.request().postDataJSON();if(b.op==='action'){actions.push(b.intent);state=applyIntent(state,b.intent,Date.now());revision++;}await route.fulfill({json:project(state,revision,Date.now())});});
async function mount(s){state=s;revision++;await page.goto('http://127.0.0.1:4327/arcade/charlies-challenge/run/'+s.id);await page.locator('[data-phase="'+s.phase+'"]').waitFor();}
async function swipe(dx,dy){const b=await page.locator('.cc-scene').boundingBox(),x=b.x+b.width/2,y=b.y+b.height*.7;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=3;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/3,y:y+dy*i/3}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(100);}
const initial=(hero,version)=>createRun('00000000-cccc-4000-8000-000000000010','00000000-cccc-4000-8000-000000000001',hero,'simple',Date.now(),undefined,version);
try{
 for(const hero of ['blue','red','purple','orange']){
  let s=initial(hero);s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},Date.now());await mount(s);
  const n=actions.length;await swipe(90,0);assert.equal(actions.length,n);await swipe(0,-90);assert.equal(actions.at(-1).type,'jump');await page.screenshot({path:`dev/charlies-challenge/evidence/input-${hero}-jump.png`});
  assert.equal(await page.evaluate(()=>scrollY),0);
  s=initial(hero);s=applyIntent(s,{type:'answer',value:s.question.answer+1,questionId:s.question.id},Date.now());s=advance(s,s.deadline);s.updatedAt=s.phaseAt=s.cueAt=Date.now();s.deadline=Date.now()+2400;await mount(s);
  const count=actions.length;await swipe(0,90);assert.equal(actions.length,count);await swipe(-90,0);assert.equal(actions.at(-1).direction,'left');await page.screenshot({path:`dev/charlies-challenge/evidence/input-${hero}-dodge.png`});cases.push(hero);
 }
 await mount(initial('blue','charlies-challenge/1'));assert.equal(state.ruleset,'charlies-challenge/1');
 for(const [width,height] of [[320,568],[390,844],[844,390],[1440,900]]){await page.setViewportSize({width,height});const boxes=await page.locator('.cc-answers button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,bottom:r.bottom,height:r.height};}));assert.ok(boxes.every(r=>r.x>=0&&r.y>=0&&r.bottom<=height&&r.height>=44));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
 let s=initial('orange');s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},Date.now());s=advance(s,s.phaseAt+7400);assert.equal(s.energy,90);assert.equal(s.event,'pizza');await mount(s);await page.getByText('90%',{exact:true}).waitFor();
 s=advance(s,s.deadline);s.energy=20;s=advance(s,s.deadline+2400);assert.equal(s.phase,'retry');assert.equal(s.lives,2);assert.equal(s.energy,100);await mount(s);await page.getByText('Another chance.',{exact:true}).waitFor();
 s=advance(s,Date.now()+1e9);assert.equal(s.lives,0);assert.equal(s.phase,'game_over');
 assert.deepEqual(errors,[]);fs.writeFileSync('dev/charlies-challenge/evidence/vertical-input.json',JSON.stringify({heroes:cases,layouts:4,wrongAxisRejected:true,legacyResume:true,pizza:90,retryLives:2,terminalLives:0,errors},null,2));console.log('PASS four heroes, real touch axis isolation, no scrolling, four layouts, legacy resume, pizza and life recovery presentation');
}finally{await browser.close();}
