// Local mobile route, real Bradley renderer and saved throw. The two
// participants, saved lie, network, clock and review receipts are fixtures.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createServer} from 'vite'
import react from '@vitejs/plugin-react-swc'
import {chromium} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {linksStep,compactBoard} from '../../server/hillCountry/async.mjs'
import {discConfig,LOWER_910} from '../../src/lib/frolf/identity.mjs'
import {starterBag} from '../../src/lib/frolf/discs.mjs'
import {discField} from '../../server/frolf/competition.mjs'
import {timingFor} from '../../src/lib/frolf/throws.mjs'

const config={...discConfig(3,'back'),woods:LOWER_910,discFlight:'bag/7',difficulty:'medium',putt:'fixed/2',loft:'angle/1'}
const me=randomUUID(),id=randomUUID()
const step=(board,intent)=>linksStep(board,config,id,me,intent,5000,86400000,1)
const before=step(null,{type:'start'})
const field=discField(before.h)
const club={disc:'putter',angle:0,style:'backhand',loft:0,shotMode:'putt',bag:starterBag}
const {passMs}=timingFor(field,club.disc)
Object.assign(before.card,{ball:{p:[field.pin[0],field.pin[1]-4]},bag:starterBag,score:2,shots:[{seq:1,score:1},{seq:2,score:2}]})
const stroke=powerTap=>step(structuredClone(before),{type:'stroke',hole:10,key:randomUUID(),seq:2,aim:0,club,powerTap})

const match=randomUUID(),peer=randomUUID(),event=randomUUID(),token=randomUUID()
const game='hill-country',flowVersion='delayed/sealed/1'
const made=Array.from({length:Math.floor(passMs/10)},(_,i)=>(i+1)*10).find(t=>stroke(t).card.done)
assert.ok(made)
const mine=compactBoard(stroke(made),0)
const h=mine.h,shots=[mine.card.shots.at(-1)]
const expiresAt=new Date(Date.now()+86400000).toISOString()
let paired=true,finished=false,seen=false,offset=0
const calls=[],errors=[]
const state=()=>({id,matchId:match,game,actor:me,config,segment:finished?2:1,round:finished&&paired?2:1,
 revision:finished?2:1,terminal:false,serverAt:Date.now(),expiresAt,hasHoleReview:finished&&paired&&!seen,
 board:finished?null:{h,card:before.card},ownResults:finished?[{board:mine,round:1,score:3}]:[]})
const home=()=>({id:match,policyVersion:flowVersion,status:'active',revision:state().revision,realMoney:true,
 players:[{id:me,name:'Jeremy'},{id:peer,name:'Mike'}],
 organizer:me,opponent:peer,serverAt:Date.now(),acceptedAt:new Date().toISOString(),net:0,completed:0,exposure:13,unsettled:13,
 lineup:[{...state(),flowVersion,ordinal:1,stake:13,viewed:true,playable:paired||!finished,reviewCount:Number(finished&&paired&&!seen),
  completedRounds:{[me]:Number(finished),[peer]:Number(paired)},pendingResults:{[peer]:Number(paired&&!seen)},
  holeResults:[...finished?[{actor:me,hole:1,score:3}]:[],...seen?[{actor:peer,hole:1,score:3}]:[]]}]})
const server=await createServer({configFile:false,envFile:false,cacheDir:'qualification.local/frolf-review/vite',
 optimizeDeps:{entries:['dev/async-words/route.tsx']},plugins:[react(),{name:'frolf-hole-review',configureServer(s){
  s.middlewares.use((req,res,next)=>{if(req.url.startsWith('/delayed'))req.url='/dev/async-words/route.html';next()})
 }}],resolve:{alias:[{find:'@/integrations/supabase/client',replacement:resolve('dev/async-words/route-client.ts')},{find:'@',replacement:resolve('src')}]},
 define:{__DEV__:true,__RUN21_APP_TEST_LANE__:false},server:{host:'127.0.0.1',port:15460,strictPort:true,hmr:false}})
await server.listen()
const browser=await chromium.launch({channel:'msedge',headless:true})
const root=server.resolvedUrls.local[0],base=root+'delayed/'+match
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
try{
 page.setDefaultTimeout(60000)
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
   if(q.intent?.type==='stroke'){
    assert.equal(q.intent.key,q.requestId)
    assert.equal(q.intent.hole,10)
    assert.equal(q.intent.seq,2)
    mine.card.lastAttempt=q.requestId
    finished=true
    if(paired)return route.fulfill({status:504,json:{error:'delayed:request_timeout'}})
   }
   return route.fulfill({json:state()})
  }
  if(path.endsWith('/read'))return send(q.single?null:[])
  if(q.name==='get_account_access')return send({enabled:true})
  if(q.name==='platform_notification_center')return send({items:[],unread:0})
  if(q.name==='delayed_home')return send(home())
  if(q.name==='delayed_reviews')return send({orderedReviews:true,terminal:false,events:finished&&paired?[{
   id:event,kind:'attempt',round:1,actor:peer,receipt:{game,rules:config},seen}]:[]})
  if(q.name?.startsWith('delayed_review_')){
   assert.equal(q.args.p_event,event)
   assert(finished&&paired)
   calls.push(q.name)
   if(q.name==='delayed_review_begin')return send({seen,elapsed:offset,board:{h,shots}})
   if(q.name==='delayed_review_checkpoint')offset=Math.max(offset,q.args.p_offset)
   if(q.name==='delayed_review_ack')seen=true
  }
  return send(null)
 })
 const tee=base+'/play/'+id+'?round=1&token='+token
 const next=page.getByText('Play hole 11',{exact:true})
 const finish=async()=>{
  await page.goto(tee)
  const action=page.locator('#action')
  await action.filter({hasText:'Start putt'}).waitFor()
  await action.tap()
  await action.filter({hasText:'Release putt'}).tap()
 }
 await finish()
 const skip=page.getByRole('button',{name:'Skip replay',exact:true})
 await skip.waitFor()
 assert(!seen)
 await skip.tap()
 await next.waitFor()
 assert.equal(await page.locator('.links-standing').innerText(),'Tied through hole 10')
 assert.equal(calls.filter(c=>c==='stroke').length,1)
 assert.equal(calls.filter(c=>c==='delayed_review_ack').length,1)
 await page.reload()
 await next.waitFor()
 assert.equal(calls.filter(c=>c==='delayed_review_begin').length,1)
 console.log('PASS recovered final putt, automatic replay, single skip, standings and reload')
 finished=false;paired=false;seen=false;offset=0;calls.length=0
 await finish()
 await page.getByText('Waiting for opponent.',{exact:false}).first().waitFor()
 assert(!calls.includes('delayed_review_begin'))
 paired=true
 await page.reload()
 await page.getByText('View hole results',{exact:true}).tap()
 await next.waitFor()
 assert.equal(calls.filter(c=>c==='delayed_review_ack').length,1)
 assert(!calls.includes('start'))
 assert.deepEqual(errors,[])
 console.log('PASS first finisher waits, opens the paired hole and watches to the next tee')
}catch(error){
 console.error(calls,await page.locator('body').innerText(),await page.locator('#result').allInnerTexts())
 throw error
}finally{await browser.close();await server.close()}
