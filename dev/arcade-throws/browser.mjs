import {createServer} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium,expect} from '@playwright/test'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {sectors,targets} from '../../src/lib/darts/board.mjs'

// Drive the actual Arcade controls and server engines. Database integrity and
// caller isolation are checked separately by proof.mjs against PostgreSQL.
const server=await createServer({configFile:false,plugins:[react()],
  cacheDir:'test-results/arcade-throws/vite',optimizeDeps:{entries:['dev/arcade-throws/index.html']},resolve:{alias:[
  {find:'@/integrations/supabase/client',replacement:resolve('dev/arcade-throws/client.ts')},
  {find:'@',replacement:resolve('src')},
]},server:{host:'127.0.0.1',port:5293,strictPort:true}})
await server.listen()
const browser=await chromium.launch({channel:'msedge'})
const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
const out='test-results/arcade-throws'
mkdirSync(out,{recursive:true})
const logs=[],errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const records=new Map()
const balance=process.argv.includes('--balance')
const legacy=process.argv.includes('--original')
async function rpc(name,a){
  assert.equal(name,'arcade_throw_step')
  const row=records.get(a.p_run)
  if(a.p_op==='leaderboard'){
    const active=Array.from(records.values()).find(r=>r.game===a.p_game&&r.status==='active')
    const result=row?{id:row.id,score:row.score,card:row.state.card,record:{kind:'first'}}:null
    return {version:row?.ruleset??a.p_input.ruleset,active:active&&{id:active.id,seq:active.revision,variant:active.state.variant,version:active.ruleset},result,
      rows:result?[{rank:1,self:true,name:'Player',score:result.score}]:[],enabled:true}
  }
  if(a.p_op==='state')return row
  const state=a.p_op==='height'?{...row.state,heightLock:a.p_input}:a.p_state
  const saved={id:row?.id??randomUUID(),game:a.p_game,user_id:a.p_actor,ruleset:row?.ruleset??(legacy?a.p_game+'/1':state.ruleset),
    revision:row?row.revision+1:0,status:state.complete?'completed':'active',state,score:state.card.darts??state.card.total}
  records.set(saved.id,saved)
  return saved
}
await p.route('**/api/arcade',async route=>{
  const body=route.request().postDataJSON()
  logs.push(body)
  try{await route.fulfill({json:await arcadeThrows(rpc,'local-fixture',body)})}
  catch(e){errors.push(e.message);await route.fulfill({status:409,json:{error:e.message}})}
})
p.setDefaultTimeout(25000)
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
const action=p.locator('#action')
const screen=name=>p.screenshot({path:out+'/'+name+'.png'})
try{
  await p.goto('http://127.0.0.1:5293/dev/arcade-throws/',{waitUntil:'domcontentloaded',timeout:90000})
  const tiles=p.locator('.midnight-arcade-tile')
  if(!balance){
  await expect(tiles).toHaveCount(21,{timeout:30000})
  for(const [width,height] of [[320,568],[390,844],[430,932]]){
    await p.setViewportSize({width,height})
    for(const name of ['P-Town Roll','Bullseye']){
      const link=p.getByRole('link',{name:name+' leaderboard'})
      await link.scrollIntoViewIfNeeded()
      await expect(link.locator('img')).toHaveJSProperty('complete',true)
      assert.ok(await link.locator('img').evaluate(i=>i.naturalWidth>0))
      const info=p.getByRole('button',{name:name+' rules and info'})
      assert.ok((await info.boundingBox()).width>=44)
      await info.tap()
      await expect(p.getByRole('dialog').locator('h3').first()).toBeVisible()
      await p.keyboard.press('Escape')
      await expect(p.getByRole('dialog')).toHaveCount(0)
    }
    assert.equal(logs.length,0)
    assert.ok(await tiles.evaluateAll(list=>list.every((n,i)=>list.slice(i+1).every(m=>{
      const a=n.getBoundingClientRect(),b=m.getBoundingClientRect()
      return a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top
    }))))
    await screen('lobby-'+width)
  }
  }
  await p.setViewportSize({width:390,height:844})
  for(const [game,name,launch] of [['bowling','P-Town Roll','Start bowling'],['darts','Bullseye','Play Cricket']]){
    if(balance&&game!=='bowling')continue
    await p.getByRole('link',{name:name+' leaderboard'}).tap()
    if(game==='darts')await p.getByRole('button',{name:'Cricket',exact:true}).tap()
    await expect(p.getByText('Be the first to finish a game.')).toBeVisible()
    for(const label of ['Original scores','Previous scores','Current scores']){
      await p.getByRole('link',{name:label,exact:true}).tap()
      await expect(p.locator('.throw-edition strong')).toHaveText(label)
    }
    await expect(p.getByText('Current scores',{exact:true})).toBeVisible()
    await screen(game+'-board')
    await p.getByRole('button',{name:launch}).tap()
    const start=game==='darts'?'Start throw':'Start roll'
    await expect(action).toHaveText(start)
    if(game==='darts'){
      await p.getByRole('button',{name:'Bullseye rules and info'}).tap()
      await expect(p.getByRole('dialog')).toContainText(legacy?'release in the center':'Lock Height')
      await p.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).tap()
      await expect(p.getByRole('dialog')).toHaveCount(0)
    }
    const sound=p.getByRole('button',{name:/^(Mute|Unmute) sounds$/})
    // One toggle per game also verifies that the platform preference
    // follows the player back to the lobby and into the other game.
    await expect(sound).toHaveAttribute('aria-label',game==='bowling'?'Mute sounds':'Unmute sounds')
    await sound.tap()
    await expect(sound).toHaveAttribute('aria-label',game==='bowling'?'Unmute sounds':'Mute sounds')
    await p.getByRole('button',{name:'Fast Mode'}).tap()
    for(const [width,height] of [[320,568],[375,667],[430,932],[390,844]]){
      await p.setViewportSize({width,height})
      const scene=await p.locator('#scene').boundingBox()
      assert.ok(scene.height>=178,JSON.stringify(scene))
      const box=await action.boundingBox()
      assert.ok(box.y+box.height<=height+1)
      await screen(game+'-'+width)
    }
    let number=0
    const pos=await action.boundingBox()
    const press=()=>p.touchscreen.tap(pos.x+pos.width/2,pos.y+pos.height/2)
    while(await action.textContent()===start){
      if(++number>34)throw Error('Progress did not converge')
      let x=0,y=0
      if(game==='darts'){
        const row=Array.from(records.values()).find(r=>r.game===game)
        const i=row.state.card.marks.findIndex(n=>n<3)
        const angle=sectors.indexOf(targets[i])*Math.PI/10
        const box=await p.locator('#scene').boundingBox()
        const size=Math.min(box.width,box.height)/452
        x=i===6?0:Math.sin(angle)*103
        y=i===6?0:-Math.cos(angle)*103
        await p.touchscreen.tap(box.x+box.width/2+x*size,box.y+box.height/2+y*size)
      }
      await press()
      if(game==='bowling'){
        await p.waitForTimeout(legacy?1050:831)
        await press()
        await p.waitForTimeout(legacy?705:501)
      }else if(legacy){
        await p.waitForTimeout(635)
      }else{
        await p.waitForTimeout(520+Math.abs(y)*520/196-11+(number%5)*2)
        await press()
        await expect(action).toHaveText('Lock Aim and Throw')
        await p.waitForTimeout(470+Math.abs(x)*470/196-11+(number%5)*2)
      }
      await press()
      if(game==='bowling'){
        await expect(action).toHaveText('Skip')
        await action.tap()
      }else await expect(action).toBeHidden()
      await expect(action).toHaveText(/Start|View results/)
      if(number===1){
        await p.getByRole('link',{name:'Back to leaderboard'}).tap()
        await p.getByRole('button',{name:/^Resume /}).tap()
        await expect(action).toHaveText(start)
      }
    }
    await expect(action).toHaveText('View results')
    await screen(game+'-final')
    await action.tap()
    const saved=Array.from(records.values()).find(r=>r.game===game)
    assert.equal(saved.revision,number)
    assert.equal(saved.status,'completed')
    assert.equal(saved.ruleset,game+(legacy?'/1':'/3'))
    await expect(p.getByText(legacy?'Original scores':'Current scores',{exact:true})).toBeVisible()
    await expect(p.locator('.arcade-result strong')).toHaveText(saved.score+(game==='bowling'?' points':' darts'))
    await screen(game+'-result')
    await p.getByRole('link',{name:'Arcade',exact:true}).tap()
    if(!balance)await expect(tiles).toHaveCount(21)
    console.log(name,number,'deliveries, score',saved.score)
  }
  assert.deepEqual(errors,[])
  console.log('Arcade lobby, rules, navigation, four portrait sizes, controls, resume and results passed')
}finally{
  await screen('last').catch(()=>{})
  await browser.close()
  await server.close()
}
