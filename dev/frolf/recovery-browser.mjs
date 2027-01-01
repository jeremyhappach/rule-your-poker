// Run with node dev/frolf/recovery-browser.mjs. Local reducer and browser,
// no credentials. Move the server clock independently of the phone.
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {chromium,devices} from '@playwright/test'
import {bradley,discField} from '../../server/frolf/competition.mjs'
import {apply,create,due,recover,view} from '../../server/hillCountry/game.mjs'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {throwPair} from './competition.mjs'
import {CLASSIC_WOODS,OPEN_FAIRWAYS,LOWER_855,LOWER_910,discConfig} from '../../src/lib/frolf/identity.mjs'
import {timingFor} from '../../src/lib/frolf/throws.mjs'
import {SHOT_MODES} from '../../src/lib/frolf/discs.mjs'
import {referenceFeet} from '../../src/components/frolf/flightPreview.mjs'
import {linksAssets} from '../../src/lib/hillCountry/assets.mjs'

const user=uuid(),errors=[]
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
const context=await browser.newContext({...devices['iPhone 13'],deviceScaleFactor:1})
let page=await context.newPage()
const at=id=>page.locator('#'+id)
const tap=id=>at(id).tap()
const text=s=>page.getByText(s,{exact:true})
page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
page.setDefaultTimeout(12000)
let game,board,revision,now,scenario,commands,offline,hold,config,prior
const card=()=>board?.card??game.cards[0]
function open(mode,fault){
  scenario=fault;commands=[];now=Date.now();revision=0;offline=false
  const edge=fault==='putt-edge'||fault==='shaped'||fault==='modes',four=fault==='four'
  prior=edge?[3,3,3,3]:[]
  config={...discConfig(edge?18:9),difficulty:'medium',putt:'fixed/2',woods:'park/2',loft:'angle/1'}
  const single={rounds:1,side:'front',putt:'fixed/2',loft:'angle/1'}
  if(fault==='loft')single.woods='park/2'
  if(fault==='legacy')delete single.loft
  if(fault==='classic'){
    single.woods=CLASSIC_WOODS
    delete single.loft
    config.woods=CLASSIC_WOODS
  }
  if(four)Object.assign(config,process.argv.includes('--balance')
    ?{woods:LOWER_910,discFlight:'bag/7'}:{woods:OPEN_FAIRWAYS,discFlight:'bag/3'})
  if(edge)Object.assign(config,{woods:OPEN_FAIRWAYS,discFlight:fault==='shaped'?'bag/4':'bag/2'})
  if(fault==='modes')config.discFlight=SHOT_MODES
  const index=four?0:edge?4:fault==='loft'||fault==='classic'&&mode==='arcade'?1:mode==='arcade'?5:0
  game=create(uuid(),user,mode,bradley,0,0,now,index,mode==='arcade'&&!edge&&!four?single:config)
  if(mode==='live')apply(game,uuid(),{id:game.id,key:uuid(),op:'accept',join:game.invite},now)
  board=mode==='async'?linksStep(null,config,game.id,user,{type:'start'},now,now+86400000,prior.length+1):null
  if(edge){
    game.history=prior.map(score=>({cards:[{score}]}))
    Object.assign(card(),{ball:{p:[-11.2382,110.9135]},bag:['xclone','cheetah','panther','anchor'],
      score:2,shots:[{seq:1,score:1},{seq:2,score:2}]})
  }
}
async function rpc(_,p){
  if(p.p_action==='commit'||p.p_action==='stroke'){
    if(revision!==p.p_revision)throw Error('golf:stale')
    game=structuredClone(p.p_state)
    revision++
  }
  if(p.p_action==='read'&&card().shots.at(-1)?.whiff)now=card().ready
  return structuredClone({state:game,revision,now})
}
async function send(cmd){
  commands.push(cmd)
  if(offline)throw Error('offline')
  const {op,id,...args}=cmd
  if(scenario==='sesh-review'){
    return {id,now,mode:'async',phase:'complete',review:'opened',h:board.h,me:{shots:[]},
      other:{shots:board.card.shots},offset:0}
  }
  if(op==='stroke'){
    now+=Math.ceil(cmd.accuracyTap??cmd.powerTap)
    if(scenario==='expired'){
      assert.ok(card().attempt)
      now=due(game)+1
      assert.ok(recover(game,now))
      revision++
      scenario='back'
      throw Error('golf:stale')
    }
    if(scenario==='offline'){offline=true;scenario='back';throw Error('offline')}
    if(scenario==='retry'){scenario='back';throw Error('undelivered')}
  }else if(op==='finish'){
    now=card().attempt.at+Math.ceil(cmd.accuracyTap??cmd.powerTap)
  }
  let result
  if(game.mode==='arcade')result=await hillArcade(rpc,user,{...cmd,frolf:true})
  else if(board){
    if(op!=='read'){
      const {revision:rev,segment,...intent}=args
      assert.equal(rev,revision)
      assert.equal(segment,1)
      board=linksStep(board,config,id,user,{type:op,...intent},now,now+86400000,prior.length+1)
      revision++
    }
    result={id,now,mode:'async',phase:'play',h:board.h,me:board.card,revision,prior}
  }else{
    if(op!=='read'){
      assert.ok(apply(game,user,cmd,now))
      revision++
    }
    result={...view(game,user),now,revision,prior,table:{id,hostUserId:user}}
  }
  if(op==='stroke'||op==='finish'){
    now=card().ready
    if(scenario==='lost')throw Error('lost response')
  }
  return result
}
const bootstrap=()=>`
import {mountFrolf} from './play.mjs'
import {session} from './session.mjs'
let revision
const send=async cmd=>{
  const r=await fetch('/command',{method:'POST',body:JSON.stringify(cmd)})
  if(!r.ok)throw Error('Unavailable')
  const v=await r.json()
  revision=v.revision
  return v
}
const host={userId:'${user}',id:'${game.id}',send,subscribe(){}}
if('${game.mode}'==='async')host.asyncBoard={stamp:()=>({revision,segment:1})}
if('${game.mode}'==='live')host.liveBoard={snapshot(){},pause:v=>send({id:host.id,key:crypto.randomUUID(),op:v.paused?'resume':'pause'})}
mountFrolf(document,{...host,request:session(host)})`
const url='http://127.0.0.1:4257/'
async function clearing(){
  const panel=page.locator('dialog.sesh[open]')
  async function tee(mode,number,woods=OPEN_FAIRWAYS,side='back',review=false){
    open(mode,review?'sesh-review':'sesh')
    config={...discConfig(side==='back'?3:18,side),difficulty:'medium',woods,putt:'fixed/2'}
    prior=Array(number-(side==='back'?10:1)).fill(3)
    game=create(uuid(),user,mode,bradley,0,0,now,number-1,config)
    if(mode==='live')apply(game,uuid(),{id:game.id,key:uuid(),op:'accept',join:game.invite},now)
    game.history=prior.map(score=>({cards:[{score}]}))
    if(mode==='async'){
      const step=intent=>linksStep(board,config,game.id,user,intent,now,now+86400000,prior.length+1)
      board=null
      board=step({type:'start'})
      if(review){
        const [begin,finish]=throwPair(board.h,board.card)
        board=step(begin)
        now+=Math.ceil(finish.accuracyTap??finish.powerTap)
        board=step({...finish,attempt:begin.key})
      }
    }
    await page.goto(url)
  }
  for(const [mode,woods,side] of [['arcade',OPEN_FAIRWAYS,'back'],['async',CLASSIC_WOODS,'front']]){
    await tee(mode,12,woods,side)
    const next=panel.getByRole('button',{name:'Continue'})
    await next.waitFor()
    await page.waitForFunction(()=>document.querySelector('.sesh canvas')?.width===innerWidth)
    await page.clock.fastForward(6000)
    await page.keyboard.press('Escape')
    assert.equal(await panel.isVisible(),true)
    assert.equal(await at('skip').isVisible(),false)
    assert.equal(await at('replays').isDisabled(),true)
    await page.waitForFunction(()=>document.querySelector('.sesh button')?.disabled===false)
    if(mode==='arcade'){
      await page.screenshot({path:'test-results/frolf-sesh.png'})
      await page.setViewportSize({width:844,height:390})
      await page.waitForFunction(()=>document.querySelector('.sesh canvas')?.width===844)
      await page.screenshot({path:'test-results/frolf-sesh-wide.png'})
      await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    }
    await next.evaluate(el=>{el.click();el.click()})
    await tap('skip')
    await at('explore').waitFor()
    assert.equal(await page.locator('.hole').innerText(),'12')
    assert.equal(card().score,0)
    assert.equal(card().shots.length,0)
    assert.deepEqual(commands.map(c=>c.op),mode==='arcade'?['read','read']:['read'])
    await page.reload()
    await at('explore').waitFor()
    assert.equal(await panel.count(),0)
    await page.setViewportSize({width:390,height:844})
  }
  for(const args of [['arcade',11],['arcade',12,'park/2'],['live',12]]){
    await tee(...args)
    await at('skip').waitFor()
    assert.equal(await panel.count(),0)
  }
  await tee('async',12,OPEN_FAIRWAYS,'back',true)
  await text('Skip replay').waitFor()
  assert.equal(await panel.count(),0)
  console.log('PASS Bradley 11 to 12 clearing, both starts, rotation, reload, duplicate Continue, Live and replay exclusions')
}
async function enter(mode,scenario){
  open(mode,scenario)
  await page.goto(url)
  await tap('skip')
  await at('explore').waitFor()
}
let touch=await page.context().newCDPSession(page)
async function swipe(dy,end='touchEnd'){
  const {x,y,width,height}=await at('scene').boundingBox()
  const p={x:x+width/2,y:y+height/2,id:1}
  const q={...p,x:p.x+4,y:p.y+dy}
  const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
  await send('touchStart',p)
  await send('touchMove',q)
  if(end==='pinch'){
    await send('touchStart',q,{...p,x:p.x+60,id:2})
    await send('touchMove',q,{...p,x:p.x+95,id:2})
    await send('touchEnd')
  }else await send(end)
}
async function discControls(mode){
  const names=['Putter','Midrange','Fairway','Distance']
  const selected=()=>page.innerText('#discChoice b')
  const initial=await selected()
  const settings=()=>Promise.all(['degrees','flightChoice','handChoice'].map(id=>at(id).innerText()))
  const before=await settings()
  const n=commands.length
  for(const expected of [...names.slice(names.indexOf(initial)+1),'Distance']){
    await swipe(-56)
    assert.equal(await selected(),expected)
  }
  for(const expected of ['Fairway','Midrange','Putter','Putter']){
    await swipe(56)
    assert.equal(await selected(),expected)
  }
  await swipe(-16)
  await swipe(-56,'touchCancel')
  await swipe(-56,'pinch')
  assert.equal(await selected(),'Putter')
  assert.deepEqual(await settings(),before)
  await page.waitForFunction(()=>document.getElementById('zoom').getAttribute('aria-pressed')==='true')
  await tap('zoom')
  await page.waitForFunction(()=>document.getElementById('zoom').getAttribute('aria-pressed')==='false')
  await tap('explore')
  const progress=await at('along').inputValue()
  await swipe(-50)
  assert.notEqual(await at('along').inputValue(),progress)
  await tap('return')
  await at('explore').waitFor()
  assert.equal(await selected(),'Putter')
  for(const expected of names.slice(1,names.indexOf(initial)+1)){
    await swipe(-56)
    assert.equal(await selected(),expected)
  }
  assert.deepEqual(await settings(),before)
  assert.equal(commands.length,n)
  console.log('PASS',mode,'disc order, limits, cancellation, pinch, Explore travel and aim')
}
async function loftControls(){
  await enter('arcade','legacy')
  assert.ok(await at('loftChoice').isHidden())
  open('arcade','loft')
  const move={id:game.id,hole:2}
  await send({...move,key:uuid(),op:'begin',seq:0,club:{disc:'fairway',angle:0,style:'forehand',loft:0},aim:-1.781170483460528})
  await send({...move,key:uuid(),op:'finish',attempt:card().attempt.key,powerTap:939,accuracyTap:2221})
  assert.deepEqual(card().ball.p,[21.7402,71.1309])
  await page.goto(url)
  await tap('handChoice')
  await page.tap('[data-style="backhand"]')
  await swipe(-56)
  assert.equal(await at('distance').innerText(),'69 ft to basket')
  assert.equal(await at('rise').innerText(),'↑ 17 ft')
  assert.equal(await at('percent').innerText(),'100% · 46 ft projected')
  assert.match(await at('hint').innerText(),/Uphill landing at 25/)
  await tap('loftChoice')
  for(const [width,height] of [[320,568],[568,320],[844,390],[390,844]]){
    await page.setViewportSize({width,height})
    await at('loft').waitFor()
    await page.screenshot({path:'test-results/frolf-loft-'+width+'.png'})
    assert.ok(await page.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect()
      return box('loft').height>=76&&box('loft').top>=document.querySelector('.hud').getBoundingClientRect().bottom&&
        (box('loft').bottom<=box('aim').top||box('loft').right<box('aim').left)&&box('hint').right<box('percent').left&&box('distance').right<box('rise').left&&
        box('count').right<box('scene').right&&box('action').bottom<=innerHeight
    }),String(width))
  }
  const {x,y,width,height}=await at('loft').boundingBox()
  const drag=(type,f)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:f==null?[]:[{x:x+width/2,y:y+height*f,id:1}]})
  await drag('touchStart',.7)
  await drag('touchMove',.1)
  assert.ok(Number(await at('loft').inputValue())>15)
  assert.notEqual(await at('percent').innerText(),'100% · 46 ft projected')
  await page.clock.fastForward(40)
  await page.screenshot({path:'test-results/frolf-loft-high.png'})
  await drag('touchMove',.94)
  await drag('touchEnd')
  assert.ok(Number(await at('loft').inputValue())<0)
  assert.equal(await page.innerText('#discChoice b'),'Midrange')
  assert.equal(await at('degrees').innerText(),'0°')
  await tap('normalLoft')
  assert.equal(await at('percent').innerText(),'100% · 46 ft projected')
  await at('loft').evaluate(el=>{el.value=15;el.dispatchEvent(new Event('input'))})
  await tap('loftChoice')
  await at('right').evaluate(b=>{for(let i=0;i<11;i++)b.click()})
  await tap('explore')
  await at('power').evaluate(el=>{el.value=48;el.dispatchEvent(new Event('input'))})
  assert.equal(await at('scoutCarry').innerText(),'69 ft projected')
  await tap('return')
  assert.equal(await at('percent').innerText(),'48% · 69 ft projected')
  assert.match(await at('hint').innerText(),/Chains/)
  assert.equal(commands.length,3)
  await page.clock.fastForward(40)
  await page.screenshot({path:'test-results/frolf-loft-approach.png'})
  // Lock against exact painted meter frames, including a centered release.
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)))
  const click=()=>at('action').evaluate(b=>b.click())
  await click()
  await page.clock.fastForward(576)
  await click()
  assert.equal(await at('percent').innerText(),'48% · 69 ft projected')
  await page.clock.fastForward(2256-576)
  await click()
  await page.locator('#result .telemetry').waitFor()
  const shot=card().shots.at(-1)
  assert.equal(shot.loft,15)
  assert.equal(shot.power,.48)
  assert.equal(shot.error,0)
  assert.ok(shot.holed)
  await page.clock.resume()
  console.log('PASS Bradley uphill contact, vertical loft, exact soft approach, Explore and saved rules')
}
async function release(){
  const start=await at('meter').boundingBox()
  const button=await at('action').boundingBox()
  assert.ok(start.y+start.height<=(await at('setup').boundingBox()).y)
  async function checkSwing(){
    assert.deepEqual(await at('meter').boundingBox(),start)
    assert.deepEqual(await at('action').boundingBox(),button)
    assert.ok(await at('needle').isVisible())
  }
  await tap('action')
  await text('Lock power').waitFor()
  await checkSwing()
  await page.clock.fastForward(520)
  await tap('action')
  await text('Release').waitFor()
  assert.match(await at('percent').innerText(),/ft projected/)
  await page.clock.fastForward(930)
  await checkSwing()
  assert.ok(await at('powerLock').isVisible())
  await tap('action')
}
async function landing(mode){
  await at('flight').waitFor()
  await page.clock.fastForward(15000)
  await text('Next shot').waitFor()
  assert.doesNotMatch(await at('result').innerText(),/Slide|Skip|Roll|undefined/)
  if(scenario==='lost'){
    await page.clock.fastForward(2500)
    assert.ok(await at('next').isVisible())
    await page.clock.fastForward(600)
  }else{
    await tap('next')
    await page.clock.fastForward(3100)
  }
  if(mode==='live')await text('Opponent’s turn').waitFor()
  else{
    await at('explore').waitFor()
    assert.equal(await at('count').innerText(),String(card().score+1))
  }
  assert.equal(card().shots.length,1)
  assert.ok(!card().shots[0].whiff)
  assert.equal(card().attempt,null)
}
async function resetMeter(next){
  if(game.mode!=='live'){
    await page.clock.fastForward(32)
    await text(next).waitFor()
    assert.equal(commands.some(c=>c.op==='stroke'||c.op==='begin'),false)
    return
  }
  await text('No throw').waitFor()
  assert.equal(commands.some(c=>c.op==='finish'),false)
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('frolf-finish:'))),false)
  now=card().attempt.due
  if(board)board=board.timeout
  else assert.ok(recover(game,now))
  revision++
  await page.clock.fastForward(5600)
  await text(next).waitFor()
  assert.equal(card().attempt,null)
  assert.equal(await at('count').innerText(),String(card().score+1))
}
async function incompleteDrive(){
  await enter('async','incomplete')
  const before=structuredClone(card())
  for(const power of [false,true]){
    await tap('action')
    await text('Lock power').waitFor()
    if(power){
      await page.clock.fastForward(520)
      await tap('action')
      await text('Release').waitFor()
    }
    await page.clock.fastForward(3100)
    await resetMeter('Start throw')
    assert.deepEqual(card(),before)
  }
  await release()
  await landing('async')
  assert.equal(commands.filter(c=>c.op==='stroke').length,1)
  console.log('PASS Async missing Power, missing Accuracy and one completed retry')
}
async function shapedPutt(){
  open('arcade','shaped')
  await page.goto(url)
  await text('Start putt').waitFor()
  const checkTicks=async()=>{
    const ticks=await page.locator('#meter .quarters i').evaluateAll(items=>items.map(item=>{
      const bar=item.parentElement.getBoundingClientRect(),r=item.getBoundingClientRect()
      return [Math.round(100*(r.x+r.width/2-bar.x)/bar.width),r.height>0&&r.width>0]
    }))
    assert.deepEqual(ticks,[[25,true],[50,true],[75,true]])
  }
  for(const [width,height] of [[320,568],[568,320],[844,390],[768,1024],[1366,768],[390,844]]){
    await page.setViewportSize({width,height})
    await checkTicks()
    await tap('angleChoice')
    await text('Make default for Anchor').waitFor()
    await tap('cancel')
  }
  await tap('angleChoice')
  await tap('hyzer');await tap('higher')
  await text('Make default for Anchor').tap()
  await text('Saved on this device').waitFor()
  await tap('confirm')
  await page.reload()
  await text('Start putt').waitFor()
  assert.match(await at('angleChoice').getAttribute('aria-label'),/hyzer, high/)
  await tap('angleChoice')
  await tap('hyzer')
  await tap('higher')
  await tap('confirm')
  scenario='offline'
  await tap('action')
  await page.clock.fastForward(690)
  await checkTicks()
  await tap('action')
  await text('Recovering throw…').waitFor()
  const original=commands.find(c=>c.op==='stroke')
  assert.equal(original.club.angle,-2)
  assert.equal(original.club.loft,2)
  offline=false
  await page.reload()
  await page.locator('#result .telemetry').waitFor()
  const latest=card().shots.at(-1)
  assert.equal(card().shots.length,3)
  assert.ok(latest.putting)
  assert.equal(latest.angle,-2)
  assert.equal(latest.loft,2)
  assert.equal(latest.trace[0][4],-2)
  assert.deepEqual(commands.filter(c=>c.op==='stroke'),[original,original])
  assert.deepEqual(view(game,user).me.shots.at(-1).trace,latest.trace)
  await page.clock.fastForward(16)
  await page.clock.fastForward(15000)
  await tap('next')
  await text('Start putt').waitFor()
  await tap('action')
  await page.clock.fastForward(350)
  await tap('action')
  await page.locator('#result .telemetry').waitFor()
  assert.equal(card().shots.at(-1).angle,-1)
  assert.equal(card().shots.at(-1).loft,1)
  console.log('PASS putt default, override, reload, recovered trace, next throw and proportional ticks')
}
async function puttEndpoint(mode,release){
  open(mode,'putt-edge')
  const {passMs}=timingFor(discField(game.h),'anchor')
  const before=card().ball
  await page.goto(url)
  await text('Start putt').waitFor()
  await at('action').evaluate(btn=>btn.click())
  await text('Release putt').waitFor()
  // Two paints straddle the pass duration. The first used to round to
  // 100% and the second used to send a miss before accepting a tap.
  await page.clock.fastForward(passMs-4)
  assert.equal(await at('percent').innerText(),'99%')
  await page.clock.fastForward(16)
  assert.equal(await at('percent').innerText(),'100%')
  assert.equal(await at('needle').evaluate(el=>el.style.left),'100%')
  assert.ok(await at('action').isEnabled())
  if(!release)await page.clock.fastForward(16)
  await at('action').evaluate(btn=>{
    const tap=new PointerEvent('pointerdown',{button:0,pointerType:'touch',bubbles:true,cancelable:true})
    Object.defineProperty(tap,'timeStamp',{value:performance.now()})
    btn.dispatchEvent(tap)
    btn.dispatchEvent(tap)
  })
  if(release){
    await at('result').getByText(/100% power/).waitFor()
    await page.clock.fastForward(16)
    await page.clock.fastForward(600)
    await at('flight').waitFor()
    assert.deepEqual(commands.map(cmd=>cmd.op),mode==='live'?['read','begin','stroke']:['read','stroke'])
    const finish=commands.at(-1)
    assert.equal(finish.club.disc,'anchor')
    if(mode==='live')assert.equal(finish.attempt,commands[1].key)
    assert.equal(finish.accuracyTap,undefined)
    assert.equal(card().score,3)
    assert.equal(card().shots.length,3)
    assert.equal(finish.powerTap,passMs)
    assert.ok(card().shots.at(-1).putting)
    assert.notDeepEqual(card().ball,before)
  }else{
    await resetMeter('Start putt')
    assert.equal(card().score,2)
    assert.equal(card().shots.length,2)
    assert.deepEqual(card().ball,before)
  }
  console.log('PASS Bradley 5',mode,release?'full-power putt':'timeout and late tap')
}
async function savedTees(){
  for(const [woods,feet] of [[LOWER_855,[355,374]],[LOWER_910,[270,289]]]){
    for(const [idx,hole] of [6,11].entries()){
      open('arcade','park')
      config={...config,rounds:18,woods,discFlight:woods===LOWER_910?SHOT_MODES:'bag/4'}
      game=create(uuid(),user,'arcade',bradley,0,0,now,hole-1,config)
      prior=Array(hole-1).fill(3)
      game.history=prior.map(score=>({cards:[{score}]}))
      await page.goto(url)
      await tap('skip')
      await text('Start throw').waitFor()
      assert.equal(await at('distance').innerText(),feet[idx]+' ft to basket')
      if(woods===LOWER_910)await page.screenshot({path:'test-results/tee-'+hole+'.png'})
    }
  }
}
async function parkAudio(){
  for(const [hole,asset] of [[4,'lowerBubbles'],[8,'lowerGuitars']]){
    open('arcade','park')
    config={...config,rounds:18,woods:LOWER_910,discFlight:SHOT_MODES}
    game=create(uuid(),user,'arcade',bradley,0,0,now,hole-1,config)
    prior=Array(hole-1).fill(3)
    game.history=prior.map(score=>({cards:[{score}]}))
    await page.goto(url)
    await at('skip').waitFor()
    // Inspect the actual buffer started by the park, including the output
    // connections that are torn down when the player mutes or opens the map.
    await page.evaluate(()=>{
      const start=AudioBufferSourceNode.prototype.start
      window.parkLoops=[]
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.loop){
          window.parkLoops.push(this)
          const stop=this.stop.bind(this)
          this.stop=(...a)=>{this.stopped=true;return stop(...a)}
        }
        return start.apply(this,args)
      }
    })
    await tap('skip')
    const current=()=>page.evaluate(async key=>{
      const active=window.parkLoops.filter(s=>!s.stopped)
      if(!active.length)return []
      const response=await fetch('/api/arcade?linksAsset='+key)
      const expected=await active[0].context.decodeAudioData(await response.arrayBuffer())
      const samples=expected.getChannelData(0)
      return active.map(({buffer})=>({
        duration:buffer.duration,match:buffer.getChannelData(0).every((x,i)=>x===samples[i])
      }))
    },linksAssets[asset].key)
    await page.waitForFunction(()=>window.parkLoops.some(s=>!s.stopped))
    const loops=await current()
    assert.deepEqual(loops,[{duration:16,match:true}])
    await tap('switch')
    await page.waitForFunction(()=>window.parkLoops.every(s=>s.stopped))
    await tap('switch')
    await page.waitForFunction(()=>window.parkLoops.some(s=>!s.stopped))
    await tap('audioBtn')
    assert.deepEqual(await current(),[])
    await tap('audioBtn')
    await page.waitForFunction(()=>window.parkLoops.some(s=>!s.stopped))
    assert.deepEqual(await current(),loops)
    console.log('PASS Lower Bradley',hole,asset,'loop, overhead silence and mute recovery')
  }
}
async function modeChoice(mode,feet,approach){
  open(mode,'modes')
  const field=discField(game.h)
  card().ball.p=[field.pin[0],field.pin[1]-feet/3]
  await page.goto(url)
  await text(feet<=50?'Start putt':'Start throw').waitFor()
  assert.equal(await at('shotMode').isVisible(),feet<=50)
  assert.match(await at('discChoice').innerText(),/Anchor/)
  const range=referenceFeet('anchor',1,field)+' ft'
  if(feet>50){
    assert.equal(await at('fullRange').innerText(),range)
    return
  }
  assert.equal(await at('puttMode').getAttribute('aria-pressed'),'true')
  assert.equal(await at('fullRange').innerText(),'50 ft')
  assert.ok(await at('handChoice').isHidden())
  if(mode==='arcade'&&feet===30){
    await page.screenshot({path:'test-results/frolf-mode-putt.png'})
    for(const [width,height] of [[320,568],[568,320],[844,390],[768,1024],[390,844]]){
      await page.setViewportSize({width,height})
      for(const id of ['approachMode','puttMode']){
        await tap(id)
        assert.ok(await at('controls').evaluate(el=>[...el.querySelectorAll('button')].every(b=>{
          const r=b.getBoundingClientRect()
          return !r.width||r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight&&b.scrollWidth<=b.clientWidth
        })),width+' '+id)
      }
    }
  }
  if(approach){
    await tap('approachMode')
    await text('Start throw').waitFor()
    assert.match(await at('discChoice').innerText(),/Anchor/)
    assert.equal(await at('fullRange').innerText(),range)
    await tap('handChoice')
    assert.deepEqual(await page.locator('[data-style]').evaluateAll(a=>a.map(b=>b.dataset.style)),['backhand','forehand','tomahawk','roller'])
    await page.tap('[data-style="backhand"]')
    await tap('discChoice')
    await page.tap('[data-disc="panther"]')
    assert.equal(await at('approachMode').getAttribute('aria-pressed'),'true')
    assert.equal(await at('fullRange').innerText(),referenceFeet('panther',1,field)+' ft')
    await tap('discChoice')
    await page.tap('[data-disc="anchor"]')
    await tap('explore')
    assert.equal(await at('scoutRange').innerText(),range)
    const full=await at('scoutCarry').innerText()
    await at('power').evaluate(el=>{el.value='32';el.dispatchEvent(new Event('input'))})
    const partial=await at('scoutCarry').innerText()
    assert.notEqual(partial,full)
    assert.equal(await at('scoutRange').innerText(),range)
    await tap('return')
    assert.equal(await at('hint').innerText(),partial)
    assert.equal(await at('fullRange').innerText(),range)
    assert.equal(await at('percent').innerText(),'32%')
    if(mode==='arcade')await page.screenshot({path:'test-results/frolf-mode-approach.png'})
  }
  const {passMs}=timingFor(field,'anchor')
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+500)))
  const click=()=>at('action').evaluate(b=>b.click())
  await click()
  assert.ok(await at('puttMode').isDisabled()&&await at('approachMode').isDisabled())
  if(mode==='arcade'&&approach)scenario='offline'
  await page.clock.fastForward(passMs)
  await click()
  if(approach){
    await page.clock.fastForward(Math.round(passMs*.88))
    await click()
  }
  await page.clock.resume()
  if(mode==='arcade'&&approach){
    await text('Recovering throw…').waitFor()
    offline=false
    await page.reload()
  }
  await page.locator('#result .telemetry').waitFor()
  const sent=commands.filter(c=>c.op==='stroke')
  if(mode==='arcade'&&approach)assert.deepEqual(sent,[sent[0],sent[0]])
  assert.equal(sent[0].club.shotMode,approach?'approach':'putt')
  assert.equal(sent[0].club.disc,'anchor')
  assert.equal(card().shots.length,3)
  assert.equal(card().shots.at(-1).putting,!approach)
  console.log('PASS',mode,feet+' ft',sent[0].club.shotMode,'with Anchor')
}
async function fourThrows(mode,style){
  if(process.argv.includes('--balance'))await page.addInitScript(()=>{
    const dash=CanvasRenderingContext2D.prototype.setLineDash
    window.tourDashes=0
    CanvasRenderingContext2D.prototype.setLineDash=function(pattern){
      const tour=document.getElementById('tour')
      if(tour&&!tour.hidden&&pattern.length)window.tourDashes++
      return dash.call(this,pattern)
    }
  })
  open(mode,'four')
  await page.goto(url)
  if(mode!=='live')await text('Use bag').tap()
  if(process.argv.includes('--balance')){
    await at('skip').waitFor()
    await page.clock.fastForward(800)
    assert.equal(await page.evaluate(()=>window.tourDashes),0)
    if(mode==='arcade')await page.screenshot({path:'test-results/clean-tour.png'})
  }
  await tap('skip')
  await tap('discChoice')
  await page.tap('[data-disc="cheetah"]')
  await tap('handChoice')
  assert.equal(await page.locator('[data-style]').count(),4)
  if(mode==='arcade'&&style==='tomahawk'){
    await page.screenshot({path:'test-results/frolf-picker.png'})
    await text('Compare flights').tap()
    await page.locator('#scene:is(select)').selectOption('tree')
    await page.screenshot({path:'test-results/frolf-comparison.png'})
    await tap('close')
    await tap('handChoice')
  }
  await page.tap('[data-style="'+style+'"]')
  await tap('angleChoice')
  await tap('anhyzer')
  await tap('higher')
  await tap('preview')
  await page.clock.fastForward(1350)
  await tap('confirm')
  assert.match((await at('handChoice').innerText()).toLowerCase(),new RegExp(style))
  assert.ok(await at('handChoice').evaluate(b=>b.scrollWidth<=b.clientWidth))
  await tap('explore')
  if(config.discFlight==='bag/7'){
    assert.match(await at('scoutRange').innerText(),/^Optimal \d+ ft$/)
    assert.doesNotMatch(await at('scoutRange').innerText(),/–/)
  }else assert.match(await at('scoutCarry').innerText(),/ft projected/)
  await tap('return')
  if(config.discFlight==='bag/7')assert.match(await at('fullRange').innerText(),/^Optimal \d+ ft$/)
  if(mode==='arcade')await page.screenshot({path:'test-results/frolf-'+style+'.png'})
  assert.equal(commands.length,1)
  const {passMs}=timingFor(discField(game.h),'cheetah')
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+500)))
  const click=()=>at('action').evaluate(b=>b.click())
  await click()
  await page.clock.fastForward(passMs)
  await click()
  assert.equal(await at('hint').innerText(),'Tap in teal')
  assert.ok(await at('fullRange').isHidden())
  assert.doesNotMatch(await at('percent').innerText(),/ft/)
  await page.clock.fastForward(Math.round(passMs*.88))
  await click()
  await page.locator('#result .telemetry').waitFor()
  assert.deepEqual(commands.map(c=>c.op),mode==='live'?['read','begin','stroke']:['read','stroke'])
  const shot=card().shots.at(-1)
  assert.equal(shot.style,style)
  assert.equal(shot.angle,1)
  assert.equal(shot.loft,1)
  assert.equal(shot.trace[0].length,8)
  await page.clock.fastForward(16)
  await page.clock.fastForward(740)
  await page.clock.fastForward(1500)
  if(mode==='arcade')await page.screenshot({path:'test-results/frolf-'+style+'-flight.png'})
  await page.clock.fastForward(shot.ms)
  await page.clock.resume()
  console.log('PASS',mode,style,shot.trace.length,'frames')
}
// The saved Lower 910 hole 12 lie. No account IDs, raw taps or replay
// fixtures are needed to reload the position after the first roller.
async function playable(mode,width,height,scenario){
  open(mode,'four')
  config={...discConfig(18),difficulty:'medium',woods:LOWER_910,discFlight:'bag/8',loft:'angle/1',putt:'fixed/2'}
  prior=Array(11).fill(3)
  game=create(uuid(),user,mode,bradley,0,0,now-12000,11,config)
  if(mode==='live')apply(game,uuid(),{id:game.id,op:'accept',join:game.invite,key:uuid()},now-12000)
  game.history=prior.map(score=>({cards:[{score}]}))
  board=mode==='async'?linksStep(null,config,game.id,user,{type:'start'},now-12000,now+86400000,12):null
  const after=[12.2092,110.1578]
  Object.assign(card(),{ball:{p:after},bag:['xclone','cheetah','panther','anchor'],score:1,
    shots:[{seq:1,score:1,disc:'xclone',style:'roller',after}]})
  await page.setViewportSize({width,height})
  await page.goto(url)
  await at('explore').waitFor()
  await page.reload()
  await at('explore').waitFor()
  if(!(await at('handChoice').innerText()).toLowerCase().includes('roller')){
    await tap('handChoice')
    await page.tap('[data-style="roller"]')
  }
  const box=await at('scene').boundingBox(),x=box.x+box.width*.65,y=box.y+box.height*.57
  const swipe=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
  await swipe('touchStart',{x,y,id:1})
  await swipe('touchMove',{x:x-10.7*box.width/42,y,id:1})
  await swipe('touchEnd')
  assert.equal(await at('distance').innerText(),'58 ft to basket')
  assert.equal(await at('fullRange').innerText(),'Optimal 125 ft')
  assert.equal(await at('hint').innerText(),'Tree at 0.5 ft')
  await tap('explore')
  await at('power').evaluate(input=>{input.value=42;input.dispatchEvent(new Event('input'))})
  assert.equal(await at('scoutRange').innerText(),'Optimal 125 ft')
  await at('power').evaluate(input=>{input.value=100;input.dispatchEvent(new Event('input'))})
  await tap('return')
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+500)))
  assert.equal(await at('percent').innerText(),'100%')
  await page.screenshot({path:'test-results/frolf-playable-'+mode+'-'+width+'.png'})
  const click=()=>at('action').evaluate(b=>b.click())
  await click()
  await page.clock.fastForward(1296)
  await click()
  assert.equal(await at('percent').innerText(),'100%')
  if(scenario==='exit'){
    await page.clock.resume()
    await page.reload()
  }else if(scenario==='timeout')await page.clock.fastForward(1600)
  else{
    await page.clock.fastForward(360)
    await click()
  }
  await page.locator('#result .telemetry').waitFor()
  assert.equal(card().score,2)
  assert.equal(card().shots.length,2)
  assert.equal(card().shots[1].error,scenario==='tap'?1:-1)
  assert.deepEqual(card().shots[0].after,after)
  assert.equal(commands.filter(c=>c.op==='stroke').length,1)
  if(scenario!=='exit')await page.clock.resume()
  await page.reload()
  await page.locator('#count').waitFor()
  assert.equal(card().score,2)
  console.log('PASS',mode,width,height,scenario,'one stroke, original drive preserved')
}
try{
  await page.clock.install()
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.slice(1)
    if(url.hostname!=='127.0.0.1')return route.abort()
    if(path==='command'){
      const cmd=req.postDataJSON()
      let json
      if(cmd.op==='stroke'&&scenario==='closing'){
        commands.push(cmd)
        hold()
        return
      }
      try{json=await send(cmd)}
      catch(e){
        if(!['offline','undelivered','lost response','golf:stale'].includes(e.message))errors.push(e.message)
        return route.fulfill({status:e.message==='golf:stale'?409:503,json:{}})
      }
      if(cmd.op==='stroke'&&scenario==='scored'){hold();return}
      return route.fulfill({json})
    }
    if(path==='api/arcade'&&url.searchParams.get('linksAsset')?.startsWith('bradley-1998-'))
      return route.fulfill({contentType:'application/json',body:readFileSync('src/lib/hillCountry/bradley-1998.json')})
    if(path==='api/arcade'&&/^(sesh-|bradley-lower-|lower-)/.test(url.searchParams.get('linksAsset'))){
      const asset=Object.values(linksAssets).find(a=>a.key===url.searchParams.get('linksAsset'))
      return route.fulfill({path:asset.path,contentType:asset.type})
    }
    if(path==='api/arcade')return route.fulfill({json:bradley.holes})
    if(path==='src/components/frolf/private.mjs')return route.fulfill({contentType:'text/javascript',body:bootstrap()})
    if(!path)return route.fulfill({contentType:'text/html',body:readFileSync('src/components/frolf/index.html')})
    if(path==='src/lib/arcade/throwMedia.mjs')return route.fulfill({contentType:'text/javascript',body:readFileSync(path)})
    if(/^src\/(components|lib)\/(frolf|hillCountry)\/(?:lower\/)?[A-Za-z-]+\.(css|mjs)$/.test(path))
      return route.fulfill({contentType:path.endsWith('css')?'text/css':'text/javascript',body:readFileSync(path)})
    return route.abort()
  })
  if(process.argv.includes('--playable')){
    for(const mode of ['arcade','async','live']){
      for(const [width,height,scenario] of [[393,780,'timeout'],[820,1100,'exit'],[1440,900,'tap']]){
        await playable(mode,width,height,scenario)
      }
    }
    assert.deepEqual(errors,[])
  }else if(process.argv.includes('--balance')){
    for(const mode of ['arcade','async','live'])await fourThrows(mode,'roller')
    assert.deepEqual(errors,[])
  }else{
  await savedTees()
  await parkAudio()
  await modeChoice('arcade',51,false)
  for(const mode of ['arcade','async','live']){
    await modeChoice(mode,30,true)
    await modeChoice(mode,50,false)
  }
  await shapedPutt()
  await incompleteDrive()
  await clearing()
  for(const mode of ['arcade','async','live']){
    for(const style of ['tomahawk','roller'])await fourThrows(mode,style)
  }
  assert.deepEqual(errors,[])
  for(const mode of ['arcade','async','live']){
    await enter(mode,'classic')
    assert.equal((board??game).h.courseId,'bradley-1998')
    if(mode==='arcade'){
      assert.equal((await page.locator('.hole').innerText()).trim(),'02')
      await page.screenshot({path:'test-results/bradley-1998-mobile.png'})
    }
    await release()
    await landing(mode)
    await page.reload()
    await (mode==='live'?text('Opponent’s turn'):at('explore')).waitFor()
    assert.equal(card().shots.length,1)
    console.log('PASS Bradley 1998',mode,'throw and resume')
  }
  await loftControls()
  await enter('live','expired')
  await release()
  await text('Recovering throw…').waitFor()
  assert.equal(await text('Resume').count(),0)
  await page.clock.fastForward(1000)
  await landing('live')
  const expired=commands.filter(c=>c.op==='stroke')
  assert.equal(expired.length,2)
  assert.deepEqual(expired[0],expired[1])
  console.log('PASS expired Live reservation, automatic exact delivery')
  for(const fault of ['closing','scored']){
    const intercepted=new Promise(resolve=>{hold=resolve})
    await enter('arcade',fault)
    await tap('left')
    await release()
    await intercepted
    assert.equal(card().shots.length,fault==='scored'?1:0)
    const original=commands.at(-1)
    await page.close()
    scenario='back'
    page=await context.newPage()
    touch=await context.newCDPSession(page)
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(12000)
    await page.clock.install()
    await page.goto(url)
    await landing('arcade')
    assert.equal(await text('Resume').count(),0)
    const shots=commands.filter(c=>c.op==='stroke')
    assert.equal(shots.length,fault==='scored'?1:2)
    assert.deepEqual(original,shots.at(-1))
    assert.equal(card().lastAttempt,original.key)
    assert.equal(card().shots[0].aim,original.aim)
    assert.equal(card().score,1)
    console.log('PASS new tab, no taps, one shot',fault)
  }
  await enter('async','retry')
  await release()
  await text('Recovering throw…').waitFor()
  await page.clock.fastForward(1000)
  await landing('async')
  const tries=commands.filter(c=>c.op==='stroke')
  assert.equal(tries.length,2)
  assert.deepEqual(tries[0],tries[1])
  assert.deepEqual(commands.map(c=>c.op),['read','stroke','read','read','stroke'])
  console.log('PASS active Async attempt retried only after confirmation')
  for(const mode of ['arcade','async','live']){
    await page.setViewportSize({width:844,height:390})
    await enter(mode,'lost')
    if(mode==='live'){
      await tap('club')
      await text('Match paused').waitFor()
      await text('Resume play').tap()
      await at('explore').waitFor()
      assert.equal(game.pausedAt,undefined)
    }
    await tap('replays')
    assert.equal(await text('Abandon round').count(),0)
    if(mode==='live')assert.match(await at('sheet').innerText(),/stake in play/)
    if(mode==='async')assert.match(await at('sheet').innerText(),/48-hour/)
    await tap('close')
    await discControls(mode)
    await tap('loftChoice')
    await at('loft').evaluate(el=>{el.value=9;el.dispatchEvent(new Event('input'))})
    await release()
    await landing(mode)
    assert.equal(card().shots[0].loft,9)
    assert.equal(commands.filter(c=>c.op==='stroke').length,1)
    await page.reload()
    await (mode==='live'?text('Opponent’s turn'):at('explore')).waitFor()
    assert.equal(await at('skip').isVisible(),false)
    console.log('PASS',mode,'lost reply, playback, progression, refresh')
    await page.setViewportSize({width:390,height:844})
    await enter(mode,'offline')
    await release()
    await text('Recovering throw…').waitFor()
    assert.equal(await text('Resume').count(),0)
    offline=false
    if(mode==='arcade')await page.clock.fastForward(1000)
    if(mode==='async')await page.reload()
    if(mode==='live')await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    await landing(mode)
    const finishes=commands.filter(c=>c.op==='stroke')
    assert.equal(finishes.length,2)
    assert.deepEqual(finishes[0],finishes[1])
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('frolf-finish:'))),false)
    console.log('PASS',mode,'interruption, same attempt, exactly one throw')
  }
  // Start with a saved drive on Bradley 6. A released putt that misses
  // the basket still counts. A tap racing the timer cannot start another attempt.
  open('arcade','putt')
  for(const {type:op,...args} of throwPair(game.h,card()))
    await send({id:game.id,op,hole:6,...args,...op==='finish'?{attempt:card().attempt.key}:{}})
  await page.goto(url)
  await text('Start putt').waitFor()
  assert.ok(await at('loftChoice').isHidden())
  const full=await at('percent').innerText()
  assert.equal(full,'100% · 50 ft')
  await tap('explore')
  assert.match(await at('scoutCarry').innerText(),/ft projected$/)
  await tap('return')
  await swipe(-56)
  await text('Start throw').waitFor()
  await swipe(56)
  await text('Start putt').waitFor()
  assert.equal(await at('percent').innerText(),full)
  await page.screenshot({path:'test-results/frolf-full-putt.png'})
  // Freeze between painted frames so a busy test worker cannot turn a
  // deliberately short putt into a hole-out.
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1500)))
  async function putt(ms,holed=false){
    await text('Start putt').waitFor()
    assert.equal(await at('percent').innerText(),'100% · 50 ft')
    assert.ok(await at('goal').isHidden())
    assert.doesNotMatch(await at('controls').innerText(),/marker|Target/)
    await at('action').evaluate(btn=>btn.click())
    await text('Release putt').waitFor()
    await page.clock.fastForward(ms)
    assert.ok(await at('goal').isHidden())
    assert.match(await at('percent').innerText(),/\d+%/)
    await at('action').evaluate(btn=>btn.click())
    await at('controls').waitFor({state:'hidden'})
    await page.clock.fastForward(16)
    await page.clock.fastForward(600)
    await page.clock.fastForward(15000)
    // A hole-out holds one frame on the drop before the result.
    await page.clock.fastForward(32)
    await at('next').waitFor()
    assert.ok(card().shots.at(-1).putting)
    assert.equal(card().done,holed,JSON.stringify([card().shots.at(-1).power,card().ball]))
    assert.doesNotMatch(await at('result').innerText(),/Line up|Slide|Skip|Roll|undefined/)
  }
  await putt(140)
  assert.equal(await at('next').innerText(),'Next shot')
  await at('next').evaluate(btn=>setTimeout(()=>btn.click(),3000))
  await page.clock.fastForward(3200)
  await text('Start putt').waitFor()
  assert.equal(await at('count').innerText(),'3')
  await putt(140)
  await at('next').evaluate(btn=>btn.click())
  await page.clock.fastForward(3200)
  await text('Start putt').waitFor()
  assert.equal(await at('count').innerText(),'4')
  await putt(300,true)
  assert.equal(card().done,true)
  assert.equal(await at('next').innerText(),'Scorecard')
  await page.clock.fastForward(3200)
  await page.locator('dialog[open] .paper').waitFor()
  assert.equal(await page.locator('.paper .pencil').innerText(),'4')
  assert.equal(commands.filter(c=>c.op==='stroke').length,3)
  assert.equal(card().shots.length,4)
  console.log('PASS putts without target, timer/tap race, manual Next shot, hole-out and automatic card')
  for(const mode of ['arcade','async','live']){
    await puttEndpoint(mode,true)
    await puttEndpoint(mode,false)
  }
  assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
