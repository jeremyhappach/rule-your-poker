// Real routed Links components and saved trajectories. Only loopback fixtures.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {resolve} from 'node:path'
import {createServer} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {chromium} from '@playwright/test'
import {asyncHole} from './mount-hawley/strokes.mjs'
import {configuration} from '../../src/lib/hillCountry/rounds.mjs'
import {scoreName} from '../../src/components/hillCountry/impact.mjs'
import {reference} from '../../server/hillCountry/import.mjs'

const me=randomUUID(),peer=randomUUID(),match=randomUUID(),id=randomUUID(),event=randomUUID(),token=randomUUID()
const config=configuration(1,18,'front'),game='hill-country',flowVersion='delayed/sealed/1'
const mine=asyncHole(config,id,me,1,true),other=asyncHole(config,id,peer,1)
const before=structuredClone(mine.card),putt=before.shots.pop()
assert.equal(putt.before.ground,'green')
assert.equal(putt.holed,true)
Object.assign(before,{done:false,ball:putt.before,score:before.score-1,ready:0})
const h=reference(mine.h,config.tee),shots=other.card.shots.map(({at,score,...shot})=>shot)
const expiresAt=new Date(Date.now()+86400000).toISOString(),players=[{id:me,name:'Jeremy'},{id:peer,name:'Mike'}]
let finished=false,seen=false,offset=0,first,revision=1,direct=false
const ack=Promise.withResolvers(),interrupted=Promise.withResolvers()
const slowSave=Promise.withResolvers()
let lostReply=false,failRead=false
const calls=[],errors=[]
const state=()=>({id,matchId:match,game,actor:me,config,segment:finished?2:1,round:finished?2:1,
 revision,terminal:false,serverAt:Date.now(),expiresAt,hasHoleReview:finished&&!seen,
 board:finished?null:{h,card:{...before,attempt:null}},ownResults:finished?[{board:{h,card:mine.card},round:1,score:mine.card.score}]:[]})
const home=()=>({id:match,policyVersion:flowVersion,status:'active',revision:state().revision,realMoney:false,players,
 organizer:me,opponent:peer,serverAt:Date.now(),acceptedAt:new Date().toISOString(),net:0,completed:0,exposure:5,unsettled:5,
 lineup:[{...state(),flowVersion,ordinal:1,stake:5,viewed:true,playable:true,reviewCount:Number(finished&&!seen),
  completedRounds:{[me]:Number(finished),[peer]:1},pendingResults:{[peer]:Number(!seen)},
  holeResults:[...finished?[{actor:me,hole:1,score:mine.card.score}]:[],...seen?[{actor:peer,hole:1,score:other.card.score}]:[]]}]})
