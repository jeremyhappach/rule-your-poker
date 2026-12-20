// Local-only touch and Web Audio checks. Use the shared server's unranked
// practice cards. Capture voice requests without using an installed system voice.
import {chromium} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {practice} from './practice.mjs'

const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const errors=[],player=randomUUID(),dir='src/components/hillCountry/'
 const capture=async name=>{if(process.env.HILL_CAPTURES)await page.screenshot({path:join(process.env.HILL_CAPTURES,name+'.png')})}
 let shot
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.exposeFunction('rpc',cmd=>{
   const v=practice(player,cmd)
   if(cmd.op==='finish')shot=v.me.shots.at(-1)
   return {...v,now:Date.now()}
 })
 await page.route('**/*',route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:readFileSync(dir+'index.html','utf8')
    .replace('id="hillview"','id="starting"').replace('<script type="module" src="/client.mjs"></script>',`<style>body{margin:0}#hillview .phone{height:844px}</style>
    <script type="module">
    import {mountGolf} from '/src/components/hillCountry/client.mjs'
    import {preloadSounds} from '/src/components/hillCountry/impact.mjs'
    document.body.id='hillview'
    window.record=[]
    window.muted=false
    const ctx=new AudioContext()
    const seen=new Set()
    window.speechSynthesis.speak=line=>{
      record.push({name:line.text})
      queueMicrotask(()=>line.onend?.())
    }
    const sound={
      enabled:()=>!window.muted,
      unlock:()=>ctx.resume(),
      present(id,cue){
        if(seen.has(id)||window.muted)return
        seen.add(id)
        cue.schedule(ctx,ctx.destination,node=>node)
        const item={name:cue.policy.group}
        record.push(item)
        queueMicrotask(()=>item.frame=parseFloat(document.querySelector('#hvElapsed').style.width))
      }
    }
    await preloadSounds()
    mountGolf(document.body,{sound,practice:true,storage:localStorage,request:window.rpc,images:{tee:'/tee.avif',green:'/green.avif',wide:'/wide.avif'}})
    </script>`)})
   if(path.startsWith('/ptown-links/'))return route.fulfill({path:'public'+path})
   if(path.endsWith('.mjs')&&path.startsWith('/src/'))return route.fulfill({path:path.slice(1),contentType:'application/javascript'})
   if(['/tee.avif','/green.avif','/wide.avif','/play.css'].includes(path))return route.fulfill({path:dir+path.slice(1)})
   return route.abort()
 })
 await page.goto('http://links.test/')
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 const el=name=>page.locator('#hv'+name)
 for(const [spot,power,accuracy,expected] of [
   ['Tee',1100,2256,'clean'],['Sand',840,1650,'duff'],['10 ft',180,null,'putt'],
   ['10 ft',180,null,'mute'],['10 ft',490,null,'cup']
 ]){
   await click(spot)
   await el('Tap').waitFor()
   if(expected==='cup')for(let i=0;i<4;i++)await el('R').click()
   if(expected==='clean')assert.ok((await el('Pick').boundingBox()).y<(await el('Tap').boundingBox()).y)
   if(expected==='clean')await el('Plan').click()
   await page.evaluate(async ({power,accuracy,mute})=>{
     window.record=[];window.muted=mute
     const btn=document.querySelector('#hvTap'),start=performance.now()
     const until=ms=>new Promise(r=>setTimeout(r,Math.max(0,start+ms-performance.now())))
     btn.click()
     if(document.querySelector('#hvMul').getClientRects().length)throw Error('Multiplier visible')
     await until(power);btn.click()
     if(accuracy){await until(accuracy);btn.click()}
   },{power,accuracy,mute:expected==='mute'})
   await el('Replay').waitFor()
   if(expected==='clean'){
     await page.waitForTimeout(360);await capture('backswing')
     await page.waitForTimeout(790);await capture('flight')
     await page.waitForTimeout(1360);await capture('landing')
   }
   if(expected==='cup'){
     await el('Score').waitFor()
     assert.equal(await el('Score').textContent(),'Hole in one')
     await capture('cup')
     await page.getByText('Practice complete').waitFor()
     assert.equal(await el('Summary').isVisible(),false)
   }else{
     await el('Summary').waitFor()
     assert.match(await el('Travel').innerText(),accuracy?/yd/:/ft/)
     if(!accuracy)assert.match(await el('Remaining').innerText(),/ft/)
     await el('Summary').click()
   }
   const audio=await page.evaluate(()=>window.record)
   const cues=expected==='cup'?['links-impact-putt','links-ball-in-cup','Hole in one','links-birdie']:expected==='mute'?[]:['links-impact-'+expected]
   assert.deepEqual(audio.map(a=>a.name),cues)
   if(audio.length)assert.ok(Math.abs(audio[0].frame*shot.ms/100-shot.contactMs)<.1)
   console.log('PASS',spot,expected,cues)
   if(expected==='cup'){
     await click('Replay my hole')
     await el('Skip').waitFor()
     await page.waitForTimeout(1500)
     assert.deepEqual(await page.evaluate(()=>window.record),audio)
   }else await el('Back').click()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
