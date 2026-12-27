import {pinchView} from '../../src/components/hillCountry/gestures.mjs'
import {slopeBand} from '../../src/components/hillCountry/contours.mjs'
import {trackShot,shotSummary,sampleShotClock,meterFrame,powerOffset,foregroundShot} from '../../src/components/hillCountry/tracking.mjs'
import {scoreName,scoreClip} from '../../src/components/hillCountry/impact.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as id} from 'node:crypto'
import {clubs,grade,elevation,putter,legal,lies,dist,contact,project,strike,rest,band,surface,meterPercent,swingDuration,tealCenter} from '../../src/lib/hillCountry/rules.mjs'
import {apply,create,view,summary,due,recover} from '../../server/hillCountry/game.mjs'
import {hill,freeze,validate} from '../../server/hillCountry/import.mjs'
import {swingPose} from '../../src/components/hillCountry/swing.mjs'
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
test('full swing meter and server share center, hook, slice, inclusive edges and one-ms misses',()=>{
  const T=h.meterMs,center=2256
  const old={...h};delete old.accuracy
  assert.equal(swingDuration(old,0),2400)
  assert.equal(swingDuration(h,0),2544)
  assert.equal(swingDuration(h,5),1200)
  assert.equal(contact(tee,0,T,T,2400,old).duff,true)
  assert.throws(()=>contact(tee,0,T,T,2401,old))
  assert.throws(()=>contact(tee,0,T,T,2545,h))
  for(const b of [tee,rest(h,[0,150],min),rest(h,[0,150],max),rest(h,[45,54],max),rest(h,[30,280],max)]){
    for(const k of legal(b)){
      const width=band(b,k,h),edge=24*width
      assert.ok(width<tealCenter)
      assert.equal(meterPercent(h,k,T,center),tealCenter)
      assert.equal(contact(b,k,T,T,center,h).bend,0)
      for(const side of [-1,1]){
        for(const offset of [1,12,edge/2,edge,edge+1]){
          const t=center-side*offset
          const x=contact(b,k,T,T,t,h)
          assert.ok(Math.abs(meterPercent(h,k,T,t)-tealCenter-side*offset/24)<1e-8)
          assert.equal(x.duff,offset>edge)
          if(x.duff)continue
          assert.ok(Math.abs(x.bend-side*clubs[k][2]*offset/edge)<1e-8)
          assert.ok(Math.abs(x.multiplier-(b.range[1]-(b.range[1]-b.range[0])*offset/edge))<1e-8)
        }
      }
      if(['tee','fairway'].includes(b.ground)){
        assert.ok(width>band(b,k,old))
        for(let t=center-210;t<=center+210;t++)assert.equal(contact(b,k,T,1020,t,h).duff,false)
      }else assert.ok(width<band(tee,k,h))
    }
  }
})
test('a second tap around the peak locks power and a separate centered third tap completes one shot',()=>{
  const T=h.meterMs
  for(const time of [1199,1200,1201,1240,1500]){
    const power=powerOffset(h,0,time)
    assert.ok(Math.abs(power/T*100-meterPercent(h,0,T,time))<1e-8)
    const s=setup('arcade')
    const begin=command(s,'begin',{seq:0,club:0,aim:0})
    apply(s,a,begin,0)
    const finish=command(s,'finish',{attempt:begin.key,powerTap:power,accuracyTap:2256})
    assert.equal(apply(s,a,finish,2256),true)
    assert.equal(apply(s,a,finish,2257),false)
    const [e]=s.cards[0].shots
    assert.equal(e.duff,false)
    assert.equal(e.score,1)
    assert.equal(e.powerTap,power)
    assert.equal(contact(tee,0,T,power,2256,h).bend,0)
    assert.equal(due(s),null)
  }
})
test('power follows the last visible frame across a stall, closes at halfway and leaves putts alone',()=>{
  const delayed=meterFrame([1170,1240],1201)
  assert.equal(powerOffset(h,0,delayed),1170)
  assert.equal(powerOffset(h,0,0),undefined)
  assert.equal(powerOffset(h,0,2256),undefined)
  assert.equal(powerOffset(h,5,1200),1200)
  assert.equal(powerOffset(h,5,1201),undefined)
  const old={...h};delete old.accuracy
  assert.equal(powerOffset(old,0,1800),600)
  assert.equal(powerOffset(old,0,1801),undefined)
  assert.ok(powerOffset(h,0,1705)>=600)
  assert.equal(powerOffset(h,0,1706),undefined)
})
test('a delayed pointer uses the painted return frame, including after a dropped frame',()=>{
  for(const t of [1980,2244,2256,2268,2532]){
    const sampled=meterFrame([t-16,t,t+145],t+130)
    assert.equal(sampled,t)
    const result=contact(tee,0,1200,1100,sampled,h)
    assert.equal(result.duff,false)
    assert.equal(Math.sign(result.bend),Math.sign(2256-t))
  }
})
test('a confirmed missed swing gets one local failed strike without changing the server shot',()=>{
  const s=setup('arcade')
  apply(s,a,command(s,'begin',{seq:0,club:0,aim:0}),1000)
  const attempt=s.cards[0].attempt
  const end=command(s,'finish',{attempt:attempt.key,missed:true})
  assert.throws(()=>apply(s,a,end,1100))
  assert.equal(apply(s,a,end,attempt.inputDue-600),true)
  assert.equal(apply(s,a,end,attempt.inputDue),false)
  const miss=view(s,a).me.shots[0],film=foregroundShot(miss)
  assert.equal(miss.whiff,true)
  assert.equal(miss.contactMs,undefined)
  assert.equal(miss.ms,900)
  assert.deepEqual(film.before,film.after)
  assert.equal(sampleShotClock(film,0,4000),610)
  assert.equal(film.ms-film.contactMs,1250)
  assert.equal(shotSummary(film,h),null)
})
test('one draw per rest, symmetric contact power, duff outside and green and tee fixed',()=>{
  for(const [p,ids] of [[[0,150],['fairway','tight']],[[45,54],['light','medium','heavy']],[[30,280],['good','settled','buried']]]){
    for(const [j,name] of ids.entries()){
      let draws=0
      const ball=rest(h,p,n=>{draws++;assert.equal(n,ids.length);return j})
      assert.equal(draws,1);assert.equal(ball.id,name);assert.equal(ball.mul,undefined)
      assert.deepEqual(ball.range,lies[name].slice(1,3))
      for(const k of legal(ball))for(const sign of [-1,1])for(const offset of [0,.5,1]){
        const [lo,hi]=ball.range
        const x=contact(ball,k,1200,1200,2256+sign*24*band(ball,k,h)*offset,h)
        assert.ok(Math.abs(x.power-(hi-(hi-lo)*offset)/100)<1e-10)
        assert.equal(x.duff,false)
        if(offset)assert.equal(Math.sign(x.bend),-sign)
      }
    }
  }
  const ball=rest(h,[30,280],()=>1)
  assert.deepEqual(ball.range,[60,80])
  const edge=band(ball,0,h)*24
  for(const [power,f,length] of [[1200,0,208],[1200,.5,182],[1200,1,156],[600,0,104]]){
    assert.ok(Math.abs(contact(ball,0,1200,power,2256+edge*f,h).length-length)<1e-9)
  }
  assert.equal(contact(ball,0,1200,1200,2256+edge+.01,h).duff,true)
  assert.deepEqual(tee.range,[100,100])
  assert.equal(contact(rest(h,[0,382],min),5,1200,600,undefined,h).power,.5)
})
test('older saved rests keep rolled multipliers, bag and putting contract',()=>{
  const legacy={...h};delete legacy.shotModel
  assert.equal(rest(legacy,[30,280],n=>n===3?1:0).mul,61)
  assert.equal(rest(legacy,[30,280],n=>n===3?1:n-1).mul,79)
  assert.equal(contact(rest(legacy,[30,280],n=>n===3?2:15),4,1200,1152,2256,legacy).power,.528)
  assert.deepEqual(legal(rest(legacy,[30,280],max)),[4])
  assert.deepEqual(legal(rest(legacy,[42,60],max)),[2,3,4])
  assert.throws(()=>strike(legacy,rest(legacy,[30,280],max),input,min))
})
test('all 18 clubs, shot paths stay at address until impact, wind and terrain physics',()=>{
  const green=rest(h,[0,382],min)
  const bag=[...legal(tee),...legal(green)]
  assert.equal(new Set(bag).size,18)
  assert.equal(clubs.length,18)
  for(const k of bag){
    const ball=putter(k)?green:tee
    const shot=strike(h,ball,{club:k,aim:0,powerTap:850,...(putter(k)?{}:{accuracyTap:2256})},min)
    assert.ok(shot.contactMs>0);assert.equal(shot.trace[1][0],shot.contactMs)
    assert.deepEqual(shot.trace[0].slice(1),shot.trace[1].slice(1))
    assert.ok(shot.trace[2][0]>shot.contactMs)
    assert.notDeepEqual(shot.trace[2].slice(1),shot.trace[1].slice(1))
  }
  assert.ok(Math.abs(dist(project(h,tee,0,0),project({...h,wind:[0,0]},tee,0,0))-7.8)<.001)
  assert.ok(Math.hypot(...grade(h,[0,214]))<.001)
  assert.ok(Math.hypot(...grade(h,[0,246]))>2)
  assert.ok(elevation(h,[0,386])-elevation(h,[0,374])>.22)
  const uphill=strike(h,rest(h,[0,375],min),{aim:0,club:6,powerTap:300},min)
  const downhill=strike(h,rest(h,[0,385],min),{aim:180,club:6,powerTap:300},min)
  assert.ok(dist(uphill.before.p,uphill.after.p)<dist(downhill.before.p,downhill.after.p))
})
test('club head passes through the ball at contact for clean and poor strikes',()=>{
  for(const accuracyTap of [2256,2210,2302,1780]){
    const shot=strike(h,tee,{...input,accuracyTap},max)
    const {contactMs}=shot
    assert.ok(Math.hypot(...swingPose(shot,contactMs).head)<1e-8)
    assert.ok(Math.hypot(...swingPose(shot,contactMs-65).head)>10)
    assert.ok(Math.hypot(...swingPose(shot,contactMs+65).head)>10)
    assert.equal(swingPose(shot,contactMs+440).finish,shot.duff?.26:1)
  }
})
test('water relief and OB stroke and distance',()=>{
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
  assert.equal(strike(h,ball,putt,min).holed,false)
  assert.equal(strike(h,ball,{...putt,aim:2,powerTap:620},min).holed,true)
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
    assert.equal(c.attempt.inputDue,2800)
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
  delete old.h.putting;delete old.h.shotModel
  old.cards[0].ball=rest(old.h,[0,382],min)
  const putt=command(old,'begin',{club:5,aim:0,seq:0})
  apply(old,a,putt,0)
  assert.equal(old.cards[0].attempt.inputDue,3000)
  const finish=command(old,'finish',{attempt:putt.key,powerTap:400})
  assert.throws(()=>apply(old,a,finish,400))
  apply(old,a,{...finish,accuracyTap:2256},2256)
  const s=setup('arcade')
  s.cards[0].ball=rest(s.h,[0,382],min)
  apply(s,a,command(s,'begin',{club:6,aim:0,seq:0}),1)
  assert.equal(recover(s,1800),false)
  assert.equal(recover(s,1801),false)
  assert.equal(recover(s,due(s)),true)
  assert.equal(view(s,a).me.shots.length,0)
  assert.equal(view(s,a).me.score,0)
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
  assert.throws(()=>hit(s,b,s.notBefore-1,0))
  hit(s,b,s.notBefore,0,0,850)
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
  recover(v,15000);assert.equal(v.cards[0].ball,ball);assert.equal(v.cards[0].score,1)
})

