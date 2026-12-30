import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomBytes,randomUUID as id} from 'node:crypto'
import {validate,freeze,hill} from '../../server/hillCountry/import.mjs'
import {exercise} from '../../server/hillCountry/practice.mjs'
import {bearing,dist,elevation,grade,inside,rest,strike,surface,meterTime} from '../../src/lib/hillCountry/rules.mjs'
import {aerialPixel,ground,lens} from './mount-hawley/scene.mjs'

const input=JSON.parse(readFileSync(new URL('./mount-hawley/hole-1.json',import.meta.url)))
const course=validate(input)
const preview=tee=>({...freeze(course,tee),practice:'preview'})

test('survey renderer follows the route, omits the pond and neighboring sand, and keeps all markers inside the deck',()=>{
  for(const [idx,yards] of [326,312,312,300].entries()){
    const h=preview(idx),{route,deck,crowns,paths,road}=h.scene
    assert(inside(deck,h.tee.at))
    assert.equal(h.tee.yards,yards)
    assert(Math.abs(dist(h.tee.at,h.pin)-yards)<.001)
    assert.equal(h.water.length,0)
    assert.equal(h.sand.length,1)
    assert.equal(h.trees.length,0)
    assert.equal(surface(h,[5,305]),'sand')
    for(const p of [[-45,45],[-44,110],[39,285],[45,265],[33,40]])assert.equal(surface(h,p),'rough')
    assert.equal(surface(h,route[1]),'fairway')
    assert.equal(surface(h,route[2]),'green')
    for(const [w,H] of [[390,580],[557,310]]){
      const camera=lens(h,{p:h.tee.at,ground:'tee'},w,H)
      assert.deepEqual(camera.screen(h.tee.at),[camera.x,camera.y])
      assert(Math.abs(camera.relative(route[0])[0]-camera.relative(route[1])[0])<.0001)
      const shortLeft=crowns.filter(([x,y])=>x<0&&y>50&&y<110)
      assert(shortLeft.length>=4)
      assert(shortLeft.some(p=>camera.screen(p)[0]>0&&camera.screen(p)[0]<w*.32))
      const [u,v]=camera.screen(paths[0].at(-1))
      assert(u>camera.x&&u<w&&v<camera.y)
      const [s,t]=camera.screen(road[13])
      assert(s>0&&s<camera.x&&t<v)
    }
  }
})

test('camera and scenery register to the north-up NAIP and stay fixed as the camera advances',()=>{
  const h=preview(1)
  const {route,routePixels,paths,road,crowns,compass}=h.scene
  const pixel=p=>aerialPixel(h,p).map(Math.round)
  assert.equal(compass,278.42)
  route.forEach((p,i)=>assert(dist(aerialPixel(h,p),routePixels[i])<.05))
  assert.deepEqual(pixel(paths[0].at(-1)),[952,502])
  assert.deepEqual(pixel(paths[1][0]),[356,464])
  assert.deepEqual(pixel(road[10]),[403,554])
  assert.deepEqual(pixel(crowns[2]),[913,556])
  assert(!crowns.some(([x,y])=>x>0&&x<20&&y>310&&y<350))
  const original=structuredClone(h.scene)
  const tee=rest(h,h.tee.at,()=>0,true)
  const lie=strike(h,tee,{aim:-2.55,club:0,powerTap:1020,accuracyTap:2256},()=>0).after
  const first=lens(h,tee,390,582),second=lens(h,lie,390,582)
  assert(first.relative(paths[0].at(-1))[1]>0)
  assert(second.relative(paths[0].at(-1))[1]<0)
  for(const p of [paths[1][0],road[13]]){
    const [x,y]=second.screen(p)
    assert(x>0&&x<second.x&&y<second.y)
    assert.notDeepEqual(first.screen(p),[x,y])
  }
  assert.deepEqual(h.scene,original)
})

