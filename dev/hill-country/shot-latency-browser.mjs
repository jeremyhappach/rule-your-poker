// Real course art, touch meter and server reducer. Only the network is simulated.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {resolve} from 'node:path'
import {linksAssets} from '../../src/lib/hillCountry/assets.mjs'
import {create,apply,recover,view} from '../../server/hillCountry/game.mjs'
import {mount,olmos} from '../../server/hillCountry/import.mjs'
import {meterTime,rest,touchFlight} from '../../src/lib/hillCountry/rules.mjs'
import {configuration} from '../../src/lib/hillCountry/rounds.mjs'
const lib=resolve('src/components/hillCountry')
const html=readFileSync(lib+'/index.html','utf8').split('<script')[0]+'</body></html>'
const js=(await build({
 write:false,bundle:true,format:'iife',define:{'import.meta.env.PROD':'true'},
 stdin:{resolveDir:process.cwd(),contents:`
  import {mountGolf} from './src/components/hillCountry/client.mjs'
  import {surveyScene} from './dev/hill-country/mount-hawley/scene.mjs'
  Object.assign(window,{mountGolf,surveyScene})
 `}
})).outputFiles[0].text
const browser=await chromium.launch({channel:'msedge',headless:true})
// Both the tee and putting cameras show the sky above this hole. The map
// fallback keeps the player camera's label, so check the actual pixels.
function hasSky(canvas){
 const {width,height}=canvas
 const row=canvas.getContext('2d').getImageData(0,Math.floor(height*.04),width,1).data
 let sky=0
 for(let i=0;i<row.length;i+=4)if(row[i+2]>row[i+1]&&row[i+2]>row[i])sky++
 return sky>width*.25
}
async function scenario(mode,kind,finishDelay,fault,score){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 page.setDefaultTimeout(12000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const edge=kind==='full putt'||kind==='putt timeout'
 const course=edge?olmos:mount,tee=edge?0:1
 const id=randomUUID(),user=randomUUID(),peer=randomUUID(),now=Date.now(),s=create(id,user,mode,course,tee,0,now,edge?2:6,{
   ...configuration(tee,18,'front',course.hash),flight:{version:edge?touchFlight:'terrain/4',seed:randomUUID()}
 })
 if(mode!=='arcade')apply(s,peer,{op:'accept',key:randomUUID(),id,join:s.invite},now)
 const putt=kind==='putt'||edge
 const blockLegacyArt=!fault&&finishDelay===125
 if(score){
   s.cards[0].ball=rest(s.h,[s.h.pin[0],s.h.pin[1]-.25],()=>0)
   s.cards[0].score=score-1
 }else if(putt)s.cards[0].ball=rest(s.h,edge?[8.9913,206.2192]:[5.8511,211.1981],()=>0)
 const before=structuredClone(s.cards[0])
 let rev=1,failedRead=false,offline=fault==='reopen'
 const calls=[],commands=[]
 const entry={id,name:course.name,mode,phase:'play',hole:s.h.number}
 const snapshot=()=>({...view(s,user),now:Date.now(),revision:rev,prior:[],table:{id,hostUserId:user},segment:1})
 await page.exposeFunction('requestBoard',async body=>{
   calls.push(body.op)
   if(body.op==='stroke')commands.push(body)
   if(offline&&commands.length)return {failed:true}
   if(body.op==='lobby')return {games:[entry],courses:[{hash:mount.hash},{hash:olmos.hash}]}
   if(body.op==='read'){
    if(recover(s,Date.now()))rev++
    if(failedRead){failedRead=false;return {failed:true}}
    return snapshot()
   }
   const {revision,segment,...intent}=body
   if(apply(s,user,intent,Date.now()))rev++
   const value=snapshot()
   if(score&&body.op==='stroke'){
     // Deliver the authoritative score after cup entry but before the
     // movie ends. This is distinct from resuming a fully expired preview.
     const e=value.me.shots.at(-1)
     assert(e.holed)
     await page.waitForFunction(cup=>parseFloat(document.querySelector('#hvElapsed').style.width)>cup,
       100*e.trace.at(-1)[0]/e.ms)
     assert(await page.locator('#hvScore').isHidden())
   }
   await new Promise(r=>setTimeout(r,body.op==='begin'?90:finishDelay))
   if(fault==='lost'&&body.op==='stroke'){failedRead=true;return {failed:true}}
   return value
 })
 await page.route('**/*',r=>{
   const url=new URL(r.request().url()),path=url.pathname
   if(url.hostname!=='127.0.0.1')return r.abort()
   if(path==='/')return r.fulfill({contentType:'text/html',body:html})
   if(path==='/play.css')return r.fulfill({contentType:'text/css',path:lib+'/play.css'})
   if(path.startsWith('/ptown-links/'))return r.fulfill({path:'public'+path})
   if(blockLegacyArt&&['/tee','/wide','/green'].includes(path))return r.abort()
   const art=linksAssets[path.slice(1)]
   return art?r.fulfill({contentType:art.type,path:art.path}):r.abort()
 })
 const open=async()=>{
   await page.goto('http://127.0.0.1/')
   await page.addScriptTag({content:js})
   await page.evaluate(({mode,id,user,score})=>{
     let revision=1
     const host={
       userId:user,mode,matches:mode!=='arcade',images:{tee:'/tee',wide:'/wide',green:'/green'},
       surveyArt:()=>surveyScene('/sky','/trees'),subscribe:()=>{},
       request:async body=>{
         const v=await requestBoard(body)
         if(v.failed)throw Object.assign(Error('test lost response'),{status:504})
         if(v.revision)revision=v.revision
         return v
       }
     }
     if(mode==='async')host.asyncBoard={childId:id,stamp:()=>({segment:1,revision}),afterHole:()=>{}}
     if(mode==='live')host.liveBoard={id,snapshot:()=>{}}
     if(score){
       window.results=[]
       host.sound={enabled:()=>true,present:()=>{},result:(id,cue)=>{
         const banner=document.querySelector('#hvScore')
         results.push([id,cue.policy.group,banner.hidden?null:banner.textContent])
       }}
     }
     window.dispose=mountGolf(document.body,host)
   },{mode,id,user,score})
   if(mode==='arcade'&&!commands.length)await page.getByText('Resume round',{exact:true}).tap()
 }
 await open()
 const tap=page.locator('#hvTap')
 await tap.waitFor()
 if(blockLegacyArt){
   const canvas=page.locator('#hvMap'),plan=page.locator('#hvPlan')
   assert(await canvas.evaluate(hasSky),'Mount Hawley player camera without legacy art')
   await plan.tap()
   assert.equal(await canvas.evaluate(hasSky),false)
   await plan.tap()
   assert(await canvas.evaluate(hasSky),'Return from Map must restore Player View')
 }else await page.locator('#hvTall,#hvGreen,#hvWide').evaluateAll(xs=>Promise.all(xs.map(x=>x.decode())))
 const spin=page.locator('#hvSpin')
 if(putt)assert(await spin.isHidden())
 else{
   await spin.tap()
   const pad=page.locator('#hvSpinPad'),rect=await pad.boundingBox()
   await page.touchscreen.tap(rect.x+.75*rect.width,rect.y+.25*rect.height)
   assert.match(await page.locator('#hvSpinRead').textContent(),/Topspin · Right/)
   if(mode==='arcade'&&process.env.HILL_CAPTURES)await page.screenshot({path:process.env.HILL_CAPTURES+'/spin.png'})
   await page.locator('#hvSpinCenter').tap()
   assert.equal(await page.locator('#hvSpinRead').textContent(),'Neutral')
   await page.touchscreen.tap(rect.x+.25*rect.width,rect.y+.75*rect.height)
   await page.locator('#hvSpinDone').tap()
 }
 async function unplayed(){
   await page.getByText(/No stroke added/).waitFor()
   await page.locator('#hvTap:enabled').waitFor()
   assert.deepEqual(commands,[])
   assert.deepEqual(s.cards[0],before)
   assert(await page.locator('#hvReplay').isHidden())
   assert(await page.locator('#hvDuff').isHidden())
   assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.includes('stroke:'))),false)
   assert.deepEqual(errors,[])
   console.log('PASS',mode,kind,'reset without a stroke',calls)
   await page.close()
 }
 await tap.tap()
 if(kind==='no power'||kind==='no accuracy'){
   if(kind==='no accuracy'){
     await page.waitForTimeout(600)
     await tap.tap()
     await page.locator('#hvLock').waitFor()
   }
   return unplayed()
 }
 if(edge){
   // Olmos Basin 3, 28.6 feet. A round trip through Playwright would miss
   // the single animation frame where Stop and 100% appear together.
   const stop=await tap.evaluate((button,press)=>new Promise(resolve=>{
     const needle=document.querySelector('#hvNeedle')
     function frame(){
       if(!button.disabled&&parseFloat(needle.style.left)<100)return requestAnimationFrame(frame)
       const active=!button.disabled&&button.textContent==='Stop'
       if(press)button.dispatchEvent(new PointerEvent('pointerdown',{
         pointerType:'touch',isPrimary:true,button:0,bubbles:true,cancelable:true
       }))
       resolve(active)
     }
     requestAnimationFrame(frame)
   }),kind==='full putt')
   assert(stop,'Stop must still be active at 100%')
   if(kind==='putt timeout')return unplayed()
   await page.locator('#hvReplay').waitFor()
   assert(await page.locator('#hvDuff').isHidden())
 }else{
   await page.waitForTimeout(score?130:putt?320:960)
   await tap.tap()
 }
 if(!putt){
   await page.waitForTimeout(1110);await tap.tap()
   const needle=page.locator('#hvNeedle'),position=await needle.getAttribute('style')
   await page.waitForTimeout(675)
   assert(await needle.isVisible()&&await tap.isDisabled())
   assert.equal(await needle.getAttribute('style'),position)
   assert.equal(commands.length,1)
   assert(commands[0].spin.every(n=>n<0))
   if(mode==='arcade'&&process.env.HILL_CAPTURES)await page.screenshot({path:process.env.HILL_CAPTURES+'/lock.png'})
 }
 if(blockLegacyArt){
   await page.waitForFunction(()=>performance.getEntriesByName('links.meter-to-frame').length)
   assert(await page.locator('#hvFilm').evaluate(hasSky),'Shot playback must start in Player View')
 }
 if(fault){
   await page.locator('#notice').waitFor()
   assert.equal(await tap.isVisible(),false)
   assert.equal(await page.getByText('Shot save pending').count(),0)
   if(fault==='reopen'){
     await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))
     offline=false
     await open()
   }
 }
 if(finishDelay>2000){
   await page.waitForFunction(()=>performance.getEntriesByName('links.meter-to-contact').length)
   assert.equal(await tap.isVisible(),false)
   assert(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.includes('stroke:'))))
 }
 await page.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.includes('stroke:')))
 if(score){
   await page.locator('#hvScore').waitFor()
   await page.waitForFunction(()=>results.length>0)
   const name=['Birdie','Par','Bogey'][score-2]
   assert.deepEqual(await page.evaluate(()=>results),[[id+':7:self:1:cup','links-'+name.toLowerCase(),name]])
   assert(await page.locator('#hvSummary').isHidden())
 }else await page.locator('#hvGame').waitFor()
 assert.equal(s.cards[0].shots.length,1)
 assert.equal(commands.length,fault==='reopen'?2:1)
 assert.deepEqual(commands[0],commands.at(-1))
 if(edge){
   const [cmd]=commands,[shot]=s.cards[0].shots
   assert.equal(cmd.club,5)
   assert.equal(shot.score,1)
   assert.equal(cmd.accuracyTap,undefined)
   assert.equal(cmd.powerTap,meterTime(s.h,5))
   assert(!shot.whiff)
   assert.notDeepEqual(shot.after,shot.before)
 }
 assert.deepEqual(errors,[])
 const times=await page.evaluate(()=>Object.fromEntries(performance.getEntriesByType('measure')
   .filter(m=>m.name.startsWith('links.')).map(m=>[m.name,Math.round(m.duration)])))
 console.log(mode,kind,fault??'normal',finishDelay,'ms',times,calls)
 if(fault!=='reopen'){
   if(putt)assert(times['links.meter-to-frame']<100)
   else{
     assert(times['links.meter-to-frame']>=990&&times['links.meter-to-frame']<1250)
     assert.equal(await spin.getAttribute('aria-label'),'Spin, Neutral')
   }
   assert(times['links.submit-to-confirmation']>=finishDelay)
   if(finishDelay>2000)assert(times['links.meter-to-contact']<1000)
 }
 await page.close()
}
try{
 await scenario('arcade','putt timeout',0)
 await scenario('async','no power',0)
 await scenario('async','no accuracy',0)
 await scenario('live','no accuracy',0)
 for(const mode of ['async','arcade','live']){
   await scenario(mode,'full putt',0)
   await scenario(mode,'putt',0,undefined,{async:2,arcade:3,live:4}[mode])
   await scenario(mode,'putt',125)
   await scenario(mode,'drive',125)
   await scenario(mode,'putt',150,'reopen')
   await scenario(mode,'putt',300,'lost')
 }
 await scenario('async','putt',4147)
}finally{await browser.close()}
