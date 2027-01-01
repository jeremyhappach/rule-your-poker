import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {arm,coordinate,deliver,projection,version} from '../../src/lib/darts/meters.mjs'
import {start} from '../../src/lib/darts/rules.mjs'
import {screenAxis,scaleFor} from '../../src/components/darts/view.mjs'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {dartsMatch} from '../../server/arcade/dartsMatch.mjs'
import {meter} from '../../src/components/arcadeThrows/meter.mjs'

const rules={version,variant:'301',heightMs:832,aimMs:752,meterSpeed:125}
const id=randomUUID(),actor=randomUUID(),peer=randomUUID()

test('one round trip from fixed edges on portrait, landscape and tablet screens',()=>{
 for(const [w,h] of [[320,480],[760,320],[530,530]]){
  for(const vertical of [true,false]){
   const pass=vertical?rules.heightMs:rules.aimMs
   const scale=scaleFor(w,h)
   const size=vertical?h:w
   const pos=t=>screenAxis(coordinate(t,pass,vertical),size,scale)*scale+size/2
   const near=vertical?size:0,far=size-near
   for(const [time,expected] of [[0,near],[pass/2,size/2],[pass,far],[1.5*pass,size/2],[2*pass,near],[9*pass,near]]){
    assert.ok(Math.abs(pos(time)-expected)<.001)
   }
   assert.equal(screenAxis(170,size,scale),170)
  }
 }
})
test('non-default speed applies to both passes, ignores target side and rejects expired frames',()=>{
 for(const x of [-80,80])for(const y of [-80,80]){
  const lock={x,y,verticalMs:1248}
  const hit=(horizontalMs)=>deliver(rules,start('301'),null,lock,{...lock,horizontalMs}).shot
  for(const t of [376,1128])assert.equal(hit(t).hit.label,'Bull')
  assert.equal(hit(0).hit.label,'Miss')
  assert.throws(()=>hit(1504))
  assert.throws(()=>hit(375.5))
  const late={...lock,verticalMs:1664}
  assert.throws(()=>deliver(rules,start('301'),null,late,{...late,horizontalMs:376}))
 }
})
test('only an authorized pause shifts a saved origin',()=>{
 const s={meter:{at:1500,cutoff:10000,duration:1664,sight:{x:0,y:0}}}
 assert.equal(projection(rules,s,1600,10000).meter.elapsed,100)
 assert.equal(projection(rules,s,2100,10000).meter.elapsed,600)
 assert.equal(projection(rules,s,2200,10100).meter.elapsed,600)
})

test('delivery does not extend the sweep, recovery is scheduled once and stale callbacks are cancelled',t=>{
 let now=0,tick,wake,delay,closed=0,reads=0,painted
 const original=Object.getOwnPropertyDescriptors(globalThis)
 for(const [name,value] of Object.entries({
  requestAnimationFrame:fn=>{tick=fn;return 1},cancelAnimationFrame:()=>{tick=null},
  setTimeout:(fn,ms)=>{wake=fn;delay=ms;return 1},clearTimeout:()=>{wake=null},
 })){
  Object.defineProperty(globalThis,name,{value,configurable:true})
  t.after(()=>{if(original[name])Object.defineProperty(globalThis,name,original[name]);else delete globalThis[name]})
 }
 t.mock.method(performance,'now',()=>now)
 const gauge=meter({querySelector:()=>({})},{})
 const clock={duration:1880,closeMs:2630,elapsed:0,closed(){closed++},expire(){reads++}}
 const arm=extra=>gauge.start({},ms=>{painted=ms},{...clock,...extra})
 arm()
 now=1418;tick()
 now=1425;tick()
 assert.equal(gauge.lock(1420),1418)
 assert.equal(wake,null)
 arm()
 now+=1880
 assert.equal(gauge.lock(now),null)
 assert.equal(closed,1)
 assert.equal(delay,750)
 assert.equal(tick,null)
 assert.equal(reads,0)
 wake()
 assert.equal(reads,1)
 arm({elapsed:2100})
 assert.equal(delay,530)
 assert.equal(tick,null)
 gauge.stop()
 assert.equal(wake,null)
 painted=null
 arm({elapsed:1600,pending:true,closeMs:4500})
 assert.equal(painted,null)
 assert.equal(delay,2900)
 gauge.stop()
 assert.equal(wake,null)
})