test('steep banks behind a Links lie cannot displace the projected ball or pin',()=>{
  const h=preview(1),p=[0,180],survey=h.terrain.survey
  const bytes=Buffer.from(survey.yards1024,'base64')
  for(const [w,H] of [[390,580],[1448,659]]){
    const b={p,ground:'fairway'},original=lens(h,b,w,H)
    for(const rise of [-8,8]){
      const bank=Buffer.from(bytes)
      for(let y=173;y<=178;y++)for(let x=-4;x<=4;x++){
        const i=2*((y-survey.y)*survey.width+x-survey.x)
        bank.writeInt16LE(Math.round((elevation(h,p)+rise)*1024),i)
      }
      const slope={...h,terrain:{...h.terrain,survey:{...survey,yards1024:bank.toString('base64')}}}
      const cam=lens(slope,b,w,H)
      assert.ok(Math.abs(elevation(slope,[0,175])-cam.z0-rise)<.001)
      assert.deepEqual(cam.screen(p),[original.x,original.y])
      assert.deepEqual(cam.screen(h.pin),original.screen(h.pin))
    }
  }
})

test('context elevations extend beyond the hole without changing playable slopes or lies',()=>{
  const h=preview(1)
  for(let x=-55;x<=55;x+=5)for(let y=-19;y<=355;y+=2){
    const p=[x,y]
    assert.equal(ground(h,p),elevation(h,p))
  }
  assert(Math.abs(ground(h,[-60.818,243.135])*3+780-777)<.7)
  for(const p of [h.scene.paths[0].at(-1),h.scene.paths[1][0],h.scene.road[13],h.scene.crowns[2]]){
    assert.equal(surface(h,p),'rough')
  }
})

test('signed preview survey uses physical yard heights and slopes, and preserves the saved Hill Country hash',()=>{
  const h=preview(0)
  const valley=elevation(h,h.scene.route[1])
  assert(Math.abs(3*(elevation(h,h.tee.at)-valley)-13.9)<.25)
  assert(Math.abs(3*(elevation(h,h.pin)-valley)-6.5)<.25)
  const [x,y]=grade(h,[0,320])
  assert(x>5&&x<7&&y>2&&y<4)
  assert(grade(h,[-5,240])[1]<0)
  assert.equal(hill.hash,'80b069cac4283e9f1892f5f0200210af57f13efc6655f30829659f8027583b30')
  const old=freeze(hill)
  assert.equal(elevation({...old,terrain:{...old.terrain,survey:h.terrain.survey}},[0,320]),elevation(old,[0,320]))
  for(const override of [{width:3},{x:100},{yards1024:'xx=='},{height:381.5}]){
    const invalid=structuredClone(input)
    Object.assign(invalid.holes[0].terrain.survey,override)
    assert.throws(()=>validate(invalid),/Invalid elevation grid/)
  }
})

test('all four tee cards complete through the shared Practice handler with recorded shots and no state drift',()=>{
  for(let tee=0;tee<4;tee++){
    const who=id(),run=id(),key=randomBytes(32)
    let now=1000
    const request=body=>exercise(who,{id:run,practice:true,...body},key,now)
    let v=request({op:'preview',key:id(),package:input,tee,pin:0})
    const h=v.h
    function play(club,aim,powerTap){
      const attempt=id()
      const before=v.me.ball
      const started=request({op:'begin',key:attempt,seq:v.me.shots.length,card:v.card,club,aim})
      const taps=club===5?{powerTap}:{powerTap,accuracyTap:2256}
      now+=taps.accuracyTap??powerTap
      v=request({op:'finish',card:started.card,key:id(),attempt,...taps})
      const e=v.me.shots.at(-1)
      assert.deepEqual(e.trace,strike(h,before,{club,aim,...taps},()=>0).trace)
      assert.deepEqual(request({op:'read',card:v.card}).me,v.me)
      assert.equal(v.h.hash,course.hash)
      now=v.me.ready+1
    }
    play(0,-2.55,1020)
    const b=v.me.ball
    assert.equal(b.ground,'fairway')
    play(4,bearing(b.p,h.pin)-1.4,Math.round(1200*(dist(b.p,h.pin)-4)/110*100/b.range[1]))
    const green=v.me.ball
    assert.equal(green.ground,'green')
    // Wind and uphill carry can leave a longer putt. Search the full
    // legal meter through the real reducer, including the last third.
    search:for(let n=-25;n<=25;n++){
      const aim=bearing(green.p,h.pin)+n
      for(let powerTap=5;powerTap<=meterTime(h,5);powerTap+=5){
        if(strike(h,green,{club:5,aim,powerTap},()=>0).holed){
          play(5,aim,powerTap)
          break search
        }
      }
    }
    assert.equal(v.phase,'complete')
    assert.equal(v.me.score,3)
    assert(v.me.shots[2].holed)
  }
})
