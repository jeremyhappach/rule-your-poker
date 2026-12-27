// Run with node dev/stick/explore.mjs. The browser renders the real board and
// uses the shared engine. This UI-only fixture never opens a database connection.
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {withTables} from './browser.mjs'
import {rack,play} from '../../src/lib/stick/engine.mjs'

const who='00000000-0000-4000-8000-000000000001'
const seed='0ab12345'
const near=(a,b,tolerance=.01)=>assert(Math.abs(a-b)<=tolerance,a+' vs '+b)
const transform=p=>p.locator('canvas').evaluate(c=>c.style.transform)
async function service(client,actor,mode,id,cmd){
 const before=rack(seed)
 if(mode==='async'){before.breaking=false;before.hand=null}
 const view={mode,id,matchId:mode==='async'?'match':undefined,seq:1,turn:0,side:0,board:before,shots:0,replay:[],watched:0,stake:9}
 if(cmd.op==='state')return view
 assert.equal(cmd.op,'play')
 client.onDispatch=await transform(client.page)
 const {board,label}=play(before,0,cmd.input,seed,mode==='practice')
 return {...view,seq:2,board,delivery:{actor,before,input:cmd.input,key:'one',board,label}}
}

await withTables(service,async({page,btn,shot,sent})=>{
 for(const mode of ['practice','live','async']){
  const client={}
  const p=client.page=await page(who,mode,'rack',mode==='async'?'match':undefined,client)
  const tap=name=>btn(p,name).tap()
  const pull=btn(p,'Pull down for power')
  const frame=()=>p.locator('.stick-frame').boundingBox()
  const session=await p.context().newCDPSession(p)
  const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  await btn(p,'Explore').waitFor()
  if(mode==='practice'){
   for(const [width,height] of [[320,568],[375,667],[430,932],[844,390],[1280,800],[390,844]]){
    await p.setViewportSize({width,height})
    await tap('Explore');await tap('Zoom in')
    const frozen=await transform(p)
    await tap('Freeze Here')
    assert.equal(await transform(p),frozen)
    const f=await frame()
    assert(f.x>=0&&f.y>=0&&f.y+f.height<=height&&f.x+f.width<=width)
    const bar=await pull.boundingBox(),arrow=await pull.locator('svg.lucide-arrow-down').boundingBox()
    const label=await pull.locator('span').boundingBox()
    assert.equal(await pull.innerText(),'PULL')
    near(arrow.x+arrow.width/2,bar.x+bar.width/2,1)
    assert(arrow.y>bar.y&&arrow.y-bar.y<bar.height*.1&&arrow.y+arrow.height<label.y)
    assert(await p.evaluate(()=>[...document.querySelectorAll('.stick button')].every(b=>{
     const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
    })))
    assert(await p.evaluate(()=>[...document.querySelectorAll('.stick button')].every(b=>{
     const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    })), 'A control is obstructed at '+width)
    await tap('Return')
   }
  }
  if(mode==='async'){
   await tap('Call shot');await tap('Ball 3');await tap('top left');await tap('Confirm call')
  }
  await tap('English')
  const dot=await p.locator('.stick-spin').boundingBox()
  await p.touchscreen.tap(dot.x+dot.width*.65,dot.y+dot.height*.35)
  await tap('Done')
  await tap('Fine aim left')
  const plays=()=>sent.filter(c=>c.mode===mode&&c.op==='play')
  const powerBox=await pull.boundingBox()
  await tap('Explore')
  assert.equal(await pull.count(),0)
  const f=await frame()
  const point=(x,y,id=1)=>({x:f.x+x*f.width,y:f.y+y*f.height,id})
  await touch('touchStart',point(.4,.72),point(.6,.72,2))
  await touch('touchMove',point(.24,.72),point(.76,.72,2))
  await p.waitForFunction(()=>parseFloat(document.querySelector('.stick-zoom').textContent)>2.4)
  await touch('touchMove',point(.3,.72),point(.7,.72,2))
  await touch('touchEnd')
  await p.waitForFunction(()=>document.querySelector('.stick-zoom').textContent==='2×')
  const initial=await p.locator('canvas').boundingBox()
  await touch('touchStart',point(.55,.7))
  await touch('touchMove',point(.49,.6))
  await touch('touchEnd')
  const moved=await p.locator('canvas').boundingBox()
  near(moved.x-initial.x,-.06*f.width,2)
  near(moved.y-initial.y,-.1*f.height,2)
  assert.equal(plays().length,0)
  await tap('Freeze Here')
  await p.screenshot({path:path.join(tmpdir(),'stick-frozen-'+mode+'.png')})
  assert(await pull.count(),'Freeze Here must work on the first tap')
  assert.deepEqual(await p.locator('canvas').boundingBox(),moved)
  assert.deepEqual(await pull.boundingBox(),powerBox)
  if(mode==='practice'){
   await tap('Return');assert.equal(await transform(p),'')
   await tap('Explore');await tap('Zoom in');await tap('Freeze Here')
   const c=await p.locator('canvas').boundingBox()
   const x=c.x+702*c.width/1184,y=c.y+1432*c.height/2184
   await p.touchscreen.tap(x,y)
   const cueX=c.x+592*c.width/1184,cueY=c.y+1612*c.height/2184
   const angle=Math.atan2(-180,110)
   const back=d=>({x:cueX-Math.cos(angle)*d,y:cueY-Math.sin(angle)*d})
   await touch('touchStart',back(26));await touch('touchMove',back(66))
   await p.locator('output').waitFor()
   await touch('touchCancel')
   await p.locator('output').waitFor({state:'hidden'})
   assert.equal(plays().length,0);assert(await transform(p))
   await touch('touchStart',back(26));await touch('touchMove',back(66))
   await p.locator('output').waitFor();await touch('touchEnd')
  }else{
   if(mode==='async')await tap('Return')
   await shot(p)
  }
  await btn(p,'Explore').waitFor()
  assert.equal(client.onDispatch,'');assert.equal(await transform(p),'')
  assert.equal(plays().length,1)
  const {input}=plays()[0]
  assert(input.spin[0]>.1&&input.spin[1]<-.1)
  near(input.angle,mode==='practice'?Math.atan2(-180,110):-Math.PI/2-.002)
  near(input.power,mode==='practice'?40/(f.height*.23):.38*.60/.23,.025)
  if(mode==='async')assert.deepEqual(input.call,{ball:3,pocket:0,route:[3]})
  await session.detach();await p.close()
  console.log('PASS',mode,'pinch, pan, freeze, shot setup, power and overhead at dispatch')
 }
})
