// Local fixture only. No login, live accounts, session writes or network requests.
import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {mount} from '../../../server/hillCountry/import.mjs'
import {configuration,roundCard} from '../../../src/lib/hillCountry/rounds.mjs'
import {bearing,dist,rest,strike,surface} from '../../../src/lib/hillCountry/rules.mjs'
import {foregroundShot} from '../../../src/components/hillCountry/tracking.mjs'

const browser=await chromium.launch({channel:'msedge',headless:true})
const dir='src/components/hillCountry/',study='dev/hill-country/mount-hawley/'
const user=randomUUID(),game=randomUUID(),settings={...configuration(1,18),
  flight:{version:'terrain/3',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}}
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
page.setDefaultTimeout(13000)
const errors=[]
page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)})
const capture=name=>page.screenshot(process.env.HILL_CAPTURES?{path:join(process.env.HILL_CAPTURES,name+'.png')}:{})
let number=1,puttFeet=0,approachYards=20,mode='live'
await page.addInitScript(()=>{
  const stroke=CanvasRenderingContext2D.prototype.stroke
  const marker=document.createElement('canvas').getContext('2d')
  marker.strokeStyle='#eeffddbc'
  window.grids=0
  window.arrows=0
  CanvasRenderingContext2D.prototype.stroke=function(...args){
    if(args[0] instanceof Path2D&&this.strokeStyle===marker.strokeStyle)window.grids++
    if(args[0] instanceof Path2D&&this.strokeStyle==='#fffde1')window.arrows++
    return stroke.apply(this,args)
  }
})
await page.exposeFunction('read',cmd=>{
  if(cmd.op==='lobby'&&mode==='arcade')return {now:Date.now(),courses:[{hash:mount.hash}],
    games:[{id:game,phase:'play',mode,name:mount.name}]}
  assert.equal(cmd.op,'read')
  const h=roundCard(mount,1,number,settings)
  const ball=puttFeet?rest(h,[h.pin[0],h.pin[1]-puttFeet/3],()=>0):
    number===10&&approachYards===149?rest(h,[-48.6026,192.0034],()=>0):
    number===1?rest(h,approachYards===206?[5,120]:approachYards===12?[6,314]:approachYards===30?[-6.6785,298.8108]:[-2.5476,307.9186],()=>0):rest(h,h.tee.at,()=>0,true)
  if(puttFeet)assert.equal(ball.ground,'green')
  else if(number===1)assert(Math.abs(dist(ball.p,h.pin)-approachYards)<.01&&ball.ground===(approachYards===12?'rough':'fairway'))
  return {h,id:game,revision:number,table:{id:game,hostUserId:user},mode,phase:'play',mine:true,
    now:Date.now(),turnDue:Date.now()+35000,events:[],prior:Array.from({length:number-1},(_,i)=>i?4:5),
    me:{score:number===1?2:0,shots:[],ball},other:{score:0,shots:[]},peerScores:[...Array(number-1).fill(4),0]}
})
await page.route('**/*',route=>{
  const path=new URL(route.request().url()).pathname
  if(path==='/')return route.fulfill({contentType:'text/html',body:readFileSync(dir+'index.html','utf8')
    .replace('id="hillview"','id="starting"').replace('<script type="module" src="/client.mjs"></script>',`<style>html,body{height:100%;margin:0}#hillview{grid-template-rows:minmax(0,1fr)}#hillview .phone{width:100%;height:100%;--top:0px;--bottom:0px}</style>
      <script type="module">
        import {mountGolf} from '/src/components/hillCountry/client.mjs'
        import {surveyScene} from '/scene.mjs'
        document.body.id='hillview'
        const mode='${mode}'
        window.stopGolf=mountGolf(document.body,{matches:mode!=='arcade',mode,userId:'${user}',
          asyncBoard:mode==='async'?{childId:'${game}'}:undefined,
          liveBoard:mode==='live'?{id:'${game}',snapshot:v=>window.latest=v}:undefined,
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
const tapView=async(id,expected)=>{
  await q(id).tap()
  await page.waitForFunction(label=>document.getElementById('hvMap').getAttribute('aria-label')===label,expected)
}
// Sample the actual aim canvas in both halves of this 30-foot putt, including
// the distant rows of the grid. A few isolated dots cannot pass.
async function checkGuide(){
  assert.equal(await page.evaluate(()=>window.arrows),0,'no approach arrows over the putt')
  const still=await pixels()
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
  await page.waitForTimeout(120)
  assert(still!==await pixels(),'moving dots on the sloping green in '+await view())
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
const scale=async()=>parseInt(await q('Scale').innerText())
const waitScale=value=>page.waitForFunction(expected=>document.getElementById('hvScale').textContent===expected+'%',value)
const heading=()=>q('Compass').evaluate(el=>el.style.transform)
const pixels=()=>q('Map').evaluate(c=>c.toDataURL())
const drag=async(exploring=true,dx=36,dy=0)=>{
  const box=await q('Scene').boundingBox()
  const before=await pixels(),aim=await heading(),zoom=await scale()
  const finger=d=>[{x:box.x+box.width/2+d*dx/36,y:box.y+box.height/2+d*dy/36,id:0}]
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:finger(0)})
  for(const d of [18,36])await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:finger(d)})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  assert(before!==await pixels(),'one finger must change the view')
  if(!exploring){
    assert.notEqual(await heading(),aim)
    return
  }
  assert.equal(await heading(),aim)
  assert.equal(await scale(),zoom)
}
async function gridAfter(action){
  const before=await page.evaluate(()=>window.grids)
  await action()
  await page.waitForFunction(n=>window.grids>n,before)
}
async function swipe(dy,second=false,horizontal=false){
  const box=await q('Scene').boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  const finger=(d,id=0)=>horizontal?{x:x+d,y:y+id*68,id}:{x:x+id*68,y:y+d,id}
  const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
  await send('touchStart',finger(0))
  await send('touchMove',finger(dy/2))
  await send('touchMove',finger(dy))
  if(second){
    await send('touchStart',finger(dy),finger(dy,1))
    await send('touchMove',finger(dy-32),finger(dy+32,1))
    await send('touchEnd',finger(dy-32))
    await send('touchMove',finger(0))
  }
  await send('touchEnd')
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
}
try{
  approachYards=149
  for(const [hole,label] of [[10,'↑ 9 ft uphill'],[4,'↓ 10 ft downhill']]){
    number=hole
    for(const [width,height] of [[320,568],[390,844],[844,390]]){
      await page.setViewportSize({width,height})
      await page.goto('http://links.test/')
      await q('Tap').waitFor()
      assert.equal(await q('Elevation').innerText(),label)
      assert(await q('Elevation').isVisible()&&await q('Wind').isVisible())
      if(number===10)assert.equal(await q('Distance').innerText(),'149 YD')
      assert(await q('Elevation').evaluate(el=>el.parentElement.scrollWidth<=el.parentElement.clientWidth))
      await capture('conditions-'+number+'-'+width)
    }
  }
  console.log('PASS hole 10 approach and downhill tee, including narrow and landscape headers')
  approachYards=206
  for(number of [1,2]){
    for(const [width,height] of [[390,844],[844,390]]){
      await page.setViewportSize({width,height})
      await page.goto('http://links.test/')
      await q('Tap').waitFor()
      if(number===1)assert.equal(await q('Distance').innerText(),'206 YD')
      if(number===1)await q('Prev').tap()
      await q('R').tap()
      const state=async()=>[await view(),await heading(),await q('Club').inputValue(),await q('Tap').innerText(),
        await q('Distance').innerText(),await q('Needle').getAttribute('style')]
      for(const camera of ['Behind player','Bird’s-eye view']){
        if(camera==='Bird’s-eye view')await tapView('Plan',camera)
        const before=await state(),plan=await pixels()
        assert.equal(before[0],camera)
        const button=await q('Breaks').boundingBox()
        assert.ok(button.width>=44&&button.height>=44)
        await gridAfter(()=>q('Breaks').tap())
        assert.equal(await q('Breaks').getAttribute('aria-pressed'),'true')
        assert.deepEqual(await state(),before)
        const canvas=await q('Contours').boundingBox()
        assert.ok(canvas.width>150&&canvas.height>140)
        await capture('green-'+number+'-'+width+'-'+(camera==='Behind player'?'player':'map'))
        await q('Breaks').tap()
        assert(await q('Preview').isHidden())
        assert.deepEqual(await state(),before)
        assert.equal(await pixels()===plan,true,'returned to the same shot image')
      }
      console.log('PASS green preview and shot restore in both views',number===1?'206-yard approach':'tee',width,height)
    }
  }
  number=1
  approachYards=20
  settings.flight.version='terrain/5'
  puttFeet=30
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await page.goto('http://links.test/')
    await q('Tap').waitFor()
    assert.equal(await view(),'Putting green')
    assert(await q('Elevation').isHidden()&&await q('Wind').isHidden())
    assert(await q('Hill').isVisible())
    assert.doesNotMatch(await q('Read').innerText(),/left|right|straight|←|→/i)
    assert.equal(await q('Club').inputValue(),'5')
    await swipe(-60)
    assert.equal(await q('Club').inputValue(),'5','swiping up must keep the 30 ft putter')
    await q('Next').click()
    assert.equal(await q('Club').inputValue(),'6')
    await swipe(60)
    assert.equal(await q('Club').inputValue(),'6','swiping down must keep the chosen 100 ft putter')
    await q('Pick').click()
    await page.getByRole('button',{name:'Putter 200 ft'}).click()
    assert.equal(await q('Club').inputValue(),'7')
    await q('Prev').click()
    await q('Prev').click()
    assert.equal(await q('Club').inputValue(),'5')
    await checkGuide()
    await capture('putt-straight-'+width)
    await q('Breaks').tap()
    const preview=()=>q('Contours').evaluate(c=>c.toDataURL())
    const read=await preview()
    await page.waitForTimeout(150)
    assert(read!==await preview(),'the Breaks view also shows moving dots')
    assert.match(await q('GreenKey').innerText(),/Still dots mean flat/)
    await capture('putt-read-'+width)
    await q('Breaks').tap()
    await q('R').evaluate(button=>{for(let i=0;i<12;i++)button.click()})
    await checkGuide()
    await capture('putt-break-'+width)
    await tapView('Zoom','Projected landing area')
    await checkGuide()
    await capture('putt-zoom-'+width)
    await tapView('Plan','Putting green')
    await tapView('Plan','Bird’s-eye view')
    await swipe(-60)
    assert.equal(await q('Club').inputValue(),'5','the map must also preserve the putter')
    await checkGuide()
    await capture('putt-map-'+width)
    console.log('PASS straight and angled putt contrast through the grid, zoom and map',width,height)
  }
  puttFeet=0
  settings.flight.version='terrain/3'
  await page.setViewportSize({width:390,height:844})
  await page.goto('http://links.test/')
  await q('Tap').waitFor()
  assert.equal(await q('Title').innerText(),'Mt. Hawley · E')
  assert.match(await q('Stroke').innerText(),/^Stroke 3/)
  assert.equal(await q('Distance').innerText(),'20 YD')
  await q('Club').selectOption('17',{force:true})
  await tapView('Zoom','Projected landing area')
  await page.emulateMedia({reducedMotion:'reduce'})
  approachYards=12
  await page.reload()
  await q('Tap').waitFor()
  await gridAfter(()=>q('Club').selectOption('6',{force:true}))
  assert(await q('Elevation').isHidden()&&await q('Wind').isHidden())
  await capture('fringe-putt')
  await gridAfter(()=>q('Scout').tap())
  await capture('fringe-explore')
  await gridAfter(()=>q('Scout').tap())
  await gridAfter(()=>q('Club').selectOption('17',{force:true}))
  assert(await q('Elevation').isVisible()&&await q('Wind').isVisible())
  await capture('fringe-chip')
  await gridAfter(()=>q('Zoom').tap())
  console.log('PASS off-green putt and chip grid in player, Explore and landing views')
  approachYards=30
  await page.reload()
  await q('Tap').waitFor()
  assert.equal(await q('Distance').innerText(),'30 YD')
  await q('Club').selectOption('17',{force:true})
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>document.getElementById('hvMap').width===document.getElementById('hvMap').clientWidth)
    const zoom=await q('Zoom').boundingBox(),scout=await q('Scout').boundingBox(),swing=await q('Tap').boundingBox()
    assert.ok(scout.height>=44&&scout.width<100&&scout.y>=zoom.y+zoom.height)
    assert.ok(Math.abs(scout.x+scout.width-zoom.x-zoom.width)<2)
    assert.ok(scout.y+scout.height<swing.y||scout.x+scout.width<swing.x)
    await pinch(80,37)
    assert.equal(await view(),'Wider shot view')
    const wide=await capture('wide-'+width)
    await tapView('Plan','Behind player')
    await tapView('Zoom','Projected landing area')
    await q('Scout').tap()
    assert.equal(await q('Scout').innerText(),'Exit Explore')
    assert(await q('Tap').isHidden()&&await q('Pick').isDisabled())
    await capture('wedge-'+width)
    const start=await pixels()
    await q('More').tap()
    await waitScale(150)
    await q('Less').tap()
    await waitScale(100)
    for(const [x,y] of [[36,0],[0,42],[-36,0],[0,-42]])await drag(true,x,y)
    await q('Reset').tap()
    assert(start===await pixels(),'reset must restore the original framing')
    await pinch(38,76)
    assert(await scale()>170)
    await drag()
    await capture('explore-pan-'+width)
    await pinch(90,24)
    assert.equal(await view(),'Wider shot view')
    assert(await scale()<80)
    await drag()
    await pinch(40,90)
    assert.equal(await view(),'Projected landing area')
    const restored=await capture('restored-'+width)
    assert(!wide.equals(restored),'pinching back in must visibly change the view')
    await q('Scout').tap()
    await waitScale(100)
    assert.equal(await pixels(),start,'Explore exit restores the saved framing')
    await tapView('Zoom','Behind player')
    assert.equal(await q('Club').inputValue(),'17')
    console.log('PASS 30-yard wedge framing, drag, controls, reset and pinch reversal',width,height)
  }
  await page.emulateMedia({reducedMotion:'no-preference'})
  number=2
  await page.evaluate(()=>window.wake())
  const ok=page.getByRole('button',{name:'OK',exact:true})
  const checkCard=async()=>assert(await page.locator('.links-paper').evaluate(s=>{
    const card=s.getBoundingClientRect(),parent=s.parentElement.getBoundingClientRect()
    const button=s.parentElement.querySelector('.card-ok').getBoundingClientRect()
    return Math.abs(card.top+card.bottom-parent.top-parent.bottom)<6&&
      button.top>card.bottom&&button.bottom<=parent.bottom
  }))
  await ok.waitFor()
  await page.waitForFunction(()=>document.querySelector('.links-paper').getAnimations({subtree:true}).length===0||
    document.querySelector('.links-paper').getAnimations({subtree:true}).every(a=>a.playState==='finished'))
  assert(await page.locator('.links-paper').evaluate(s=>s.getBoundingClientRect().bottom<=s.parentElement.getBoundingClientRect().bottom))
  await checkCard()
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
  await checkCard()
  await capture('hole-complete-portrait')
  await page.evaluate(()=>window.wake())
  await page.waitForTimeout(2400)
  assert(await ok.isVisible())
  await q('Tap').waitFor()
  const elapsed=Date.now()-start
  assert(elapsed>=4800&&elapsed<6500,'card hold '+elapsed)
  console.log('PASS OK, relative score, duplicate refresh, timed scorecard',elapsed)
  number=9
  await page.reload()
  await q('Tap').waitFor()
  assert.equal(await q('Club').inputValue(),'14')
  await capture('par-three-9')
  await drag(false)
  const savedHeading=await heading()
  await swipe(-65)
  assert.equal(await q('Club').inputValue(),'3')
  await swipe(65)
  assert.equal(await q('Club').inputValue(),'14')
  assert.equal(await heading(),savedHeading)
  await swipe(-70,true)
  assert.equal(await q('Club').inputValue(),'14')
  assert.equal(await heading(),savedHeading)
  await drag(false,-42,4)
  const savedScale=await scale(),priorAim=await heading()
  await q('Scout').tap()
  assert.equal(await q('Scout').getAttribute('aria-pressed'),'true','Explore accepted after a pinch')
  await pinch(38,68)
  await drag(true,0,-48)
  await q('Scout').tap()
  await q('Tap').waitFor()
  assert.equal(await scale(),savedScale)
  assert.equal(await heading(),priorAim)
  assert.equal(await q('Club').inputValue(),'14')
  await tapView('Plan','Behind player')
  await q('Club').selectOption('0',{force:true})
  await swipe(-60)
  assert.equal(await q('Club').inputValue(),'0')
  await swipe(60)
  assert.equal(await q('Club').inputValue(),'1')
  await q('Club').selectOption('9',{force:true})
  await swipe(-60)
  assert.equal(await q('Club').inputValue(),'11')
  await q('Club').selectOption('0',{force:true})
  await tapView('Zoom','Projected landing area')
  await drag(false)
  // Exercise the WebKit fallback independently of Chromium's pointer pair.
  const gesture=(type,scale)=>q('Scene').evaluate((el,{type,scale})=>{
    el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{scale}))
  },{type,scale})
  await gesture('gesturestart',1)
  await gesture('gesturechange',2)
  await waitScale(200)
  await gesture('gesturechange',.5)
  await waitScale(50)
  await gesture('gestureend',.5)
  assert.equal(await q('Club').inputValue(),'0')
  console.log('PASS White 9, manual Driver, player swipe aim and synthetic WebKit gestures')
  const speed=await q('Speed').innerText()
  for(mode of ['async','arcade']){
    await page.reload()
    if(mode==='arcade')await page.getByText('Resume round',{exact:true}).tap()
    await q('Tap').waitFor()
    assert.equal(await q('Speed').innerText(),speed)
    const initial=await heading()
    await swipe(54,true,true)
    assert.equal(await heading(),initial)
    assert.equal(await q('Club').inputValue(),'14')
    await swipe(-54)
    assert.equal(await q('Club').inputValue(),'3')
    await drag(false)
    const adjusted=await heading()
    await q('Scout').tap()
    await q('Tap').waitFor({state:'hidden'})
    await drag(true,0,36)
    await pinch(38,60)
    await q('Scout').tap()
    await q('Tap').waitFor()
    assert.equal(await heading(),adjusted)
    assert.equal(await q('Club').inputValue(),'3')
    console.log('PASS',mode,'saved board, aim to pinch, club swipe and Explore restore')
  }
  const h=roundCard(mount,1,1,settings)
  const b=rest(h,h.tee.at,()=>0,true)
  const shot=foregroundShot(strike(h,b,{club:0,aim:0,powerTap:h.meterMs,accuracyTap:1.88*h.meterMs},()=>0),true)
  const land=shot.trace.find(q=>q[0]>shot.contactMs&&q[3]===0)[0]
  await page.evaluate(async ({h,b,shot})=>{
    const {surveyScene}=await import('/scene.mjs')
    const {playerCamera}=await import('/src/components/hillCountry/camera.mjs')
    // The frame checks take over the film canvas and rotate the viewport.
    // Disconnect the game observer before hiding its map.
    window.stopGolf()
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
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    for(const [feet,club] of [[1,5],[10,6],[30,7]]){
      const ball=rest(h,[h.pin[0],h.pin[1]-feet/3],()=>0)
      const putt=strike(h,ball,{club,aim:0,powerTap:h.meterMs},()=>0)
      assert.equal(putt.after.ground,'rough')
      assert(putt.trace.every(q=>q[3]===0))
      const samples=await page.evaluate(async ({h,ball,putt})=>{
        const {surveyScene}=await import('/scene.mjs')
        const {playerCamera}=await import('/src/components/hillCountry/camera.mjs')
        const scene=await surveyScene(),canvas=document.querySelector('#hvFilm')
        const ground=[],paint=scene.ball
        // Sample the actual ground beside the ball before painting it.
        scene.ball=(ctx,x,y,r)=>{
          const pt=ctx.getTransform().transformPoint({x:x+2*r,y})
          const [red,green,blue]=ctx.getImageData(pt.x,pt.y,1,1).data
          ground.push([red,green,blue])
          paint(ctx,x,y,r)
        }
        const camera=playerCamera(canvas,h,ball,{},true,scene)
        for(const [t] of putt.trace)camera.frame(putt,t)
        return ground
      },{h,ball,putt})
      assert.equal(samples.length,putt.trace.length)
      assert(samples.every(([,green,blue])=>green>blue),'rolling ball stays over turf at '+feet+' ft')
      assert(new Set(samples.slice(-8).map(String)).size>1,'terrain moves through the end of the roll')
      if(process.env.HILL_CAPTURES)await q('Film').screenshot({path:join(process.env.HILL_CAPTURES,'roll-'+width+'-'+feet+'.png')})
    }
  }
  await page.setViewportSize({width:390,height:844})
  const course=roundCard(mount,1,1,{...settings,flight:{...settings.flight,version:'terrain/4'}})
  const lie=rest(course,[5,120],()=>0)
  for(const [ground,powerTap,delta] of [['sand',1005,-7],['green',1110,-7],['fairway',975,-10],['rough',1140,-6]]){
    const aim=bearing(lie.p,course.pin)+delta
    const hit=foregroundShot(strike(course,lie,{club:1,aim,powerTap,accuracyTap:2256,spin:[.3,-.5]},()=>0),true)
    assert.equal(surface(course,hit.land),ground)
    assert.equal(hit.after.ground,ground)
    const times=await page.evaluate(async ({course,lie,hit})=>{
      const {surveyScene}=await import('/scene.mjs')
      const {playerCamera}=await import('/src/components/hillCountry/camera.mjs')
      const canvas=document.querySelector('#hvFilm')
      const camera=playerCamera(canvas,course,lie,{},true,await surveyScene())
      window.paintShot=t=>{
        camera.frame(hit,t)
        return canvas.toDataURL().slice(-2400)
      }
      return [hit.trace.find(([t,,,z])=>t>hit.contactMs&&!z)[0],hit.trace.at(-1)[0]]
    },{course,lie,hit})
    const landing=await page.evaluate(t=>window.paintShot(t),times[0])
    if(process.env.HILL_CAPTURES)await q('Film').screenshot({path:join(process.env.HILL_CAPTURES,'touchdown-'+ground+'.png')})
    assert.notEqual(landing,await page.evaluate(t=>window.paintShot(t),times[1]))
  }
  for(const feet of [2,10]){
    const ball=rest(h,[h.pin[0],h.pin[1]-feet/3],()=>0)
    const putt=strike(h,ball,{club:5,aim:0,powerTap:Math.round(h.meterMs*feet/30)},()=>0)
    await page.evaluate(async ({h,ball,putt})=>{
      const {surveyScene}=await import('/scene.mjs')
      const {playerCamera}=await import('/src/components/hillCountry/camera.mjs')
      const camera=playerCamera(document.querySelector('#hvFilm'),h,ball,{},true,await surveyScene())
      camera.frame(putt,putt.trace.at(-1)[0]-190)
    },{h,ball,putt})
    if(process.env.HILL_CAPTURES)await q('Film').screenshot({path:join(process.env.HILL_CAPTURES,'overhead-'+feet+'.png')})
  }
  assert.deepEqual(errors,[])
  console.log('PASS flight, landing, bounce and rollout frames, all three putters into rough')
}finally{await browser.close()}
