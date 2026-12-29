import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {visit} from './positions.mjs'
const url=process.env.STICK_PREVIEW_URL||'http://127.0.0.1:15508/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
for(const version of ['shootin-stick/1','shootin-stick/2']){
 const run=visit('run',version)
 assert.deepEqual(run.map(s=>s.pass),[false,false,false,false,false,true])
 assert.equal(run[5].label,'Call missed')
 assert.equal(visit('win',version)[2].won,0)
 assert.match(visit('scratch',version)[2].label,/Scratch/)
 assert.match(visit('wrong',version)[2].label,/Missed 8 call/)
 assert.match(visit('early',version)[0].label,/Early 8/)
}
async function check(scene,width,height,action='auto',extra=''){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1})
 page.setDefaultTimeout(14000)
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',req=>{if(req.url().includes('supabase.co')||req.url().includes('/api/'))errors.push('Unexpected network call')})
 await page.addInitScript(()=>{
  const start=OscillatorNode.prototype.start
  window.tones=[]
  OscillatorNode.prototype.start=function(...args){
   window.tones.push([this.type,this.context.state])
   return start.apply(this,args)
  }
 })
 const get=name=>page.getByRole('button',{name,exact:true})
 const visible=locator=>locator.waitFor({state:'visible'})
 const saved=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('stick-preview-v1')))
 const output=page.locator('.stick-status')
 const verifyBounds=async locator=>{
  const b=await locator.boundingBox()
  assert.ok(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({scene,width,height,b}))
 }
 try{
  await page.goto(url+'?scene='+scene+extra)
  if(!extra.includes('live')&&['rival','foul','run','chess'].includes(scene)){
   assert.equal(await page.locator('.begin').innerText(),'Take Turn')
   assert.doesNotMatch(await page.locator('body').innerText(),/final|result|won|lost|checkmate/i)
  }
  await page.locator('.begin').tap()
  if(scene==='chess'){
   await visible(page.getByText(/Opponent's Move/))
   assert.doesNotMatch(await page.locator('body').innerText(),/Checkmate|Riley wins|banked/)
   await visible(page.getByText(/Checkmate · Riley wins/))
   await get('Skip').tap()
   await visible(page.getByText('Riley banked the $5 stake'))
   console.log('PASS Chess lobby, move, checkmate and stake')
   return
  }
  await visible(page.locator('.stick-frame canvas'))
  const live=extra.includes('live'),win=scene==='win'||scene==='foul'
  if(!live&&['rival','foul','run'].includes(scene)){
   const n=scene==='run'?6:3
   const shot=async i=>{
    await visible(output.filter({hasText:'Shot '+i+' · Call '}))
    assert.doesNotMatch(await page.locator('body').innerText(),/\d\s*(?:\/|of)\s*\d|Final shot|rack (won|lost)/i)
   }
   await shot(1)
   assert.equal(await page.locator('.stick-ending,.async-winner-overlay').count(),0)
   await verifyBounds(get('Skip replay'))
   await get('Pause').tap()
   await page.waitForTimeout(300)
   assert.equal((await saved()).watched,0)
   if(action==='skip')await get('Skip replay').tap()
   else{
    await get('Replay speed').tap()
    await get('Resume').tap()
    for(let i=2;i<=n;i++){
     await shot(i)
     if(i===3&&scene==='run'){
      await page.reload();await shot(3)
      assert.equal((await saved()).watched,2)
      await get('Replay speed').tap()
     }
     assert.equal((await saved()).watched,i-1)
     assert.equal(await page.locator('.stick-ending,.async-winner-overlay').count(),0)
     assert.doesNotMatch(await page.locator('body').innerText(),/YOU WIN!|YOU LOST|won the|lost the/)
    }
   }
   if(scene==='run'){
    await visible(get('Shoot'))
    assert.equal((await saved()).watched,6)
    await get('Shoot').tap()
    await get('Call shot').tap()
    await visible(get('Ball 9'))
    console.log('PASS six calls, reload, miss and playable handoff',width,height)
    return
   }
  }
  const overlay=page.locator('.stick-ending[role=dialog]')
  await visible(overlay)
  const shown=Date.now()
  assert.equal(await overlay.locator('h2').innerText(),win?'YOU WIN!':'YOU LOST')
  const detail={scratch:'You scratched while pocketing the 8-ball.',wrong:'You pocketed the 8-ball in the wrong pocket.',
   early:'You pocketed the 8-ball too early.',foul:'Your opponent scratched while pocketing the 8-ball.'}[scene]
  assert.deepEqual(await overlay.locator('.stick-reason').allTextContents(),detail?[detail]:[])
  if(detail)await verifyBounds(overlay.locator('.stick-reason'))
  assert.equal((await saved()).seen,false)
  await verifyBounds(overlay.locator('h2'))
  await verifyBounds(get('OK'))
  await page.waitForTimeout(400)
  const tones=await page.evaluate(()=>window.tones.filter(([t,s])=>s==='running').map(([t])=>t))
  if(win)assert.equal(tones.filter(t=>t==='custom').length,6,JSON.stringify(tones))
  else assert.ok(tones.filter(t=>t==='triangle').length>=2,JSON.stringify(tones))
  await page.screenshot({path:'qualification.local/stick-'+scene+'-'+action+'.png'})
  if(action!=='auto')await get('OK').tap()
  await visible(page.getByText('You '+(win?'won':'lost')+' the $5 stake',{exact:true}))
  const ms=Date.now()-shown
  if(action==='auto')assert.ok(ms>=4700&&ms<7000,'elapsed '+ms)
  if(!live){
   await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('stick-preview-v1')).seen)
   const s=await saved()
   assert.equal(s.submissions,['rival','foul'].includes(scene)?0:1)
   assert.equal(s.watched,s.shots.length)
   await get('OK').tap()
   await visible(page.locator('.async-finale'))
   await get('OK').tap()
   await visible(page.getByText('Return to Lobby'))
   assert.equal((await saved()).finale,true)
   await page.getByText('Return to Lobby').tap()
   await visible(page.getByText('Result viewed'))
   assert.equal(await page.getByText('View Final Results').count(),0)
  }
  console.log('PASS',scene,action,extra,width,height,ms+'ms',tones.length+' oscillators')
 }catch(e){
  console.log('FAIL',scene,action,extra,(await page.locator('body').innerText()).slice(0,350))
  errors.push(e.message)
 }finally{await page.close()}
}
try{
 await Promise.all([check('win',390,844,'ok','&lost=1'),check('scratch',1024,768),check('wrong',1440,900,'ok')])
 await Promise.all([check('rival',390,844),check('foul',820,1180,'ok'),check('run',1440,900,'review')])
 await Promise.all([check('rival',320,568,'skip'),check('win',844,390,'auto','&live=1'),check('scratch',390,844,'ok','&live=1')])
 await Promise.all([check('early',320,568,'ok'),check('chess',390,844),check('foul',844,390,'skip'),check('wrong',844,390,'ok','&live=1')])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
