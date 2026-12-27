// Called from money-races.mjs. Use actual touch input and the local service
// boundary. Only authentication, realtime delivery and audio are substituted.
import {createServer} from 'vite'
import {chromium,devices} from '@playwright/test'
import assert from 'node:assert/strict'
export async function checkHandoff({start,play,left,right,a,b}){
 const vite=await createServer({server:{host:'127.0.0.1',port:4391,strictPort:true,open:false},logLevel:'error'})
 await vite.listen()
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  for(const mode of ['async','live']){
   const {first,d}=await start(mode)
   const second=first===a?b:a
   const errors=[],wakes=new Map()
   async function page(who,c){
    const p=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
    p.setDefaultTimeout(15000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.exposeFunction('request',cmd=>play(c,who,mode,d,cmd))
    await p.route('**/money-fixture',route=>route.fulfill({contentType:'text/html',body:`
      <meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#root{display:grid;place-items:center;position:absolute;inset:0}</style><div id="root"></div>
      <script type="module">
       import {mountThrows} from '/src/components/arcadeThrows/surface.mjs'
       mountThrows(document.getElementById('root'),{game:'darts',runId:'${d}',userId:'${who}',request:window.request,fast:()=>false,
        setVersion(){},setFormat(){},exit(){},platformAudio:{request(){}},
        match:{async:${mode==='async'},subscribe(fn){window.wake=fn},snapshot(s){window.saved=s},presented(){}}})
      </script>`}))
    await p.goto('http://127.0.0.1:4391/money-fixture')
    wakes.set(who,()=>p.evaluate(()=>window.wake()))
    return p
   }
   const firstPage=await page(first,left)
   const waiting=mode==='live'?await page(second,right):null
   if(waiting)await waiting.getByText('Waiting for opponent',{exact:true}).waitFor()
   const throwOne=async p=>{
    for(const name of ['Start throw','Lock Height','Lock Aim and Throw'])await p.getByRole('button',{name,exact:true}).tap()
   }
   for(let i=0;i<3;i++){
    await throwOne(firstPage)
    await firstPage.waitForFunction(n=>window.saved.card.darts===n,i+1)
    const action=firstPage.locator('#action')
    await action.waitFor({state:'hidden'})
    assert(await action.isDisabled())
    await action.waitFor({state:'visible'})
   }
   await firstPage.getByText('Waiting for opponent',{exact:true}).waitFor()
   const next=waiting??await page(second,right)
   if(waiting)await wakes.get(second)()
   await next.getByText('Opponent’s throw',{exact:true}).waitFor()
   assert(await next.locator('#action').isDisabled())
   assert.equal(await next.getByRole('button',{name:'OK'}).count(),0)
   const ok=next.getByRole('button',{name:'OK',exact:true})
   await ok.waitFor()
   assert.equal((await next.evaluate(()=>window.saved.replay.length)),3)
   assert.equal((await next.locator('.slots span').count()),3)
   await ok.tap()
   await next.getByRole('button',{name:'Start throw'}).waitFor()
   assert(await next.evaluate(()=>!window.saved.replay&&!window.saved.last.length&&!window.saved.open.length))
   await next.reload()
   await throwOne(next)
   await next.waitForFunction(()=>window.saved.open.length===1)
   await next.reload()
   await next.getByRole('button',{name:'Start throw'}).waitFor()
   assert.equal(await next.evaluate(()=>window.saved.card.thrown),1)
   assert.deepEqual(errors,[])
   await firstPage.close();await next.close()
   console.log('PASS',mode,'three throws, locked replay, OK, cleared board and reconnect')
  }
 }finally{await browser.close();await vite.close()}
}
