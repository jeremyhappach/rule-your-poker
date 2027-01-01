import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {devices} from '@playwright/test'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {bradley,freezeDisc} from '../../server/frolf/competition.mjs'
import {LOWER_910} from '../../src/lib/frolf/identity.mjs'
import {COMMITTED_FLIGHT} from '../../src/lib/frolf/discs.mjs'

// Real routes, gate, commands and game engines with per-browser storage.
// sports-proof.mjs separately replays the database transactions.
function fixture(owner){
 const runs=new Map()
 async function courses(name,p){
  assert.equal(name,'arcade_hill_country')
  assert.equal(p.p_actor,owner)
  let run=runs.get('frolf')
  if(p.p_action==='lobby')return {now:Date.now(),board:[],games:run?.state.phase==='play'?
   [{id:run.state.id,revision:run.revision,name:'Bradley Park',phase:'play',settings:run.state.h.round}]:[]}
  if(p.p_action==='create'){
   const {difficulty,...state}=p.p_state
   assert.equal(state.mode,'arcade')
   assert.deepEqual(state.users,[owner])
   state.h=freezeDisc(bradley,0,0,state.h.number-1,{...state.h.round,difficulty:difficulty??'medium',discFlight:COMMITTED_FLIGHT,putt:'fixed/2',loft:'angle/1',woods:LOWER_910})
   run={state,revision:0}
   runs.set('frolf',run)
  }
  assert.equal(p.p_run,run.state.id)
  if(['commit','stroke','abandon'].includes(p.p_action)){
   assert.equal(p.p_revision,run.revision++)
   run.state=p.p_action==='abandon'?{...run.state,phase:'abandoned'}:p.p_state
  }
  return structuredClone({...run,now:Date.now(),board:[]})
 }
 async function throws(name,p){
  assert.equal(name,'arcade_throw_step')
  assert.equal(p.p_actor,owner)
  const game=p.p_game
  let row=runs.get(game)
  if(p.p_op==='leaderboard')return {enabled:true,version:p.p_input.ruleset,rows:[],
   active:row?.status==='active'?{id:row.id,variant:row.state.variant,seq:row.revision,version:row.ruleset}:null,
   result:row?.status==='completed'&&row.id===p.p_run?{score:row.state.card.total,card:row.state.card,record:{kind:'normal'}}:null}
  if(p.p_op==='start'){
   assert.notEqual(row?.status,'active')
   row={game,user_id:owner,id:randomUUID(),revision:0,state:p.p_state,ruleset:p.p_state.ruleset,status:'active'}
   runs.set(game,row)
  }else{
   assert.equal(p.p_run,row.id)
   if(p.p_op!=='state'){
    assert.equal(p.p_revision,row.revision++)
    if(p.p_op==='abandon')row.status='abandoned'
    else if(p.p_op==='height')row.state.heightLock=p.p_input
    else{
     assert.equal(p.p_op,'throw')
     row.state=p.p_state
     if(row.state.complete)row.status='completed'
    }
   }
  }
  return structuredClone(row)
 }
 return {runs,request:body=>body.frolf?hillArcade(courses,owner,body):arcadeThrows(throws,owner,body)}
}

