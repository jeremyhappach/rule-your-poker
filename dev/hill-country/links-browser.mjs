// Local-only touch and Web Audio checks. Use the shared server's unranked
// practice cards with the real Web Audio graph, speaker preference and receipts.
import {chromium,devices} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {practice} from './practice.mjs'
import {meterPercent} from '../../src/lib/hillCountry/rules.mjs'
import {foregroundShot} from '../../src/components/hillCountry/tracking.mjs'

// Bundle the production adapter and audio manager, replacing only profile I/O.
const {outputFiles}=await build({
 stdin:{contents:`
   export {linksAudio} from './src/components/hillCountry/linksAudio'
   export {platformAudio} from './src/lib/audio/platformAudio'
 `,resolveDir:process.cwd()},
 plugins:[{name:'local-profile',setup(b){
   b.onResolve({filter:/integrations\/supabase\/client$/},()=>({path:'test',namespace:'local'}))
   b.onLoad({filter:/.*/,namespace:'local'},()=>({contents:'export const supabase={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{play_sounds:true}})})})})}'}))
 }}],loader:{'.wav':'empty'},bundle:true,write:false,format:'esm',alias:{'@':resolve('src')}
})

const browser=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=user-gesture-required']})
try{
 const page=await browser.newPage(devices['iPhone 13'])
 const errors=[],player=randomUUID(),dir='src/components/hillCountry/'
 const capture=async name=>{if(process.env.HILL_CAPTURES)await page.screenshot({path:join(process.env.HILL_CAPTURES,name+'.png'),scale:'css'})}
 let shot,finish,hole,delay=0
 const actions=[]
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await page.exposeFunction('rpc',async cmd=>{
   if(cmd.op==='begin'||cmd.op==='finish')actions.push(cmd.op)
   const v=practice(player,cmd)
   hole=v.h
   shot=v.me.shots.at(-1)
   if(cmd.op==='finish'){
     finish=cmd
     if(delay)await new Promise(r=>setTimeout(r,delay))
   }
   return {...v,now:Date.now()}
 })
 await page.route('**/*',async route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/audio.js')return route.fulfill({body:outputFiles[0].text,contentType:'application/javascript'})
   if(path==='/')return route.fulfill({contentType:'text/html',body:readFileSync(dir+'index.html','utf8')
    .replace('id="hillview"','id="starting"').replace('<script type="module" src="/client.mjs"></script>',`<style>html,body{height:100%;margin:0}#hillview{grid-template-rows:minmax(0,1fr)}</style>
    <script type="module">
    import {mountGolf} from '/src/components/hillCountry/client.mjs'
    import {preloadSounds,holeOut} from '/src/components/hillCountry/impact.mjs'
    import {platformAudio,linksAudio} from '/audio.js'
    document.body.id='hillview'
    window.record=[]
    const summary=document.querySelector('#hvSummary')
    new MutationObserver(()=>{
      if(summary.hidden)window.shownMs=performance.now()-window.shownAt
      else{window.shownAt=performance.now();window.shownMs=undefined}
    }).observe(summary,{attributes:true,attributeFilter:['hidden']})
    const uid='local-player'
    platformAudio.install()
    platformAudio.setUser(uid)
    platformAudio.acquireGameplay()
    window.mute=muted=>platformAudio.setPreference(uid,!muted)
    const sound=linksAudio(uid,document.querySelector('#hvPhone'))
    const start=AudioBufferSourceNode.prototype.start
    const names=new Map()
    const fetchAsset=window.fetch.bind(window)
    const decode=OfflineAudioContext.prototype.decodeAudioData
    const urls=new WeakMap()
    window.fetch=async(...args)=>{
      const response=await fetchAsset(...args)
      const bytes=response.arrayBuffer.bind(response)
      response.arrayBuffer=async()=>{
        const data=await bytes()
        urls.set(data,response.url.split('/').at(-1).split('.')[0])
        return data
      }
      return response
    }
    OfflineAudioContext.prototype.decodeAudioData=async function(data){
      const buffer=await decode.call(this,data)
      names.set(buffer,urls.get(data))
      return buffer
    }
    AudioBufferSourceNode.prototype.start=function(at,offset,duration){
      start.apply(this,arguments)
      if(!names.has(this.buffer))return
      const sample=this.buffer.sampleRate
      const signal=this.buffer.getChannelData(0).subarray(Math.round(sample*offset),Math.round(sample*(offset+duration)))
      const item={name:names.get(this.buffer),at,offset,duration,state:this.context.state,signal:signal.some(x=>Math.abs(x)>.05)}
      record.push(item)
      this.addEventListener('ended',()=>item.ended=true)
      queueMicrotask(()=>item.frame=parseFloat(document.querySelector('#hvElapsed').style.width))
    }
    window.callScore=n=>holeOut(sound,'check:'+n,{score:n},4,new AbortController().signal)
    await preloadSounds()
    window.decoded=[...names.values()]
    mountGolf(document.body,{sound,practice:true,storage:localStorage,request:window.rpc,images:{tee:'/tee.avif',green:'/green.avif',wide:'/wide.avif'}})
    </script>`)})
   if(path.startsWith('/ptown-links/')){
     if(process.env.HILL_PRODUCTION_MEDIA!=='1')return route.fulfill({path:'public'+path})
     // Only static files leave the fixture. No live account or RPC is used.
     const response=await fetch('https://holm357.com'+path)
     const body=Buffer.from(await response.arrayBuffer())
     assert(response.ok&&body.equals(readFileSync('public'+path)),path)
     return route.fulfill({body,contentType:response.headers.get('content-type')})
   }
   if(path.endsWith('.mjs')&&path.startsWith('/src/'))return route.fulfill({path:path.slice(1),contentType:'application/javascript'})
   if(['/tee.avif','/green.avif','/wide.avif','/play.css'].includes(path))return route.fulfill({path:dir+path.slice(1)})
   return route.abort()
 })
 await page.goto('http://links.test/')
 await page.waitForFunction(()=>window.decoded)
 assert.equal((await page.evaluate(()=>window.decoded)).length,9)
 assert(!(await page.evaluate(()=>window.decoded)).includes('announcer'))
 console.log('PASS nine nonverbal clips',process.env.HILL_PRODUCTION_MEDIA==='1'?'from production':'from disk')
 const click=name=>page.getByRole('button',{name:name==='Tee'?'Tee Off':name,exact:true}).click()
 const el=name=>page.locator('#hv'+name)
 const touches=await page.context().newCDPSession(page)
 const touch=(type,...coords)=>touches.send('Input.dispatchTouchEvent',{
   type,touchPoints:coords.map(([x,y],id)=>({id,x,y}))
 })
 const twice=async(x,y)=>{
   await page.touchscreen.tap(x,y)
   await page.touchscreen.tap(x,y)
 }
 for(const spot of ['Tee','Flat fairway','Sloped fairway','Fairway','Pitch','Tiered green','Downhill putt','10 ft']){
   await click(spot)
   await el('Tap').waitFor()
   await el('R').tap()
   const slug=spot.replace(' ','-')
   await capture(slug)
   if(['Tee','Sloped fairway','Tiered green'].includes(spot)){
     const pixels=()=>el('Map').evaluate(c=>c.toDataURL())
     const still=await pixels()
     await page.waitForTimeout(180)
     assert.equal(still===await pixels(),true,'Keep the view still at address on '+spot)
     await el('Zoom').tap()
     await capture(slug+'-zoom')
     const zoomed=await pixels()
     await page.waitForTimeout(200)
     assert.equal(zoomed!==await pixels(),spot!=='Tiered green','Only off-green terrain moves in zoom on '+spot)
     await el('Zoom').tap()
   }
   if(['Flat fairway','Tiered green','10 ft'].includes(spot)){
     await page.emulateMedia({reducedMotion:'reduce'})
     await el('R').tap()
     const pixels=()=>el('Map').evaluate(c=>c.toDataURL())
     const initial=await pixels()
     const box=await el('Scene').boundingBox()
     const x=Math.round(box.x+box.width*.42),y=Math.round(box.y+box.height*.64)
     const view=()=>el('Map').getAttribute('aria-label')
     const original=await view(),club=await el('Club').inputValue()
     for(let rep=0;rep<2;rep++){
       await twice(x,y)
       assert.equal(await view(),'Projected landing area')
       await touch('touchStart',[x-30,y],[x+30,y])
       for(const spread of [35,42,50,60])await touch('touchMove',[x-spread,y],[x+spread,y])
       await touch('touchEnd')
       const pose=()=>el('Map').evaluate(canvas=>{
         const matrix=new DOMMatrixReadOnly(getComputedStyle(canvas).transform)
         return [matrix.a,matrix.e,matrix.f]
       })
       await page.waitForFunction(()=>document.querySelector('#hvMap').style.transform.includes('scale(2)'))
       const [scale,tx,ty]=await pose()
       assert.equal(scale,2)
       assert(Math.abs(tx+x-box.x)<2&&Math.abs(ty+y-box.y)<2)
       await capture(slug+'-pinch')
       await touch('touchStart',[x-60,y],[x+60,y])
       await touch('touchMove',[x-38,y],[x+38,y])
       await touch('touchEnd')
       await page.waitForFunction(()=>new DOMMatrixReadOnly(getComputedStyle(document.querySelector('#hvMap')).transform).a<1.5)
       assert((await pose())[0]>1)
       await twice(x,y)
       assert.equal(await view(),original)
       assert.equal((await pose())[0],1)
     }
     await el('Plan').tap()
     // Let the first overview paint complete before sending the two touches.
     // Otherwise rasterization can separate them by more than a double-tap.
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
     await twice(x,y)
     assert.equal(await view(),'Projected landing area')
     await el('Zoom').tap()
     assert.equal(await view(),'Bird’s-eye view')
     await el('Zoom').tap()
     await el('Plan').tap()
     assert.equal(await view(),original)
     assert.equal(await el('Club').inputValue(),club)
     assert(await pixels()===initial,'Zoom changed aim')
     await page.emulateMedia({reducedMotion:'no-preference'})
     assert.equal(await el('Stroke').innerText(),'Stroke 1')
     console.log('PASS',spot,'double-tap, midpoint pinch, zoom out and Player View')
   }
   await el('Back').tap()
 }
 // Use native contacts so the browser generates non-primary pointer events,
 // hit testing on meter children, and any follow-up compatibility clicks.
 for(const kind of ['overlap','meter','club row','missed power']){
   await click('Tee')
   await el('Tap').waitFor()
   actions.length=0
   const center=async locator=>{
     const {x,y,width,height}=await locator.boundingBox()
     return [x+width/2,y+height/2]
   }
   const [x,y]=await center(el('Tap')),club=await center(el('Pick'))
   const meter=await center(page.locator('.meter'))
   await page.touchscreen.tap(...club)
   await el('Chooser').waitFor()
   await el('Close').tap()
   assert.deepEqual(actions,[])
   if(kind==='meter'){
     await el('Breaks').tap()
     assert(await el('Preview').isVisible())
     const grid=await el('Contours').evaluate(c=>c.toDataURL())
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
     assert(grid===await el('Contours').evaluate(c=>c.toDataURL()),'Breaks preview should stay still')
     await el('Breaks').tap()
     assert(await el('Preview').isHidden())
   }
   if(kind==='missed power'){
     // Exercise both sides of the temporary diagnostics cutoff on any test date.
     await page.evaluate(()=>{
       window.realNow=Date.now
       const offset=Date.UTC(2026,11,21)-Date.now()
       Date.now=()=>window.realNow()+offset
     })
   }
   const start=Date.now()
   const until=ms=>new Promise(r=>setTimeout(r,Math.max(0,start+ms-Date.now())))
   if(kind==='overlap')await touch('touchStart',[x-30,y])
   else await page.touchscreen.tap(x,y)
   await until(1100)
   assert.equal(await el('Lock').isVisible(),false)
   if(kind==='overlap'){
     await touch('touchStart',[x-30,y],[x+30,y])
     await touch('touchEnd')
   }else if(kind==='missed power'){
     await page.touchscreen.tap(...await center(el('Scene')))
   }else await page.touchscreen.tap(...(kind==='meter'?meter:club))
   await until(1450)
   const missed=kind==='missed power'
   assert.equal(await el('Lock').isVisible(),!missed)
   if(!missed){
     const lock=await el('Lock').boundingBox()
     assert.ok(lock.width>=6&&lock.height>(await page.locator('.meter').boundingBox()).height)
     if(kind==='meter'){
       await capture('locked-power')
       await el('Breaks').tap()
       assert(await el('Preview').isHidden(),'Breaks must not cover the active swing')
     }
     await until(1900)
     assert.deepEqual(await el('Lock').boundingBox(),lock)
   }
   assert.equal(await el('Tap').innerText(),missed?'POWER':'ACCURACY')
   assert.deepEqual(actions,['begin'])
   await until(2256)
   await page.touchscreen.tap(...(kind==='club row'?meter:[x,y]))
   await el('Replay').waitFor()
   if(missed){
     assert.equal(shot.whiff,true)
     assert.deepEqual(actions,['begin','finish'])
     assert.equal(finish.missed,true)
     await el('Tap').waitFor()
     await el('Pick').tap()
     const report=page.locator('.tap-report')
     await report.locator('summary').tap()
     const lines=await report.innerText()
     assert.match(lines,/Outside controls · Ignored/)
     assert.match(lines,/Button · Power window closed/)
     assert.match(lines,/No power lock/)
     assert.doesNotMatch(lines,/Power locked at/)
     await capture('missed-power-report')
     await el('Close').tap()
     await page.evaluate(()=>{Date.now=()=>Date.UTC(2026,11,29)})
     await el('Pick').tap()
     assert.equal(await report.count(),0)
     await el('Close').tap()
     await page.evaluate(()=>{Date.now=window.realNow})
   }else{
     assert.deepEqual(actions,['begin','finish'])
     assert.equal(shot.duff,false)
     assert.ok(finish.powerTap>950&&finish.powerTap<=1200)
     await el('Summary').waitFor()
     await el('OK').tap()
   }
   await el('Back').tap()
   console.log('PASS native touch',kind)
 }
 for(const [spot,power,accuracy,expected] of [
   ['Tee',1100,2256,'clean'],['Tee',1020,2328,'hook'],['Fairway',880,2184,'slice'],
   ['Tee',1201,2256,'turnaround'],['Tee',1370,2256,'return'],
   ['Sand',840,1650,'duff'],['Tee',850,1610,'muted duff'],
   ['Tee',920,null,'timeout'],['10 ft',180,null,'putt'],
   ['10 ft',180,null,'mute'],['10 ft',490,null,'cup']
 ]){
   await click(spot)
   await el('Tap').waitFor()
   if(expected==='cup')for(let i=0;i<4;i++)await el('R').click()
   if(expected==='clean')assert.ok((await el('Pick').boundingBox()).y<(await el('Tap').boundingBox()).y)
   if(expected==='clean')await el('Plan').click()
   delay=expected==='duff'?950:0
   const stopped=await page.evaluate(async ({power,accuracy,mute})=>{
     window.record=[];window.mute(mute)
     const btn=document.querySelector('#hvTap')
     const down=()=>new PointerEvent('pointerdown',{pointerType:'touch',isPrimary:true,button:0,cancelable:true})
     const first=down(),start=first.timeStamp
     const until=ms=>new Promise(r=>setTimeout(r,Math.max(0,start+ms-performance.now())))
     btn.dispatchEvent(first)
     if(document.querySelector('#hvMul').getClientRects().length)throw Error('Multiplier visible')
     if(power===1201){
       // Hold the last outward paint through the turnaround, as on a busy phone.
       await until(1170)
       while(performance.now()-start<power){}
     }else await until(power)
     const needle=document.querySelector('#hvNeedle'),lock=document.querySelector('#hvLock')
     if(accuracy&&power>1200&&btn.textContent!=='Power')throw Error('Accuracy offered before power was set')
     const strength=Number.parseFloat(needle.style.left)
     const second=down()
     if(power===1201)Object.defineProperty(second,'timeStamp',{value:start+power})
     btn.dispatchEvent(second)
     if(accuracy&&power>1200){
       if(lock.hidden||btn.textContent!=='Accuracy'||btn.disabled)throw Error('Late power did not arm a separate accuracy tap')
       if(Math.abs(Number.parseFloat(lock.style.left)-strength)>.001)throw Error('Power lock missed the visible marker')
     }
     if(accuracy){
       await until(accuracy)
       if(lock.hidden||btn.textContent!=='Accuracy')throw Error('Accuracy tap unavailable')
       const painted=Number.parseFloat(needle.style.left)
       btn.dispatchEvent(down())
       if(Number.parseFloat(needle.style.left)!==painted)throw Error('Needle jumped at '+(performance.now()-start)+'ms from '+painted+' to '+needle.style.left)
       return painted
     }
   },{power,accuracy,mute:expected.startsWith('mute')})
   await el('Replay').waitFor()
   if(accuracy)assert.ok(Math.abs(stopped-meterPercent(hole,shot.club,hole.meterMs,finish.accuracyTap))<.001)
   if(expected==='turnaround'||expected==='return'){
     assert.equal(shot.duff,false)
     assert.equal(shot.score,1)
     assert.ok(finish.powerTap>600&&finish.powerTap<=1200)
   }
   if(expected==='hook'||expected==='slice'){
     assert.equal(shot.duff,false)
     assert.equal(Math.sign(stopped-12),expected==='hook'?-1:1)
   }
   if(expected.includes('duff')||expected==='timeout'){
     await el('Duff').waitFor()
     assert.equal(await el('Duff').innerText(),'DUFFED IT')
     await capture(expected)
     if(expected==='timeout'){
       assert.equal(shot.whiff,true)
       assert.deepEqual(shot.before,shot.after)
       await el('Tap').waitFor()
       assert.equal(await el('Stroke').innerText(),'Stroke 2')
       assert.equal(await el('Summary').isVisible(),false)
     }else assert.equal(shot.duff,true)
   }
   if(expected==='clean'){
     await page.waitForTimeout(360);await capture('backswing')
     await page.waitForTimeout(790);await capture('flight')
     await page.waitForTimeout(1360);await capture('landing')
   }
   if(expected==='cup'){
     // Force a gap across both cup entry and the old end-of-film guard.
     await page.waitForFunction(()=>window.record.some(r=>r.name==='impact-putt'))
     await page.evaluate(()=>{
       const raf=window.requestAnimationFrame.bind(window)
       window.requestAnimationFrame=callback=>{
         window.requestAnimationFrame=raf
         return setTimeout(()=>raf(callback),1800)
       }
     })
     await el('Score').waitFor()
     assert.equal(await el('Score').textContent(),'Hole in one')
     await capture('cup')
     await page.getByText('Practice complete').waitFor()
     assert.equal(await el('Summary').isVisible(),false)
   }else if(expected==='putt'||expected==='mute'){
     await el('Tap').waitFor()
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
     assert.equal(shot.holed,false)
     assert.equal(await el('Summary').isVisible(),false)
     assert(await el('Tap').isEnabled())
   }else if(expected!=='timeout'){
     await el('Summary').waitFor()
     assert.match(await el('Travel').innerText(),/yd/)
     const center=await el('Summary').boundingBox(),game=await el('Game').boundingBox()
     assert(Math.abs(center.x+center.width/2-game.x-game.width/2)<1)
     assert(Math.abs(center.y+center.height/2-game.y-game.height/2)<1)
     if(expected==='clean')await capture('shot-distances')
     if(expected==='duff'){
       await el('Summary').waitFor({state:'hidden'})
       const shownMs=await page.evaluate(()=>window.shownMs)
       console.log('Visible shot summary',Math.round(shownMs),'ms')
       assert(Math.abs(shownMs-3000)<260)
     }else{
       await el('OK').tap()
       assert.equal(await el('Summary').isVisible(),false)
       assert(await el('Tap').isEnabled())
     }
   }
   const audio=await page.evaluate(()=>window.record)
   const cues=expected==='cup'?['impact-putt','ball-in-cup','birdie']:expected.startsWith('mute')?[]:
     expected==='duff'||expected==='timeout'?['impact-duff','duff']:expected==='putt'?['impact-putt']:['impact-clean']
   assert.deepEqual(audio.map(a=>a.name),cues)
   assert(audio.every(v=>v.signal&&v.state==='running'))
   if(expected==='cup')assert(audio.every(v=>v.ended))
   if(audio.length){
     const visual=foregroundShot(shot)
     assert.ok(Math.abs(audio[0].frame*visual.ms/100-visual.contactMs)<.1)
     if(cues[0]==='impact-duff'){
       assert.ok(Math.abs(audio[1].at-audio[0].at-audio[0].duration)<.0001)
       assert.ok(audio.every(v=>v.ended))
     }
   }
   console.log('PASS',spot,expected,cues)
   if(expected==='cup'){
     await click('Replay my hole')
     await el('Skip').waitFor()
     await page.waitForTimeout(1500)
     assert.deepEqual(await page.evaluate(()=>window.record),audio)
   }else await el('Back').click()
 }
 for(const [n,music] of [[3,'birdie'],[4,'par'],[5,'bogey'],[6,'double-bogey']]){
   await page.evaluate(n=>{window.record=[];window.callScore(n);window.callScore(n)},n)
   await page.waitForFunction(()=>record.length>=2&&record.every(v=>v.ended))
   const parts=await page.evaluate(()=>window.record)
   assert.deepEqual(parts.map(v=>v.name),['ball-in-cup',music])
   assert(parts.every(v=>v.signal&&v.state==='running'))
   assert(Math.abs(parts[1].at-parts[0].at-parts[0].duration)<.0001)
   console.log('PASS',music,'one complete audio sequence')
 }
 await page.evaluate(()=>{window.record=[];window.mute(true);window.callScore(2)})
 assert.deepEqual(await page.evaluate(()=>window.record),[])
 await page.reload()
 await click('Tee')
 await el('Tap').waitFor()
 await page.evaluate(()=>window.callScore(3))
 await page.waitForTimeout(400)
 assert.deepEqual(await page.evaluate(()=>window.record),[])
 console.log('PASS muted result and reload with consumed birdie receipt')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
