// Local fixture only. No login, live accounts, session writes or network requests.
import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {mount} from '../../../server/hillCountry/import.mjs'
import {configuration,roundCard} from '../../../src/lib/hillCountry/rounds.mjs'
import {dist,rest,strike} from '../../../src/lib/hillCountry/rules.mjs'
import {foregroundShot} from '../../../src/components/hillCountry/tracking.mjs'

const browser=await chromium.launch({channel:'msedge',headless:true})
const dir='src/components/hillCountry/',study='dev/hill-country/mount-hawley/'
const user=randomUUID(),game=randomUUID(),settings=configuration(1,18)
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
page.setDefaultTimeout(13000)
const errors=[]
page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)})
const capture=async name=>{
  if(process.env.HILL_CAPTURES)await page.screenshot({path:join(process.env.HILL_CAPTURES,name+'.png')})
}
let number=1,puttFeet=0
await page.exposeFunction('read',cmd=>{
  assert.equal(cmd.op,'read')
  const h=roundCard(mount,1,number,settings)
  const ball=puttFeet?rest(h,[h.pin[0],h.pin[1]-puttFeet/3],()=>0):
    number===1?rest(h,[-2.5476,307.9186],()=>0):rest(h,h.tee.at,()=>0,true)
  if(puttFeet)assert.equal(ball.ground,'green')
  else if(number===1)assert(Math.abs(dist(ball.p,h.pin)-20)<.01&&ball.ground==='fairway')
  return {h,id:game,revision:number,table:{id:game,hostUserId:user},mode:'live',phase:'play',mine:true,
    now:Date.now(),turnDue:Date.now()+35000,events:[],prior:[5,4].slice(0,number-1),
    me:{score:number===1?2:0,shots:[],ball},other:{score:0,shots:[]},peerScores:[4,4,0].slice(0,number)}
})
await page.route('**/*',route=>{
  const path=new URL(route.request().url()).pathname
  if(path==='/')return route.fulfill({contentType:'text/html',body:readFileSync(dir+'index.html','utf8')
    .replace('id="hillview"','id="starting"').replace('<script type="module" src="/client.mjs"></script>',`<style>html,body{height:100%;margin:0}#hillview{grid-template-rows:minmax(0,1fr)}#hillview .phone{width:100%;height:100%;--top:0px;--bottom:0px}</style>
      <script type="module">
        import {mountGolf} from '/src/components/hillCountry/client.mjs'
        import {surveyScene} from '/scene.mjs'
        document.body.id='hillview'
        mountGolf(document.body,{matches:true,userId:'${user}',liveBoard:{id:'${game}',snapshot:v=>window.latest=v},
          storage:localStorage,request:window.read,subscribe:f=>window.wake=f,surveyArt:()=>surveyScene(),
          images:{tee:'/tee.avif',green:'/green.avif',wide:'/wide.avif'}})
      </script>`)})
  if(path.startsWith('/src/')&&path.endsWith('.mjs'))return route.fulfill({path:path.slice(1),contentType:'application/javascript'})
  if(path==='/scene.mjs')return route.fulfill({path:study+'scene.mjs',contentType:'application/javascript'})
  if(['/prairie-sky.png','/canopy.png'].includes(path))return route.fulfill({path:study+path.slice(1)})
  if(['/tee.avif','/green.avif','/wide.avif','/play.css'].includes(path))return route.fulfill({path:dir+path.slice(1)})
  return route.abort()
})
const q=id=>page.locator('#hv'+id)
const view=()=>q('Map').getAttribute('aria-label')
// Sample the actual aim canvas in both halves of this 30-foot putt, including
// the distant rows of the grid. A few isolated slope dots cannot pass.
async function checkGuide(){
  const bands=await q('Map').evaluate(async canvas=>{
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    const {width:w,height:h}=canvas
    const data=canvas.getContext('2d').getImageData(0,0,w,h).data
    return [.35,.56].map(start=>{
      let visible=0,edge=0
      const rows=Math.floor(h*.1)
      for(let y=Math.floor(start*h),i=0;i<rows;i++,y++){
        let bright=false,dark=false
        for(let x=Math.floor(w*.35);x<w*.7;x++){
          const n=4*(y*w+x)
          if(data[n]>230&&data[n+1]>215&&data[n+2]<100)bright=true
          if(data[n]<35&&data[n+1]<62&&data[n+2]<90)dark=true
        }
        if(bright)visible++
        if(dark)edge++
      }
      return [visible/rows,edge/rows]
    })
  })
  for(const [bright,dark] of bands)assert(bright>.5&&dark>.85,await view()+' guide '+JSON.stringify(bands))
}
const touch=await page.context().newCDPSession(page)
const pinch=async (a,b)=>{
  const box=await q('Scene').boundingBox()
  const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2)
  const pair=s=>[{x:x-s,y,id:0},{x:x+s,y,id:1}]
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pair(a)})
  for(const s of [(a+b)/2,b])await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pair(s)})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
}
try{
  puttFeet=30
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await page.goto('http://links.test/')
    await q('Tap').waitFor()
    assert.equal(await view(),'Putting green')
    await checkGuide()
    await capture('putt-straight-'+width)
    await q('R').evaluate(button=>{for(let i=0;i<12;i++)button.click()})
    await checkGuide()
    await capture('putt-break-'+width)
    await q('Zoom').tap()
    await checkGuide()
    await capture('putt-zoom-'+width)
    await q('Plan').tap()
    await q('Plan').tap()
    assert.equal(await view(),'Bird’s-eye view')
    await checkGuide()
    await capture('putt-map-'+width)
    console.log('PASS straight and angled putt contrast through the grid, zoom and map',width,height)
  }
  puttFeet=0
  await page.setViewportSize({width:390,height:844})
  await page.goto('http://links.test/')
  await q('Tap').waitFor()
  assert.equal(await q('Title').innerText(),'Mt. Hawley · E')
  assert.match(await q('Stroke').innerText(),/^Stroke 3/)
  assert.equal(await q('Distance').innerText(),'20 YD')
  await q('Club').selectOption('17',{force:true})
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>document.getElementById('hvMap').width===document.getElementById('hvMap').clientWidth)
    await pinch(80,37)
    assert.equal(await view(),'Wider shot view')
    await capture('wide-'+width)
    await q('Plan').tap()
    assert.equal(await view(),'Behind player')
    await q('Zoom').tap()
    assert.equal(await view(),'Projected landing area')
    await capture('wedge-'+width)
    await pinch(38,76)
    await pinch(90,24)
    assert.equal(await view(),'Wider shot view')
    await pinch(40,90)
    assert.equal(await view(),'Projected landing area')
    await q('Zoom').tap()
    assert.equal(await view(),'Behind player')
    assert.equal(await q('Club').inputValue(),'17')
    console.log('PASS wedge framing and pinch reversal',width,height)
  }
  number=2
  await page.evaluate(()=>window.wake())
  const ok=page.getByRole('button',{name:'OK',exact:true})
  await ok.waitFor()
  await page.waitForFunction(()=>document.querySelector('.links-paper').getAnimations({subtree:true}).length===0||
    document.querySelector('.links-paper').getAnimations({subtree:true}).every(a=>a.playState==='finished'))
  assert(await page.locator('.links-paper').evaluate(s=>s.getBoundingClientRect().bottom<=s.parentElement.getBoundingClientRect().bottom))
  await capture('hole-complete')
  await ok.tap()
  await q('Tap').waitFor()
  assert.equal(await q('Title').innerText(),'Mt. Hawley · +1')
  number=3
  await page.evaluate(()=>window.wake())
  await ok.waitFor()
  await page.setViewportSize({width:390,height:844})
  const start=Date.now()
  await page.waitForTimeout(1800)
  await capture('hole-complete-portrait')
  await page.evaluate(()=>window.wake())
  await page.waitForTimeout(2400)
  assert(await ok.isVisible())
  await q('Tap').waitFor()
  const elapsed=Date.now()-start
  assert(elapsed>=4800&&elapsed<6500,'card hold '+elapsed)
  console.log('PASS OK, relative score, duplicate refresh, timed scorecard',elapsed)
  const h=roundCard(mount,1,1,settings)
  const b=rest(h,h.tee.at,()=>0,true)
  const shot=foregroundShot(strike(h,b,{club:0,aim:0,powerTap:h.meterMs,accuracyTap:1.88*h.meterMs},()=>0),true)
  const land=shot.trace.find(q=>q[0]>shot.contactMs&&q[3]===0)[0]
  await page.evaluate(async ({h,b,shot})=>{
    const {surveyScene}=await import('/scene.mjs')
    const {playerCamera}=await import('/src/components/hillCountry/camera.mjs')
    document.querySelector('#hvGame').hidden=true
    document.querySelector('#hvReplay').hidden=false
    const canvas=document.querySelector('#hvFilm')
    const view=playerCamera(canvas,h,b,{},true,await surveyScene())
    window.frame=t=>{
      view.frame(shot,t)
      return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
        .reduce((total,value)=>total+value,0)
    }
  },{h,b,shot})
  const checks=new Set()
  for(const [name,t] of [['flight',(land+shot.contactMs)/2],['land',land],['bounce',land+190],['roll',shot.trace.at(-1)[0]]]){
    checks.add(await page.evaluate(t=>window.frame(t),t))
    if(process.env.HILL_CAPTURES)await q('Film').screenshot({path:join(process.env.HILL_CAPTURES,name+'.png')})
  }
  assert.equal(checks.size,4)
  assert.deepEqual(errors,[])
  console.log('PASS flight, landing, bounce and rollout frames')
}finally{await browser.close()}
