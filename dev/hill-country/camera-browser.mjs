// Run against the private LAN preview with GOLF_PREVIEW pointing to its /smoke link.
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {join} from 'node:path'
const browser=await chromium.launch({channel:'msedge',headless:true})
const shots=process.env.GOLF_CAPTURES
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
page.setDefaultTimeout(12000)
const el=k=>page.locator('#hv'+k)
const errors=[],commands=[]
page.on('pageerror',error=>errors.push(error.message))
page.on('request',r=>{if(r.url().endsWith('/practice'))commands.push(r.postDataJSON())})
const save=async name=>{
  if(shots)await page.screenshot({path:join(shots,'golf-'+name+'.png')})
}
async function choose(name){
  await page.getByRole('button',{name,exact:true}).tap()
  await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth))
  await el('Tap').waitFor()
  await page.evaluate(()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f))))
}
async function back(){
  await el('Back').tap()
  await page.waitForSelector('.choices button')
}
const view=()=>el('Map').getAttribute('aria-label')
async function overview(){
  const before=await view()
  await el('Plan').tap()
  assert.equal(await view(),'Bird’s-eye view')
  await el('Plan').tap()
  assert.equal(await view(),before)
}
try{
  await page.goto(process.env.GOLF_PREVIEW)
  await page.waitForSelector('.choices button')
  await save('choose')
  await choose('Tee Off')
  await save('tee')
  const box=await el('Map').boundingBox()
  const tap=()=>page.touchscreen.tap(box.x+box.width*.62,box.y+box.height*.39)
  await tap();await tap()
  assert.equal(await view(),'Projected landing area')
  await save('zoom')
  await el('Plan').tap()
  await el('Plan').tap()
  assert.equal(await view(),'Bird’s-eye view')
  await save('map')
  await el('Plan').tap()
  await el('Zoom').tap()
  assert.equal(await view(),'Projected landing area')
  await el('Plan').tap()
  assert.equal(await view(),'Behind player')
  await el('Tap').tap();await page.waitForTimeout(810);await el('Tap').tap()
  await page.waitForTimeout(630);await el('Tap').tap()
  await el('Duff').waitFor()
  await el('Duff').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
  await save('duff')
  await el('Duff').waitFor({state:'hidden'})
  await el('Tap').waitFor()
  assert.equal(await el('Stroke').innerText(),'Stroke 2')
  await back()
  for(const spot of ['Fairway','Rough','Sand','Pitch']){
    await choose(spot)
    assert.equal(await view(),'Behind player')
    await save(spot.toLowerCase())
    await overview()
    await el('Zoom').tap()
    assert.equal(await view(),'Projected landing area')
    await el('Plan').tap()
    await back()
  }
  for(const feet of [1,3,10,30,100,200]){
    await choose(feet+' ft')
    assert.equal(await view(),'Putting green')
    assert.equal(await el('Target').isVisible(),false)
    assert.equal(await el('Club').locator('option').count(),3)
    assert.equal(await el('Distance').innerText(),feet+'.0 FT')
    await save('putt-'+feet)
    await overview()
    await el('R').tap()
    await el('Tap').tap()
    await page.waitForTimeout(244)
    assert.equal((await el('Tap').innerText()).toLowerCase(),'stop')
    await el('Tap').tap()
    await el('Replay').waitFor()
    const cmd=commands.at(-1)
    assert.ok(cmd.op==='finish'&&cmd.powerTap>0&&cmd.powerTap<=1200)
    assert.ok(!('accuracyTap' in cmd))
    assert.equal(await el('Duff').isVisible(),false)
    await back()
  }
  assert.deepEqual(errors,[])
  console.log('PASS · 390×844 · double-tap, zoom button, map, return, duff, five lies and six aim/power putts')
}finally{await browser.close()}
