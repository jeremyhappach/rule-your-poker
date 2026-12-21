// Exercise the hosted adapter with two isolated browser contexts, no P-Town credentials.
import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
export async function livePhone({action,c1,c2,a,b,d}){
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const folder='src/components/hillCountry/',src=readFileSync(folder+'index.html','utf8')
 const errors=[]
 const pages=[]
 const capture=async(p,name)=>{if(process.env.HILL_CAPTURES)await p.screenshot({path:join(process.env.HILL_CAPTURES,name+'.png')})}
 async function launch(c,user){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(16500)
  pages.push(p)
  p.on('pageerror',e=>errors.push(e.message))
  await p.exposeFunction('rpc',async body=>{
   try{return await action(c,user,body)}
   catch(e){errors.push(body.op+' '+e.message);throw e}
  })
  await p.route('**/*',route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:src.replace('id="hillview"','id="starting"').replace('<script type="module" src="/client.mjs"></script>',`<style>body{margin:0}#hillview .phone{height:800px;--top:0px;--left:0px;--right:0px;--bottom:0px}</style>
    <script type="module">import {mountGolf} from '/src/components/hillCountry/client.mjs'
    document.body.id='hillview'
    mountGolf(document.body,{matches:true,userId:'${user}',liveBoard:{id:'${d}',snapshot:v=>window.latest=v,presented:()=>window.presented=true},storage:localStorage,request:window.rpc,subscribe:f=>window.wake=f,images:{tee:'/tee.avif',green:'/green.avif',wide:'/wide.avif'}})</script>`)})
   if(path.startsWith('/ptown-links/'))return route.fulfill({path:'public'+path})
   if(path.endsWith('.mjs')&&/^\/src\/(components|lib)\/hillCountry\/\w+\.mjs$/.test(path))return route.fulfill({path:path.slice(1),contentType:'application/javascript'})
   if(['/tee.avif','/green.avif','/wide.avif','/play.css'].includes(path))return route.fulfill({path:folder+path.slice(1)})
   return route.abort()
  })
  await p.goto('http://hill.test/')
  return p
 }
 const click=(p,name)=>p.getByRole('button',{name}).first().click()
 const wake=p=>p.evaluate(()=>window.wake())
 const ready=p=>p.locator("#hvTap:not(:disabled)").waitFor()
 try{
  const [one,two]=await Promise.all([launch(c1,a),launch(c2,b)])

  await ready(one)
  await two.locator('#hvTap').waitFor()
  assert.equal(await two.locator('#hvTap').isDisabled(),true)
  assert.equal(await one.locator('#hvSpeed').innerText(),'6 MPH')
  assert.equal(await two.locator('#hvSpeed').innerText(),'6 MPH')
  assert.equal(await one.evaluate(()=>latest.table.stake),13)
  await capture(one,'live-tee')
  await click(one,'Bird’s-eye view')
  await one.evaluate(async()=>{
   const el=document.getElementById('hvTap'),start=performance.now()
   const until=ms=>new Promise(r=>setTimeout(r,Math.max(0,ms+start-performance.now())))
   el.click();await until(1100);el.click();await until(2256);el.click()
  })
  await one.locator('#hvReplay:not([hidden])').waitFor()
  await wake(two)
  await ready(two)
  await one.locator('#hvGame:not([hidden])').waitFor()
  assert.equal(await one.evaluate(()=>latest.me.score),1)
  assert.equal(await two.evaluate(()=>latest.other.score),1)
  const ball=await one.evaluate(()=>latest.me.ball)
  await one.reload()
  await one.locator('#hvTap').waitFor()
  assert.deepEqual(await one.evaluate(()=>latest.me.ball),ball)
  assert.equal(await one.locator('#hvTap').isDisabled(),true)
  assert.deepEqual(errors,[])
  console.log('PASS two phone contexts, dealer drive, handoff, observer and reconnect')
 }finally{await browser.close()}
}
