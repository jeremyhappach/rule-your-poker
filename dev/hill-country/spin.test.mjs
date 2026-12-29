import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mount,peoria,coyote} from '../../server/hillCountry/import.mjs'
import {apply,create} from '../../server/hillCountry/game.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {practiceCard} from '../../server/hillCountry/practice.mjs'
import {configuration,roundCard} from '../../src/lib/hillCountry/rounds.mjs'
import {dist,flight,rest,spinFlight,canSpin} from '../../src/lib/hillCountry/rules.mjs'
import {trackShot} from '../../src/components/hillCountry/tracking.mjs'
import {finishPlan,lensFrame} from '../../src/components/hillCountry/finishView.mjs'

const settings={...configuration(1,18),flight:{version:spinFlight,seed:randomUUID()}}
const area=[[-100,-10],[-100,450],[100,450],[100,-10]]
const flat={...roundCard(mount,1,1,settings),surveyed:false,wind:[0,0],trees:[],slope:[0,0],
  terrain:{mounds:[],green:[0,0,0,0,1]},elevation:[[0,0],[500,0]],pin:[0,300],bounds:area,
  green:[],fairway:area,rough:[],water:[],sand:[]}
const tee=rest(flat,[0,0],()=>0,true)
const input={club:0,aim:0,powerTap:1200,accuracyTap:2256}
const hit=(spin,h=flat)=>flight(h,tee,{...input,spin})
const roll=e=>dist(e.land,e.end)

test('a centered strike keeps neutral carry, spin affects real flight and runout',()=>{
  const straight=hit(),right=hit([1,0]),left=hit([-1,0])
  assert.deepEqual(straight.trace,hit([0,0]).trace)
  assert.equal(roll(straight),10)
  assert(roll(hit([0,-1]))<roll(straight)&&roll(hit([0,1]))>roll(straight))
  assert(right.end[0]>right.land[0]&&right.land[0]>0)
  assert.equal(-right.end[0],left.end[0])
  const diagonal=hit([.6,-.8])
  assert(diagonal.end[0]>0&&roll(diagonal)<roll(straight))
  assert(hit([1,0],{...flat,trees:[[...right.land,1,5]]}).hitTree)
  for(const spin of [null,[],[0],[1,1],[.2,0,0],[NaN,0],[0,'1'],[0,Infinity],{}])
    assert.throws(()=>hit(spin),/Invalid spin/)
})

test('sand absorbs bounce and stops quickly, existing cards retain their exact behavior',()=>{
  const sand={...flat,sand:[area]}
  const beach=hit(undefined,sand)
  assert(roll(beach)>0&&roll(beach)<.5)
  assert(roll(beach)<roll(hit(undefined,{...flat,rough:[area]})))
  assert(roll(hit([0,1],sand))<1)
  const land=beach.trace.findIndex(([t,,,z])=>t>beach.contactMs&&!z)
  assert(beach.trace.slice(land).every(q=>!q[3]))
  for(const version of ['terrain/2','terrain/3']){
    const round={flight:{...settings.flight,version}}
    assert.equal(roll(hit(undefined,{...sand,round})),0)
    assert.throws(()=>hit([0,1],{...flat,round}),/Invalid spin/)
  }
  for(const course of [mount,peoria,coyote]){
    const h=roundCard(course,1,1,{...settings,course:course.hash})
    const old=roundCard(course,1,1,{...settings,course:course.hash,flight:{...settings.flight,version:'terrain/3'}})
    const b=rest(h,h.tee.at,()=>0,true)
    assert.deepEqual(h.wind,old.wind)
    assert.deepEqual(flight(h,b,input).land,flight(old,b,input).land)
  }
})

test('Live reservation, preview, retry, Async and Practice share spin rules',()=>{
  const user=randomUUID(),peer=randomUUID(),id=randomUUID()
  const s=create(id,user,'live',mount,1,0,0,0,settings)
  apply(s,peer,{op:'accept',key:randomUUID(),id,join:s.invite},0)
  const spin=[-.5,.5],attempt=randomUUID()
  const common={id,seq:0,hole:1,club:0,aim:0,spin}
  const cmd={...common,...input,attempt,key:randomUUID(),op:'stroke'}
  apply(s,user,{...common,key:attempt,op:'begin'},1000)
  const preview=flight(s.h,s.cards[0].ball,cmd)
  assert.throws(()=>apply(s,user,{...cmd,spin:[0,1]},3500),/Attempt changed/)
  assert(apply(s,user,cmd,3500))
  assert(!apply(s,user,cmd,6000))
  assert.throws(()=>apply(s,user,{...cmd,spin:[0,1]},6000),/Duplicate/)
  assert.deepEqual(s.cards[0].shots[0].trace,preview.trace)
  const board=linksStep(null,settings,id,user,{type:'start'},0,99999)
  const result=linksStep(board,settings,id,user,{type:'stroke',...input,spin,seq:0,hole:1,key:randomUUID()},3500,99999)
  assert.deepEqual(result.card.shots[0].trace,preview.trace)
  const practice=practiceCard(id,user,'tee',0)
  assert(canSpin(practice.h,0))
  apply(practice,user,{id,key:attempt,op:'begin',seq:0,club:0,aim:0,spin},10)
  apply(practice,user,{id,key:randomUUID(),op:'finish',attempt,powerTap:1200,accuracyTap:2256},2300)
  assert.deepEqual(practice.cards[0].shots[0].spin,spin)
})

test('landing and rollout keep one projected scale for every surface and a stable screen position',()=>{
  for(const ground of [{},{rough:[area]},{sand:[area]},{green:area}]){
    const e=hit([.6,.8],{...flat,...ground}),plan=finishPlan(e,flat)
    for(const [w,h] of [[390,640],[560,260]]){
      for(const [t] of e.trace.filter(q=>q[0]>=plan.at)){
        const lens=lensFrame(plan,trackShot(e,t),t,w,h)
        assert.equal(lens.alpha,1)
        assert(Math.abs(lens.r/lens.cup-1.68/4.25)<1e-9)
        assert(lens.u>w*.15&&lens.u<w*.85&&lens.v>h*.15&&lens.v<h*.85)
      }
    }
  }
})

test('overhead follows the cup approach, including a fast pass and a short tap-in, never spin on putts',()=>{
  const h={...flat,green:area}
  for(const [feet,club] of [[1,5],[30,6],[100,6],[100,7]]){
    const b=rest(h,[0,300-feet/3],()=>0)
    const shot={club,aim:0,powerTap:feet===1?42:1200}
    assert.throws(()=>flight(h,b,{...shot,spin:[0,1]}),/Invalid spin/)
    const e=flight(h,b,shot),plan=finishPlan(e,h)
    const lens=t=>lensFrame(plan,trackShot(e,t),t,390,630)
    assert.equal(lens(e.contactMs),undefined)
    assert(plan.near<.001)
    assert.equal(lens(plan.closest).alpha,1)
    const past=lens(e.ms)
    assert(past.u>0&&past.u<390&&past.v>0&&past.v<630&&past.r>2)
    if(feet===100){
      const early=lens(e.contactMs+525)
      if(club===6)assert.equal(early,undefined)
      else assert((early?.alpha??0)<.05)
    }
  }
})