const server=await createServer({configFile:false,envFile:false,cacheDir:'qualification.local/links-review/vite',
 optimizeDeps:{entries:['dev/async-words/route.tsx']},plugins:[react(),{name:'links-hole-review',configureServer(s){
  s.middlewares.use((req,res,next)=>{if(req.url.startsWith('/delayed'))req.url='/dev/async-words/route.html';next()})
 }}],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/async-words/route-client.ts')},{find:'@',replacement:resolve('src')}]},
 define:{__DEV__:true,__RUN21_APP_TEST_LANE__:false},server:{host:'127.0.0.1',port:15459,strictPort:true,hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'msedge',headless:true})
const root=server.resolvedUrls.local[0],base=root+'delayed/'+match
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 page.setDefaultTimeout(25000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname
  if(!url.href.startsWith(root))return route.abort()
  if(!path.startsWith('/__delayed_route/')&&path!=='/api/delayed')return route.continue()
  if(path.endsWith('/events'))return route.fulfill({status:204})
  const q=req.postDataJSON(),send=data=>route.fulfill({json:{data,error:null}})
  if(path.endsWith('/auth'))return send({session:{user:{id:me,email:'fixture@local.test'},access_token:token,refresh_token:token,expires_at:Date.now()/1000+3600}})
  if(path==='/api/delayed'){
   calls.push(q.intent?.type??q.op)
   if(q.op==='state'&&failRead){
    failRead=false
    return route.fulfill({status:503,json:{error:'delayed:unavailable'}})
   }
   if(q.intent?.type==='stroke'){
    assert.equal(q.intent.key,q.requestId)
    assert.equal(q.intent.hole,1)
    assert.equal(q.intent.seq,before.shots.length)
    assert.equal(q.revision,revision)
    if(!first){
     first=q
     interrupted.resolve()
     return route.fulfill({status:503,json:{error:'delayed:unavailable'}})
    }
    if(!direct){
     assert.deepEqual(q,first)
     await ack.promise
    }
    if(lostReply)await slowSave.promise
    revision++
    mine.card.lastAttempt=q.requestId
    finished=true
    if(direct){
     // A successful response still inside the final putt's playback interval.
     // The normal path must show the result exactly once before peer review.
     const finalShot=mine.card.shots.at(-1)
     finalShot.at=Date.now()-50
     mine.card.ready=finalShot.at+finalShot.ms
     if(lostReply){
      failRead=true
      return route.fulfill({status:504,json:{error:'delayed:request_timeout'}})
     }
     return route.fulfill({json:state()})
    }
    // Simulate the delivery of a stale response after the actual commit.
    return route.fulfill({status:409,json:{error:'delayed:stale_action'}})
   }
   return route.fulfill({json:state()})
  }
  if(path.endsWith('/read'))return send(q.single?null:[])
  if(q.name==='get_account_access')return send({enabled:true})
  if(q.name==='platform_notification_center')return send({items:[],unread:0})
  if(q.name==='delayed_home')return send(home())
  if(q.name==='delayed_reviews')return send({orderedReviews:true,terminal:false,events:finished?[{
   id:event,kind:'attempt',round:1,actor:peer,receipt:{game,rules:config},seen}]:[]})
  if(q.name?.startsWith('delayed_review_')){
   assert.equal(q.args.p_event,event)
   calls.push(q.name)
   if(q.name==='delayed_review_begin')return send({seen,elapsed:offset,board:{h,shots}})
   if(q.name==='delayed_review_checkpoint')offset=Math.max(offset,q.args.p_offset)
   if(q.name==='delayed_review_ack')seen=true
  }
  return send(null)
 })
 const tee=base+'/play/'+id+'?round=1&token='+token
 const skip=page.locator('#hvSkip'),next=page.getByText('Play hole 2',{exact:true})
 await page.goto(tee)
 const tap=page.locator('#hvTap')
 await tap.tap()
 await tap.tap()
 await interrupted.promise
 assert.equal(await tap.isVisible(),false)
 await page.waitForFunction(()=>Object.keys(localStorage).some(key=>key.includes('stroke:')&&JSON.parse(localStorage[key]).body?.op==='stroke'))
 await page.evaluate(()=>{
  Object.defineProperty(document,'hidden',{value:true,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
  delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
  window.dispatchEvent(new Event('online'))
 })
 ack.resolve()
 await page.getByRole('button',{name:'Skip',exact:true}).waitFor()
 await skip.waitFor()
 assert.equal(seen,false)
 assert.equal(calls.filter(c=>c==='stroke').length,2)
 assert.equal(await page.getByText('Play paused').count(),0)
 await skip.tap()
 await next.waitFor()
 assert.equal(seen,true)
 const lead=other.card.score-mine.card.score
 const expected=!lead?'Tied':(lead>0?'You lead by ':'You trail by ')+Math.abs(lead)
 assert.equal(await page.locator('.links-standing').innerText(),expected+' through hole 1')
 const leaders=page.getByRole('table',{name:'Links leaderboard'})
 const checkLeaders=async()=>{
  for(const [name,card] of [['Jeremy',mine.card],['Mike',other.card]]){
   const row=leaders.locator('tbody tr').filter({hasText:name})
   const delta=card.score-mine.h.par
   assert.equal(await row.locator('b').innerText(),String(card.score))
   assert.deepEqual(await row.locator('td').allTextContents(),[delta===0?'E':(delta>0?'+':'−')+Math.abs(delta),'1'])
  }
 }
 await checkLeaders()
 assert.equal(calls.filter(c=>c==='delayed_review_ack').length,1)
 await page.reload()
 await next.waitFor()
 assert.equal(calls.filter(c=>c==='delayed_review_begin').length,1)
 console.log('PASS final putt, automatic replay, immediate Skip, scores and reload',mine.card.score,other.card.score)
 direct=true;finished=false;seen=false;offset=0;calls.length=0
 await page.goto(tee)
 await tap.waitFor()
 await page.locator('#hvScore').evaluate(el=>{
  window.scoreDisplays=0
  new MutationObserver(()=>{
   if(!el.hidden)window.scoreDisplays++
  }).observe(el,{attributes:true,attributeFilter:['hidden']})
 })
 await tap.tap()
 await tap.tap()
 // Freeze the page after the commit, long enough to miss the entire cup.
 // Resume must still show one score and start exactly one opponent review.
 await page.waitForFunction(()=>performance.getEntriesByName('links.submit-to-confirmation').length)
 const session=await page.context().newCDPSession(page)
 await session.send('Page.setWebLifecycleState',{state:'frozen'})
 await new Promise(resolve=>setTimeout(resolve,putt.ms+100))
 await session.send('Page.setWebLifecycleState',{state:'active'})
 await session.detach()
 await page.locator('#hvScore').waitFor()
 await page.evaluate(()=>window.dispatchEvent(new Event('online')))
 await skip.waitFor()
 assert.equal(await page.evaluate(()=>window.scoreDisplays),1)
 assert.deepEqual(calls,['state','stroke','delayed_review_begin'])
 await skip.tap()
 await next.waitFor()
 await checkLeaders()
 assert.equal(calls.filter(c=>c==='delayed_review_ack').length,1)
 console.log('PASS foreground resume after cup, one score, opponent replay and next tee')
 lostReply=true;finished=false;seen=false;calls.length=0
 await page.goto(tee)
 await tap.waitFor()
 await page.locator('#hvTall,#hvGreen,#hvWide').evaluateAll(images=>Promise.all(images.map(img=>img.decode())))
 await tap.tap()
 await tap.tap()
 await page.getByText('Saving shot…',{exact:true}).waitFor()
 const visible=await page.evaluate(()=>performance.getEntriesByName('links.meter-to-frame').at(-1).duration)
 assert.deepEqual(calls,['state','stroke'])
 assert(!await page.locator('#hvScore').isVisible())
 assert(!await tap.isVisible())
 await page.screenshot({path:'qualification.local/links-review/pending.png'})
 slowSave.resolve()
 await page.locator('#notice').waitFor()
 assert.equal(await page.getByText('Shot save pending').count(),0)
 assert(!await tap.isVisible())
 await page.locator('#hvScore').waitFor()
 await skip.waitFor()
 assert.deepEqual(calls,['state','stroke','state','state','delayed_review_begin'])
 assert(!await page.evaluate(()=>Object.keys(localStorage).some(key=>key.includes('stroke:'))))
 await skip.tap()
 await next.waitFor()
 console.log('PASS local flight before confirmation in',visible,'ms, recovered a lost putt without another shot')
 seen=false;offset=0;calls.length=0
 await page.goto(tee)
 await skip.waitFor()
 await page.locator('[data-rate="2"]').tap()
 await page.locator('#hvShot').filter({hasText:/^2 ·/}).waitFor()
 await page.locator('#hvPause').tap()
 await page.reload()
 await skip.waitFor()
 assert(offset>0)
 assert(!calls.includes('start'))
 await page.locator('[data-rate="2"]').tap()
 await page.locator('#hvShot').filter({hasText:/Putt/i}).waitFor()
 await next.waitFor()
 assert.equal(await page.locator('.links-hole-result strong').innerText(),scoreName(other.card.score,other.h.par))
 assert.equal(calls.filter(c=>c==='delayed_review_ack').length,1)
 await checkLeaders()
 assert.deepEqual(errors,[])
 for(const [width,height] of [[320,568],[844,390],[1280,800]]){
  await page.setViewportSize({width,height})
  assert(await next.isVisible())
  assert(await leaders.isVisible())
  assert(await leaders.evaluate(el=>el.scrollWidth<=el.clientWidth))
  assert(await page.locator('.links-async-card').evaluate(el=>el.scrollWidth<=el.clientWidth))
  await page.screenshot({path:'qualification.local/links-review/leaderboard-'+width+'.png'})
 }
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 console.log('PASS interrupted drive, restored shot, putt, watched receipt and next tee')
}finally{await browser.close();await server.close()}
