// The real Arcade page and iframe, with in-memory authority snapshots.
import {chromium} from '@playwright/test'
import {build,preview} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {createRun,projectRun,recoverRun,applyIntent} from '../../src/lib/riverCityRun/authority.mjs'

import {arrive} from './ducks-fixture.mjs'
import {readFileSync} from 'node:fs'
import {shuffledShoe} from '../../server/riverCityRun/shuffle.mjs'
const paths=JSON.parse(readFileSync(new URL('ducks-paths.json',import.meta.url)))
import {riverText} from './riverText.ts'
const outDir=resolve('test-results/ducks-preview')
await build({
  build:{outDir,rollupOptions:{input:resolve('dev/river-city-run/index.html')}},
  cacheDir:'test-results/ducks-cache',
  configFile:false,envDir:'dev/river-city-run',plugins:[react(),riverText()],
  resolve:{alias:[
    {find:'@/integrations/supabase/client',replacement:resolve('dev/arcade-lobby/mockSupabase.ts')},
    {find:'@',replacement:resolve('src')}
  ]},
  server:{host:'127.0.0.1',hmr:false,watch:null}
})
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1'}})
const browser=await chromium.launch({channel:'msedge'})
try{
  const page=await browser.newPage({hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('pageerror',e=>console.error(e.message))
  page.setDefaultTimeout(18000)
  const origin=server.resolvedUrls.local[0]
  let r,at=0,revision=0
  await page.route('**/*',async route=>{
    const url=route.request().url()
    if(url!==origin+'__river')return url.startsWith(origin)?route.continue():route.abort()
    const body=route.request().postDataJSON()
    if(body.op==='leaderboard')return route.fulfill({json:{courseId:body.courseId,rows:[],personalBest:null,self:null,activeRun:null,admission:true}})
    if(body.op==='start'){at=0;r=createRun(randomUUID(),randomUUID(),0,'main-ducks')}
    if(body.op==='action')r=applyIntent(r,body.intent,++at,shuffledShoe)
    return route.fulfill({json:projectRun(r,at,++revision)})
  })
  const frame=page.frameLocator('iframe')
  const shot=name=>page.screenshot({path:'test-results/ducks-'+name+'.png'})
  await page.setViewportSize({width:390,height:844})
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,250))})
  await page.goto(origin+'dev/river-city-run/index.html')
  await page.getByRole('button',{name:'Select Main Street to Duck’s'}).click()
  await page.getByRole('button',{name:'Play',exact:true}).waitFor()
  await shot('board')
  await page.getByRole('button',{name:'Play',exact:true}).click()
  await frame.locator('.brand').waitFor()
  const refresh=async()=>{
    const next=page.waitForResponse('**/__river')
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await next
    await page.waitForTimeout(150)
  }
  const original=createRun(r.id,r.owner,0,'main-ducks')
  for(const [time,name] of [[0,'start'],[2.2,'court'],[9,'commerce'],[11,'becker'],[17.2,'hotel'],[18.8,'madison'],[21.15,'hoops'],[30.5,'bison'],[42.8,'coffee'],[66,'hill'],[157.28,'one-world'],[159.2,'university'],[161.2,'bradley'],[200.65,'turn'],[203,'junction'],[220,'park'],[238,'finish'],[243.1,'arrival']]){
    at=time*1000
    r=original
    for(const a of paths.raised.filter(a=>a.at<=time))r=applyIntent(r,{type:'input',...a},a.at*1000)
    r=recoverRun(r,at)
    await refresh()
    await shot(name)
    if(name==='hotel')assert.equal(await frame.locator('#modeLabel').textContent(),'← Père Marquette · Madison →')
  }
  at=248000;r={...arrive(),id:r.id,owner:r.owner}
  await refresh()
  await frame.getByText('Play Video Poker',{exact:true}).waitFor()
  await shot('decision')
  await frame.locator('#insideButton').click()
  await frame.locator('#chip250').waitFor()
  for(const [width,height] of [[320,568],[844,390],[390,844]]){
    await page.setViewportSize({width,height})
    await shot('poker'+width)
    assert.ok(await frame.locator('#dealButton').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight+1))
  }
  await frame.locator('#chip250').click()
  await frame.locator('#dealButton').click()
  await frame.locator('#drawButton').waitFor()
  const first=frame.locator('#pokerCards button').first()
  await first.click()
  await first.locator('text=HELD').waitFor()
  const held=await first.getAttribute('aria-label')
  await shot('hold')
  await frame.locator('#drawButton').click()
  await frame.locator('#leaveButton').waitFor()
  assert.equal(await first.getAttribute('aria-label'),held)
  await shot('settled')
  await frame.locator('#leaveButton').click()
  await frame.locator('#retryButton').click()
  await page.getByRole('heading',{name:'Main Street to Duck’s'}).waitFor()
  const war=JSON.parse(readFileSync(new URL('war-paths.json',import.meta.url)))
  for(const [width,height] of [[390,844],[820,1180]]){
    const west=createRun(randomUUID(),randomUUID(),0,'war-drive')
    at=0;r=west
    await page.setViewportSize({width,height})
    await page.goto(origin+'dev/river-city-run/index.html?run='+west.id)
    await frame.locator('.brand').waitFor()
    for(const time of [69,72,74.5,76,79,82]){
      at=time*1000
      r=west
      for(const a of war.raised.filter(a=>a.at<=time))r=applyIntent(r,{type:'input',...a},a.at*1000)
      r=recoverRun(r,at)
      await refresh()
      const sky=await frame.locator('#scene').evaluate(async canvas=>{
        const ctx=canvas.getContext('2d')
        if(ctx.isContextLost())await new Promise(resolve=>canvas.addEventListener('contextrestored',resolve,{once:true}))
        const [red,,blue]=ctx.getImageData(1,1,1,1).data
        return blue>red&&blue>25
      })
      assert.ok(sky,'Expected the dusk sky at '+time+'s on '+width+'px')
      await shot('war-'+width+'-'+time)
      assert.equal(await frame.locator('#modeLabel').textContent(),time>=72&&time<=76?'Washington School →':'War Drive / Peoria')
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS Main Street, landmarks, arrival, video poker, hold, draw, leaderboard and Washington School bend')
}catch(error){console.error(error);throw error}finally{
  await browser.close()
  server.httpServer.close()
}
