import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {beginDisc,bradley,discField,freezeDisc,throwDisc,timberCourse} from '../../server/frolf/competition.mjs'
import {apply,create} from '../../server/hillCountry/game.mjs'
import {reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {bearing,dist,feet,unit,windOptions} from '../../src/lib/frolf/course.mjs'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {centerMs,passMs,resolveThrow} from '../../src/lib/frolf/throws.mjs'
import {contactHint} from '../../src/components/frolf/projection.mjs'
import {camera} from '../../src/components/frolf/view.mjs'

const settings={rounds:18,side:'front',putt:'fixed/2',woods:'park/2'}
const old=freezeDisc(bradley,0,0,1,settings)
const h=freezeDisc(bradley,0,0,1,{...settings,loft:'angle/1'})
const field=withRoundRules(fieldFor(structuredClone(bradley.holes[1])),h.round)
const lie=[21.7402,71.1309],wind=windOptions[0],aim=bearing(lie,h.pin)
const mid={disc:'mid',style:'backhand',angle:0}
function compare(p,club,powerTap=passMs,offset=0){
  const aim=bearing(p,h.pin)+offset,c={ball:{p}}
  const preview=simulate(p,wind,{...club,aim,power:powerTap/passMs},undefined,field)
  const attempt=beginDisc(h,c,{key:randomUUID(),club,aim},0)
  const actual=throwDisc(h,c,attempt,{powerTap,accuracyTap:centerMs},centerMs)
  assert.deepEqual(actual,{penalty:0,...preview})
  return actual
}

test('Bradley 2 at 69 ft: a rising bank stops the normal shot, a soft loft reaches chains',()=>{
  assert.equal(feet(dist(lie,h.pin)),69)
  assert.equal(feet(field.height(...h.pin)-field.height(...lie)),17.1)
  const normal=compare(lie,{...mid,loft:0})
  assert.equal(feet(normal.travel),46)
  assert.equal(contactHint(normal,field),'Uphill landing at 25.3 ft')
  const previous=simulate(lie,wind,{...mid,aim,power:1},[],discField(old))
  assert.deepEqual(normal.trace,previous.trace)
  const skip=compare(lie,{...mid,disc:'fairway',loft:0})
  assert.equal(feet(skip.travel),31)
  assert.equal(contactHint(skip,field),'Uphill skip at 24.9 ft')
  const soft=compare(lie,{...mid,loft:15},576,5.5)
  assert.ok(soft.holed)
  assert.deepEqual(soft.events.map(e=>e.kind),['chains','caught'])
  assert.ok(compare(lie,{...mid,loft:0},576,5.5).remaining>10)
})

test('client and server agree at 30–70 ft across uphill, downhill and blocked lines',()=>{
  // Survey bearings from the basket, in order: clear uphill, clear downhill, trunk.
  for(const [distance,up,down,tree] of [[30,53,319,94],[42,28,317,91],[50,67,315,146],
    [60,96,313,146],[69,111,311,158],[70,113,310,158]]){
    for(const direction of [up,down,tree]){
      const p=unit(direction).map((v,i)=>h.pin[i]+v*distance/3)
      const normal=compare(p,mid)
      if(direction===tree){
        assert.match(contactHint(normal,field),/^Tree at /)
        assert.ok(dist(p,normal.events[0].p)<distance/3)
      }else{
        assert.equal(normal.events[0].kind,'slide')
        assert.equal(field.height(...h.pin)>field.height(...p),direction===up)
      }
      for(const style of ['forehand','backhand'])for(const angle of [-18,0,18])
        for(const loft of [-12,0,15,30])for(const power of [300,600,900,1200])
          compare(p,{...mid,style,angle,loft},power)
    }
  }
})

test('launch height is independent of bank, and the full high arc fits under the HUD',()=>{
  for(const angle of [-18,0,18]){
    const [low,normal,high]=[-12,0,30].map(loft=>compare(lie,{...mid,angle,loft}))
    assert.ok(low.trace[1][3]<normal.trace[1][3]&&normal.trace[1][3]<high.trace[1][3])
    for(const shot of [low,normal,high])assert.equal(shot.trace[0][4],angle)
    for(const [width,height,hud] of [[390,584,65],[560,162,54],[560,232,54]]){
      const view=camera(high,0,width,height,false,null,field,null,hud)
      for(const point of high.trace){
        const [,y]=view.project(point.slice(1,4))
        assert.ok(y>hud&&y<height)
      }
    }
  }
})

test('invalid, historical and putt loft are rejected, including in practice',()=>{
  const begin=(hole,p,club)=>beginDisc(hole,{ball:{p}},{key:randomUUID(),club,aim},0)
  for(const loft of [NaN,Infinity,-12.01,30.01,null,'12',{}]){
    assert.throws(()=>begin(h,lie,{...mid,loft}))
    assert.throws(()=>resolveThrow(lie,wind,{...mid,aim,loft,powerMs:600,releaseMs:centerMs},field))
  }
  assert.throws(()=>begin(old,lie,{...mid,loft:0}))
  assert.throws(()=>begin(h,lie,{...mid,extra:1}))
  assert.throws(()=>freezeDisc(bradley,0,0,0,{...settings,loft:'unknown'}))
  const practice=resolveHole(reference(freezeDisc(timberCourse,0,0,0,{rounds:1,side:'front',loft:'angle/1'}),0))
  assert.equal(discField(practice).loft,'angle/1')
  const putter={...mid,disc:'putter',loft:10}
  assert.throws(()=>begin(h,[0,50],putter))
  assert.throws(()=>resolveThrow([0,50],wind,{...putter,aim,powerMs:600},field))
  assert.equal(begin(h,[0,49],putter).club.loft,10)
  assert.equal(discField(old).loft,undefined)
})

test('begin freezes loft, retries dedupe and off-center releases use actual timing',()=>{
  const user=randomUUID(),id=randomUUID(),s=create(id,user,'arcade',bradley,0,0,0,1,h.round)
  const start={op:'begin',id,hole:2,key:randomUUID(),seq:0,aim:0,club:{...mid,loft:12.5}}
  assert.ok(apply(s,user,start,0))
  assert.equal(apply(s,user,start,10),false)
  assert.throws(()=>apply(s,user,{...start,club:mid},10))
  const finish={op:'finish',id,hole:2,key:randomUUID(),attempt:start.key,powerTap:576,accuracyTap:centerMs-80}
  assert.throws(()=>apply(s,user,{...finish,loft:1},centerMs))
  assert.ok(apply(s,user,finish,centerMs))
  assert.equal(apply(s,user,finish,centerMs+1),false)
  const shot=s.cards[0].shots[0]
  assert.equal(s.cards[0].shots.length,1)
  assert.equal(shot.loft,12.5)
  assert.notEqual(shot.error,0)
  assert.deepEqual(shot.trace,simulate([0,0],wind,{...start.club,aim:0,power:.48,error:shot.error},undefined,field).trace)
})

test('a boundary stop and OB relief are distinct from ground contact',()=>{
  const envelope={...field,bounds:[[-3,-3],[3,-3],[3,3],[-3,3]],trees:[],hazard:null}
  const edge=simulate([0,0],wind,{...mid,aim:0,power:1,loft:10},undefined,envelope)
  assert.match(contactHint(edge,envelope),/^Boundary at /)
  const road={...field,height:()=>0,slope:()=>[0,0],trees:[],hazard:p=>p[1]>4?'road':null}
  const out=simulate([0,0],wind,{...mid,aim:0,power:.3,loft:10},undefined,road)
  assert.equal(contactHint(out,road),'Road OB +1')
  assert.ok(out.travel>dist(out.before,out.after))
})
