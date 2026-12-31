// Called from money-races.mjs. Use actual touch input and the local service
// boundary. Only authentication, realtime delivery and audio are substituted.
import {createServer} from 'vite'
import {chromium,devices} from '@playwright/test'
import assert from 'node:assert/strict'
import {coordinate} from '../../src/lib/darts/meters.mjs'
import {heightAt} from '../../src/lib/darts/precision.mjs'
export async function checkHandoff({start,play,left,right,a,b,timed}){
 const vite=await createServer({server:{host:'127.0.0.1',port:4391,strictPort:true,open:false},logLevel:'error'})
 await vite.listen()
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  for(const mode of ['async','live','arcade']){
   const {first,d}=await start(mode)
   const second=first===a?b:a
   const errors=[],wakes=new Map()
   async function page(who,c){
    const p=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.exposeFunction('request',cmd=>play(c,who,mode,d,cmd))
    await p.route('**/money-fixture',route=>route.fulfill({contentType:'text/html',body:`
      <meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#root{display:grid;place-items:center;position:absolute;inset:0}</style><div id="root"></div>
      <script type="module">
       import {mountThrows} from '/src/components/arcadeThrows/surface.mjs'
       mountThrows(document.getElementById('root'),{game:'darts',runId:'${d}',userId:'${who}',request:async cmd=>{window.saved=await window.request(cmd);return window.saved},fast:()=>false,
        setVersion(){},setFormat(){},exit(){},platformAudio:{request(){}},
        match:${mode==='arcade'?'null':`{async:${mode==='async'},subscribe(fn){window.wake=fn},snapshot(){},presented(){}}`}})
      </script>`}))
    await p.goto('http://127.0.0.1:4391/money-fixture')
    wakes.set(who,()=>p.evaluate(()=>window.wake()))
    return p
   }
   const firstPage=await page(first,left)
   const waiting=mode==='live'?await page(second,right):null
   if(waiting)await waiting.getByText('Waiting for opponent',{exact:true}).waitFor()
   const throwOne=async p=>{
    for(const name of ['Start throw','Lock Height','Lock Aim and Throw'])await p.getByRole('button',{name,exact:true}).tap()
   }
   const button=name=>firstPage.getByRole('button',{name,exact:true})
   await button('Start throw').waitFor()
   if(timed){
    const saved=()=>firstPage.evaluate(()=>window.saved)
    const start=button('Start throw')
    const height=button('Lock Height')
    const aim=button('Lock Aim and Throw')
    await start.tap()
    await height.waitFor()
    const armed=await saved()
    assert.equal(armed.meter.duration,2080)
    await firstPage.reload()
    await height.waitFor()
    assert.ok((await saved()).meter.elapsed>armed.meter.elapsed)
    await firstPage.locator('#banner').getByText('Miss',{exact:true}).waitFor()
    const firstMiss=await saved()
    assert.equal(firstMiss.card.darts,1)
    assert.equal(firstMiss.card.score,301)
    assert.ok(Math.hypot(firstMiss.delivery.x,firstMiss.delivery.y)>221)
    await start.tap()
    await height.tap()
    await aim.waitFor()
    const locked=await saved()
    assert.equal(locked.meter.duration,1880)
    await firstPage.reload()
    await aim.waitFor()
    assert.deepEqual((await saved()).heightLock,locked.heightLock)
    await firstPage.locator('#scene').tap()
    await firstPage.waitForFunction(()=>window.saved.card.darts===2)
    const landed=await saved()
    assert.equal(landed.delivery.y,coordinate(locked.heightLock.verticalMs,1040,true))
    assert(!landed.delivery.timedOut)
    await start.tap()
    await height.tap()
    await aim.waitFor()
    await firstPage.locator('#banner').getByText('Miss',{exact:true}).waitFor()
    const end=await saved()
    assert.equal(end.card.darts,3)
    assert.equal(end.card.thrown,0)
    assert.deepEqual(end.last.map(shot=>!!shot.timedOut),[true,false,true])
    if(mode==='arcade')await start.waitFor()
    else{
     await firstPage.getByText('Waiting for opponent',{exact:true}).waitFor()
     const next=waiting??await page(second,right)
     if(waiting)await wakes.get(second)()
     const ok=next.getByRole('button',{name:'OK',exact:true})
     await ok.waitFor()
     assert.deepEqual(await next.evaluate(()=>window.saved.replay.map(d=>!!d.timedOut)),[true,false,true])
     await ok.tap()
     await next.getByRole('button',{name:'Start throw'}).waitFor()
     await next.close()
    }
    assert.deepEqual(errors,[])
    await firstPage.close()
    console.log('PASS',mode,'timed height and aim, reload, normal board tap, miss animation, third dart and replay')
    continue
   }
   const url=firstPage.url()
   await firstPage.locator('#scene').tap({position:{x:165,y:175}})
   await button('Start throw').tap()
   // Lose the acknowledgement after commit, then recover from an ordinary read.
   await firstPage.evaluate(()=>{
    const request=window.request
    window.request=async cmd=>{
     const reply=await request(cmd)
     if(cmd.op==='height'){
      window.committed=reply.heightLock
      throw Error('Connection lost')
     }
     return reply
    }
   })
   await button('Lock Height').tap()
   await button('Reload saved game').tap()
   const aim=button('Lock Aim and Throw')
   await aim.waitFor()
   const saved=()=>firstPage.evaluate(()=>window.saved)
   const {heightLock,seq}=await saved()
   assert.deepEqual(heightLock,await firstPage.evaluate(()=>window.committed))
   assert.ok(Number.isInteger(heightLock.verticalMs))
   assert.notEqual(heightLock.x,0)
   await firstPage.goto('about:blank')
   await firstPage.goto(url)
   for(const action of ['return','reload','background','reconnect']){
    if(action==='reload')await firstPage.reload()
    if(action==='background')await firstPage.evaluate(()=>{
     Object.defineProperty(document,'hidden',{configurable:true,value:true})
     document.dispatchEvent(new Event('visibilitychange'))
     delete document.hidden
     document.dispatchEvent(new Event('visibilitychange'))
    })
    if(action==='reconnect'){
     if(mode==='live')await firstPage.evaluate(()=>window.wake())
     else await firstPage.goto(url)
    }
    await aim.waitFor()
    const restored=await saved()
    assert.deepEqual(restored.heightLock,heightLock)
    assert.equal(restored.seq,seq)
    assert.equal(restored.card.darts,0)
    assert.equal(await button('Lock Height').count(),0)
   }
   await aim.tap()
   await firstPage.waitForFunction(()=>window.saved.card.darts===1)
   const landed=await saved()
   assert.equal(landed.delivery.y,heightAt(heightLock.verticalMs,heightLock.y))
   assert.equal(landed.heightLock,undefined)
   await button('Start throw').waitFor()
   console.log('PASS',mode,'lost reply, return, reload, background, reconnect, same height and next dart',landed.delivery.y)
   if(mode==='arcade'){
    await button('Start throw').tap()
    await button('Lock Height').waitFor()
    assert.deepEqual(errors,[])
    await firstPage.close()
    continue
   }
   for(let i=1;i<3;i++){
    await throwOne(firstPage)
    await firstPage.waitForFunction(n=>window.saved.card.darts===n,i+1)
    const action=firstPage.locator('#action')
    await action.waitFor({state:'hidden'})
    assert(await action.isDisabled())
    await action.waitFor({state:'visible'})
   }
   await firstPage.getByText('Waiting for opponent',{exact:true}).waitFor()
   const next=waiting??await page(second,right)
   if(waiting)await wakes.get(second)()
   await next.getByText('Opponent’s throw',{exact:true}).waitFor()
   assert(await next.locator('#action').isDisabled())
   assert.equal(await next.getByRole('button',{name:'OK'}).count(),0)
   const ok=next.getByRole('button',{name:'OK',exact:true})
   await ok.waitFor()
   assert.equal((await next.evaluate(()=>window.saved.replay.length)),3)
   assert.equal((await next.locator('.slots span').count()),3)
   await ok.tap()
   await next.getByRole('button',{name:'Start throw'}).waitFor()
   assert(await next.evaluate(()=>!window.saved.replay&&!window.saved.last.length&&!window.saved.open.length))
   await next.reload()
   await throwOne(next)
   await next.waitForFunction(()=>window.saved.open.length===1)
   await next.reload()
   await next.getByRole('button',{name:'Start throw'}).waitFor()
   assert.equal(await next.evaluate(()=>window.saved.card.thrown),1)
   assert.deepEqual(errors,[])
   await firstPage.close();await next.close()
   console.log('PASS',mode,'three throws, locked replay, OK, cleared board and reconnect')
  }
 }finally{await browser.close();await vite.close()}
}
