// Private preview only. Uses the real meter, renderer, Web Audio graph and shot response.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {chromium} from '@playwright/test'
import {clubs,putter} from '../../src/lib/hillCountry/rules.mjs'

const browser=await chromium.launch({channel:'msedge',headless:true})
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
page.setDefaultTimeout(15000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const el=k=>page.locator('#hv'+k)
const save=async label=>{
  if(process.env.GOLF_CAPTURES)await page.screenshot({path:join(process.env.GOLF_CAPTURES,'golf-'+label+'.png')})
}
const camera=()=>el('Map').getAttribute('aria-label')
const pixels=()=>el('Map').evaluate(canvas=>canvas.toDataURL())
const pick=async k=>{
  await el('Pick').tap()
  const [name,length]=clubs[k]
  const button=page.getByRole('button',{name:name+' '+length+(putter(k)?' ft':' yd'),exact:true})
  await button.tap()
  assert.equal(await el('Club').inputValue(),String(k))
}
async function launch(spot){
  await page.goto('about:blank')
  await page.goto(process.env.GOLF_PREVIEW+'&shot='+spot)
  await el('Tap').waitFor()
  await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth))
  await page.evaluate(()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f))))
}
async function changeView(){
  await pick(1)
  await el('R').tap()
  const stable=await pixels()
  const box=await el('Map').boundingBox()
  const twice=async()=>{
    const point=[box.x+box.width*.61,box.y+box.height*.43]
    await page.touchscreen.tap(...point);await page.touchscreen.tap(...point)
  }
  for(let i=0;i<2;i++){
    await twice()
    assert.equal(await camera(),'Projected landing area')
    assert.equal(await el('Zoom').getAttribute('aria-label'),'Zoom out')
    await twice()
    assert.equal(await camera(),'Behind player')
    await el('Plan').tap()
    assert.equal((await el('Plan').textContent()).trim(),'Player View')
    await el('Zoom').tap()
    await el('Zoom').tap()
    assert.equal(await camera(),'Bird’s-eye view')
    await el('Plan').tap()
    assert.equal(await el('Club').inputValue(),'1')
    assert.equal(await el('Stroke').innerText(),'Stroke 1')
    assert.ok(await pixels()===stable,'camera changed aim or resting image')
  }
}
async function swing(spot,{muted=false,duff=false}={}){
  await launch(spot)
  if(spot==='settled')assert.equal(await el('Mul').textContent(),'60–80%')
  const isPutt=putter(Number(await el('Club').inputValue()))
  if(muted)await el('Sound').tap()
  else {await el('R').tap();await el('L').tap()}
  await save(spot+'-ready')
  const received=page.waitForResponse(r=>r.url().endsWith('/practice')&&r.request().postDataJSON().op==='finish')
  const clean=await page.evaluate(async({isPutt,duff,spot})=>{
    const btn=document.getElementById('hvTap')
    const wait=ms=>new Promise(f=>setTimeout(f,Math.max(0,start+ms-performance.now())))
    const start=performance.now()
    btn.click()
    const clean=!document.getElementById('hvGame').innerText.includes('%')
    if(spot==='tee')await wait(860)
    else await wait(isPutt?390:955)
    btn.click()
    if(!isPutt){await wait(duff?1670:2256);btn.click()}
    return clean
  },{isPutt,duff,spot})
  assert.ok(clean,'percentage during swing')
  const response=await received
  assert.equal('accuracyTap' in response.request().postDataJSON(),!isPutt)
  const shot=(await response.json()).me.shots.at(-1)
  assert.equal(shot.duff,duff)
  assert.deepEqual(shot.trace[0].slice(1),shot.trace[1].slice(1))
  assert.equal(shot.trace[1][0],shot.contactMs)
  await el('Film').waitFor()
  if(spot==='tee'&&!muted&&!duff){
    await page.waitForTimeout(315)
    await save('backswing')
  }
  await page.waitForFunction(t=>Number.parseFloat(document.getElementById('hvElapsed').style.width)>=t,
    100*(shot.contactMs+110)/shot.ms)
  assert.equal(await el('Duff').isVisible(),duff)
  if(!muted)await save(spot+(duff?'-duff':'-through'))
  const sounds=await page.evaluate(()=>window.hits)
  if(spot==='sand')assert.equal(await page.evaluate(()=>window.dropped),true)
  assert.equal(sounds.length,muted?0:1,spot+' impact count '+sounds.length)
  if(!muted){
    const delta=sounds[0].frame*shot.ms/100-shot.contactMs
    assert.ok(Math.abs(delta)<.1,'audio offset from contact '+delta)
    assert.ok(sounds[0].peak>.01&&sounds[0].peak<1)
    console.log(spot,duff?'duff':'clean',Math.round(delta)+'ms after nominal contact',sounds[0].duration+'ms transient')
  }
}
try{
  await page.addInitScript(()=>{
    // A dropped frame spans the contact instant during the buried bunker shot.
    if(location.hash.includes('&shot=sand')){
      const raf=window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame=fn=>{
        if(fn.name==='animate'&&!window.dropped&&parseFloat(document.getElementById('hvElapsed').style.width)>17){
          window.dropped=true
          return setTimeout(()=>raf(fn),285)
        }
        return raf(fn)
      }
    }
    const node=AudioBufferSourceNode.prototype,start=node.start
    window.hits=[]
    node.start=function(...args){
      const timeline=document.getElementById('hvElapsed')
      const sample={duration:Math.round(this.buffer.duration*1000),peak:Math.max(...this.buffer.getChannelData(0))}
      window.hits.push(sample)
      queueMicrotask(()=>{sample.frame=parseFloat(timeline.style.width)})
      return start.apply(this,args)
    }
  })
  await launch('tee')
  await changeView()
  await el('Pick').tap();await page.waitForTimeout(220);await save('bag');await el('Close').tap()
  for(let i=0;i<clubs.length;i++)if(!putter(i))await pick(i)
  await launch('30')
  for(const i of [5,6,7])await pick(i)
  for(const spot of ['flat','sloped','tiered','downhill','pitch']){
    await launch(spot)
    await save(spot+'-grid')
    const initial=await pixels()
    await el('R').tap()
    assert.ok(initial!==await pixels(),'unchanged grid '+spot)
    await el('Zoom').tap()
    await page.waitForTimeout(200)
    await save(spot+'-zoom')
    await el('Plan').tap()
    assert.ok(['Behind player','Putting green'].includes(await camera()))
  }
  console.log('PASS · 18 direct selections, zoom round trips, club, aim and grid')
  for(const spot of ['tee','fairway','rough','sand','good','settled','pitch','3','100'])await swing(spot)
  await swing('tee',{duff:true})
  await swing('tee',{muted:true})
  assert.deepEqual(errors,[])
  console.log('PASS · 11 launches, contact, sound, mute, duff and range')
}catch(error){
  console.error(errors,await page.evaluate(()=>[document.body.innerText,window.hits,window.dropped,document.getElementById('hvElapsed')?.style.width]))
  throw error
}finally{await browser.close()}
