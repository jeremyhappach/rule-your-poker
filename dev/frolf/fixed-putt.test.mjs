import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {simulate,isPutt} from '../../src/lib/frolf/flight.mjs'
import {passMs,resolveThrow,centerMs} from '../../src/lib/frolf/throws.mjs'
import {bearing,windOptions} from '../../src/lib/frolf/course.mjs'
import {bradley,timberCourse,discField,freezeDisc,throwDisc} from '../../server/frolf/competition.mjs'
import {reference,resolveHole} from '../../server/hillCountry/import.mjs'

const flat={...fieldFor(),height:()=>0,slope:()=>[0,0],rough:()=>false,trees:[]}
const club={disc:'putter',angle:0,style:'backhand'}
const lie=[0,0],calm=[0,0]
const fieldAt=feet=>withRoundRules({...flat,pin:[0,feet/3]},{putt:'fixed/2'})
const putt=(field,power,aim=90,wind=calm)=>resolveThrow(lie,wind,{...club,aim,powerMs:power*passMs},field)

test('fixed power sets travel and arc independently of the basket at every putt distance',()=>{
  for(const power of [.1,.25,.5,.75,1]){
    const initial=putt(fieldAt(42),power)
    for(const feet of [2,5,10,20,30,40,42]){
      const field=fieldAt(feet)
      const shot=putt(field,power)
      assert.ok(shot.putting&&!shot.holed)
      assert.ok(Math.abs(shot.travel*3-power*50)<.01)
      assert.deepEqual(shot.trace,initial.trace)
      assert.deepEqual(simulate(lie,calm,{...club,aim:90,power},[],field).trace,shot.trace)
    }
  }
})

test('a 42 ft putt is playable, short and long misses count, and the environment still matters',()=>{
  for(const [feet,power] of [[5,.2],[10,.34],[20,.55],[30,.73],[42,.96]]){
    const field=fieldAt(feet)
    assert.equal(putt(field,power,0).holed,true,feet+' ft')
    assert.equal(putt(field,.03,0).holed,false)
  }
  assert.equal(putt(fieldAt(20),1,0).holed,false)
  const field=fieldAt(30),straight=putt(field,1)
  assert.notDeepEqual(putt(field,1,90,[0,6]).after,straight.after)
  assert.ok(putt({...field,height:x=>x*.05},1).travel<straight.travel)
  assert.ok(putt({...field,trees:[[4,0,.4,8]]},1).events.some(e=>e.kind==='tree'))
})

test('untagged rounds retain their original range, and normal throws are unchanged',()=>{
  for(const [feet,oldTravel] of [[10,22.1],[20,36.7],[30,51.5],[42,70]]){
    const old={...flat,pin:[0,feet/3]}
    assert.equal(Number((putt(old,1).travel*3).toFixed(1)),oldTravel)
  }
  assert.equal(isPutt(lie,'putter',fieldAt(43)),false)
  for(const disc of ['putter','mid','fairway','distance']){
    const old={...flat,pin:[0,43/3]}
    const shot={...club,disc,aim:0,powerMs:passMs,releaseMs:centerMs}
    assert.deepEqual(resolveThrow(lie,calm,shot,old),resolveThrow(lie,calm,shot,fieldAt(43)))
  }
})

test('saved hole selects the same putter for server and display, without leaking to old matches',()=>{
  for(const course of [bradley,timberCourse]){
    const config={rounds:1,side:'front'}
    const saved=cfg=>resolveHole(reference(freezeDisc(course,0,0,0,cfg),0))
    const old=saved(config),next=saved({...config,putt:'fixed/2'})
    assert.equal(next.round.putt,'fixed/2')
    assert.equal(discField(old).putt,undefined)
    assert.throws(()=>saved({...config,putt:'unknown'}))
    for(const hole of [next,old]){
      const field=withRoundRules(fieldFor(course.holes[0]),hole.round)
      const p=[0,hole.pin[1]-6],aim=bearing(p,hole.pin)
      const server=throwDisc(hole,{ball:{p}},{club,aim,at:0},{powerTap:600},600)
      const preview=simulate(p,windOptions[0],{...club,aim,power:.5},undefined,field)
      assert.deepEqual(server.trace,preview.trace)
      assert.equal(server.holed,preview.holed)
    }
  }
})
