import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {practice} from './practice.mjs'
import assert from 'node:assert/strict'
import {strike} from '../../src/lib/hillCountry/rules.mjs'
import {randomUUID} from 'node:crypto'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const user=randomUUID(),dir='src/components/hillCountry/'
 const page=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:2})
 page.setDefaultTimeout(4500)
 page.on('pageerror',err=>errors.push(err.message))
 let slope=[0,0]
 const errors=[]
 await page.exposeFunction('rpc',cmd=>{
   const card=structuredClone(practice(user,cmd))
   card.h.terrain.green[3]=0
   card.h.slope=slope
   const ball=card.me.ball
   if(cmd.spot==='tee')return {...card,now:Date.now()}
   const rolled=strike(card.h,ball,{aim:0,powerTap:300,club:5},()=>0)
   const [x,y]=rolled.after.p.map((v,i)=>v-ball.p[i])
   assert.equal(Math.sign(x),-Math.sign(slope[0])||0)
   assert.equal(Math.sign(y-2.5),-Math.sign(slope[1])||0)
   return {...card,now:Date.now()}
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
 for(const [width,height] of [[375,667],[390,844],[430,932]]){
  await page.setViewportSize({width,height})
  await page.goto('http://links.test/')
  await page.waitForFunction(()=>document.querySelector('#hvGreen').naturalWidth)
  await page.getByRole('button',{name:'Tee Off',exact:true}).click()
  const angle=()=>page.locator('#hvCompass').evaluate(el=>el.style.transform)
  const initial=parseFloat((await angle()).slice(7))
  assert(initial>0&&initial<90)
  await page.locator('#hvR').evaluate(btn=>{for(let i=0;i<90;i++)btn.click()})
  const turned=parseFloat((await angle()).slice(7))
  assert(Math.abs(turned-(initial+315)%360)<.001,'wind dial follows a 45 degree turn')
  assert.equal(await page.locator('#hvSpeed').textContent(),'6 MPH')
  await page.locator('#hvBack').click()
  for(const [label,grade] of Object.entries({flat:[0,0],uphill:[0,2],downhill:[0,-2],left:[2,0],right:[-2,0]})){
   slope=grade
   const name='10 ft'
   await page.getByRole('button',{name,exact:true}).click()
   await page.locator('#hvTap').waitFor()
   const pixel=()=>page.locator('#hvMap').evaluate(c=>c.toDataURL())
   const header=()=>page.locator('#hvGame .hdr').innerText()
   const first=await pixel(),hud=await header()
   await page.waitForTimeout(220)
   const reading=await page.locator('#hvRead').innerText()
   assert.doesNotMatch(reading,/left|right|straight|←|→/i)
   assert.equal(reading.toLowerCase().split(' ')[0],grade[0]?'level':label)
   assert.equal(first!==await pixel(),label!=='flat','flow '+label)
   assert(await page.locator('#hvGame .hdr').evaluate(h=>h.scrollWidth<=h.clientWidth&&h.scrollHeight<=h.clientHeight))
   assert(await page.locator('#hvWind').isHidden())
   if(process.env.HILL_CAPTURES)await page.screenshot({path:process.env.HILL_CAPTURES+'/'+width+'-'+label+'.png',scale:'css'})
   console.log(width,height,label,hud.replaceAll('\n',' '))
   await page.locator('#hvBack').click()
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
