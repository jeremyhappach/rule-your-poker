import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {areaSurveys,freeze,reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {configuration,order,holeNumber,golfTees,golfTitle} from '../../src/lib/hillCountry/rounds.mjs'
import {inside,surface,dist,elevation} from '../../src/lib/hillCountry/rules.mjs'
import {opening} from './opening.mjs'
import {aerialPixel} from './mount-hawley/scene.mjs'

const flight={version:'terrain/5',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}
const sql=readFileSync('supabase/migrations/20261229171448_links_peoria_four_courses.sql','utf8')
const {base,refs}=JSON.parse(sql.split('$data$')[1])
const cards={
 donovan:{tee:'Blue',pars:'453444444444434543',
  yards:[352,513,220,376,352,420,410,345,393,314,418,370,316,158,320,521,327,183],
  hcp:[15,1,9,13,11,3,5,17,7,16,4,6,14,10,18,2,12,8]},
 madison:{tee:'Blue',pars:'454344344444344434',
  yards:[329,532,386,185,339,376,221,354,315,352,336,319,156,298,264,275,111,328],
  hcp:[13,1,5,17,11,7,3,9,15,2,6,10,16,8,14,12,18,4]},
 kellogg:{tee:'Blue',pars:'454354434453444354',
  yards:[371,540,405,150,518,353,409,224,383,394,552,193,428,411,343,209,500,392],
  hcp:[13,1,5,17,15,9,3,7,11,12,4,14,2,6,18,16,8,10]},
 weaverridge:{tee:'Gold',pars:'545344434453444435',
  yards:[535,385,514,182,382,382,428,194,376,413,489,223,427,362,449,401,178,556],
  hcp:[3,13,7,17,9,5,1,15,11,8,10,12,4,16,2,14,18,6]}
}
const spans={
 donovan:{12:[68],14:[88,118]},
 madison:{},
 kellogg:{5:[94],6:[159,290,307],7:[102],9:[342],10:[72,353],11:[125],17:[360]},
 weaverridge:{5:[120],6:[335],7:[90],10:[366],11:[189,374],13:[34],17:[90],18:[170,322]}
}

test('each survey has exactly one corresponding database entry',()=>{
 assert.deepEqual(areaSurveys.map(c=>c.id).sort(),Object.keys(cards).sort())
 assert.deepEqual(Object.keys(refs).sort(),areaSurveys.map(c=>c.hash).sort())
})
for(const course of areaSurveys){
 const {id,holes,hash}=course
 test(id+' scorecard, terrain, tee placement and immutable opening plans',()=>{
  const {tee,pars,yards,hcp}=cards[id]
  assert(golfTitle(hash).toLowerCase().startsWith(id))
  assert.deepEqual(golfTees(hash),[tee])
  assert.throws(()=>configuration(1,9,'front',hash))
  assert.deepEqual(holes.map(h=>h.handicap),hcp)
  assert.deepEqual(holes.map(h=>h.par),Array.from(pars,Number))
  assert.deepEqual(holes.map(h=>h.tees[0].yards),yards)
  for(const [i,h] of holes.entries()){
   const [marker]=h.tees,[pin]=h.pins,route=h.scene.route
   assert.deepEqual(h.tees.map(t=>t.name),[tee])
   assert(inside(h.scene.deck,marker.at))
   assert.equal(surface(h,pin),'green')
   assert.deepEqual({...base,hole:refs[hash][i]},JSON.parse(JSON.stringify(opening(0,0,course,i))))
   assert(Math.abs(route.slice(1).reduce((s,p,j)=>s+dist(route[j],p),0)-marker.yards)<.15)
   for(const [j,p] of route.entries())assert(dist(aerialPixel(h,p),h.scene.routePixels[j])<.1)
   assert(Number.isFinite(elevation(h,pin)))
  }
 })
 test(id+' route crossings',()=>{
  for(const h of holes){
   const route=h.scene.route,groups=[]
   let yards=0,wet=false
   for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],d=dist(a,b)
    for(let y=0;y<d;y++){
     const p=a.map((v,k)=>v+(b[k]-v)*y/d)
     const inWater=surface(h,p)==='water'
     if(inWater&&!wet)groups.push([])
     if(inWater)groups.at(-1).push(Math.round(yards+y))
     wet=inWater
    }
    yards+=d
   }
   const expected=spans[id][h.number]??[]
   assert.equal(groups.length,expected.length,'Crossings on '+h.number)
   groups.forEach((group,i)=>assert(group.includes(expected[i]),'Carry on '+h.number))
  }
 })
 test(id+' recovery and Async starts preserve all eight orders and flight settings',()=>{
  for(const side of ['front','back'])for(const length of [3,6,9,18]){
   const cfg={...configuration(0,length,side,hash),flight}
   for(const [i,n] of order(cfg).entries()){
    assert.equal(n,1+(i+(side==='back'?9:0))%18)
    const h=freeze(course,0,0,n-1,cfg)
    assert.equal(holeNumber(cfg,i+1),n)
    assert.deepEqual(resolveHole(reference(h,0)),h)
    const started=linksStep(null,cfg,'match','user',{type:'start'},100,5000,i+1)
    assert.deepEqual(started.h,h)
   }
  }
 })
}
