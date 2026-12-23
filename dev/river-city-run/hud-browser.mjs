// The real Arcade page and iframe, with in-memory authority snapshots.
import {chromium} from '@playwright/test'
import {createServer} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {createRun,projectRun,recoverRun} from '../../src/lib/riverCityRun/authority.mjs'

const server=await createServer({
  configFile:false,envDir:'dev/river-city-run',plugins:[react()],
  resolve:{alias:[
    {find:'@/integrations/supabase/client',replacement:resolve('dev/arcade-lobby/mockSupabase.ts')},
    {find:'@',replacement:resolve('src')}
  ]},
  server:{host:'127.0.0.1',hmr:false,watch:null}
})
const browser=await chromium.launch({channel:'msedge'})
try{
  await server.listen()
  const page=await browser.newPage({hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  let view
  const origin=server.resolvedUrls.local[0]
  await page.route('**/*',route=>{
    const url=route.request().url()
    if(url===origin+'__river')return route.fulfill({json:view})
    return url.startsWith(origin)?route.continue():route.abort()
  })
  for(const course of ['the-boat','war-drive']){
    const start=Date.now(),run=createRun(randomUUID(),randomUUID(),start,course)
    view=projectRun(run,start)
    await page.goto(origin+'dev/river-city-run/index.html?run='+run.id)
    const frame=page.frameLocator('iframe')
    await frame.locator('#start').waitFor({state:'hidden'})
    for(const [width,height] of [[390,844],[844,390]]){
      await page.setViewportSize({width,height})
      await frame.locator('.brand').waitFor()
      assert.equal(await frame.locator('#time,.run-label').count(),0)
      assert.doesNotMatch(await frame.locator('.hud').innerText(),/fixed|\d+:\d\d/i)
      await page.screenshot({path:'test-results/'+course+'-run-'+width+'.png'})
    }
    view=projectRun(recoverRun(run,start+180000),start+180000,1)
    assert.equal(view.road.resultKind,'crash')
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await frame.locator('#official').waitFor()
    for(const [width,height] of [[844,390],[390,844]]){
      await page.setViewportSize({width,height})
      const title=frame.locator('#officialTitle')
      assert.equal(await title.innerText(),'GAME OVER')
      assert.doesNotMatch(await frame.locator('body').innerText(),/shift over|end of this shift|crashed|run ended|all played out/i)
      const box=await title.boundingBox()
      assert.ok(box.y>=0&&box.y+box.height<height)
      await page.screenshot({path:'test-results/'+course+'-over-'+width+'.png'})
    }
    console.log('PASS',course,'run HUD and crash screen, portrait and landscape')
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await server.close()
}