export async function checkSports(browser,owner,allowed,evidence,baseURL){
 const frolfOnly=process.argv.includes('--frolf')
 for(const [device,options] of Object.entries({phone:devices['iPhone 13'],ipad:devices['iPad Pro 11'],desktop:{viewport:{width:1366,height:900}}})){
  assert.ok(options)
  const page=await browser.newPage({...options,deviceScaleFactor:1,baseURL})
  page.setDefaultTimeout(20000)
  page.on('response',res=>{if(res.status()>=400)console.error(res.status(),res.url())})
  page.on('console',line=>{if(line.type()==='error')console.error(line.text())})
  const errors=[],{runs,request}=fixture(owner)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/api/account-access',route=>route.fulfill({json:{ok:true}}))
  await page.route('**/api/arcade',async route=>{
   const b=route.request().postDataJSON()
   try{
    assert.ok(allowed('/api/arcade',b),'Denied '+b.game+' '+b.op)
    assert.ok(!b.practice&&!b.multiplayer&&!b.stake&&!b.realMoney)
    await route.fulfill({json:await request(b)})
   }catch(e){errors.push(e.stack);await route.fulfill({status:403,json:{error:e.message}})}
  })
  const press=el=>options.hasTouch?el.tap():el.click()
  const button=name=>page.getByRole('button',{name,exact:true})
  const back=page.getByRole('link',{name:'Back to Kids Corner'})
  const home=async()=>{
   await press(back)
   await page.waitForURL('**/kids')
   await page.locator('.kids-games').waitFor()
   assert.equal(await page.locator('.kids-game').count(),6)
  }
  const snap=name=>page.screenshot({path:evidence+'/'+device+'-'+name+'.png'})
  const fit=async()=>{
   for(const control of [back,page.locator('#action'),page.locator('#scene')]){
    const box=await control.boundingBox()
    assert.ok(box&&box.width>0&&box.height>0&&box.x>=-1&&box.y>=-1&&box.x+box.width<=page.viewportSize().width+1&&box.y+box.height<=page.viewportSize().height+1,'Clipped '+control+' '+JSON.stringify(box))
   }
  }
  try{
   await page.goto('/kids',{timeout:90000})
   await page.locator('.kids-darts').waitFor()
   await page.locator('.kids-game img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())))
   assert.equal(await page.locator('.kids-frolf svg').count(),1)
   assert.ok(await page.locator('.kids-world').evaluate(el=>el.scrollWidth<=el.clientWidth))
   await snap('selection')
   await page.locator('.kids-darts').scrollIntoViewIfNeeded()
   await snap('sports')
   for(const game of frolfOnly?['frolf']:['bowling','darts','frolf']){
    const tile=page.locator('.kids-'+game)
    await press(tile)
    await page.waitForURL('**/kids/'+game)
    if(game==='frolf'){
     await press(page.getByText('Bradley Park Lower',{exact:true}))
     await press(page.getByText('Play Bradley Park Lower'))
     await press(page.getByText('Use bag',{exact:true}))
     await press(page.locator('#skip'))
    }else{
     if(game==='darts')await press(button('301'))
     await press(button(game==='bowling'?'Start bowling':'Play 301'))
    }
    await page.waitForURL('**/kids/'+game+'/run/*')
    const runUrl=page.url()
    const action=page.locator('#action')
    await action.waitFor()
    await fit()
    assert.equal(await page.locator('a[href^="/arcade"],a[href^="/delayed"],a[href^="/game"]').count(),0)
    await snap(game)
    if(options.hasTouch){
     const {width,height}=page.viewportSize()
     await page.setViewportSize({width:height,height:width})
     await fit()
     await snap(game+'-landscape')
     await page.setViewportSize({width,height})
    }
    if(game==='frolf'){
     for(const flag of ['stake','multiplayer','realMoney','practice']){
      assert.ok(!allowed('/api/arcade',{game:'hill-country',op:'stroke',frolf:true,[flag]:true}))
     }
     await press(action)
     await button('Lock power').waitFor()
     await page.waitForTimeout(600)
     await press(action)
     await button('Release').waitFor()
     if(device!=='ipad'){
      await page.waitForTimeout(840)
      await press(action)
     }
     await press(page.locator('#next'))
     const shots=runs.get(game).state.cards[0].shots
     assert.equal(shots.length,1)
     if(device==='ipad')assert.equal(shots[0].accuracyExpired,true)
    }else if(game==='darts'){
     await press(button('Start throw'))
     await press(button('Lock Height'))
     await button('Lock Aim and Throw').waitFor()
     await page.reload()
     await press(button('Lock Aim and Throw'))
     await button('Start throw').waitFor()
     assert.equal(runs.get(game).state.card.darts,1)
    }else{
     await press(button('Start roll'))
     await press(button('Lock power'))
     await press(button('Release ball'))
     await button('Start roll').waitFor()
     assert.equal(runs.get(game).revision,1)
    }
    await home()
    await press(tile)
    await press(page.getByRole('button',{name:/^Resume/}))
    await page.waitForURL(runUrl)
    await action.waitFor()
    if(game==='frolf')assert.equal(await page.locator('#count').innerText(),'2')
    else await button(game==='bowling'?'Start roll':'Start throw').waitFor()
    await home()
    await press(tile)
    page.once('dialog',d=>d.accept())
    await press(button('Abandon'))
    await page.getByRole('button',{name:/^Resume/}).waitFor({state:'hidden'})
    await home()
    assert.deepEqual(errors,[])
    console.log('PASS',device,game,'play, back, resume, abandon')
   }
   if(!frolfOnly&&device==='desktop'){
    // A normal account entering Kids Corner also stays in the solo shell.
    await page.evaluate(()=>window.kidFixture.toggle(false))
    await page.getByRole('link',{name:'Back to Arcade'}).waitFor()
    await press(page.locator('.kids-bowling'))
    await press(button('Start bowling'))
    await press(button('Fast Mode'))
    for(let i=0;i<21;i++){
     await press(button('Start roll'))
     await press(button('Lock power'))
     await press(button('Release ball'))
     await button('Skip').or(button('Start roll')).or(button('View results')).waitFor()
     if(await button('Skip').isVisible())await press(button('Skip'))
     if(runs.get('bowling').status==='completed')break
    }
    await press(button('View results'))
    await page.locator('.arcade-result').waitFor()
    assert.equal(new URL(page.url()).pathname,'/kids/bowling')
    assert.equal(new URL(page.url()).searchParams.get('result'),runs.get('bowling').id)
    await snap('bowling-result')
    await home()
    assert.deepEqual(errors,[])
    console.log('PASS regular account, full bowling game, results and return')
   }
  }catch(e){
   console.error(device,page.url(),errors,await page.locator('body').innerText())
   await snap('failure').catch(()=>{})
   throw e
  }finally{await page.close()}
 }
}
