// Exercise the hosted adapter with two isolated browser contexts, no P-Town credentials.
import {chromium} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
export async function phone({action,c1,c2,a,b,db}){
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const folder='src/components/hillCountry/',src=readFileSync(folder+'index.html','utf8')
 const errors=[]
 const pages=[]
 const capture=async(p,name)=>{if(process.env.HILL_CAPTURES)await p.screenshot({path:join(process.env.HILL_CAPTURES,name+'.png')})}
 async function launch(c,user){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(7000)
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
    mountGolf(document.body,{matches:true,storage:localStorage,request:window.rpc,subscribe:f=>window.wake=f,images:{tee:'/tee.avif',green:'/green.avif',wide:'/wide.avif'}})</script>`)})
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
 const wait=(p,t)=>p.getByText(t,{exact:true}).first().waitFor()
 try{
  const [one,two]=await Promise.all([launch(c1,a),launch(c2,b)])
  for(const mode of ['Live','Async']){
   await one.getByLabel('Choose opponent').selectOption(b)
   await click(one,new RegExp('^'+mode+'.*Invite'))
   await wait(one,'Cancel invitation')
   await wake(two)
   await click(two,new RegExp('^'+mode+'.*Respond'))
   await click(two,'Accept invitation')
   await wait(two,'Map')
   await wake(one);await wait(one,'Map')
   if(mode==='Live'){
    await click(one,'Pause play');await wait(one,'Resume play');await click(one,'Resume play');await wait(one,'Map')
   }
   await capture(one,mode+'-tee')
   await one.locator('#hvPlan').click()
   assert.equal(await one.locator('#hvMap').getAttribute('aria-label'),'Bird’s-eye view')
   const controls=await one.locator('.controls').evaluate(el=>[...el.children].map(c=>c.className))
   assert.deepEqual(controls.slice(0,2),['meter','bag'])
   await one.evaluate(async()=>{
    const el=document.getElementById('hvTap'),start=performance.now()
    const until=ms=>new Promise(r=>setTimeout(r,Math.max(0,ms+start-performance.now())))
    el.click();if(document.getElementById('hvMap').getAttribute('aria-label')!=='Behind player')throw Error('camera');await until(1100);el.click();await until(2256);el.click()
   })
   await one.locator('#hvReplay:not([hidden])').waitFor()
   await wait(one,'Map')
   const summary=one.locator('#hvSummary')
   await summary.waitFor()
   assert.match(await summary.innerText(),/yd/)
   await capture(one,mode+'-rest')
   await one.locator('#hvOK').click()
   assert.equal(await summary.isVisible(),false)
   const m=(await db.query("select * from private.hill_matches where mode=$1 and state->>'phase'='play'",[mode.toLowerCase()])).rows[0]
   assert.equal(m.state.cards[0].shots.length,1)
   const t=Date.now()-(mode==='Async'?172805000:1000)
   // Move synthetic display timestamps as well, so animation time follows the accelerated deadlines.
   for(const {state} of m.recovery)for(const card of state.cards){
    for(const shot of card.shots)shot.at=Math.min(t-3000,shot.at)
    card.ready=t-500
   }
   await db.query('update private.hill_matches set due_ms=$2,recovery=$3,accepted_ms=$4,created_ms=$4::bigint-1 where id=$1',[m.id,t,JSON.stringify(m.recovery.map((e,i)=>({...e,at:t+i}))),t])
   await db.query('select private.hill_recover($1)',[m.id])
   if(mode==='Async'){
    await two.reload();await click(two,/^Async.*Review/);await wait(two,'Open result');await capture(two,'Async-sealed')
    await click(two,'Open result');await two.locator('#hvSkip').waitFor();await capture(two,'Async-replay')
    await click(two,'Skip');await wait(two,'Run Back')
    const seen=(await db.query("select state->'cards' as cards from private.hill_matches where id=$1",[m.id])).rows[0].cards
    assert.deepEqual(seen.map(x=>x.review),['sealed','viewed'])
   }else{
    await wake(one);await wait(one,'Session Ended');await capture(one,'Live-ended')
    await two.reload();await wait(two,'Live & Async · P-Town Links')
    await click(one,'Run Back');await wait(one,'Cancel invitation')
    await click(one,'Cancel invitation');await wait(one,'Live & Async · P-Town Links')
   }
   console.log('390x844',mode,'passed')
  }
  assert.deepEqual(errors,[])
 }catch(e){console.error(errors,await Promise.all(pages.map(p=>p.locator('body').innerText().then(s=>s.slice(-450)).catch(()=>''))));throw e}
 finally{await browser.close()}
}