import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mount,peoria,coyote,olmos} from '../../server/hillCountry/import.mjs'
import {practiceCard} from '../../server/hillCountry/practice.mjs'
import {configuration,roundCard} from '../../src/lib/hillCountry/rounds.mjs'
import {flight,rest,puttingFlight,spinFlight} from '../../src/lib/hillCountry/rules.mjs'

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
  assert.equal(practiceCard(randomUUID(),randomUUID(),'tiered',0).h.practiceFlight,puttingFlight)
  for(const course of [mount,peoria,coyote,olmos]){
    const shoot=version=>{
      const h=card(course,version)
      return flight(h,rest(h,h.tee.at,()=>0,true),{club:0,aim:0,powerTap:1200,accuracyTap:2256,spin:[.6,-.8]})
    }
    assert.deepEqual(shoot(puttingFlight),shoot(spinFlight))
  }
})
