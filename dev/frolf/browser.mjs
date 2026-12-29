// Exercise the private playtest with an iPhone-sized touch browser. No hosted I/O.
import assert from 'node:assert/strict'
import {chromium,devices} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {resolveThrow,centerMs} from '../../src/lib/frolf/throws.mjs'
import {tee,windOptions,version} from '../../src/lib/frolf/course.mjs'
const url=process.env.FROLF_URL??readFileSync('test-results/frolf/server.log','utf8')
  .split('\n')[0].trim().replace('0.0.0.0','127.0.0.1')
const out='test-results/frolf/'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required']})
try{
  const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
  const errors=[],writes=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{
    if(req.url().endsWith('/practice')&&req.postDataJSON().op==='throw')writes.push(req.postDataJSON())
  })
  page.setDefaultTimeout(14000)
  await page.addInitScript(()=>{
    window.sounds=[]
    for(const [proto,read] of [[AudioBufferSourceNode.prototype,x=>x.buffer.duration],[OscillatorNode.prototype,()=>0]]){
      const start=proto.start
      proto.start=function(...args){window.sounds.push(read(this));return start.apply(this,args)}
    }
  })
  const tap=id=>page.tap('#'+id)
  const selections=()=>page.locator('#setup button:visible b').allTextContents()
  async function choose(button,field,value){
    await tap(button)
    assert.equal(await page.locator('dialog[open] #sheet [aria-pressed="true"]').count(),1)
    await page.tap('#sheet [data-'+field+'="'+value+'"]')
    assert.equal(await page.locator('dialog').isVisible(),false)
    assert.equal(await page.innerText('#action'),'Start throw')
  }
  const snap=async name=>{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    await page.screenshot({path:out+name+'.png',scale:'css'})
  }
  // Open an existing pre-bag card to exercise the four original molds.
  const legacy=await page.request.post(new URL('/practice',url).href,{
    headers:{origin:new URL(url).origin},data:{op:'read',invite:new URL(url).hash.slice(1)}
  })
  assert.ok(legacy.ok())
  await page.goto(url)
  await tap('skip')
  await page.waitForSelector('#action')
  for(const [width,height] of [[320,568],[375,667],[430,932],[390,844]]){
    await page.setViewportSize({width,height})
    await snap('tee-'+width)
    assert.ok(await page.evaluate(()=>{
      const view=s=>document.querySelector(s).getBoundingClientRect()
      const row=[...document.querySelectorAll('#setup button')]
      return view('#action').bottom<=innerHeight&&view('#scene').height>innerHeight*.63&&
        view('#zoom').bottom<view('#explore').top&&view('#explore').right===view('#zoom').right&&
        view('#distance').right<view('.wind').left&&
        row.length===3&&row.every(b=>b.getBoundingClientRect().top===view('#setup').top&&
          b.getBoundingClientRect().height>=44&&b.scrollWidth<=b.clientWidth+1)
    }),String(width))
    assert.deepEqual(await selections(),['Fairway','Straight','Backhand'])
    assert.doesNotMatch(await page.innerText('#controls'),/Speed |Glide |Turn |Fade /)
    await tap('discChoice')
    assert.equal(await page.locator('#sheet [data-disc]').count(),4)
    assert.match(await page.innerText('#sheet [aria-pressed=true]'),/Speed 8 · Glide 6 · Turn -1 · Fade 2/)
    assert.ok(await page.locator('dialog').evaluate(d=>d.scrollWidth===d.clientWidth&&d.getBoundingClientRect().bottom<=innerHeight))
    if(width===390)await snap('disc-picker')
    await tap('close')
    await tap('explore')
    assert.ok(await page.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect()
      return box('return').bottom<=innerHeight&&box('scout').width<=innerWidth&&
        box('power').width>110&&box('scene').height>210
    }))
    await tap('return')
  }
  const angle=()=>page.innerText('#degrees')
  const before=await angle()
  await tap('switch');await snap('overhead')
  await tap('zoom')
  await page.waitForFunction(()=>document.getElementById('stage').style.transform.includes('scale(2)'))
  await tap('zoom')
  const input=await page.context().newCDPSession(page)
  const touch=(type,points)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  await touch('touchStart',[[144,240],[218,240]])
  await touch('touchMove',[[105,250],[275,250]])
  await touch('touchEnd',[])
  await page.waitForFunction(()=>document.getElementById('stage').style.transform.includes('scale(2.'))
  await snap('pinch')
  await tap('zoom')
  await page.touchscreen.tap(183,250);await page.touchscreen.tap(183,250)
  assert.equal(await page.locator('#switch').getAttribute('aria-pressed'),'false')
  assert.equal(before,await angle())
  await touch('touchStart',[[102,239]])
  await touch('touchMove',[[180,239]]);await touch('touchEnd',[])
  assert.notEqual(before,await angle())
  await tap('reset')
  assert.equal(await angle(),'0°')
  for(let i=0;i<6;i++)await tap('left')
  assert.equal(before,await angle())
  const projected=new Set()
  for(const key of ['distance','mid','putter','fairway']){
    await choose('discChoice','disc',key)
    projected.add(await page.innerText('#percent'))
  }
  assert.equal(projected.size,4)
  await choose('flightChoice','angle',-18)
  await choose('handChoice','style','forehand')
  assert.deepEqual(await selections(),['Fairway','Hyzer','Forehand'])
  await tap('flightChoice')
  await page.touchscreen.tap(160,110)
  assert.equal(await page.locator('dialog').isVisible(),false)
  assert.deepEqual(await selections(),['Fairway','Hyzer','Forehand'])
  await choose('flightChoice','angle',0)
  await choose('handChoice','style','backhand')
  assert.equal(await angle(),before)
  assert.equal(writes.length,0)
  console.log('Four portraits, one-row settings, pickers, projections, drag, zoom, double tap and pinch passed.')
  await tap('replays');await snap('flights')
  assert.equal(await page.innerText('#title'),'Flights')
  await page.locator('#sheet button').nth(2).tap()
  await page.waitForFunction(()=>document.getElementById('flight').textContent==='In flight')
  await snap('forehand')
  await page.getByRole('button',{name:'Back to card'}).tap()
  assert.equal(writes.length,0)
  // Start through the touch target. Stop against the painted frame, never
  // an estimated machine delay or a mocked server outcome.
  async function throwDisc(putt){
    await tap('action')
    await page.evaluate(async isPutt=>{
      const target=isPutt?Math.max(14,parseFloat(document.querySelector('#distance').textContent)*2+9):93
      let up=true
      for(let i=0;i<350;i++){
        await new Promise(r=>requestAnimationFrame(r))
        const n=parseFloat(document.querySelector('#needle').style.left)
        if((up&&n>=target)||(!up&&n<12.35)){
          document.querySelector('#meter').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))
          if(!up||isPutt)return
          up=false
        }
      }
      throw Error('Meter did not reach target')
    },putt)
  }
  await throwDisc(false)
  await page.waitForFunction(()=>document.getElementById('flight').textContent==='In flight')
  await page.waitForTimeout(1700)
  await snap('drive-trace')
  await page.waitForSelector('#next');await snap('settled')
  await tap('next');await snap('putting')
  assert.equal(await page.innerText('#action'),'Start putt')
  assert.deepEqual(await selections(),['Putter'])
  assert.equal(await page.innerText('#percent'),'100% · 50 ft')
  await choose('discChoice','disc','mid')
  assert.deepEqual(await selections(),['Midrange','Straight','Backhand'])
  await tap('discChoice');await page.tap('#sheet [data-disc="putter"]')
  assert.equal(await page.innerText('#action'),'Start putt')
  assert.equal(await page.isVisible('#goal'),false)
  assert.doesNotMatch(await page.innerText('#controls'),/Target|marker/)
  await throwDisc(true)
  await page.waitForSelector('#next');await snap('birdie')
  const result=await page.innerText('#result')
  assert.match(result,/Birdie/)
  assert.match(result,/2\s+STROKES/i)
  assert.equal(writes.length,2)
  const cues=await page.evaluate(()=>window.sounds)
  assert.ok(cues.filter(x=>x===0).length>=65&&cues.some(x=>x>.5),'Chains, hole-out and decoded score cue')
  await tap('audioBtn');await tap('watch')
  await page.waitForFunction(()=>document.getElementById('flight').textContent.includes('ft left'))
  assert.deepEqual(await page.evaluate(()=>window.sounds),cues)
  await page.reload()
  await page.waitForSelector('#next')
  assert.equal(await page.innerText('#result'),result)
  assert.equal(writes.length,2)
  assert.deepEqual(await page.evaluate(()=>window.sounds),[])
  await tap('next')
  await page.waitForSelector('#action')
  assert.equal(await page.innerText('#count'),'1')
  console.log('Unscored demo, drive, putt, score, Web Audio, muted replay, reload and restart passed.')

  // Reproduce a saved medium approach without changing the playable card.
  const drive=resolveThrow(tee,windOptions[0],{disc:'fairway',style:'backhand',aim:-3,angle:0,powerMs:720,releaseMs:centerMs})
  const fixture={rules:version,wind:windOptions[0],shots:[drive],lie:drive.after,score:1,done:false}
  const requests=[]
  await page.route('**/practice',route=>{
    requests.push(route.request().postDataJSON().op)
    return route.fulfill({json:fixture})
  })
  await page.reload()
  await page.waitForSelector('#action')
  const distance=()=>page.innerText('#distance')
  assert.equal(await distance(),'132 ft to basket')
  await page.evaluate(()=>{for(let i=0;i<25;i++)document.getElementById('left').click()})
  await snap('approach-line')
  assert.equal(await angle(),'-12.5°')
  await tap('explore')
  assert.equal(await page.innerText('#tree'),'Tree · 63 ft')
  await snap('inspect-tree')
  await tap('lie')
  const progress=async()=>Number(await page.inputValue('#along'))
  assert.equal(await progress(),0)
  await touch('touchStart',[[178,394]])
  await touch('touchMove',[[178,205]])
  await touch('touchEnd',[])
  const moved=await progress()
  assert.ok(moved>0&&moved<1000)
  const scene=()=>page.locator('#stage').screenshot()
  const up=await scene()
  await touch('touchStart',[[114,286]])
  await touch('touchMove',[[213,286]])
  await touch('touchEnd',[])
  const turned=await scene()
  assert.equal(await progress(),moved)
  assert.ok(!up.equals(turned))
  await touch('touchStart',[[120,253],[214,253]])
  await touch('touchMove',[[74,253],[249,253]])
  await touch('touchEnd',[])
  assert.ok(!turned.equals(await scene()))
  await tap('tree')
  await page.locator('#power').focus()
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  assert.equal(await page.inputValue('#power'),'70')
  assert.equal(await page.isVisible('#tree'),false)
  assert.equal(await page.innerText('#scoutCarry'),'109 ft projected')
  await snap('inspect-clear')
  await tap('landing')
  assert.ok(await progress()>900)
  await tap('basket')
  assert.equal(await page.getAttribute('#basket','aria-pressed'),'true')
  await tap('return')
  assert.equal(await angle(),'-12.5°')
  assert.equal(await distance(),'132 ft to basket')
  assert.equal(await page.innerText('#percent'),'70% · 109 ft projected')
  assert.equal(await page.locator('#goal').evaluate(el=>el.style.left),'70%')
  await tap('switch');await tap('zoom')
  await choose('discChoice','disc','mid')
  await choose('handChoice','style','forehand')
  await choose('flightChoice','angle',18)
  assert.deepEqual(await selections(),['Midrange','Anhyzer','Forehand'])
  const selected=()=>page.evaluate(()=>[...document.querySelectorAll('main button[aria-pressed=true],#setup b')].map(b=>b.id||b.textContent))
  const saved=await selected()
  await tap('explore');await tap('basket');await tap('return')
  assert.deepEqual(await selected(),saved)
  assert.equal(await angle(),'-12.5°')
  await tap('action')
  await snap('approach-meter')
  assert.equal(await page.locator('#setup button:disabled').count(),3)
  assert.equal(await distance(),'132 ft to basket')
  await tap('action')
  assert.equal(await page.innerText('#action'),'Release')
  assert.equal(await distance(),'132 ft to basket')
  assert.deepEqual(requests,['read'])
  assert.deepEqual(errors,[])
  console.log('132 ft approach, 63 ft tree, 70% preview, stops, orbit, pinch, view recovery and meter passed.')
}finally{await browser.close()}
