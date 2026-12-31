// Run with node dev/frolf/gesture-proof.mjs. Serve the real play screen and
// session adapter locally. Keep test cards, clocks and commands in memory.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {chromium,devices} from '@playwright/test'
import {apply,create,view} from '../../server/hillCountry/game.mjs'
import {bradley} from '../../server/frolf/competition.mjs'
import {LOWER_855,OPEN_FAIRWAYS,PARK_WOODS,ADJUSTABLE_LOFT} from '../../src/lib/frolf/identity.mjs'
import {linksAssets} from '../../src/lib/hillCountry/assets.mjs'
import {centerMs} from '../../src/lib/frolf/throws.mjs'
import {throwPair} from './competition.mjs'

const bags=process.argv.includes('--bags')
const arcadeHoles=bags||process.argv.includes('--matches')?0:18
const user=randomUUID()
const woods=process.argv.includes('--lower')?LOWER_855:process.argv.includes('--2025')?PARK_WOODS:OPEN_FAIRWAYS
let now=Date.now(),game,prior=[],revision=0
function open(mode,index){
  game=create(index&&mode==='arcade'?game.id:randomUUID(),user,mode,bradley,0,0,now,index,
    {rounds:mode==='arcade'?18:1,side:'front',putt:'fixed/2',woods,loft:ADJUSTABLE_LOFT,
      ...(bags?{discFlight:'bag/2',difficulty:mode==='live'?'hard':'easy'}:{})})
  if(mode!=='arcade')apply(game,randomUUID(),{id:game.id,key:randomUUID(),op:'accept',join:game.invite},now)
}
function command(cmd){
  if(cmd.op!=='read'){
    if(cmd.op==='finish'||cmd.op==='stroke')now+=Math.ceil(cmd.accuracyTap??cmd.powerTap)
    assert.ok(apply(game,user,cmd,now))
    now=Math.max(now,game.cards[0].ready??0)
    revision++
  }
  return {...view(game,user),now,revision,prior,table:{id:game.id,hostUserId:user}}
}
// Finish the remaining lies through the rules engine to exercise the real
// scorecard transition without needing to aim a full round in the browser.
function finishHole(){
  const c=game.cards[0]
  while(!c.done){
    assert.ok(c.shots.length<20)
    for(const {type:op,...args} of throwPair(game.h,c)){
      command({id:game.id,hole:game.h.number,op,...args,...op==='finish'?{attempt:c.attempt.key}:{}})
    }
  }
}

const bootstrap=()=>`
import {mountFrolf} from './play.mjs'
import {session} from './session.mjs'
let current
const send=async ({segment,revision,...cmd})=>{
  if(cmd.op!=='read'&&'${game.mode}'==='async'&&(segment!==1||revision!==current.revision))throw Error('Stale stamp')
  current=await (await fetch('/command',{method:'POST',body:JSON.stringify(cmd)})).json()
  return current
}
const host={id:'${game.id}',userId:'${user}',send,subscribe(){},home(){},remount(){location.reload()}}
if('${game.mode}'==='async')host.asyncBoard={stamp:()=>({revision:current.revision,segment:1})}
if('${game.mode}'==='live')host.liveBoard={snapshot(){}}
mountFrolf(document,{...host,request:session(host)})`
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(9000)
const at=id=>page.locator('#'+id)
const tap=id=>at(id).tap()
const pressed=(id,value)=>page.waitForFunction(([id,value])=>
  document.getElementById(id).getAttribute('aria-pressed')===String(value),[id,value])
