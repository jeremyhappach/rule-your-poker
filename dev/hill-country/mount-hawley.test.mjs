import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomBytes,randomUUID as id} from 'node:crypto'
import {validate,freeze,hill} from '../../server/hillCountry/import.mjs'
import {exercise} from '../../server/hillCountry/practice.mjs'
import {bearing,dist,elevation,grade,inside,strike,surface} from '../../src/lib/hillCountry/rules.mjs'
import {lens} from './mount-hawley/scene.mjs'

const input=JSON.parse(readFileSync(new URL('./mount-hawley/hole-1.json',import.meta.url)))
const course=validate(input)
const preview=tee=>({...freeze(course,tee),practice:'preview'})

test('survey renderer follows the route, omits the pond and neighboring sand, and keeps all markers inside the deck',()=>{
  for(const [idx,yards] of [326,312,312,300].entries()){
    const h=preview(idx),{route,deck,crowns}=h.scene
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
      for(const [x,y,r] of crowns)assert(camera.relative([x,y])[0]>r)
    }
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
    // Find a playable putt through the real reducer. No fixture completion.
    search:for(let n=-25;n<=25;n++){
      const aim=bearing(green.p,h.pin)+n
      for(let powerTap=220;powerTap<=800;powerTap+=5){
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