test('driver stays at address then tracks in air and follows the bounce through the final lie',()=>{
 const e=strike(h,tee,input,min)
 const frame=t=>trackShot(e,t)
 const launch=e.contactMs
 assert.deepEqual(frame(launch).p,e.before.p)
 const land=e.trace.find(q=>q[0]>launch&&q[3]===0)[0]
 assert.equal(frame(launch+50).close,0)
 const air=frame(launch+.75*(land-launch))
 assert.ok(air.close>0&&air.close<1&&air.height>0)
 assert.equal(frame(land).close,1)
 assert.equal(frame(land).height,0)
 assert.ok(frame(land+100).height>0)
 assert.deepEqual(frame(e.ms).p,e.after.p)
 assert.notDeepEqual(e.after.p,e.land)
 assert.deepEqual(shotSummary(e,h),{travel:Math.round(dist(e.before.p,e.after.p))+' yd',remaining:Math.round(dist(h.pin,e.after.p))+' yd'})
})
test('settled distances use club and final surface independently and omit the cup',()=>{
 const e={before:{p:[0,0]},after:{p:[0,3],ground:'green'},club:4}
 const pin={pin:[0,5]}
 assert.deepEqual(shotSummary(e,pin),{travel:'3 yd',remaining:'6.0 ft'})
 assert.deepEqual(shotSummary({...e,club:5},pin),{travel:'9.0 ft',remaining:'6.0 ft'})
 assert.deepEqual(shotSummary({...e,club:5,after:{p:[0,3],ground:'rough'}},pin),{travel:'9.0 ft',remaining:'2 yd'})
 assert.equal(shotSummary({...e,holed:true,after:null},pin),null)
})
test('cup call follows the committed score and par, with an appropriate fanfare',()=>{
 assert.deepEqual([1,2,3,4,5,6,7,8].map(n=>scoreName(n,4)),['Hole in one','Eagle','Birdie','Par','Bogey','Double bogey','Triple bogey','Quadruple bogey'])
 assert.deepEqual([2,3,4,5,6,7].map(n=>scoreClip(n,4)),['birdie','birdie','par','bogey','double-bogey','double-bogey'])
 const e={trace:[[0,0,0,0],[360,0,0,0],[760,0,1,0]],club:5,contactMs:360,holed:true}
 assert.deepEqual(trackShot(e,360).p,[0,0])
 assert.equal(trackShot(e,760).close,1)
 assert.equal(trackShot(e,760).drop,0)
 assert.equal(trackShot(e,935).drop,1)
})