const input=await page.context().newCDPSession(page)
const touch=(type,xs)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:xs.map((x,id)=>({x,y:255,id}))})
async function gestures(){
  await tap('zoom')
  await pressed('zoom',true)
  assert.match(await at('stage').getAttribute('style'),/scale\(2\)/)
  // Begin a pinch at button zoom. Both input methods must share one scale.
  await touch('touchStart',[130,260])
  await touch('touchMove',[97,293])
  await page.waitForFunction(()=>document.getElementById('stage').style.transform.includes('scale(3'))
  await touch('touchMove',[165,225])
  await touch('touchEnd',[])
  await pressed('zoom',false)
  assert.equal(await at('stage').evaluate(el=>el.style.transform),'')
  assert.equal(await at('switch').getAttribute('aria-pressed'),'false')
  await page.touchscreen.tap(190,255)
  await page.touchscreen.tap(190,255)
  await pressed('switch',true)
  await tap('switch')
  await pressed('switch',false)
  // WebKit fallback when the second touch does not become a pointer.
  await at('scene').evaluate(scene=>{
    for(const [name,scale] of [['gesturestart',1],['gesturechange',2],['gestureend',2]]){
      scene.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),{scale}))
    }
  })
  await pressed('zoom',true)
  await tap('zoom')
  await pressed('zoom',false)
  await touch('touchStart',[120])
  await touch('touchMove',[175])
  await touch('touchEnd',[])
  assert.notEqual(parseFloat(await at('degrees').textContent()),0)
  await tap('reset')
  await tap('zoom')
  await pressed('zoom',true)
}
async function ready(n){
  await page.locator('#action:visible,#result h2:text("Couldn’t sync")').first().waitFor()
  if(!game.cards[0].shots.length){
    await at('skip').waitFor()
    assert.ok((await at('skip').boundingBox()).height>=44)
    if(n===1)await page.clock.fastForward(5000)
    else await tap('skip')
    await page.locator('#action:enabled').waitFor()
  }
  assert.equal(await at('skip').isVisible(),false)
  assert.ok(await at('action').isVisible(),await at('result').textContent())
  assert.equal(Number(await page.locator('.hole').innerText()),n)
  for(const id of ['game','discChoice',bags?'angleChoice':'flightChoice','handChoice','zoom','switch'])await at(id).waitFor()
  await page.waitForFunction(()=>window.drawn)
  assert.deepEqual(errors,[])
}
async function throwDisc(){
  const top=(await at('meter').boundingBox()).y
  // Advance by exact painted meter frames, independent of WebGL or CI load.
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)))
  await tap('action')
  await page.getByText('Lock power',{exact:true}).waitFor()
  await pressed('zoom',false)
  const lock=()=>at('action').evaluate(button=>button.click())
  const T=bags?(game.mode==='live'?960:1440):1200
  await page.clock.fastForward(.6*T)
  await lock()
  await page.getByText('Release',{exact:true}).waitFor()
  const mark=await at('powerLock').boundingBox()
  assert.ok(mark.width>=6)
  assert.equal((await at('meter').boundingBox()).y,top)
  await page.clock.fastForward((bags?Math.round(T*1.88):centerMs)-.6*T)
  assert.deepEqual(await at('powerLock').boundingBox(),mark)
  await lock()
  await page.clock.resume()
  // On a short uphill throw the landing can already be on screen by
  // the first frame the browser driver observes after Release.
  await page.locator('#flight:visible,#watch:visible').first().waitFor()
  if(game.h.number===2){
    await page.clock.fastForward(1200)
    await page.screenshot({path:'test-results/bradley-2-flight.png'})
  }
  if(game.h.number!==4&&!await at('watch').isVisible())await page.clock.fastForward(16000)
  assert.equal(game.cards[0].shots.length,1)
  assert.equal(game.cards[0].shots[0].power,.6)
  if(bags){
    assert.ok(Math.abs(game.cards[0].shots[0].error)<.003)
    assert.equal(game.cards[0].shots[0].disc,'gazelle')
    assert.deepEqual(game.cards[0].bag,['xclone','gazelle','roc','putter'])
  }else assert.equal(game.cards[0].shots[0].error,0)
}
async function replay(){
  await at('flight').or(page.getByText('Replay overhead',{exact:true})).filter({visible:true}).first().waitFor()
  await page.clock.fastForward(16000)
  await page.getByText('Replay overhead',{exact:true}).waitFor()
  await page.getByText('Back to card',{exact:true}).tap()
}
try{
  await page.clock.install()
  await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype
    const draw=proto.drawArrays
    proto.drawArrays=function(...args){
      draw.apply(this,args)
      if(this.canvas.id==='game'&&args[2]>0&&!this.isContextLost())window.drawn=true
    }
  })
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.slice(1)
    if(url.hostname!=='127.0.0.1')return route.abort()
    if(path==='command')return route.fulfill({json:command(req.postDataJSON())})
    if(path==='api/arcade'&&url.searchParams.get('linksAsset')?.startsWith('bradley-lower-'))
      return route.fulfill({contentType:'application/json',body:readFileSync('src/lib/hillCountry/lower-855.json')})
    if(path==='api/arcade'&&url.searchParams.get('linksAsset')?.startsWith('lower-')){
      const asset=Object.values(linksAssets).find(a=>a.key===url.searchParams.get('linksAsset'))
      return route.fulfill({contentType:asset.type,body:readFileSync(asset.path)})
    }
    if(path==='api/arcade'&&url.searchParams.get('linksAsset')?.startsWith('bradley-1998-'))
      return route.fulfill({contentType:'application/json',body:readFileSync('src/lib/hillCountry/bradley-1998.json')})
    if(path==='api/arcade')return route.fulfill({json:bradley.holes})
    if(path==='src/components/frolf/private.mjs')return route.fulfill({contentType:'text/javascript',body:bootstrap()})
    if(!path)return route.fulfill({contentType:'text/html',body:readFileSync('src/components/frolf/index.html')})
    if(path==='src/lib/arcade/throwMedia.mjs'||/^src\/(components|lib)\/(frolf|hillCountry)\/(?:lower\/)?[A-Za-z-]+\.(css|mjs)$/.test(path))
      return route.fulfill({contentType:path.endsWith('css')?'text/css':'text/javascript',body:readFileSync(path)})
    if(path.endsWith('.mjs'))throw Error('Unexpected module '+path)
    return route.abort()
  })
  const url='http://127.0.0.1:4257/'
  if(arcadeHoles){
    open('arcade',0)
    await page.goto(url)
  }
  for(let n=1;n<=arcadeHoles;n++){
    await ready(n)
    if(n===1){
      await tap('handChoice')
      await page.tap('[data-style="forehand"]')
    }
    assert.equal(await page.innerText('#handChoice b'),'Forehand')
    if([1,2,4,6,9,13].includes(n)||woods===LOWER_855&&[8,18].includes(n)){
      for(const [width,height] of [[844,390],[390,844]]){
        await page.setViewportSize({width,height})
        for(const map of [false,true]){
          if(map)await tap('switch')
          await pressed('switch',map)
          await page.waitForFunction(expected=>{
            const canvas=document.getElementById('game')
            return !!canvas.style.background===expected&&canvas.width===canvas.clientWidth
          },map)
          await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
          await page.screenshot({path:'test-results/bradley-'+n+'-'+width+(map?'-map':'-tee')+'.png'})
        }
        await tap('switch')
      }
    }
    await gestures()
    await throwDisc()
    await at('watch').waitFor({timeout:18000})
    assert.equal(game.cards[0].shots.at(-1).style,'forehand')
    assert.doesNotMatch(await at('result').innerText(),/Slide|Skip|Roll|undefined/)
    await tap('watch')
    await replay()
    await page.reload()
    await ready(n)
    assert.equal(await page.innerText('#handChoice b'),'Forehand')
    assert.equal(Number(await at('count').innerText()),game.cards[0].score+1)
    await tap('replays')
    await page.locator('#sheet button:has(span)').first().tap()
    await replay()
    finishHole()
    await page.reload()
    await tap('next')
    assert.equal(await at('title').innerText(),n===18?'Round complete':'Scorecard')
    const score=page.locator('.paper .today b')
    assert.equal(await score.innerText(),String(game.cards[0].score))
    assert.deepEqual(await score.evaluate(el=>[el.offsetWidth,el.offsetHeight,el.closest('td').offsetHeight]),[22,22,31])
    assert.deepEqual(await score.evaluate(el=>{const s=getComputedStyle(el);return [s.fontStyle,s.transform,getComputedStyle(el.querySelector('path')).animationName]}),['normal','none','pencil-in'])
    if(n===9){
      await score.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)))
      await page.screenshot({path:'test-results/frolf-nine.png'})
    }
    console.log('PASS Arcade hole',n,'render, gestures, throw, replay, resume, Flights, scorecard')
    if(n===18)break
    prior.push(game.cards[0].score)
    open('arcade',n)
    await page.locator('#sheet button.primary').tap()
  }
  prior=[]
  for(const mode of ['async','live']){
    open(mode,3)
    await page.goto(url)
    if(bags&&mode==='async'){
      await page.getByText('Use bag').waitFor()
      assert.equal(await at('tour').isVisible(),false)
      await page.getByLabel(/^Preview Gazelle/).tap()
      await page.getByLabel('Add Gazelle').tap()
      await page.getByText('Replace Cheetah').tap()
      await page.getByText('Use bag').tap()
    }
    await ready(4)
    if(bags){
      assert.equal(await page.locator('dialog.builder').isVisible(),false)
      if(mode==='live'){
        await tap('buildBag')
        await page.getByText('Use bag').tap()
      }
      await tap('discChoice')
      await page.locator('[data-disc=gazelle]').tap()
      assert.equal(await at('discChoice').locator('.disc-stamp').getAttribute('data-mold'),'gazelle')
    }
    await gestures()
    await throwDisc()
    if(mode==='live')await page.getByText('Opponent’s turn',{exact:true}).waitFor({timeout:18000})
    else await at('watch').waitFor({timeout:18000})
    console.log('PASS',mode,'hole 4 render, gestures, throw')
  }
  assert.deepEqual(errors,[])
}catch(e){
  console.error(game.mode,game.h.number,errors,await at('result').textContent())
  throw e
}finally{await browser.close()}
