import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coyote,freeze,reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {MOUNT,PEORIA,COYOTE,configuration,order,holeNumber,roundCard,golfTees} from '../../src/lib/hillCountry/rounds.mjs'
import {elevation,dist,rest,strike,bearing,inside,surface} from '../../src/lib/hillCountry/rules.mjs'
import {pinElevation} from '../../src/components/hillCountry/contours.mjs'
import {opening} from './opening.mjs'
import {aerialPixel} from './mount-hawley/scene.mjs'

const flight={version:'terrain/3',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}
const config={...configuration(0,18,'front',COYOTE),flight}
test('rated order, five tee rows and all 90 recovery templates',()=>{
 const sql=readFileSync('supabase/migrations/20261229003810_links_coyote_creek.sql','utf8')
 const plans=JSON.parse(sql.split('$data$')[1])
 const holes=coyote.holes
 assert.deepEqual(holes.map(h=>h.par),[4,4,5,4,4,3,4,4,4,4,3,5,3,5,4,4,4,4])
 assert.deepEqual(holes.map(h=>h.handicap),[15,1,7,13,3,9,11,17,5,4,12,16,6,10,18,2,14,8])
 const rows=[[336,435,546,307,369,160,320,264,449,404,141,563,200,589,375,434,344,431],
  [309,414,524,285,345,133,295,258,419,368,136,527,189,523,356,407,317,384],
  [285,402,494,260,330,114,265,250,349,358,128,496,166,502,331,371,300,336],
  [247,318,438,231,280,83,180,208,319,270,122,414,118,412,273,306,255,295],
  [336,414,546,307,369,160,320,264,419,368,141,563,200,523,375,407,344,384]]
 assert.deepEqual(golfTees(COYOTE).map((_,t)=>holes.map(h=>h.tees[t].yards)),rows)
 assert.deepEqual(rows.map(row=>row.reduce((a,b)=>a+b)),[6667,6189,5737,4769,6440])
 assert.equal(new Set(holes.map(h=>h.scene.ways.green)).size,17)
 assert.equal(holes[0].scene.ways.green,holes[6].scene.ways.green)
 // The sand in the waist of the shared green occupies image rows 722-736.
 assert(aerialPixel(holes[0],holes[0].pins[0])[1]>738)
 assert(aerialPixel(holes[6],holes[6].pins[0])[1]<721)
 for(const [i,h] of holes.entries()){
  assert.deepEqual(h.tees.map(t=>t.name),golfTees(COYOTE))
  const mixed=h.tees[4]
  assert.deepEqual(mixed.at,h.tees[[2,9,10,14,16,18].includes(i+1)?1:0].at)
  assert(h.scene.paths.length)
  h.scene.route.forEach((p,j)=>assert(dist(aerialPixel(h,p),h.scene.routePixels[j])<.01))
  for(const [t,tee] of h.tees.entries()){
   assert(h.scene.decks.some(p=>inside(p,tee.at)))
   const path=[tee.at,...h.scene.route.slice(1,-1),h.pins[0]]
   assert(Math.abs(path.slice(1).reduce((s,p,j)=>s+dist(path[j],p),0)-tee.yards)<.5)
   assert.deepEqual(plans[i][t],JSON.parse(JSON.stringify(opening(t,0,coyote,i))))
  }
  for(const crown of h.scene.crowns)assert(![h.fairway,...h.fairwayIslands,h.green,...h.sand,...h.water,...h.scene.decks].some(ring=>inside(ring,crown)))
 }
})
test('Back wraps, saved holes and Async keep the combo marker. Other courses reject tee 5',()=>{
 for(const hash of [MOUNT,PEORIA])assert.throws(()=>configuration(4,9,'front',hash))
 assert.throws(()=>configuration(5,9,'front',COYOTE))
 for(const side of ['front','back'])for(const length of [3,6,9,18]){
  const cfg={...configuration(4,length,side,COYOTE),flight}
  for(const [i,n] of order(cfg).entries()){
   const h=freeze(coyote,4,0,n-1,cfg)
   assert.equal(holeNumber(cfg,i+1),n)
   assert.deepEqual(resolveHole(reference(h,4)),h)
   const started=linksStep(null,cfg,'match','user',{type:'start'},100,5000,i+1)
   assert.deepEqual(started.h,h)
  }
 }
})
test('landing terrain and signed elevation agree with the real slopes',()=>{
 for(const [n,sign] of [[3,-1],[7,1],[16,-1]]){
  const h=roundCard(coyote,0,n,config),b=rest(h,h.tee.at,()=>0,true)
  assert.match(pinElevation(h,b.p),sign>0?/uphill/:/downhill/)
  const hit=hole=>strike(hole,b,{club:0,aim:bearing(b.p,h.scene.route[1]),powerTap:1200,accuracyTap:2256},()=>0)
  const flat={...h,terrain:{...h.terrain,survey:{...h.terrain.survey,yards1024:Buffer.alloc(h.terrain.survey.width*h.terrain.survey.height*2).toString('base64')}}}
  const carry=hole=>dist(b.p,hit(hole).trace[49].slice(1,3))
  assert((carry(flat)-carry(h))*sign>1)
 }
 const ravine=roundCard(coyote,0,17,config)
 assert(3*(elevation(ravine,ravine.tee.at)-elevation(ravine,[0,130]))>54)
 for(const [n,f] of [[8,.25],[13,.53]]){
  const h=roundCard(coyote,0,n,config)
  assert.equal(surface(h,h.tee.at.map((p,i)=>p+(h.pin[i]-p)*f)),'water')
 }
})
