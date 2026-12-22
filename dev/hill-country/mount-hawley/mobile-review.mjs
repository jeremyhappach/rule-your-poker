// Run against the loopback server only. No remote accounts, chips or data.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
const folder=process.argv[2]
assert(folder,'Provide a local review output directory')
mkdirSync(folder,{recursive:true})
const prefix=join(folder,'Mount-Hawley-18-')
const base='http://127.0.0.1:'+Number(process.env.HAWLEY_PORT||4207)+'/'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url())})
 page.setDefaultTimeout(12000)
 const q=id=>page.locator('#hv'+id)
 const snap=async key=>{
   await page.waitForTimeout(480)
   await page.screenshot({path:prefix+key+'.png'})
 }
 // All eight solo entries and the smallest portrait layout.
 {
  page.setDefaultTimeout(12000)
  for(const side of ['back','front'])for(const count of [18,3,6,9]){
   await page.goto(base+'club')
   await page.locator('.links-card').first().waitFor()
   assert.equal(await page.locator('.links-card:disabled').count(),6)
   if(count===18&&side==='back')await snap('courses')
   await page.locator('.links-card').first().tap()
   const btn=name=>page.getByRole('button',{name,exact:true}).tap()
   await btn(String(count));await btn(side==='back'?'Back':'Front');await btn('White')
   if(count===18&&side==='back')await snap('round')
   await btn('Tee Off')
   await q('Tap').waitFor({state:'visible'})
   const field=await q('Title').innerText()
   assert.equal(field,'Mt. Hawley · E')
   assert.match(page.url(),new RegExp('hole='+(side==='front'?1:10)+'&tee=1&rounds='+count+'&side='+side))
   console.log(side,count,await q('Distance').innerText())
  }
  await page.goto(base+'play?hole=16&tee=2&rounds=9&side=back')
  await q('Tap').waitFor({state:'visible'})
  await page.setViewportSize({width:320,height:568})
  await page.waitForTimeout(400)
  console.log('small',await q('Title').boundingBox(),await q('Tap').boundingBox())
  await page.goto(base+'club');await snap('small')
 }
 // Native touch sequences through Chromium's input pipeline.
 await page.setViewportSize({width:390,height:844})
 {
  const click=label=>page.getByRole('button',{name:label,exact:true}).tap()
  const d=await page.context().newCDPSession(page)
  const touch=async(type,dx)=>{await d.send('Input.dispatchTouchEvent',{type,touchPoints:dx?[{x:195-dx,y:341,id:1},{x:195+dx,y:341,id:2}]:[]});await page.waitForTimeout(75)}
  const zoom=async()=>Number.parseInt(await q('Scale').textContent())
  await page.goto(base+'club')
  await page.locator('.links-card').first().waitFor()
  assert.equal(await page.locator('.links-card:disabled').count(),6)

  await page.locator('.links-card').first().tap()
  await click('18');await click('Back');await click('White')
  await click('Tee Off')
  await q('Tap').waitFor({state:'visible'})
  await page.waitForTimeout(600)
  console.log('opened',page.url(),await q('Title').innerText(),await q('Map').boundingBox())
  await q('Pick').tap()
  await page.getByRole('button',{name:/Putter 30 ft/i}).tap()
  console.log('putter',await q('Tap').innerText());assert.match(await q('Tap').innerText(),/putt/i)
  await touch('touchStart',25);await touch('touchMove',135);await touch('touchMove',156)
  console.log('maximum',await zoom());assert.equal(await zoom(),500)
  await touch('touchMove',100);console.log('reverse',await zoom());assert(await zoom()<500)
  await touch('touchMove',16);await touch('touchEnd');assert(await zoom()<100)
  await q('Plan').tap()
  await page.touchscreen.tap(212,348);await page.touchscreen.tap(212,348)
  await page.waitForTimeout(350)
  console.log('double',await q('Map').getAttribute('aria-label'))
  assert.equal(await q('Map').getAttribute('aria-label'),'Projected landing area')
  await touch('touchStart',130);await touch('touchMove',78);await touch('touchEnd');await page.waitForTimeout(320)
  console.log('return',await q('Map').getAttribute('aria-label'))
  assert.equal(await q('Map').getAttribute('aria-label'),'Wider shot view')
  await q('Plan').tap()
  await q('Plan').tap()
  await touch('touchStart',45);await touch('touchMove',115);await touch('touchEnd')
  assert(await zoom()>100)
  await q('Reset').tap();assert.equal(await zoom(),100)
  await q('Plan').tap()
  await page.setViewportSize({width:844,height:390})
  await snap('landscape')
  console.log('landscape',await q('Tap').boundingBox(),await q('Map').boundingBox())
 }
 // Rebuild the two submitted views and play a tee putt on the real server.
 // Only the scorecard screenshot injects a test clock and shortened wait.
 await page.setViewportSize({width:390,height:844})
 {
  const {practiceNine}=await import('./round.mjs')
  const {swing}=await import('./strokes.mjs')
  const {randomUUID}=await import('node:crypto')
  const visit=async query=>{await page.goto(base+query);await q('Tap').waitFor({state:'visible'});await page.waitForTimeout(530)}
  for(const [n,p,which] of [[5,'15.222,264.685','tree'],[2,'9.068,385.874','flag'],[2,'0.005,387.1','green']]){
   await visit('examples?hole='+n+'&tee=1&lie=1&p='+p)
   await snap(which)

   if(which==='flag'){
    await q('Pick').tap()
    await page.getByRole('button',{name:/Lob Wedge/i}).tap()
    assert.match(await q('Tap').innerText(),/swing/i)
    await snap('chip')
   }
  }
  const play=practiceNine(randomUUID())
  let time=Date.now()
  await page.route('**/nine',async route=>{
   const b=route.request().postDataJSON()
   const send=({type,...args})=>play({id:b.id,...args,op:type},time)
   let v
   if(b.op==='preview'){
    const {op,...params}=b
    v=send({type:'preview',...params})
    for(let i=0;i<10;i++){
     const hole=v.h.number
     while(!v.me.done){
      const [start,end]=swing(v.h,v.me)
      send({...start,hole})
      time+=end.accuracyTap??end.powerTap
      v=send({...end,hole,attempt:start.key})
      time=v.me.ready+1
     }
     if(i!==9)v=send({type:'next',hole})
    }
    v=send({type:'read'})
    console.log('strokes',v.prior,v.me.score)
   }else v=play(b,time)
   await route.fulfill({json:v})
  })
  await page.goto(base+'play?hole=10&rounds=18&tee=1&side=back')
  await page.locator('.links-paper').waitFor()
  await page.waitForTimeout(850)
  await snap('card')
  await page.getByRole('button',{name:'Play hole 2',exact:true}).tap()
  await q('Tap').waitFor({state:'visible'})
  console.log('header',await q('Title').innerText())
  assert.match(await q('Title').innerText(),/^Mt\. Hawley · (E|[+-]\d+)$/)
  await page.unroute('**/nine')
  await visit('play?hole=1&rounds=3&tee=1&side=front')
  await q('Pick').tap()
  await page.getByRole('button',{name:/Putter 30 ft/i}).tap()
  await q('Tap').tap()
  await page.waitForTimeout(447)
  await q('Tap').tap()
  await q('Replay').waitFor({state:'visible'})
  await q('Tap').waitFor({state:'visible',timeout:9200})
  console.log('after actual tee putt',await q('Stroke').innerText(),await q('Distance').innerText())
  assert.match(await q('Stroke').innerText(),/2/)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
