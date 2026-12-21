import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as id} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {hawley,mount,hill,freeze,resolveHole,validate} from '../../server/hillCountry/import.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {aerialPixel,ground,lens} from './mount-hawley/scene.mjs'
import {practiceNine} from './mount-hawley/round.mjs'
import {asyncHole,swing} from './mount-hawley/strokes.mjs'
import {opening} from './opening.mjs'
import {dist,inside,elevation,grade,surface,rest,strike,bearing} from '../../src/lib/hillCountry/rules.mjs'

const config={version:hawley.rules,course:hawley.hash,rounds:9,pin:0}
const load=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const nearly=(a,b,tolerance=.001)=>assert(Math.abs(a-b)<tolerance,`${a} vs ${b}`)
const info=hawley.sources.scorecard.holes
test('the approved first hole, original game and all 18 source rows remain intact',()=>{
  assert.deepEqual(hawley.holes[0],JSON.parse(load('./mount-hawley/hole-1.json')).holes[0])
  assert.equal(hill.hash,'80b069cac4283e9f1892f5f0200210af57f13efc6655f30829659f8027583b30')
  assert.equal(info.length,18)
  assert.equal(info.slice(0,9).reduce((a,h)=>a+h.par,0),36)
  const sums=rows=>['black','white','gold','red'].map(tee=>rows.reduce((a,h)=>a+h.yards[tee],0))
  assert.deepEqual(sums(info.slice(0,9)),[3273,3160,2952,2643])
  assert.deepEqual(sums(info.slice(9)),[3086,2895,2667,2437])
  assert.throws(()=>validate(hawley))
  assert.throws(()=>linksStep(null,{...config,tee:1,rounds:1},id(),id(),{type:'start'},0,10000))
  assert.throws(()=>linksStep(null,{...config,tee:1},id(),id(),{type:'start'},0,10000,10))
})

test('release references and 36 recovery timelines match the exact server engine',()=>{
  assert(load('../../src/lib/hillCountry/front.ts').includes(hawley.hash))
  const templates=JSON.parse(load('../../supabase/migrations/20261221213037_links_mount_hawley_front.sql').split('$data$')[1])
  for(const [i,h] of hawley.holes.entries())for(const t of h.tees.keys()){
    assert.deepEqual(templates[i][t],opening(t,0,hawley,i))
    assert.deepEqual(resolveHole(templates[i][t].hole),freeze(hawley,t,0,i))
  }
})

for(const course of [hawley,mount])test('v'+course.version+' survey, lie polygons, grades, aerial and camera agree for all tees',()=>{
  for(const [index,hole] of course.holes.entries()){
    assert.equal(hole.par,info[index].par)
    for(const tee of hole.tees.keys()){
      const h=freeze(course,tee,0,index),{route,routePixels,dogleg,deck,decks}=h.scene
      assert((decks??[deck]).some(a=>inside(a,h.tee.at)))
      assert.equal(surface(h,h.pin),'green')
      assert.equal(h.tee.yards,info[index].yards[h.tee.name.toLowerCase()])
      const path=[h.tee.at,...(dogleg?route.slice(1,-1):[]),h.pin]
      nearly(path.slice(1).reduce((n,p,i)=>n+dist(p,path[i]),0),h.tee.yards)
      const cam=lens(h,{ground:'tee',p:h.tee.at},390,580)
      nearly(cam.relative(route[0])[0],cam.relative(route[1])[0])
      route.forEach((p,i)=>nearly(dist(aerialPixel(h,p),routePixels[i]),0,.03))
      for(const p of [...path,...h.green,...h.fairway,...h.fairwayIslands?.flat()??[],...h.sand.flat(),...h.water.flat()]){
        assert(inside(h.bounds,p),h.number+' bounds '+p)
        nearly(ground(h,p),elevation(h,p))
      }
      const [x,y]=h.pin
      const [dx,dy]=grade(h,h.pin)
      nearly(dx,(elevation(h,[x+.1,y])-elevation(h,[x-.1,y]))*500)
      nearly(dy,(elevation(h,[x,y+.1])-elevation(h,[x,y-.1]))*500)
      for(const p of h.relief)assert(['fairway','rough'].includes(surface(h,p)))
      for(const type of ['water','sand'])for(const ring of h[type]){
        const [a,b]=ring[0]
        assert(ring.some(([x,y])=>surface(h,[(x+a)/2,(y+b)/2])===type))
      }
    }
  }
})

test('a short ninth over the pond takes one water penalty and legal relief',()=>{
  const h=freeze(hawley,1,0,8),b=rest(h,h.tee.at,()=>0,true)
  const shot={club:0,powerTap:310,accuracyTap:2256,aim:bearing(b.p,h.pin)}
  const hit=strike(h,b,shot,()=>0)
  assert.equal(hit.hazard,'water')
  assert.equal(hit.penalty,1)
  assert(!['water','out'].includes(surface(h,hit.after.p)))
  assert.deepEqual(strike(h,b,shot,()=>0),hit)
})

for(const tee of [0,1,2,3])test('complete Practice and Async with actual swings from tee '+tee,()=>{
  const user=id(),round=practiceNine(user),game=id()
  let time=0
  const send=({type,...args})=>round({op:type,id:game,...args},time)
  let v=send({type:'preview',tee,hole:1})
  const scores=[]
  for(let hole=1;hole<=9;hole++){
    assert.equal(v.h.number,hole)
    assert.deepEqual(v.prior,scores)
    while(!v.me.done){
      const [start,end]=swing(v.h,v.me)
      const active=send({...start,hole})
      assert.equal(active.me.attempt.key,start.key)
      time+=end.accuracyTap??end.powerTap
      v=send({...end,hole,attempt:start.key})
      time=v.me.ready+1
    }
    assert.equal(v.phase,'complete')
    scores.push(v.me.score)
    const sealed=asyncHole({...config,tee},game,user,hole)
    assert.equal(sealed.phase,'stage_complete')
    assert.equal(sealed.h.number,hole)
    assert.equal(sealed.h.hash,hawley.hash)
    assert.equal(sealed.score,sealed.card.shots.at(-1).score)
    assert(v.me.shots.at(-1).holed||v.me.score===8)
    if(hole<9)v=send({type:'next',hole})
  }
  assert.equal(scores.length,9)
})