test('the grid distinguishes flat, gentle, moderate and steep parts of this hole',()=>{
 const band=p=>slopeBand(Math.hypot(...grade(h,p)))
 assert.deepEqual([[0,217],[0,396],[0,383],[0,380]].map(band),[0,1,2,3])
 const top=elevation(h,[0,386]),bottom=elevation(h,[0,375])
 assert(top>bottom)
 for(const p of [[0,380],[0,385],[-5,250],[4,264]]){
  const [x,y]=grade(h,p)
  assert(elevation(h,[p[0]-x*.01,p[1]-y*.01])<elevation(h,p))
 }
})

test('bounded pinch follows a moving focal point and can always return to base scale',()=>{
 const base={scale:1,x:0,y:0},from={x:130,y:270,distance:60},to={x:143,y:259,distance:120}
 const enlarged=pinchView(base,from,to,390,550)
 assert.equal(enlarged.x+from.x*enlarged.scale,to.x)
 assert.equal(enlarged.y+from.y*enlarged.scale,to.y)
 assert.deepEqual(pinchView(enlarged,to,from,390,550),base)
 assert.equal(pinchView(enlarged,from,{...to,distance:800},390,550).scale,4)
})

test('the landing view is established in the air and never restarts on a bounce',()=>{
 for(const k of [0,3,4,17]){
  const e=strike(h,tee,{...input,club:k},min)
  const land=e.trace.find(p=>p[0]>e.contactMs&&p[3]===0)[0]
  let previous=0
  for(let t=e.contactMs;t<=e.ms;t+=8){
   const {approach}=trackShot(e,t)
   assert(approach>=previous&&approach-previous<.08)
   if(t>=land)assert.equal(approach,1)
   previous=approach
  }
  const air=trackShot(e,land-(land-e.contactMs)*.04)
  assert(air.height>0&&air.approach===1)
 }
})

test('slow first paint samples contact before completion, with no catch-up after contact',()=>{
 const sand={contactMs:610,ms:1526,holed:false}
 assert.equal(sampleShotClock(sand,3,3500),610)
 assert.equal(sampleShotClock(sand,610,625),625)
 assert.equal(sampleShotClock(sand,640,3500),3500)
 const cup={contactMs:360,holed:true,trace:[[1309,0,0,0]]}
 assert.equal(sampleShotClock(cup,3,3500),360)
 assert.equal(sampleShotClock(cup,360,3500),1309)
 assert.equal(sampleShotClock(cup,1309,1400),1400)
})
