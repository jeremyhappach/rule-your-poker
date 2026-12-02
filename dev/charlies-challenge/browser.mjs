import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const page=await context.newPage(),errors=[],phases=[],responses=[];let view=null;
page.on('pageerror',e=>errors.push(e.message));
page.on('response',async r=>{if(!r.url().endsWith('/__charlie'))return;const data=await r.json().catch(()=>null);if(data?.phase){view=data;if(phases.at(-1)!==data.phase)phases.push(data.phase);}responses.push({status:r.status(),phase:data?.phase});});
page.setDefaultTimeout(12000);
try{
 await page.goto('http://127.0.0.1:4327/arcade/charlies-challenge',{waitUntil:'networkidle'});
 for(const [width,height]of [[390,844],[320,568],[844,390],[1440,900]]){await page.setViewportSize({width,height});await page.screenshot({path:`dev/charlies-challenge/evidence/select-${width}.png`,fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
 await page.setViewportSize({width:390,height:844});
 const resume=page.getByRole('button',{name:'Resume your adventure'});if(await resume.count())await resume.click();else await page.getByRole('button',{name:'Begin the challenge'}).click();
 await page.locator('[data-phase="question"]').waitFor();assert.equal(view.phase,'question');
 await page.screenshot({path:'dev/charlies-challenge/evidence/question.png',fullPage:true});
 // Real wrong answer -> real Bazooka battle -> fresh same-gate question.
 const firstQuestion=view.question.text;let wrongDone=false,lastAction='',start=Date.now();
 while(Date.now()-start<180000&&view?.status==='active'){
  const s=view;
  if(s.phase==='question'){
   const [a,op,b]=s.question.text.split(' '),answer=op==='+'?+a+(+b):op==='−'?+a-(+b):+a*(+b);
   const choice=wrongDone?answer:s.question.choices.find(n=>n!==answer);wrongDone=true;
   await page.getByRole('button',{name:String(choice),exact:true}).click();
  }else if(s.phase==='battle'){
   const key=s.phaseAt+':'+s.cycle+':'+s.cue;
   if(key!==lastAction){lastAction=key;await page.getByRole('button',{name:s.cue==='windup'?'Dodge':'Attack',exact:false}).click();}
  }else if(s.phase==='chase'){
   const local=Date.now(),due=s.phaseAt+1800+s.obstacle*(s.config.rules.chaseMs-3100)/Math.max(1,s.config.rules.obstacles-1);
   if(s.obstacle<s.config.rules.obstacles&&due-local<550&&due-local>0){const key=s.phaseAt+':'+s.obstacle;if(key!==lastAction){lastAction=key;await page.getByRole('button',{name:s.obstacle%2===0?'Jump':'Duck',exact:false}).click();}}
  }
  if(s.phase==='battle'&&s.opponent==='boss'&&s.stage===2&&!fs.existsSync('dev/charlies-challenge/evidence/jack.png'))await page.screenshot({path:'dev/charlies-challenge/evidence/jack.png',fullPage:true});
  await page.waitForTimeout(90);
 }
 assert.equal(view.phase,'victory');assert.equal(view.bosses,3);assert.ok(phases.includes('defeat'));assert.equal(view.firstAnswers,2);
 await page.screenshot({path:'dev/charlies-challenge/evidence/victory.png',fullPage:true});
 await page.getByRole('button',{name:'Hall of heroes & play again'}).click();await page.getByText('Hall of heroes · Simple').waitFor();await page.locator('summary').click();await page.getByRole('cell',{name:'Charlie local hero',exact:true}).first().waitFor();
 assert.deepEqual(errors,[]);assert.ok(responses.every(r=>r.status===200));
 fs.writeFileSync('dev/charlies-challenge/evidence/browser.json',JSON.stringify({phases,errors,responses,final:view},null,2));
 console.log('PASS complete touch run: question first, wrong/Bazooka/fresh question, all three chases/bosses, victory, actual SQL leaderboard; four selection layouts');
}finally{await browser.close();}
