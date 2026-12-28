import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {peoria,mount,freeze,reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {PEORIA,configuration,order,holeNumber,roundCard,golfTees} from '../../src/lib/hillCountry/rounds.mjs'
import {elevation,dist,rest,strike,bearing,inside} from '../../src/lib/hillCountry/rules.mjs'
import {opening} from './opening.mjs'
import {aerialPixel} from './mount-hawley/scene.mjs'

const flight={version:'terrain/3',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}
const config={...configuration(0,18,'front',PEORIA),flight}
test('Gold card, measured corridor directions and 72 recovery plans stay bound to Peoria',()=>{
 const sql=readFileSync('supabase/migrations/20261228234108_links_country_club_of_peoria.sql','utf8')
 const plans=JSON.parse(sql.split('$data$')[1])
 assert.deepEqual(peoria.holes.map(h=>h.tees[0].yards),[361,504,519,140,393,385,279,516,157,295,420,176,602,353,312,335,211,274])
 assert.deepEqual(peoria.holes.map(h=>h.par),[4,5,5,3,4,4,4,5,3,4,4,3,5,4,4,4,3,4])
 assert.deepEqual(peoria.holes.map(h=>h.handicap),[3,11,9,15,7,1,17,5,13,14,4,10,2,8,16,12,6,18])
 assert.deepEqual(golfTees(PEORIA).map((_,i)=>peoria.holes.reduce((s,h)=>s+h.tees[i].yards,0)),[6232,6016,5319,5075])
 assert.equal(new Set(peoria.holes.map(h=>h.scene.ways.green)).size,18)
 assert.equal(peoria.holes.flatMap(h=>h.sand).length,51)
 assert.deepEqual(peoria.holes.filter(h=>h.water.length).map(h=>h.number),[13])
 for(const [i,item] of peoria.holes.entries()){
   const h=freeze(peoria,0,0,i,config)
   assert.equal(h.scene.ways.green,item.scene.ways.green)
   assert.deepEqual(h.tees.map(t=>t.name),golfTees(PEORIA))
   h.scene.route.forEach((p,j)=>assert(dist(aerialPixel(h,p),h.scene.routePixels[j])<.01))
   for(const [t,tee] of h.tees.entries()){
     const path=[tee.at,...h.scene.route.slice(1,-1),h.pin]
     assert(Math.abs(path.slice(1).reduce((s,p,j)=>s+dist(path[j],p),0)-tee.yards)<.01)
     assert(tee.deckOffset<=2.2)
     assert.deepEqual(plans[i][t],JSON.parse(JSON.stringify(opening(t,0,peoria,i))))
   }
   for(const crown of h.scene.crowns)assert(![h.fairway,h.green,...h.sand,...h.scene.decks].some(ring=>inside(ring,crown)))
 }
})
test('Async ordinal, frozen card and resumed geometry respect the selected course on either nine',()=>{
 for(const side of ['front','back'])for(const length of [3,6,9,18]){
   const cfg={...configuration(2,length,side,PEORIA),flight}
   for(const [i,n] of order(cfg).entries()){
     const h=roundCard(peoria,2,n,cfg)
     assert.equal(holeNumber(cfg,i+1),n)
     assert.deepEqual(resolveHole(reference(h,2)),h)
     const started=linksStep(null,cfg,'match','user',{type:'start'},100,5000,i+1)
     assert.deepEqual(started.h,h)
     assert.notEqual(started.h.hash,mount.hash)
   }
 }
 assert.throws(()=>configuration(0,18,'front','unknown'))
})
test('the same full swing sees the downhill carry and uphill finish on the new survey',()=>{
 for(const [n,sign] of [[3,-1],[16,1]]){
  const h=roundCard(peoria,0,n,config),b=rest(h,h.tee.at,()=>0,true)
  assert(sign*(elevation(h,h.pin)-elevation(h,b.p))*3>52)
  const hit=hole=>strike(hole,b,{club:0,aim:bearing(b.p,h.scene.route[1]),powerTap:1200,accuracyTap:2256},()=>0)
  const flat={...h,terrain:{...h.terrain,survey:{...h.terrain.survey,yards1024:Buffer.alloc(h.terrain.survey.width*h.terrain.survey.height*2).toString('base64')}}}
  const carry=hole=>dist(b.p,hit(hole).trace[49].slice(1,3))
  assert((carry(flat)-carry(h))*sign>1)
 }
})
