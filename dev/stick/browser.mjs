import {createServer} from 'vite'
import {chromium,devices} from '@playwright/test'
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import path from 'node:path'

// Real React surface, aim/power gestures, service reducer and disposable Postgres.
// Replace authentication and realtime transport only.
export async function withTables(play,run){
 const vite=await createServer({server:{host:'127.0.0.1',port:4397,open:false},logLevel:'error'})
 await vite.listen()
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  const errors=[],sent=[]
  async function page(who,mode,d,gid,client){
   const p=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
   p.setDefaultTimeout(13000)
   p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())})
   p.on('pageerror',e=>{console.log('page error',e.stack);errors.push(e.message)})
   await p.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.hostname!=='127.0.0.1')return route.abort()
    if(url.pathname==='/api/arcade'){
     const cmd=route.request().postDataJSON()
     assert.equal(cmd.mode,mode);sent.push(cmd)
     try{return await route.fulfill({json:await play(client,who,mode,d,cmd)})}
     catch(e){console.error(e);return route.fulfill({status:409,json:{error:e.message}})}
    }
    if(url.pathname!=='/stick-fixture')return route.continue()
    const html=await vite.transformIndexHtml('/stick-fixture',`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
     <body><div id="root"></div><script type="module">
window.fixture=JSON.parse(new URLSearchParams(location.search).get('data'));await import('/dev/stick/fixture.mjs')
     </script></body></html>`)
    return route.fulfill({contentType:'text/html',body:html})
   })
   await p.goto(vite.resolvedUrls.local[0]+'stick-fixture?data='+encodeURIComponent(JSON.stringify({who,mode,d,gid})))
   await p.locator('canvas').waitFor({timeout:120000})
   return p
  }
  const btn=(page,name)=>page.getByRole('button',{name,exact:true})
  const shot=async page=>{
   const box=await btn(page,'Pull down for power').boundingBox()
   assert(box)
   const x=box.x+box.width/2,y=box.y+12
   const touch=await page.context().newCDPSession(page)
   const send=(type,points)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:points})
   await send('touchStart',[{x,y}]);await send('touchMove',[{x:x-18,y:y+box.height*.38}])
   await page.locator('output').waitFor()
   await send('touchEnd',[]);await touch.detach()
  }
  await run({page,btn,shot,sent})
  assert.deepEqual(errors,[])
 }finally{await browser.close();await vite.close()}
}

export async function check({left,right,a,play,handoff,start}){
 await withTables(play,async({page,btn,shot,sent})=>{
  const p=await page(a,'practice',undefined,undefined,left)
  await btn(p,'Shoot').waitFor()
  for(const [width,height] of [[320,568],[375,667],[430,932],[844,390],[1280,800],[390,844]]){
   await p.setViewportSize({width,height})
   await p.waitForFunction(()=>document.querySelector('.stick-stage')?.offsetHeight>0)
   const rect=await p.locator('canvas').boundingBox()
   assert(rect&&rect.x>=0&&rect.y>=0&&rect.y+rect.height<=height&&rect.x+rect.width<=width,JSON.stringify(rect))
   assert(Math.abs(rect.width/rect.height-1184/2184)<.01)
  }
  await p.screenshot({path:path.join(tmpdir(),'stick-table.png')})
  await btn(p,'Shoot').tap();await btn(p,'English').tap()
  const dot=await p.locator('.stick-spin').boundingBox()
  await p.touchscreen.tap(dot.x+dot.width*.60,dot.y+dot.height*.35)
  await btn(p,'Done').tap()
  await shot(p)
  await btn(p,'Shoot').waitFor()
  const cmd=sent.find(c=>c.op==='play')
  assert.equal(cmd.input.angle,-Math.PI/2);assert(cmd.input.spin[0]>.1&&cmd.input.spin[1]<-.1)
  for(const op of ['Rerack','Place cue ball','Reset cue ball']){
   await btn(p,'Shoot').tap();await btn(p,'Practice').tap();await btn(p,op).tap()
   if(op==='Place cue ball')await p.locator('canvas').tap({position:{x:85,y:250}})
   await btn(p,'Shoot').waitFor().catch(async e=>{console.log(op,await p.locator('body').innerText());throw e})
  }
  assert.deepEqual(sent.filter(c=>c.op==='play').map(c=>c.input.action),['shot','rerack','place','reset'])
  await p.close()
  console.log('PASS practice, six sizes, spin, touch pull, locked aim, placement and rerack')
  const {second,d,gid,see}=await handoff()
  const review=await page(second,'async',d,gid,right)
  await review.getByText(/Replay 2\/3/).waitFor()
  await review.reload()
  await review.getByText(/Replay 2\/3/).waitFor()
  await review.getByText(/Replay 3\/3/).waitFor()
  await btn(review,'Shoot').tap();await btn(review,'Call shot').waitFor()
  assert.equal((await see(second)).watched,3)
  await btn(review,'Call shot').tap()
  await btn(review,'Ball 8').tap();await btn(review,'top left').tap()
  await btn(review,'Add route').tap();await btn(review,'Ball 8').tap()
  await btn(review,'left rail').tap();await btn(review,'Undo').tap()
  await btn(review,'Confirm call').tap()
  await review.screenshot({path:path.join(tmpdir(),'stick-turn.png')})
  await review.close()
  console.log('PASS mid-review reload and automatic return')
  const live=await start('live')
  const firstPage=await page(live.first,'live',live.d,undefined,left)
  await btn(firstPage,'Shoot').tap();await btn(firstPage,'English').waitFor()
  await shot(firstPage)
  await firstPage.waitForFunction(()=>!document.body.innerText.includes('Opening table')&&!document.querySelector('output'))
  await firstPage.waitForFunction(()=>/break|Scratch|table open/i.test(document.querySelector('.stick-status').innerText)&&!document.body.innerText.includes('pull back'))
  console.log('PASS live break')
 })
}
