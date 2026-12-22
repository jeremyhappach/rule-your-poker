import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mount,freeze,reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {create,apply,view} from '../../server/hillCountry/game.mjs'
import {linksStep,compactBoard,hydrateBoard} from '../../server/hillCountry/async.mjs'
import {configuration,roundCard,order,roundWind,localWind} from '../../src/lib/hillCountry/rounds.mjs'
import {rest,legal,putter,contact,band,swingDuration,dist,elevation,bearing,project,strike} from '../../src/lib/hillCountry/rules.mjs'
import {target,windRead,closeApproach} from '../../src/components/hillCountry/contours.mjs'

const flight={version:'terrain/2',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}
const cfg={...configuration(1,18),flight}
const tee=h=>rest(h,h.tee.at,()=>0,true)
const center={club:0,aim:0,powerTap:1200,accuracyTap:2256}
const play=(h,b,input=center)=>strike(h,b,input,()=>0)
const near=(x,y,tol=.0001)=>assert(Math.abs(x-y)<tol,x+' vs '+y)

test('prevailing wind is geographic, including doglegs and back-nine wrap',()=>{
  for(const side of ['front','back']){
    const config={...cfg,side}
    const speeds=new Set()
    for(const [i,n] of order(config).entries()){
      const h=roundCard(mount,1,n,config),{scene}=h
      const {heading,mph}=roundWind(flight,i)
      const {angle}=windRead(h.wind,bearing(scene.route[0],scene.route[1]))
      near((angle+scene.compass)%360,heading)
      assert.equal(windRead(h.wind,0).mph,mph)
      speeds.add(mph)
      assert.deepEqual(resolveHole(reference(h,1)),h)
      assert(mph>=1&&mph<=20)
    }
    assert(speeds.size>=3)
  }
  const north=localWind(mount.holes[2].scene,10,0)
  const south=localWind(mount.holes[3].scene,10,0)
  assert(north[1]>9&&south[1]<-9)
  const other=roundWind({...flight,seed:'85cb3874-431e-43bd-b822-0afe5fe73a14'},0)
  assert.notEqual(other.heading,roundWind(flight,0).heading)
  assert.notEqual(other.mph,roundWind(flight,0).mph)
  assert.throws(()=>roundCard(mount,1,1,{...cfg,flight:{...flight,version:'future'}}))
})

test('Arcade, both Live seats and separately started Async boards retain one flight and replay',()=>{
  const [a,b,id]=Array.from({length:3},()=>randomUUID())
  const h=roundCard(mount,1,1,cfg)
  const expected=play(h,tee(h))
  for(const mode of ['arcade','live']){
    const s=create(id,a,mode,mount,1,0,0,0,cfg)
    if(mode==='live')apply(s,b,{id,key:randomUUID(),op:'accept',join:s.invite},1)
    for(const user of s.users)assert.deepEqual(view(s,user).h.wind,h.wind)
    const key=randomUUID()
    apply(s,a,{id,key,op:'begin',seq:0,hole:1,club:0,aim:0},10)
    s.h=resolveHole(JSON.parse(JSON.stringify(reference(s.h,1))))
    const finish={id,key:randomUUID(),op:'finish',attempt:key,hole:1,powerTap:1200,accuracyTap:2256}
    apply(s,a,finish,2270)
    assert.equal(apply(s,a,finish,2300),false)
    assert.deepEqual(view(s,a).me.shots[0].trace,expected.trace)
    if(mode==='live')assert.deepEqual(view(s,b).other.shots[0].trace,expected.trace)
  }
  for(const [user,at] of [[a,1000],[b,501000]]){
    const step=(board,intent,t)=>linksStep(board,cfg,id,user,intent,at+t,999999)
    const start=step(null,{type:'start'},0)
    const key=randomUUID()
    const active=compactBoard(step(start,{type:'begin',key,seq:0,club:0,aim:0},10),1)
    assert.deepEqual(active.timeout.h.round.flight,flight)
    const resumed=hydrateBoard(JSON.parse(JSON.stringify(active)))
    const end=step(resumed,{type:'finish',attempt:key,key:randomUUID(),powerTap:1200,accuracyTap:2256},2270)
    assert.deepEqual(end.card.shots[0].trace,expected.trace)
    assert.deepEqual(end.h.wind,h.wind)
  }
})

test('same driver, surveyed uphill, level and downhill, first contact follows terrain',()=>{
  const carries=[3,2,4].map(n=>{
    const h={...roundCard(mount,1,n,cfg),wind:[0,0]},b=tee(h)
    const hit=play(h,b),delta=elevation(h,hit.land)-elevation(h,b.p)
    const d=dist(hit.land,b.p)
    near(delta,4*260*.1175*(d/260)*(1-d/260),.001)
    return d
  })
  assert(carries[0]<254&&Math.abs(carries[1]-260)<.25&&carries[2]>266)
})

test('all 18 holes and all long clubs use the same wind and terrain for preview and contact',()=>{
  for(const n of order(cfg)){
    const h=roundCard(mount,1,n,cfg),b=tee(h)
    const aim=bearing(b.p,h.scene.dogleg?h.scene.route[1]:h.pin)
    for(const club of legal(b,h).filter(k=>!putter(k))){
      const hit=play(h,b,{...center,aim,club})
      near(dist(target(h,b,club,aim),hit.land),0)
      assert.deepEqual(hit.trace.find(t=>t[0]>hit.contactMs&&t[3]===0).slice(1,3),hit.land)
      assert(dist(hit.land,project({...h,wind:[0,0]},b,club,aim))>.5)
    }
  }
})

test('center, small, moderate and edge stops retain lie power, return cadence, symmetry and exact duff boundary',()=>{
  const h=roundCard(mount,1,1,cfg),old=freeze(mount,1)
  for(const b of [tee(h),rest(h,[6,314],()=>1),rest(h,[6,307],()=>0)]){
    for(const k of legal(b,h).filter(k=>!putter(k))){
      const width=band(b,k,h)
      assert.equal(width,band(b,k,old))
      assert.equal(swingDuration(h,k),swingDuration(old,k))
      for(const offset of [0,.1,.5,1,1.001]){
        const sides=[-1,1].map(sign=>{
          const at=2256-24*width*offset*sign
          const previous=contact(b,k,1200,900,at,old),current=contact(b,k,1200,900,at,h)
          assert.equal(current.duff,offset>1)
          assert.equal(current.length,previous.length)
          assert.equal(current.multiplier,previous.multiplier)
          near(current.bend,previous.bend*(1+.2*offset**2))
          return current.bend
        })
        near(sides[0],-sides[1])
      }
    }
  }
  for(const sign of [-1,1]){
    const end=play({...h,wind:[0,0]},tee(h),{...center,accuracyTap:2256-sign*24*band(tee(h),0,h)})
    const half=end.trace[25]
    assert(half[1]*sign>0&&Math.abs(half[1]-h.tee.at[0])<.3*Math.abs(end.land[0]-h.tee.at[0]))
  }
})

test('historical wind and rolls are stable, including all putters on and off the green',()=>{
  const h=roundCard(mount,1,1,cfg),old=freeze(mount,1)
  assert.deepEqual(old.wind,[4.24264,4.24264])
  assert.deepEqual(resolveHole(reference(old,1)),old)
  for(const p of [[6,320],[6,314],[6,307],[-6.6785,298.8108]]){
    const b=rest(h,p,()=>0)
    assert.equal(closeApproach(h,b),b.ground!=='green')
    for(const club of [5,6,7]){
      const input={club,aim:2,powerTap:817}
      assert.deepEqual(play(h,b,input),play(old,b,input))
    }
  }
})
