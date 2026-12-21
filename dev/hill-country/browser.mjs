// Two real isolated browser profiles, actual 3-tap timing, no platform logins.
import {chromium} from '@playwright/test'
import {randomBytes,randomUUID} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {database} from './database.mjs'
import {clubs,putter} from '../../src/lib/hillCountry/rules.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
const gate=randomBytes(24).toString('hex'),base='http://127.0.0.1:4199'
const testDB='ptown-hill-country-proof'
const proc=spawn(process.execPath,['dev/hill-country/serve.mjs'],{
  env:{...process.env,GOLF_DATABASE:testDB,GOLF_BIND:'127.0.0.1',GOLF_PORT:'4199',GOLF_DOOR:gate},
  stdio:['ignore','pipe','inherit'],windowsHide:true
})
let browser
const errors=[]
const click=(p,name)=>p.getByRole('button',{name}).first().click()
const text=p=>p.locator('body').innerText()
async function profile(){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>errors.push(e.message))
  return p
}
async function enter(p,path='/'){
  await p.goto(base+path+'#gate='+gate)
  await p.waitForSelector(path==='/'?'.row':'#hvTap')
}
async function swing(p){
  const k=Number(await p.locator('#hvClub').inputValue())
  await p.evaluate(async({length,isPutt})=>{
    const el=s=>document.getElementById('hv'+s),k=+el('Club').value
    const distance=parseFloat(el('Distance').textContent),mul=parseInt(el('Mul').textContent.split('–').at(-1))/100
    const frac=k===0?.94:isPutt?Math.min(.975,(distance+1.3)/length):Math.min(.97,distance*.956/length/mul)
    const btn=el('Tap'),start=performance.now()
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,Math.max(0,ms+start-performance.now())))
    btn.click();await wait(1200*frac);btn.click()
    if(!isPutt){await wait(2256);btn.click()}
  },{length:clubs[k][1],isPutt:putter(k)})
}
async function finish(p){
  for(let count=0;count<=8;count++){
    await p.waitForFunction(()=>!document.querySelector('#hvGame').hidden&&!document.querySelector('#hvTap').disabled||
      ['Final scorecard','Hole submitted','Hole complete'].includes(document.getElementById('hvTitle').textContent),null,{timeout:52000})
    if(!await p.locator('#hvGame').isVisible())return
    if(count===1){
      const lie=await p.locator('#hvMul').textContent()
      await p.reload({waitUntil:'domcontentloaded'})
      await p.waitForSelector('#hvTap:not(:disabled)')
      assert.equal(await p.locator('#hvMul').textContent(),lie)
    }
    await swing(p)
  }
  throw Error('Unbounded hole')
}
async function run(mode){
  const p=await profile(),players=[p]
  await enter(p)
  await click(p,new RegExp(mode==='Arcade'?'Tee Off':mode))
  if(mode!=='Arcade'){
    const q=await profile();players.push(q)
    const link=await p.locator('#panel input').inputValue()
    await q.goto(link);await click(q,/Accept invitation/)
  }
  await Promise.all(players.map(finish))
  if(mode==='Async'){
    const q=players[1]
    for(const player of players)await player.waitForSelector('text=Open result')
    await click(p,/Open result/);await click(p,/2/);await p.waitForTimeout(420)
    await click(p,/Pause/);await p.reload();await click(p,/Skip/)
    await p.waitForSelector('text=Final scorecard')
    assert.match(await text(q),/Result sealed/)
    await click(q,/Open result/);await click(q,/2/)
    await q.waitForSelector('text=Final scorecard',{timeout:25000})
  }
  for(const player of players){
    assert.match(await text(player),/Final scorecard/)
    if(mode==='Arcade')assert.doesNotMatch(await text(player),/Opponent|Stake/)
    await player.close()
  }
  console.log(mode,'complete')
}
async function verifyAPI(){
  const rpc=async(cred,body,path='/rpc')=>{
    const r=await fetch(base+path,{method:'POST',headers:{Origin:base,'content-type':'application/json',Authorization:cred},body:JSON.stringify(body)})
    const {now,...v}=await r.json()
    return v
  }
  const user=async()=> (await rpc('',{op:'enter',gate},'/enter')).secret
  const [a,b,outsider]=await Promise.all([user(),user(),user()])
  const id=randomUUID()
  const invitation=await rpc(a,{op:'create',id,mode:'async',course:hill.hash,tee:0})
  assert.ok(invitation.invite,'Expected the current frozen course package')
  const ready=await rpc(b,{op:'accept',key:randomUUID(),id,join:invitation.invite})
  assert.equal(ready.h?.hash,hill.hash)
  const read=(u)=>rpc(u,{op:'read',id})
  const owner=await read(a)
  assert.deepEqual(owner.h,ready.h)
  assert.ok((await read(outsider)).error)
  assert.ok((await rpc(a,{op:'read',id,stake:1})).error)
  assert.ok((await rpc(a,{op:'publish',id})).error)
  assert.ok((await rpc(a,{op:'open',id,key:randomUUID()})).error)
  const cmd={id,op:'begin',key:randomUUID(),seq:0,club:0,aim:0}
  const runs=await Promise.all([rpc(a,cmd),rpc(a,cmd),rpc(a,{...cmd,key:randomUUID()})])
  // Either distinct key may acquire the attempt. Both copies of the same
  // request must agree, and exactly one distinct command can win.
  assert.deepEqual(runs[0],runs[1])
  assert.notEqual(Boolean(runs[0].error),Boolean(runs[2].error))
  assert.deepEqual(await read(b),ready)
  const after=await read(a)
  const finish={id,op:'finish',key:randomUUID(),attempt:after.me.attempt.key,accuracyTap:2256,powerTap:1080}
  await new Promise(resolve=>setTimeout(resolve,1950))
  const [one,two]=await Promise.all([rpc(a,finish),rpc(a,finish)])
  assert.equal(one.me.shots.length,1);assert.deepEqual(one,two)
  assert.deepEqual(await read(b),ready)
  assert.ok((await rpc(a,{...finish,key:randomUUID()})).error)
  assert.deepEqual((await read(a)).me,one.me)
  const db=database(testDB)
  try{
    const v=await db.read(id)
    const results=await Promise.all([db.save(v.s,v.rev),db.save(v.s,v.rev)])
    assert.equal(results.filter(Boolean).length,1)
    const pkg=structuredClone(hill);delete pkg.hash
    pkg.id='qa-'+randomBytes(4).toString('hex')
    await assert.rejects(()=>db.publish(pkg))
    assert.equal(await db.publish(pkg,randomUUID()),true)
    assert.equal(await db.publish(pkg,randomUUID()),false)
    assert.deepEqual((await read(a)).h,owner.h)
  }finally{db.stop()}
  console.log('Access controls, frozen conditions, identical redacted response, concurrent writes, private import passed')
}
async function missReturn(){
  const p=await profile(),q=await profile()
  await enter(p)
  await click(p,/Async/)
  await q.goto(await p.locator('#panel input').inputValue())
  await click(q,/Accept invitation/)
  await p.locator('#hvTap').tap()
  await p.waitForFunction(()=>document.getElementById('hvStroke').textContent==='Stroke 2'&&!document.getElementById('hvTap').disabled)
  assert.equal(await q.locator('#hvStroke').textContent(),'Stroke 1')
  assert.equal(await p.locator('#hvMul').textContent(),'100%')
  // Reload the other card after the server has accepted its swing.
  const started=q.waitForResponse(r=>r.url().endsWith('/rpc')&&r.request().postDataJSON()?.op==='begin'&&r.ok())
  await q.locator('#hvTap').tap()
  await started
  await q.reload({waitUntil:'domcontentloaded'})
  await q.locator('#hvTap').filter({hasText:'Swing in progress'}).waitFor()
  assert.equal(await q.locator('#hvMul').isVisible(),false)
  await q.locator('#hvTap:not(:disabled)').waitFor()
  assert.equal(await q.locator('#hvMul').isVisible(),true)
  assert.equal(await q.locator('#hvMul').textContent(),'100%')
  assert.equal(await q.locator('#hvStroke').textContent(),'Stroke 2')
  await p.close();await q.close()
  console.log('Missed return keeps the rest private and reload hides the lie percentage until the next shot')
}
try {
  await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Start the qualification database')})])
  browser=await chromium.launch({channel:'msedge',headless:true})
  const p=await profile()
  await enter(p,'/arcade/hill-country')
  for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[844,390],[1120,680]]){
    await p.setViewportSize({width,height})
    const box=await p.locator('#hvTap').boundingBox()
    assert.ok(box.y+box.height<=height+1&&box.height>=44)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth))
    assert.doesNotMatch(await text(p),/hook|slice|early|late|carry|\d+ ms|\d+ pt/i)
  }
  await p.close()
  await Promise.all([verifyAPI(),missReturn(),run('Arcade'),run('Async'),run('Live')])
  assert.deepEqual(errors,[])
}finally{await browser?.close();proc.kill()}
