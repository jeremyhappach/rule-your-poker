import {chromium,expect} from '@playwright/test'
import assert from 'node:assert/strict'
import {land} from '../../src/lib/darts/precision.mjs'
import {simulate} from '../../src/lib/bowling/precision.mjs'
import {rack} from '../../src/lib/bowling/lane.mjs'

const base=process.argv[2]??'http://127.0.0.1:4248'
const browser=await chromium.launch({channel:'msedge'})
const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
const errors=[],shots=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,160))})
p.on('response',async r=>{
  if(!r.url().endsWith('/api/arcade'))return
  if(!r.ok())errors.push(r.status())
  const saved=await r.json()
  if(saved.delivery)shots.push(saved.delivery)
})
p.setDefaultTimeout(10000)
const action=p.locator('#action'),scene=p.locator('#scene')
const screen=name=>p.screenshot({path:'test-results/throw-tuning/'+name+'.png'})
const button=name=>p.getByRole('button',{name,exact:true})
const tap=async name=>{await expect(action).toHaveText(name);await action.tap()}
const back=()=>p.getByRole('link',{name:'Back to leaderboard'}).tap()
try{
  await p.goto(base+'/arcade')
  await expect(p.getByText('P-Town Arcade')).toBeVisible()
  await screen('home')
  for(const [game,title,start] of [['bowling','P-Town Roll','Start roll'],['darts','Bullseye','Start throw']]){
    await p.getByRole('link',{name:title,exact:true}).tap()
    await button(title+' rules and info').tap()
    const dialog=p.getByRole('dialog')
    await expect(dialog).toContainText(game==='bowling'?'strike':'Lock Height')
    await p.keyboard.press('Escape')
    if(game==='darts')await button('Cricket').tap()
    const launch=button(game==='bowling'?'Start bowling':'Play Cricket')
    await expect(launch).toBeEnabled()
    await screen(game+'-board')
    await launch.tap()
    await expect(action).toHaveText(start)
    const layouts=[]
    const sizes=[[320,568],[375,667],[430,932],[390,844]]
    if(game==='darts')sizes.unshift([768,1024,1.1],[820,1180,1.1],[1024,1366,1.1])
    for(const [width,height,scale=1] of sizes){
      await p.setViewportSize({width,height})
      const box=await action.boundingBox()
      const stage=await scene.boundingBox()
      // At 110% page scale the visual viewport ends before the layout does.
      // Check before tapping, since Playwright can scroll a control into view.
      assert.ok(box.height>=44 && box.y+box.height<=height/scale+1,JSON.stringify({width,height,box}))
      assert.ok(stage.height>=175,JSON.stringify(stage))
      if(scale>1)assert.ok(stage.height<=stage.width+1,JSON.stringify(stage))
      layouts.push({width,height,stage,box})
      await screen(game+'-'+width)
    }
    if(game==='bowling'){
      await tap(start)
      await p.waitForTimeout(800)
      await tap('Lock power')
      await p.waitForTimeout(475)
      await tap('Release ball')
      await expect(action).toHaveText('Skip')
      await p.waitForTimeout(950)
      await screen('travel')
      await expect(action).toHaveText(start,{timeout:7000})
      const shot=shots.at(-1)
      assert.deepEqual(shot.left,simulate(rack,shot.input).left)
      console.log('Bowling',shot.input,shot.mark,shot.left)
    }else{
      await expect(p.locator('#feedback')).toBeEmpty()
      async function checkLock(name){
        await expect(action).toHaveText(name)
        await expect(p.locator('#tray')).toHaveText(name,{useInnerText:true})
        for(const {width,height,stage,box} of layouts){
          await p.setViewportSize({width,height})
          assert.deepEqual(await scene.boundingBox(),stage)
          const lock=await action.boundingBox()
          assert.equal(lock.width,box.width)
          assert.ok(Math.abs(lock.y-(stage.y+stage.height))<1)
          assert.ok(Math.abs(lock.y+lock.height-(box.y+box.height))<1)
        }
      }
      const rect=await scene.boundingBox()
      await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2)
      await expect(p.locator('#target')).toHaveText('Bull')
      for(let i=0;i<3;i++){
        await tap(start)
        if(i===0){await checkLock('Lock Height');await screen('vertical')}
        else await p.waitForTimeout(480)
        if(i===1){
          await scene.tap()
          await expect(action).toHaveText('Lock Aim and Throw')
        }else if(i===0)await action.tap({position:{x:25,y:15}})
        else await tap('Lock Height')
        if(i===0){await checkLock('Lock Aim and Throw');await screen('horizontal')}
        else await p.waitForTimeout(430)
        if(i===1)await scene.tap()
        else await tap('Lock Aim and Throw')
        await expect(action).toBeHidden()
        await expect(action).toBeDisabled()
        await expect(action).toBeEmpty()
        if(i===0){
          const {stage,box}=layouts.at(-1)
          assert.deepEqual(await scene.boundingBox(),stage)
          await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
          await expect(p.locator('#banner')).toBeVisible()
          await expect(action).toBeHidden()
          await screen('dart')
        }
        await expect(action).toHaveText(start)
        await expect(action).toBeEnabled()
        await expect.poll(()=>action.boundingBox()).toEqual(layouts.at(-1).box)
        const shot=shots.at(-1),check=land(shot.input)
        assert.equal(shot.dart,i+1)
        assert.deepEqual([shot.x,shot.y,shot.hit],[check.x,check.y,check.hit])
        console.log('Dart',shot.input,shot.x,shot.y,shot.hit.label)
      }
      await expect(p.locator('.readout')).toContainText('Visit 2')
    }
    await back()
    await p.getByRole('button',{name:/^Resume /}).tap()
    await expect(action).toHaveText(start)
    await p.reload()
    await expect(action).toHaveText(start)
    await screen(game+'-resume')
    await back()
    await p.getByRole('link',{name:'Arcade',exact:true}).tap()
  }
  assert.deepEqual(errors,[])
  assert.equal(shots.length,4)
  console.log('Both games, portrait layout, rules, real taps, scoring, reload and resume passed.')
}finally{
  await screen('last').catch(()=>{})
  await browser.close()
}
