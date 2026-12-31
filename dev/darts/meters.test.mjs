import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {arm,coordinate,deliver,projection,version} from '../../src/lib/darts/meters.mjs'
import {start} from '../../src/lib/darts/rules.mjs'
import {screenAxis,scaleFor} from '../../src/components/darts/view.mjs'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {dartsMatch} from '../../server/arcade/dartsMatch.mjs'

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
