import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {practice} from './practice.mjs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const user=randomUUID(),dir='src/components/hillCountry/'
 const page=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:2})
 page.setDefaultTimeout(4500)
 page.on('pageerror',err=>errors.push(err.message))
 const errors=[]
 let shot
 await page.exposeFunction('rpc',cmd=>{
   const state=practice(user,cmd)
   shot=state.me.shots.at(-1)
   return {...state,now:Date.now()}
 })
 await page.route('**/*',route=>{
  const path=new URL(route.request().url()).pathname
  if(path==='/')return route.fulfill({contentType:'text/html',body:readFileSync(dir+'index.html','utf8')
    .replace('id="hillview"','id="starting"').replace('<script type="module" src="/client.mjs"></script>',`<style>html,body{height:100%;margin:0}#hillview{grid-template-rows:minmax(0,1fr)}</style>
    <script type="module">
    import {mountGolf} from '/src/components/hillCountry/client.mjs'
    document.body.id='hillview'
    mountGolf(document.body,{practice:true,storage:localStorage,request:window.rpc,images:{tee:'/tee.avif',green:'/green.avif',wide:'/wide.avif'}})
    </script>`)})
  if(path.endsWith('.mjs')&&path.startsWith('/src/'))return route.fulfill({path:path.slice(1),contentType:'application/javascript'})
  if(['/tee.avif','/green.avif','/wide.avif','/play.css'].includes(path))return route.fulfill({path:dir+path.slice(1)})
  return route.abort()
 })
 for(const [width,height] of [[390,844],[820,1180],[1240,810]]){
  await page.setViewportSize({width,height})
  await page.goto('http://links.test/')
  await page.getByRole('button',{name:'Pitch',exact:true}).tap()
  await page.locator('#hvPick').tap()
  const wedge=page.getByRole('button',{name:'Approach Wedge 50 yd'})
  await wedge.waitFor()
  assert.ok(await wedge.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'wedge label clipped')
  await wedge.tap()
  assert.equal(await page.locator('#hvClub').inputValue(),'18')
  await page.locator('#hvBreaks').tap()
  assert.doesNotMatch(await page.locator('#hvGreenKey').innerText(),/arrow/i)
  const frame=()=>page.locator('#hvContours').evaluate(c=>c.toDataURL())
  const first=await frame()
  await page.waitForTimeout(250)
  assert.notEqual(first===await frame(),true,'off-green flow')
  if(process.env.HILL_CAPTURES)await page.screenshot({path:process.env.HILL_CAPTURES+'/'+width+'-pitch.png',scale:'css'})
  await page.locator('#hvBreaks').tap()
  if(width===390){
   const tap=()=>page.locator('#hvTap').tap()
   await tap()
   await page.waitForTimeout(860)
   await tap()
   await page.waitForTimeout(1020)
   await tap()
   await page.waitForTimeout(500)
   assert.equal(shot?.club,18)
  }
  console.log(width,height,'Approach Wedge, Breaks, animated contour preview')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
