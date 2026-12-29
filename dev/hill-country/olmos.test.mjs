import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {olmos,freeze,reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {OLMOS,configuration,order,holeNumber,golfTees,golfTitle} from '../../src/lib/hillCountry/rounds.mjs'
import {inside,surface,dist,elevation} from '../../src/lib/hillCountry/rules.mjs'
import {opening} from './opening.mjs'
import {aerialPixel} from './mount-hawley/scene.mjs'

const holes=olmos.holes
const flight={version:'terrain/4',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}
test('the Trail Blue card, permanent targets and all 18 immutable opening plans',()=>{
 const sql=readFileSync('supabase/migrations/20261229013107_links_olmos_basin.sql','utf8')
 const plans=JSON.parse(sql.split('$data$')[1])
 assert.equal(golfTitle(OLMOS),'Olmos Basin')
 assert.deepEqual(golfTees(OLMOS),['Blue'])
 assert.throws(()=>configuration(1,9,'front',OLMOS))
 assert.deepEqual(holes.map(h=>h.handicap),[7,3,9,1,11,17,5,13,15,4,12,10,8,18,2,14,6,16])
 assert.deepEqual(holes.map(h=>h.par),[4,4,3,4,5,3,4,4,5,4,4,3,4,4,4,4,4,5])
 assert.deepEqual(holes.map(h=>h.tees[0].yards),[392,405,203,380,508,149,363,361,511,397,337,176,373,290,411,350,399,497])
 const targets=[[229,1398],[205,1791],[500,1573],[838,1234],[619,1785],[651,1649],[293,1816],[156,1422],[344,941],[760,610],[397,405],[586,489],[818,654],[726,1017],[618,1435],[554,1038],[485,1495],[451,1022]]
 const tees=[[378,1020],[314,1389],[332,1704],[656,1589],[868,1323],[572,1784],[570,1584],[138,1793],[113,1391],
  [545,947],[646,606],[449,365],[602,413],[809,724],[668,1018],[568,1398],[492,1078],[406,1533]]
 for(const [i,h] of holes.entries()){
  const [tee]=h.tees,[pin]=h.pins,route=h.scene.route
  assert.deepEqual(h.tees.map(t=>t.name),['Blue'])
  assert(inside(h.scene.deck,tee.at))
  assert(dist(aerialPixel(h,tee.at),tees[i])<1)
  assert(dist(aerialPixel(h,pin),targets[i])<.1)
  assert.equal(surface(h,pin),'green')
  assert.deepEqual(plans[i],[JSON.parse(JSON.stringify(opening(0,0,olmos,i)))])
  assert(Math.abs(route.slice(1).reduce((s,p,j)=>s+dist(route[j],p),0)-tee.yards)<.1)
  const [dx,dy]=aerialPixel(h,route[1]).map((v,k)=>v-h.scene.routePixels[0][k])
  assert(Math.abs((Math.atan2(dx,-dy)*180/Math.PI+360)%360-h.scene.compass)<.01)
  assert(Number.isFinite(elevation(h,pin)))
 }
})

test('Blue carries and creek sides follow the actual route, including both crossings on 17',()=>{
 const spans={2:[46],4:[44],5:[269],8:[316],13:[308],15:[67],16:[274],17:[129,338],18:[102]}
 for(const h of holes){
  const route=h.scene.route
  const groups=[]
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
  const expected=spans[h.number]??[]
  assert.equal(groups.length,expected.length,'Crossings on '+h.number)
  groups.forEach((group,i)=>assert(group.includes(expected[i]),'Carry on '+h.number))
 }
 assert.equal(holes[16].sand.length,0)
 assert(holes[1].scene.route[1][0]<0) // right turn after carrying the creek
 for(const h of [holes[1],holes[3],holes[6]])assert(elevation(h,h.pins[0])>elevation(h,h.tees[0].at))
})

test('Blue recovery and Async starts preserve all eight orders and frozen spin settings',()=>{
 for(const side of ['front','back'])for(const length of [3,6,9,18]){
  const cfg={...configuration(0,length,side,OLMOS),flight}
  for(const [i,n] of order(cfg).entries()){
   assert.equal(n,1+(i+(side==='back'?9:0))%18)
   const h=freeze(olmos,0,0,n-1,cfg)
   assert.equal(holeNumber(cfg,i+1),n)
   assert.deepEqual(resolveHole(reference(h,0)),h)
   const started=linksStep(null,cfg,'match','user',{type:'start'},100,5000,i+1)
   assert.deepEqual(started.h,h)
  }
 }
})