test('Cricket 822/1418 reserves the same request as the final single 20 in every mode',async()=>{
 const cfg={...rules,variant:'Cricket',heightMs:1040,aimMs:940,meterSpeed:100}
 const lock={x:0,y:-130,verticalMs:822},input={...lock,horizontalMs:1418}
 const card={...start('Cricket'),visit:2,darts:5,thrown:2}
 const pending={input,request:randomUUID()}
 const state={id,variant:'Cricket',rules:cfg,users:[actor,peer],cards:[card,null],turn:0,
   phase:'play',card,open:[{},{}],last:[],heightLock:lock,
   meter:{at:0,duration:1880,closeMs:5000,sight:lock,pending}}
 const view=projection(cfg,state,2000)
 assert.equal(view.meter.pending,true)
 assert.equal(JSON.stringify(view).includes(pending.request),false)
 assert.throws(()=>deliver(cfg,card,null,lock,{...input,horizontalMs:1880}))
 for(const mode of ['live','async','arcade']){
  const solo=mode==='arcade',calls=[]
  const rpc=async(name,params)=>{
   calls.push(params.p_op)
   assert.equal(params.p_request,pending.request)
   assert.equal(params.p_revision,39)
   assert.deepEqual(params.p_input,input)
   const row={id,game:'darts',ruleset:version,user_id:actor,config:cfg,serverAt:2000,
     state:{...state,mode},status:'active',revision:39,side:0}
   if(params.p_op==='state')return row
   const shot=solo?params.p_state.last.at(-1):params.p_play.shot
   assert.deepEqual([shot.x,shot.y,shot.hit.label,shot.marks,shot.dart],[-3.34,-113.83,'20',1,3])
   return {...row,revision:40,state:solo?params.p_state:{...row.state,meter:null,heightLock:null},delivery:shot}
  }
  const cmd={game:'darts',id,op:'throw',seq:39,requestId:pending.request,controls:3,input}
  const result=solo?await arcadeThrows(rpc,actor,cmd):await dartsMatch(rpc,actor,{...cmd,mode,multiplayer:true})
  assert.deepEqual(calls,['state','throw'])
  assert.equal(result.delivery.hit.label,'20')
 }
})
test('no player speed overrides, forged timeouts or replacement sight',async()=>{
 const rpc=async()=>assert.fail('unexpected write')
 const requestId=randomUUID()
 for(const input of [{x:0,y:0,meterSpeed:50},{x:1,y:0,at:0},{x:0,verticalMs:0}]){
  assert.throws(()=>arm(input))
 }
 for(const extra of [{meterSpeed:50},{speed:125},{op:'miss'}]){
  const cmd={game:'darts',id,controls:3,seq:0,op:'arm',requestId,input:{x:0,y:0},...extra}
  await assert.rejects(arcadeThrows(rpc,actor,cmd),/invalid_action/)
  await assert.rejects(dartsMatch(rpc,actor,{...cmd,mode:'live'}),/invalid_action/)
 }
})
test('a worker-recovered miss is replayable by the thrower and stays hidden during an open visit',async()=>{
 const miss={timedOut:true,seq:2,key:randomUUID()}
 const state={users:[actor,peer],id,rules,mode:'live',turn:0,phase:'play',review:false,open:[miss],last:[],cards:[null,null]}
 const view=side=>dartsMatch(async()=>({state,revision:2,side}),state.users[side],{game:'darts',controls:3,op:'state',id,mode:'live'})
 assert.equal((await view(0)).delivery,miss)
 assert.equal((await view(1)).delivery,undefined)
 assert.deepEqual((await view(1)).open,[])
 Object.assign(state,{turn:1,review:true,open:[],last:[miss]})
 assert.equal((await view(0)).delivery,miss)
 assert.equal((await view(1)).delivery,undefined)
 assert.deepEqual((await view(1)).replay,[miss])
})
