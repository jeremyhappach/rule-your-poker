import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from '@playwright/test'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'

const database=process.env.LINKS_TEST_DB
const memory=process.argv.includes('--memory')
if(!memory)assert.match(database,/^links_table_20261221_[0-9]+$/)
const {default:pg}=memory?{}:await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const db=memory?null:new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database})
const user=randomUUID()
// Local browser fixture. The installed SQL is tested by frolf-rollback.sql.
let saved
const rpc=async(name,args)=>{
 assert.equal(name,'arcade_hill_country')
 assert.equal(args.p_actor,user)
 if(memory){
  if(args.p_action==='lobby')return {games:saved?.state.phase==='play'?[{...saved.state,name:'Bradley Park',revision:saved.revision}]:[]}
  if(args.p_action==='create'){
   const state=args.p_state
   assert.equal(state.difficulty,undefined)
   // This fixture keeps the historical nine-disc bag for the stamp checks.
   state.h.round={...state.h.round,difficulty:'medium',discFlight:'bag/1',putt:'fixed/2',loft:'angle/1'}
   saved={state,revision:0}
  }
  assert.equal(saved.state.id,args.p_run)
  if(['commit','stroke','abandon'].includes(args.p_action)){
   assert.equal(saved.revision,args.p_revision)
   assert.equal(saved.state.phase,'play')
   saved.state=args.p_action==='abandon'?{...saved.state,phase:'abandoned'}:args.p_state
   saved.revision++
  }
  return structuredClone({...saved,now:Date.now()})
 }
 return (await db.query('select public.arcade_hill_country($1,$2,$3,$4,$5,$6,$7) v',
  ['p_actor','p_action','p_run','p_version','p_revision','p_state','p_expiry'].map(k=>args[k]))).rows[0].v
}
const fixtures={
 '@/hooks/useAuthGuard':"export const useAuthGuard=()=>({isReady:true,user:{id:'fixture'}})",
 '@/lib/arcade/lobbyLayoutClient':"export const loadLobbyLayout=async()=>({revision:1,layout:{originals:[],other:[]}})",
 '@/lib/arcade/artwork':"export * from '/src/lib/arcade/artwork.ts';export const loadArtwork=async()=>[]",
 '@/lib/arcade/client':"export async function arcadeRequest(body){const r=await fetch('/fixture',{method:'POST',body:JSON.stringify(body)});if(!r.ok)throw Error('Request rejected');return r.json()}"
}
const app=await createServer({configFile:false,appType:'custom',server:{host:'127.0.0.1',port:4236,strictPort:true},
 esbuild:{jsx:'automatic'},resolve:{alias:{...Object.fromEntries(Object.keys(fixtures).map(k=>[k,'fixture:'+k])),'@':resolve('src')}},
 plugins:[{name:'frolf-test',enforce:'pre',resolveId(source){if(source.startsWith('fixture:'))return '\0'+source.slice(8)},
 load(id){if(id.startsWith('\0'))return fixtures[id.slice(1)]},
 configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   if(req.url==='/arcade'||req.url==='/arcade/frolf'||req.url.startsWith('/arcade/frolf/run/')){
    res.setHeader('Content-Type','text/html')
    return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}</style><div id="root"></div><script type="module" src="/dev/frolf/arcade-entry.jsx"></script>')
   }
   if(req.url==='/fixture'){
    let raw=''
    for await(const chunk of req)raw+=chunk
    try{
     const v=await hillArcade(rpc,user,JSON.parse(raw))
     res.setHeader('Content-Type','application/json')
     res.end(JSON.stringify(v))
    }catch(e){console.log(e.message,e.where);res.statusCode=403;res.end()}
    return
   }
   next()
  })
 }
 }]})
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 if(db){
 await db.connect()
 await db.query('begin')
 for(const name of ['20261221213037_links_mount_hawley_front','20261221223645_links_mount_hawley_rounds','20261222015502_frolf_bradley_rounds','20261222224054_frolf_arcade_abandon'])
  await db.query(readFileSync('supabase/migrations/'+name+'.sql','utf8').replaceAll('\r',''))
 await db.query('insert into auth.users(id) values($1)',[user])
 await db.query('insert into public.account_access(user_id,enabled,ever_enabled) values($1,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true',[user])
 await db.query("insert into public.profiles(id,username,is_active) values($1::uuid,'Disc '||$1::uuid::text,true) on conflict(id) do update set is_active=true",[user])
 }
 await app.listen()
 const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
 page.setDefaultTimeout(12000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,120))})
 let preference=null,offline=true
 await page.route('**/rest/v1/frolf_bags*',route=>{
  const post=route.request().method()==='POST'
  if(post&&offline)return route.fulfill({status:403,json:{message:'Fixture save failed'}})
  if(post)preference=route.request().postDataJSON()
  return route.fulfill({json:post?preference:preference?[preference]:[]})
 })
 const at=id=>page.locator('#'+id)
 const lobby='http://127.0.0.1:4236/arcade/frolf'
 const header=page.locator('.fullscreen-game-toolbar')
 const back=page.getByRole('link',{name:'Back to courses'})
 const abandon=header.getByRole('button',{name:'Abandon'})
 const touch=await page.context().newCDPSession(page)
 async function checkDock(width,height,top=0,bottom=0,side=0){
  await page.setViewportSize({width,height})
  await touch.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom,left:side,right:side}})
  await checkHeader()
  const [zoom,explore,scene]=await Promise.all(['zoom','explore','scene'].map(id=>at(id).boundingBox()))
  assert.ok(explore.height>=44&&explore.width<80&&explore.y>=zoom.y+zoom.height)
  assert.ok(Math.abs(explore.x+explore.width-zoom.x-zoom.width)<1)
  assert.ok(explore.y+explore.height<=scene.y+scene.height,'Explore clipped at '+width+' × '+height)
  assert.ok(await at('explore').evaluate(el=>{
   const r=el.getBoundingClientRect()
   return el.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el
  }))
  const [action,meter,setup]=await Promise.all(['action','meter','setup'].map(id=>at(id).boundingBox()))
  assert.ok(action.height>=44&&action.y+action.height<=height-bottom-15.5)
  assert.ok(action.x>=side&&action.x+action.width<=width-side)
  assert.ok(meter.y>=top&&meter.y+meter.height<=Math.min(setup.y,action.y))
  assert.ok(meter.x<=setup.x&&meter.x+meter.width>=action.x+action.width-.5)
  assert.ok(await at('action').evaluate(el=>{
   const r=el.getBoundingClientRect()
   return el.getRootNode().elementFromPoint(r.x+r.width/2,r.bottom-3)===el
  }))
  for(const id of ['discChoice','flightChoice','handChoice','action','meter']){
   assert.ok(await at(id).evaluate(el=>el.scrollWidth<=el.clientWidth+1),id+' overflow at '+width)
  }
 }
 async function checkHeader(){
  assert.equal(await page.locator('header').count(),1)
  assert.equal(await header.getByText('P-Town Frolf',{exact:true}).count(),1)
  assert.doesNotMatch(await header.innerText(),/Arcade/)
  assert.equal(await header.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.offsetHeight<=56),true)
  for(const control of [back,abandon,at('replays'),at('audioBtn')]){
   const box=await control.boundingBox()
   assert.ok(box&&box.height>=44&&box.width>=44&&box.x>=0&&box.x+box.width<=page.viewportSize().width)
  }
 }
 await page.goto('http://127.0.0.1:4236/arcade')
 const tile=page.getByRole('link',{name:'P-Town Frolf leaderboard'})
 await tile.waitFor()
 if(process.env.FROLF_TILE_CAPTURE)await tile.locator('..').screenshot({path:process.env.FROLF_TILE_CAPTURE})
 await tile.tap()
 await page.waitForURL(lobby)
 const created=page.waitForResponse(r=>r.url().endsWith('/fixture')&&r.request().postDataJSON().op==='create')
 const bradley=page.getByText('Bradley Park Lower',{exact:true})
 await bradley.waitFor()
 assert.equal(await abandon.count(),0)
 assert.equal(await header.getByRole('link',{name:'Back to games'}).count(),1)
 assert.doesNotMatch(await header.innerText(),/Arcade/)
 assert.ok(await page.getByRole('button',{name:/McNaughten.*Coming Soon/}).isDisabled())
 assert.equal(await page.getByText('Start on',{exact:true}).count(),0)
 assert.equal(await page.getByRole('group',{name:'Difficulty'}).count(),0)
 await page.screenshot({path:'test-results/frolf-chooser.png'})
 await bradley.tap()
 await page.getByRole('button',{name:'1',exact:true}).tap()
 assert.equal(await page.getByRole('group',{name:'Difficulty'}).count(),0)
 await page.getByLabel('Practice hole').selectOption('6')
 await page.getByRole('button',{name:'18',exact:true}).tap()
 await page.getByRole('button',{name:'Back',exact:true}).tap()
 await page.getByRole('button',{name:'Front',exact:true}).tap()
 await page.getByText('Play Bradley Park Lower').tap()
 const run=lobby+'/run/'+(await (await created).json()).id
 await page.waitForURL(run,{timeout:3500})
 if(memory){
  const tiles=page.locator('.bag-inspect')
  await tiles.first().waitFor()
  assert.equal(await at('tour').isVisible(),false)
  const molds=await tiles.locator('.disc-stamp').evaluateAll(faces=>faces.map(f=>f.dataset.mold))
  assert.equal(new Set(molds).size,9)
  for(const [width,height] of [[1280,850],[820,1180],[667,375],[320,568],[390,844]]){
   await page.setViewportSize({width,height})
   const fit=await at('sheet').evaluate(sheet=>[sheet,...sheet.querySelectorAll('.bag-inspect,.bag-detail,.bag-bottom')]
     .every(el=>el.scrollWidth<=el.clientWidth+1))
   assert.ok(fit,'Bag width at '+width)
   await page.screenshot({path:'test-results/frolf/stamp-bag-'+width+'.png'})
  }
  for(const [i,id] of molds.entries()){
   await tiles.nth(i).tap()
   assert.equal(await page.locator('.bag-head .disc-stamp').getAttribute('data-mold'),id)
   assert.equal(await page.locator('.bag-graph polyline').count(),2)
  }
  await page.getByLabel(/^Preview Roc/).tap()
  await page.getByLabel('Compare flight with').selectOption('stingray')
  await page.getByText('Side view',{exact:true}).tap()
  assert.equal(await page.locator('.bag-graph polyline').count(),4)
  await page.locator('.bag-rail').getByText('Replay').tap()
  await page.getByText('Overhead',{exact:true}).tap()
  await page.getByLabel('Compare flight with').selectOption('')
  await page.getByLabel(/^Preview Panther/).tap()
  await page.getByLabel('Add Panther').tap()
  await page.getByLabel(/^Preview Roc/).tap()
  await page.getByLabel('Add Roc').tap()
  await page.getByLabel(/^Preview Gazelle/).tap()
  await page.getByLabel('Add Gazelle').tap()
  await page.getByText('Replace Cheetah').tap()
  await page.getByText('Use bag').tap()
 }
 await at('skip').tap()
 if(memory){
  assert.equal(await page.locator('dialog.builder').isVisible(),false)
  await page.getByText(/Default not synced.*Retry save/).waitFor()
  assert.equal(await at('action').isEnabled(),true)
  offline=false
  await at('bagNotice').tap()
  await at('bagNotice').waitFor({state:'hidden'})
  assert.deepEqual(preference.discs,['xclone','gazelle','roc','putter'])
  await at('discChoice').tap()
  const choices=page.locator('.picker [data-disc]')
  assert.deepEqual(await choices.locator('.disc-stamp').evaluateAll(faces=>faces.map(f=>f.dataset.mold)),preference.discs)
  assert.equal(await choices.locator('.disc-path').count(),4)
  await page.screenshot({path:'test-results/frolf/stamp-picker.png'})
  await page.locator('[data-disc=gazelle]').tap()
  assert.equal(await at('discChoice').locator('.disc-stamp').getAttribute('data-mold'),'gazelle')
 }
 await at('action').waitFor()
 assert.match(await at('distance').innerText(),/274/)
 await checkDock(390,844,47,34)
 await page.screenshot({path:'test-results/frolf-header.png'})
 await checkDock(320,568)
 await page.screenshot({path:'test-results/frolf-header-small.png'})
 await checkDock(375,667)
 await checkDock(390,844)
 assert.ok(await abandon.isEnabled())
 await at('audioBtn').tap()
 assert.equal(await at('audioBtn').getAttribute('aria-pressed'),'false')
 await at('audioBtn').tap()
 assert.equal(await at('audioBtn').getAttribute('aria-pressed'),'true')
 await at('explore').tap()
 await at('landing').tap()
 await at('return').tap()
 await at('zoom').tap()
 await at('zoom').tap()
 await checkDock(667,375)
 await checkDock(844,390,0,21,47)
 await page.screenshot({path:'test-results/frolf-landscape.png'})
 await at('switch').tap()
 for(const id of ['action','scene','discChoice','handChoice']){
  const box=await at(id).boundingBox()
  console.log(id,box)
  assert(box&&box.y>=0&&box.y+box.height<=391&&box.height>10)
 }
 await checkDock(390,844,47,34)
 await at('switch').tap()
 await at('action').tap()
 await page.getByText('Lock power',{exact:true}).waitFor()
 assert.ok(await abandon.isDisabled())
 await page.waitForTimeout(600)
 await at('action').tap()
 await page.waitForTimeout(840)
 await at('action').tap()
 await at('next').waitFor({timeout:20000})
 await at('next').tap()
 const remaining=await at('distance').innerText()
 await page.reload()
 await at('action').waitFor()
 assert.equal(await at('skip').isVisible(),false)
 assert.equal(await at('distance').innerText(),remaining)
 await back.tap()
 await page.waitForURL(lobby)
 await page.getByText(/Resume ·/).tap()
 await page.waitForURL(run)
 await at('action').waitFor()
 assert.equal(await at('distance').innerText(),remaining)
 assert.equal(await at('count').innerText(),'2')
 await at('replays').tap()
 const confirm=accept=>page.once('dialog',async d=>{
  assert.match(d.message(),/cannot be undone/)
  if(accept)await d.accept()
  else await d.dismiss()
 })
 await page.getByRole('dialog').waitFor()
 await at('close').tap()
 confirm(false)
 await abandon.tap()
 assert.equal(await at('distance').innerText(),remaining)
 assert.ok(await abandon.isEnabled())
 await back.tap()
 const stop=page.getByRole('button',{name:'Abandon',exact:true})
 confirm(false)
 await stop.tap()
 await page.getByText(/Resume ·/).waitFor()
 confirm(true)
 await stop.tap()
 await bradley.waitFor()
 await page.reload()
 await bradley.waitFor()
 assert.equal(await page.getByText(/Resume ·/).count(),0)
 await page.goto(run)
 await page.waitForURL(lobby)
 if(memory)await page.evaluate(()=>{
   for(const k of Object.keys(localStorage))if(k.startsWith('frolf-bag:'))localStorage.removeItem(k)
 })
 await bradley.waitFor()
 await bradley.tap()
 await page.getByText('Play Bradley Park Lower').tap()
 if(memory){
  await page.getByText('Use bag').waitFor()
  assert.equal(await at('tour').isVisible(),false)
  await page.getByText(/X-Clone · Gazelle · Roc/).waitFor()
  assert.deepEqual(preference.discs,['xclone','gazelle','roc','putter'])
  await page.getByText('Use bag').tap()
 }
 await at('skip').tap()
 await checkHeader()
 confirm(true)
 await abandon.tap()
 await page.waitForURL(lobby)
 await bradley.waitFor()
 assert.equal(await page.getByText(/Resume ·/).count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS one compact header, sound, Flights, Back, portrait, landscape, throw, resume, both Abandon controls, confirmation and old link',remaining)
}finally{
 await browser.close()
 await app.close()
 if(db){await db.query('rollback');await db.end()}
}
