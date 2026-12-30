import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mount,peoria,coyote,olmos} from '../../server/hillCountry/import.mjs'
import {practiceCard} from '../../server/hillCountry/practice.mjs'
import {configuration,roundCard} from '../../src/lib/hillCountry/rounds.mjs'
import {flight,rest,legal,recommend,project,puttingFlight,spinFlight,approachFlight,touchFlight,meterTime,meterPercent,clubs} from '../../src/lib/hillCountry/rules.mjs'

const seed='83fb1da3-32ce-44be-b863-f9ac29269fff'
const card=(course,version)=>roundCard(course,0,1,{...configuration(0,18,'front',course.hash),flight:{version,seed}})
const area=[[-60,-60],[-60,60],[60,60],[60,-60]]
function putt(version,slope,aim=0,changes={}){
  const h={...card(mount,version),surveyed:false,wind:[0,0],trees:[],slope,
    terrain:{mounds:[],green:[0,0,0,0,80]},elevation:[[0,0],[500,0]],pin:[0,25],
    bounds:area,green:area,fairway:area,rough:[],water:[],sand:[],...changes}
  return flight(h,rest(h,[0,0],()=>0),{club:5,aim,powerTap:h.meterMs/2})
}

test('only the sideways component of green break is 30% gentler, relative to aim',()=>{
  for(const aim of [0,43,90,-110]){
    const r=aim*Math.PI/180
    const across=([x,y])=>x*Math.cos(r)-y*Math.sin(r)
    const along=([x,y])=>x*Math.sin(r)+y*Math.cos(r)
    for(const slope of [[2,1],[-2,-1]]){
      const before=putt(spinFlight,slope,aim),after=putt(puttingFlight,slope,aim)
      assert(Math.abs(across(before.end))>.01)
      assert(Math.abs(across(after.end)-.7*across(before.end))<1e-8)
      assert(Math.abs(along(after.end)-along(before.end))<1e-8)
      assert.equal(after.ms,before.ms)
    }
  }
})

test('flat, uphill, downhill, cup capture and off-green rolls keep their original behavior',()=>{
  for(const slope of [[0,0],[0,2],[0,-2]])assert.deepEqual(putt(puttingFlight,slope),putt(spinFlight,slope))
  for(const version of [spinFlight,puttingFlight]){
    assert(putt(version,[0,0],0,{pin:[.11,5]}).holed)
    assert(!putt(version,[0,0],0,{pin:[.12,5]}).holed)
  }
  const fairway=version=>putt(version,[2,0],0,{green:[]})
  assert.deepEqual(fairway(puttingFlight),fairway(spinFlight))
  assert.deepEqual(putt('terrain/3',[2,0]),putt(spinFlight,[2,0]))
})

test('practice uses the gentler rules and all four courses preserve spinning shots',()=>{
  assert.equal(practiceCard(randomUUID(),randomUUID(),'tiered',0).h.practiceFlight,touchFlight)
  for(const course of [mount,peoria,coyote,olmos]){
    const shoot=version=>{
      const h=card(course,version)
      return flight(h,rest(h,h.tee.at,()=>0,true),{club:0,aim:0,powerTap:1200,accuracyTap:2256,spin:[.6,-.8]})
    }
    assert.deepEqual(shoot(puttingFlight),shoot(spinFlight))
    assert.deepEqual(shoot(approachFlight),shoot(puttingFlight))
  }
})

test('50 yard wedge uses the frozen version, lie, power, wind and elevation',()=>{
  const h=practiceCard(randomUUID(),randomUUID(),'pitch',0).h
  Object.assign(h,{wind:[0,0],trees:[],elevation:[[0,0],[500,0]],terrain:{green:[0,0,0,0,60],mounds:[]},
    pin:[0,365],slope:[0,0],green:[[-15,360],[15,360],[15,387],[-15,387]]})
  const b=rest(h,[0,315],()=>0)
  const saved=card(coyote,puttingFlight)
  assert.ok(!legal(b,saved).includes(18))
  assert.ok(legal(b,card(coyote,approachFlight)).includes(18))
  assert.ok(!legal(rest(h,h.pin,()=>0),h).includes(18))
  assert.equal(recommend(h,b),18)
  const carry=(field=h,ball=b,power=1,club=18)=>flight(field,ball,{club,aim:0,powerTap:h.meterMs*power,accuracyTap:h.meterMs*1.88}).land
  assert.deepEqual(carry(),[0,365])
  assert.deepEqual(carry(h,b,.5),[0,340])
  assert.deepEqual(carry(h,b,1,17),[0,385])
  assert.deepEqual(carry(h,{...b,id:'settled',ground:'sand',range:[60,80]}),[0,355])
  assert.ok(carry({...h,elevation:[[0,0],[315,0],[365,6],[500,6]]})[1]<365)
  const windy={...h,wind:[4,-5]}
  const [x,y]=carry(windy)
  assert.ok(x>0&&y<365)
  assert.ok(Math.hypot(...project(windy,b,18,0).map((v,i)=>v-[x,y][i]))<.001)
})

test('new putts match the visible meter, slow down, respect grade and retain full range',()=>{
  function roll(version,k,slope,feet,late=0){
    const h={...card(mount,version),surveyed:false,wind:[0,0],trees:[],slope:[0,slope],
      terrain:{mounds:[],green:[0,0,0,0,90]},elevation:[[0,0],[500,0]],pin:[20,25],
      bounds:area,green:area,fairway:area,rough:[],water:[],sand:[]}
    const T=meterTime(h,k)
    let t=1
    while(t<T&&meterPercent(h,k,T,t)*clubs[k][1]/100<feet)t++
    const shot=flight(h,rest(h,[0,0],()=>0),{club:k,aim:0,powerTap:Math.min(t+late,T)})
    return {distance:shot.end[1]*3,ms:shot.ms}
  }
  for(const [k,ft] of [[5,3],[5,12],[5,30],[6,40],[6,90],[7,120]]){
    const flat=roll(touchFlight,k,0,ft)
    assert.ok(Math.abs(flat.distance-ft)<.2)
    assert.ok(roll(touchFlight,k,-2,ft).distance>flat.distance)
    assert.ok(roll(touchFlight,k,2,ft).distance<flat.distance)
    if(ft>=30)assert.ok(flat.ms>roll(approachFlight,k,0,ft).ms)
  }
  assert.ok(roll(approachFlight,6,-2,40,60).distance>54)
  assert.ok(roll(touchFlight,6,-2,40,60).distance<47)
  assert.ok(roll(touchFlight,5,0,3,60).distance<4)
})

test('the higher approach arc preserves carry, spin and rollout across clubs',()=>{
  const h=practiceCard(randomUUID(),randomUUID(),'pitch',0).h
  const b=rest(h,[0,316],()=>0)
  for(const k of [4,16,17,18]){
    const play=practiceFlight=>flight({...h,practiceFlight,trees:[]},b,{
      club:k,aim:2,powerTap:h.meterMs*30/clubs[k][1],accuracyTap:h.meterMs*1.88,spin:[.3,-.5]})
    const old=play(approachFlight),now=play(touchFlight)
    const peak=shot=>Math.max(...shot.trace.map(frame=>frame[3]))
    assert.ok(peak(now)>peak(old)*1.15)
    assert.ok(now.ms>old.ms)
    assert.deepEqual(now.land,old.land)
    assert.deepEqual(now.end,old.end)
  }
})
