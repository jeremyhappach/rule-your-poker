// Local touch regression for the actual Arcade page, iframe and projected hands.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from '@playwright/test'
import {createServer} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {createRun,applyIntent,recoverRun,projectRun} from '../../src/lib/riverCityRun/authority.mjs'

function arrive(course){
  const boat=course==='the-boat'
  const paths=JSON.parse(readFileSync(new URL(boat?'approved-paths.json':'war-paths.json',import.meta.url)))
  let run=createRun(randomUUID(),randomUUID(),0,course)
  for(const input of paths[boat?'ground':'street'])
    run=applyIntent(run,{type:'input',...input},input.at*1000+100)
  return applyIntent(recoverRun(run,188000),{type:'inside'},188100)
}
function deal(bet,ranks){
  const shoe=ranks.split(' ').map((rank,i)=>({rank,suit:i%2?'♠':'♥'}))
  return recoverRun(applyIntent(bet,{type:'deal',wager:100},188200,()=>shoe),190000)
}
const bet=arrive('the-boat')
const playing=deal(bet,'10 10 7 9')
let long=deal(bet,'2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2')
for(let i=1;i<=8;i++)long=recoverRun(applyIntent(long,{type:'hit'},190000+i*500),190450+i*500)
const stood=applyIntent(long,{type:'stand'},194500)
const reveal=recoverRun(stood,200000)
const payout=recoverRun(stood,200600)
const settled=recoverRun(stood,202000)
const war=deal(arrive('war-drive'),'10 10 7 9')
assert.equal(reveal.casino.dealer.length,9)
assert.equal(payout.casino.phase,'payout')
assert.equal(settled.casino.phase,'settled')

const server=await createServer({
  configFile:false,envDir:'dev/river-city-run',plugins:[react()],
  resolve:{alias:[
    {find:'@/integrations/supabase/client',replacement:resolve('dev/arcade-lobby/mockSupabase.ts')},
    {find:'@',replacement:resolve('src')}
  ]},
  server:{host:'127.0.0.1',hmr:false,watch:null}
})

// Run inside the game document after each rotation and phase change.
async function measure(root){
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  const rect=el=>el.getBoundingClientRect()
  const box=selector=>rect(root.querySelector(selector))
  const overlap=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1
  const cards=[...root.querySelectorAll('.card')]
  const problems=[]
  let rankClearance=Infinity
  const felt=box('.felt')
  for(const card of cards){
    const b=rect(card)
    if(Math.abs(b.width*1.4-b.height)>.1||b.left<felt.left||b.right>felt.right||b.top<felt.top||b.bottom>felt.bottom)
      problems.push('card bounds')
    for(const other of root.querySelectorAll('.dealer-tray,.hand-label,#dealerTotal,.table-rule,#singleWager,.outcome,.table-controls'))
      if(other.offsetWidth&&overlap(b,rect(other)))problems.push('card over '+(other.id||other.className))
    if(card.closest('#dealerCards')&&overlap(b,box('.player-hand .cards')))problems.push('hands overlap')
    const corner=card.querySelector('.corner')
    if(corner&&card.nextElementSibling){
      const rank=document.createRange()
      rank.selectNodeContents(corner.firstChild)
      rankClearance=Math.min(rankClearance,rect(card.nextElementSibling).left-rect(rank).right)
    }
  }
  for(const button of root.querySelectorAll('button,input')){
    const b=rect(button)
    if(!b.width)continue
    const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
    if(!button.contains(hit)||b.top<0||b.bottom>innerHeight||b.left<0||b.right>innerWidth)problems.push(button.id)
    if(button.closest('#playControls')&&Math.min(b.width,b.height)<43)problems.push('small target')
  }
  if(root.scrollHeight>root.clientHeight||root.scrollWidth>root.clientWidth)problems.push('overflow')
  const face=root.querySelector('.card:not(.back)')
  return {problems,rankClearance,card:face&&rect(face).width,rank:face&&parseFloat(getComputedStyle(face).fontSize),
    suit:face&&parseFloat(getComputedStyle(face.querySelector('small')).fontSize),felt:felt.height,
    game:document.querySelector('#game').clientWidth,back:!!root.querySelector('.card.back')}
}

async function check(standalone){
  const origin=server.resolvedUrls.local[0]
  const context=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,hasTouch:true,isMobile:!standalone,
    ...(standalone?{args:['--app='+origin+'dev/river-city-run/index.html'],ignoreDefaultArgs:['about:blank']}:{})
  })
  try{
    const page=context.pages()[0],errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    let view,revision=0
    const feltHeights=new Map()
    await page.route('**/*',route=>{
      const url=route.request().url()
      if(url===origin+'__river')return route.fulfill({json:view})
      return url.startsWith(origin)?route.continue():route.abort()
    })
    const frame=page.frameLocator('iframe')
    const sizes=standalone?[[390,844],[430,932],[844,390],[568,320],[768,1024],[1024,768],[820,1180],[1180,820]]
      :[[390,710],[375,548],[667,320],[844,340],[768,918],[1024,650],[820,1070],[1180,710]]
    for(const state of [bet,playing,reveal,payout,settled,war]){
      const load=view?.id!==state.id
      view=projectRun(state,state.updatedAt,++revision)
      if(load)await page.goto(origin+'dev/river-city-run/index.html?run='+state.id)
      else await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
      assert.equal(await page.evaluate(()=>matchMedia('(display-mode: standalone)').matches),standalone)
      const felt=frame.locator('.felt[data-phase="'+state.casino.phase+'"]')
      await felt.waitFor()
      await felt.evaluate(el=>Promise.all([...el.querySelectorAll('.card')].flatMap(c=>c.getAnimations().map(a=>a.finished))))
      const results=[]
      for(const [index,[width,height]] of sizes.entries()){
        await page.setViewportSize({width,height})
        const m=await frame.locator('#casino').evaluate(measure)
        const label=[view.config.id,view.casino.phase,width,height].join(' ')
        if(state===war){
          assert.equal(m.game,Math.min(540,width),label)
          assert.ok(Math.abs(m.card-Math.max(36,Math.min(48,.13*(m.game-38),.12*(m.felt-16))))<.02,label)
          continue
        }
        assert.deepEqual(m.problems,[],label+' '+m.problems.join(', '))
        if(width>=768&&height>=650){
          if(state===bet)feltHeights.set(width,m.felt)
          else assert.equal(m.felt,feltHeights.get(width),label+' table moved')
        }
        if(m.card){
          assert.equal(m.back,state===playing,label)
          if(width===390||width===430){
            // Compare the established phone portrait sizes separately from the new fan.
            assert.equal(m.card,width===390?45.5:48,label)
            assert.equal(m.felt,460,label)
          }else assert.ok(m.rankClearance>=-.5,label+' rank clearance '+m.rankClearance)
          if(width>=768&&height>=650)assert.ok(m.card>=64&&m.rank>=24&&m.suit>=15,label)
          results.push(Math.round(m.card))
        }
        if(state===playing){
          const action=['hit','stand','double'][index%3]
          const sent=page.waitForRequest(r=>r.url()===origin+'__river'&&r.postDataJSON().op==='action')
          await frame.locator('#'+action+'Button').tap()
          assert.equal((await sent).postDataJSON().intent.type,action,label)
        }
      }
      console.log(standalone?'standalone':'browser',view.config.id,view.casino.phase,sizes.length,'layouts',results)
    }
    assert.deepEqual(errors,[])
  }finally{await context.close()}
}

try{
  await server.listen()
  await check(false)
  await check(true)
}finally{await server.close()}
