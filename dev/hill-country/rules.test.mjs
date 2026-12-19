import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as id} from 'node:crypto'
import {legal,lies,dist,contact,project,strike,rest,band,surface} from '../../src/lib/hillCountry/rules.mjs'
import {apply,create,view,summary,due,recover} from '../../server/hillCountry/game.mjs'
import {hill,freeze,validate} from '../../server/hillCountry/import.mjs'
import {greenLens} from '../../src/components/hillCountry/camera.mjs'
import {practice} from './practice.mjs'
import {importCourse} from '../../server/hillCountry/admin.mjs'
const h=freeze(hill)
test('admin workflow verifies the user and the current role again at publication',async()=>{
  let actor=id(),allowed=false,writes=[]
  const client={auth:{getUser:async()=>({data:{user:{id:actor}}})},
    from(name){
      assert.equal(name,'user_roles')
      return {select(){return this},eq(key,value){
        assert.equal(value,key==='user_id'?actor:'admin');return this
      },async maybeSingle(){return {data:allowed?{role:'admin'}:null}}}
    }}
  const store={publish:async(c,u)=>{writes.push([c,u]);return true}}
  const input={action:'inspect',package:JSON.parse(JSON.stringify(hill))}
  delete input.package.hash
  const run=()=>importCourse(client,'test',input,store)
  await assert.rejects(run,/Admin/)
  allowed=true
  input.hash=(await run()).hash
  input.action='publish'
  allowed=false;await assert.rejects(run,/Admin/)
  allowed=true;input.package.version++
  await assert.rejects(run,/Preview/)
  assert.equal(writes.length,0)
  input.package.version--
  assert.ok((await run()).published)
  assert.equal(writes[0][1],actor)
})
const min=()=>0, max=n=>n-1
const tee=rest(h,[0,0],min,true)
const input={club:0,aim:0,powerTap:1152,accuracyTap:2256}
const a=id(),b=id(),outsider=id(),hour=3600000
function setup(mode='async'){
  const s=create(id(),a,mode,hill,0,0,0)
  if(mode!=='arcade')apply(s,b,{id:s.id,key:id(),op:'accept',join:s.invite},1)
  return s
}
const command=(s,op,fields={})=>({id:s.id,op,key:id(),...fields})
function hit(s,user,t,club,aim=0,powerTap=1152){
  const seq=s.cards[s.users.indexOf(user)].shots.length
  const begin=command(s,'begin',{club,aim,seq})
  const finish=command(s,'finish',{attempt:begin.key,powerTap,accuracyTap:2256})
  apply(s,user,begin,t);apply(s,user,finish,t+2256)
  return {begin,finish}
}
function pickup(s,u){
  for(let i=0;i<4;i++)hit(s,u,1000+i*6500,0,90)
}
test('contact uses one outward and one return pass with signed edges',()=>{
  assert.equal(contact(tee,0,1200,1200,2256).bend,0)
  for(const sign of [-1,1]){
    const edge=2256-sign*108
    assert.ok(Math.abs(contact(tee,0,1200,1200,edge).bend-sign*9)<1e-8)
    assert.equal(contact(tee,0,1200,1200,edge-sign).duff,true)
  }
  assert.equal(contact(tee,0,1200,1200,2400).length,39)
  for(const args of [[0,2256],[1201,2200],[1200,1200],[10,2401],[300,999],[100,NaN]])assert.throws(()=>contact(tee,0,1200,...args))
  assert.equal(band(tee,4),10)
  assert.equal(band(tee,0),9)
})
test('55% example, wind, elevation, fairway and independent two-step draws',()=>{
  const x=contact({...tee,mul:55},0,1200,1152,2256)
  assert.equal(x.power,.528);assert.ok(Math.abs(x.length-137.28)<1e-6)
  assert.ok(Math.abs(dist(project(h,tee,0,0),project({...h,wind:[0,0]},tee,0,0))-7.8)<.001)
  for(const [p,ids] of [[[0,150],['fairway']],[[45,54],['light','medium','heavy']],[[30,280],['good','settled','buried']]]){
    for(const [j,name] of ids.entries())for(const r of [min,max]){
      const ball=rest(h,p,n=>n===3?j:r(n))
      assert.equal(ball.id,name);assert.equal(ball.mul,lies[name][r===min?1:2])
    }
  }
})
test('correct club restrictions, water relief, OB stroke and distance and bunker',()=>{
  assert.deepEqual(legal(rest(h,[30,280],max)),[4])
  assert.throws(()=>strike(h,rest(h,[30,280],max),input,min))
  assert.deepEqual(legal(rest(h,[42,60],max)),[2,3,4])
  const water=strike(h,tee,{...input,aim:9,powerTap:850},min)
  assert.equal(water.hazard,'water');assert.equal(water.penalty,1)
  assert.ok(dist(water.after.p,h.pin)>=dist(water.land,h.pin))
  const ob=strike(h,tee,{...input,aim:90},min)
  assert.equal(ob.hazard,'out');assert.equal(ob.after,tee)
  assert.equal(surface(h,water.after.p),'fairway')
})
test('putt capture, overshoot and slope, immutable path',()=>{
  const ball=rest(h,[0,382],min)
  const putt={aim:0,club:5,powerTap:520}
  assert.deepEqual(legal(ball),[5,6,7])
  assert.equal(strike(h,ball,putt,min).holed,true)
  const long={aim:0,club:6,powerTap:1152}
  const fast=strike(h,ball,long,max)
  assert.equal(fast.holed,false)
  assert.notEqual(fast.after.p[0],0)
  assert.notEqual(fast.after.ground,'green')
  assert.deepEqual(fast,strike(h,ball,long,max))
})
test('all putters finish on the outward power tap and retry without adding strokes',()=>{
  for(const mode of ['arcade','live','async'])for(const club of [5,6,7]){
    const s=setup(mode),c=s.cards[0]
    c.ball=rest(s.h,[0,382],min)
    const begin=command(s,'begin',{club,aim:7,seq:0})
    apply(s,a,begin,1000)
    assert.equal(due(s),2800)
    const finish=command(s,'finish',{attempt:begin.key,powerTap:450})
    for(const invalid of [{accuracyTap:2256},{accuracyTap:null},{powerTap:0},{powerTap:1201},{powerTap:NaN}]){
      assert.throws(()=>apply(s,a,{...finish,...invalid},1500))
    }
    assert.equal(apply(s,a,finish,1450),true)
    assert.equal(apply(s,a,finish,1451),false)
    assert.equal(c.shots.length,1)
    assert.equal(c.shots[0].duff,false)
    assert.equal(Object.hasOwn(c.shots[0],'accuracyTap'),false)
    assert.equal(c.shots[0].aim,7)
  }
})
test('old frozen putts, new putt timeout, and genuine duffs have distinct outcomes',()=>{
  const old=setup('arcade')
  delete old.h.putting
  old.cards[0].ball=rest(old.h,[0,382],min)
  const putt=command(old,'begin',{club:5,aim:0,seq:0})
  apply(old,a,putt,0)
  assert.equal(due(old),3000)
  const finish=command(old,'finish',{attempt:putt.key,powerTap:400})
  assert.throws(()=>apply(old,a,finish,400))
  apply(old,a,{...finish,accuracyTap:2256},2256)
  const s=setup('arcade')
  s.cards[0].ball=rest(s.h,[0,382],min)
  apply(s,a,command(s,'begin',{club:6,aim:0,seq:0}),1)
  assert.equal(recover(s,1800),false)
  assert.equal(recover(s,1801),true)
  assert.equal(view(s,a).me.shots[0].whiff,true)
  assert.ok(!view(s,a).me.shots[0].duff)
  const bad=setup('async')
  const start=command(bad,'begin',{club:0,aim:0,seq:0})
  apply(bad,a,start,10)
  const cmd=command(bad,'finish',{attempt:start.key,powerTap:1000})
  assert.throws(()=>apply(bad,a,cmd,1010))
  apply(bad,a,{...cmd,accuracyTap:1550},1560)
  assert.equal(view(bad,a).me.shots[0].duff,true)
  assert.equal(view(bad,b).other,undefined)
})
test('practice lens separates 1, 3, 10, 30, 100, 200 ft on portrait and wide screens',()=>{
  for(const [w,H] of [[320,330],[390,583],[430,686],[554,310]]){
    let previous=0
    for(const ft of [1,3,10,30,100,200]){
      const {ballY,ballR,cupY,cupR,reach}=greenLens(w,H,ft)
      assert.ok(reach>previous+5)
      assert.ok(cupY>cupR&&cupY+cupR*.42<ballY-ballR&&ballY+ballR<H)
      const shot=practice(a,{op:'practice',spot:String(ft)})
      assert.equal(shot.me.ball.id,'green')
      assert.ok(Math.abs(3*dist(shot.me.ball.p,shot.h.pin)-ft)<.001)
      previous=reach
    }
  }
})
test('course validation, alternate tees and immutable admission',()=>{
  assert.equal(freeze(hill,1).tee.yards,364)
  const s=setup(),ha=view(s,a).h,hb=view(s,b).h
  assert.deepEqual(ha,hb)
  for(const mutate of [x=>x.meterMs=0,x=>x.holes[0].pins=[[0,10]],x=>x.holes[0].relief=[[30,190]],x=>x.holes[0].fairway=[[0,0],[1,2],[2,0],[0,1]],x=>x.rules='unknown']){
    const bad=structuredClone(hill);mutate(bad);assert.throws(()=>validate(bad))
  }
  const copy=structuredClone(hill)
  const v=create(id(),a,'arcade',copy,0,0,0)
  copy.meterMs=1400;assert.equal(v.h.meterMs,1200)
})
test('one rule base, begin and finish dedupe, same saved rest after refresh',()=>{
  for(const mode of ['live','async','arcade']){
    const s=setup(mode)
    const {begin,finish}=hit(s,a,100,0)
    const snapshot=JSON.stringify(view(s,a))
    assert.equal(apply(s,a,begin,4500),false)
    assert.equal(apply(s,a,finish,5000),false)
    assert.throws(()=>apply(s,a,{...finish,powerTap:900},5000))
    assert.throws(()=>apply(s,a,{...finish,key:id()},5000))
    assert.throws(()=>apply(s,a,{...begin,key:id()},6000))
    assert.equal(JSON.stringify(view(JSON.parse(JSON.stringify(s)),a)),snapshot)
    assert.equal(s.cards[0].score,1)
    assert.equal(s.cards[0].shots[0].after,s.cards[0].ball)
    if(mode==='arcade'){assert.equal(s.users.length,1);assert.equal(s.turn,undefined);assert.equal(s.expires,null)}
  }
})
test('simultaneous sealed projection is invariant even while opponent plays',()=>{
  const s=setup()
  const before=JSON.stringify([view(s,a),summary(s,a)])
  assert.throws(()=>view(s,outsider))
  assert.throws(()=>apply(s,a,command(s,'open'),200))
  assert.throws(()=>apply(s,b,command(s,'begin',{seq:0,club:0,aim:0,stake:1}),200))
  pickup(s,b)
  assert.equal(JSON.stringify([view(s,a),summary(s,a)]),before)
  assert.throws(()=>apply(s,b,command(s,'open'),30000))
  pickup(s,a)
  const v=view(s,b)
  assert.equal(v.review,'sealed');assert(!v.other&&!v.result)
  assert.throws(()=>apply(s,a,command(s,'viewed'),31000))
  apply(s,a,command(s,'open'),32000)
  assert.deepEqual(view(s,b),v)
  assert.equal(view(s,a).other.shots.length,4)
  assert.equal(view(s,a).other.shots[0].powerTap,undefined)
  apply(s,a,command(s,'checkpoint',{offset:850}),33000)
  assert.equal(view(s,a).offset,850)
  const skip=command(s,'viewed')
  apply(s,a,skip,35000);assert.equal(apply(s,a,skip,36000),false)
  assert.equal(view(s,a).review,'viewed')
  assert.equal(due(s),null)
  assert.equal(recover(s,1e12),false)
  assert.deepEqual(view(s,b),v)
})
test('live turn order, idle recovery and no premature action',()=>{
  const s=setup('live')
  assert.throws(()=>hit(s,b,50,0))
  hit(s,a,100,0)
  assert.equal(view(s,a).mine,false)
  assert.throws(()=>hit(s,b,2500,0))
  hit(s,b,6000,0,0,850)
  assert.equal(s.turn,1)
  recover(s,500000)
  assert.equal(s.phase,'complete');assert.equal(due(s),null)
})
test('invite expiry, eight cap, deadline forfeit and both misses draw',()=>{
  const invite=create(id(),a,'async',hill,0,0,0)
  assert.equal(due(invite),24*hour)
  assert.throws(()=>apply(invite,b,command(invite,'accept',{join:invite.invite}),24*hour))
  recover(invite,24*hour);assert.equal(invite.phase,'expired')
  const s=setup();pickup(s,a)
  assert.equal(s.cards[0].score,8);assert.equal(s.cards[0].done,true)
  assert.equal(s.expires,1+48*hour)
  recover(s,s.expires)
  assert.deepEqual(s.result,{reason:'timeout_forfeit',winner:0})
  assert.equal(s.cards[1].score,0);assert.equal(s.cards[1].shots.length,0)
  assert.equal(view(s,b).other,undefined)
  const neither=setup();hit(neither,a,1000,0);recover(neither,neither.expires)
  assert.deepEqual(neither.result,{reason:'draw',winner:null});assert.equal(neither.cards[0].score,1)
})
test('attempt accepted before cutoff gets its own finish window, no reroll',()=>{
  const s=setup()
  const cmd=command(s,'begin',{seq:0,club:0,aim:0})
  apply(s,a,cmd,s.expires-1)
  recover(s,s.expires)
  assert.equal(s.phase,'play')
  assert.throws(()=>apply(s,b,command(s,'begin',{seq:0,club:0,aim:0}),s.expires))
  apply(s,a,command(s,'finish',{attempt:cmd.key,powerTap:1000,accuracyTap:2256}),s.expires+2300)
  assert.equal(s.result.reason,'draw')
  const v=setup('arcade');hit(v,a,1,0)
  const ball=v.cards[0].ball
  apply(v,a,command(v,'begin',{seq:1,club:4,aim:0}),8000)
  recover(v,15000);assert.equal(v.cards[0].ball,ball);assert.equal(v.cards[0].score,2)
})
