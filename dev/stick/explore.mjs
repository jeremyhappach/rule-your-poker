// Run with node dev/stick/explore.mjs. The browser renders the real board and
// uses the shared engine. This UI-only fixture never opens a database connection.
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {withTables} from './browser.mjs'
import {rack,play,version} from '../../src/lib/stick/engine.mjs'

const who='00000000-0000-4000-8000-000000000001'
const seed='0ab12345'
const near=(a,b,tolerance=.01)=>assert(Math.abs(a-b)<=tolerance,a+' vs '+b)
const transform=p=>p.locator('canvas').evaluate(c=>c.style.transform)
async function service(client,actor,mode,id,cmd){
 const before=rack(seed)
 if(mode==='async'){before.breaking=false;before.hand=null}
 const view={mode,id,version,matchId:mode==='async'?'match':undefined,seq:1,turn:0,side:0,board:before,shots:0,replay:[],watched:0,stake:9}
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
  const drawing=()=>p.locator('canvas').evaluate(async c=>{
   const bytes=await (await new Promise(resolve=>c.toBlob(resolve))).arrayBuffer()
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-')
  })
  const checkExplore=async()=>{
   assert.equal(await btn(p,'Explore').getAttribute('aria-pressed'),'true')
   assert.equal(await p.locator('.stick-contact,.stick-pull,.stick-white,.stick-pop,output').count(),0)
   for(const name of ['Fine aim left','Fine aim right','Call shot','Freeze Here'])assert.equal(await btn(p,name).count(),0)
  }
  await checkExplore()
  const clean=await drawing()
  {
   for(const [width,height] of [[320,568],[375,667],[430,932],[844,390],[820,1180],[1180,820],[1440,900],[390,844]]){
    await p.setViewportSize({width,height})
    const full=await frame(),selector=await btn(p,'Shoot').boundingBox()
    await tap('Zoom in')
    const frozen=await transform(p)
    await tap('Shoot')
    assert.equal(await btn(p,'Shoot').getAttribute('aria-pressed'),'true')
    assert.deepEqual(await frame(),full)
    assert.deepEqual(await btn(p,'Shoot').boundingBox(),selector)
    assert.equal(await btn(p,'Return').count(),0)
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
    const aiming=await drawing()
    await tap('Explore');await tap('Return');await checkExplore();assert.deepEqual(await frame(),full)
    const inspecting=await drawing()
    assert.notEqual(inspecting,clean,'The aim must remain on the table')
    if(mode==='practice')assert.equal(inspecting,aiming,'The cue and contact point must stay put')
   }
  }
  if(mode==='practice'){
   await p.setViewportSize({width:1440,height:900})
   await btn(p,'Zoom in').click()
   const full=await frame(),x=full.x+full.width/2,y=full.y+full.height/2
   const drag=async(dx)=>{
    await p.mouse.move(x,y);await p.mouse.down()
    await p.mouse.move(x+dx,y+45,{steps:4});await p.mouse.up()
   }
   const before=await transform(p)
   await drag(30)
   const moved=await transform(p)
   assert.notEqual(before,moved)
   await btn(p,'Shoot').click()
   const initial=await drawing()
   // End off the original aim line after accounting for the 30px pan.
   await drag(90)
   assert.equal(await transform(p),moved)
   assert(await drawing()!==initial,'Mouse aim must change the cue')
   await btn(p,'Explore').click();await btn(p,'Return').click()
   await p.setViewportSize({width:390,height:844})
  }
  await tap('Shoot')
  if(mode==='async'){
   await tap('Call shot');await tap('Ball 3');await tap('top left');await tap('Add route');await tap('top rail');await tap('Confirm call')
  }
  await tap('English')
  const dot=await p.locator('.stick-spin').boundingBox()
  await p.touchscreen.tap(dot.x+dot.width*.65,dot.y+dot.height*.35)
  await tap('Done')
  await tap('Fine aim left')
  const plays=()=>sent.filter(c=>c.mode===mode&&c.op==='play')
  const powerBox=await pull.boundingBox()
  const configured=await drawing()
  assert.notEqual(configured,clean)
  // Switching during a real captured pull must preserve power and disarm its release.
  const pos={x:powerBox.x+powerBox.width/2,y:powerBox.y+12,id:1}
  const held={...pos,y:pos.y+40}
  await touch('touchStart',pos);await touch('touchMove',held)
  await p.locator('output').waitFor()
  const retained=await drawing()
  const toggle=await btn(p,'Explore').boundingBox()
  await touch('touchStart',held,{x:toggle.x+toggle.width/2,y:toggle.y+toggle.height/2,id:2})
  await btn(p,'Return').waitFor()
  await touch('touchEnd')
  await checkExplore()
  const heldPreview=await drawing()
  assert.notEqual(heldPreview,clean)
  await tap('Zoom in');await tap('Return')
  assert.equal(await drawing(),heldPreview)
  await tap('Shoot')
  assert.equal(await drawing(),retained)
  assert.equal(plays().length,0)
  await touch('touchStart',{...pos,y:pos.y+50});await touch('touchMove',pos);await touch('touchEnd')
  assert.equal(await drawing(),configured)
  await tap('Explore')
  const preview=await drawing()
  assert.notEqual(preview,heldPreview,'The cue must follow the revised pull distance')
  assert.notEqual(preview,clean)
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
  assert.equal(await drawing(),preview,'Pinching and panning must leave the aim unchanged')
  await tap('Shoot')
  assert.equal(await drawing(),configured)
  for(let i=0;i<3;i++){
   await tap('Explore');assert.equal(await drawing(),preview)
   await tap('Shoot');assert.equal(await drawing(),configured)
  }
  await p.screenshot({path:path.join(tmpdir(),'stick-shoot-'+mode+'.png')})
  assert(await pull.count(),'Shoot must work on the first tap')
  assert.deepEqual(await p.locator('canvas').boundingBox(),moved)
  assert.deepEqual(await pull.boundingBox(),powerBox)
  if(mode==='practice'){
   await tap('Explore');await tap('Return');assert.equal(await transform(p),'')
   await tap('Zoom in');await tap('Shoot')
   const c=await p.locator('canvas').boundingBox()
   const x=c.x+702*c.width/1184,y=c.y+1432*c.height/2184
   const locked=await transform(p)
   await p.touchscreen.tap(x,y);assert.equal(await transform(p),locked)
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
   await shot(p)
  }
  await p.locator('[role=status]').filter({hasText:/Practice shot|Call 3|Break/}).waitFor()
  assert.equal(await btn(p,'Shoot').count(),0)
  assert.equal(await pull.count(),0)
  assert.equal(await transform(p),'')
  const playback=await p.evaluate(()=>new Promise(resolve=>{
   let frames=0
   const tick=()=>{
    if(document.querySelector('.stick-modes'))return resolve(frames)
    if(document.querySelector('canvas').style.transform||document.querySelector('.stick-pull,.stick-pop,.stick-white'))return resolve(-1)
    frames++
    requestAnimationFrame(tick)
   }
   tick()
  }))
  assert(playback>0)
  await checkExplore()
  assert.equal(client.onDispatch,'');assert.equal(await transform(p),'')
  assert.equal(plays().length,1)
  const {input}=plays()[0]
  assert(input.spin[0]>.1&&input.spin[1]<-.1)
  near(input.angle,mode==='practice'?Math.atan2(-180,110):-Math.PI/2-.002)
  near(input.power,mode==='practice'?40/(f.height*.23):.38*.60/.23,.025)
  if(mode==='async')assert.deepEqual(input.call,{ball:3,pocket:0,route:[3,'T']})
  await session.detach();await p.close()
  console.log('PASS',mode,'pinch, pan, mode switch, fixed frame, shot setup, power and overhead at dispatch')
 }
})
