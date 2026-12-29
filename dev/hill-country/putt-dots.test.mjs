import test from 'node:test'
import assert from 'node:assert/strict'
import {coyote,mount,peoria} from '../../server/hillCountry/import.mjs'
import {configuration,roundCard} from '../../src/lib/hillCountry/rounds.mjs'
import {move,rest} from '../../src/lib/hillCountry/rules.mjs'
import {puttRows,puttDots,terrainDots} from '../../src/components/hillCountry/puttDots.mjs'

const screen=([x,y])=>[195+x*30,480-y*30]
const green=[[-30,-30],[30,-30],[30,30],[-30,30]]
function sample(slope){
  const h={slope,green,pin:[0,10]}
  const points=[]
  const c={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},
    arc(x,y,r){points.push([x,y,r])}}
  const flow=puttDots(c,h,[0,0],screen,11,1,()=>{})
  const fixed=points.splice(0)
  function at(time){
    flow(time)
    const frame=points.splice(0)
    assert(frame.every(p=>p.every(Number.isFinite)))
    return frame
  }
  return {flow,fixed,at}
}

test('level dots stay on the mesh without any animation or blank rows',()=>{
  const {flow,fixed}=sample([0,0])
  assert.equal(flow,undefined)
  assert.equal(fixed.length,40)
  assert.equal(new Set(fixed.map(p=>p[1])).size,10)
  assert(fixed.every(([x])=>Math.abs(x-195)>8))
})

test('steeper breaks travel faster, straight inclines move only downhill',()=>{
  function change(slope){
    const {at,fixed}=sample(slope)
    assert.equal(fixed.length,0)
    const [x,y]=at(0)[0],[u,v]=at(100)[0]
    return [u-x,v-y]
  }
  const [gentle,y]=change([-1,0]),[strong]=change([-3,0])
  assert.equal(y,0)
  assert(strong>gentle&&gentle>0)
  assert(change([1,0])[0]<0)
  const [a,up]=change([0,2]),[b,down]=change([0,-2])
  assert(a===0&&b===0&&up>0&&down<0)
})

test('the three approved lines read a right break, a double break and a downhill finish',()=>{
  const read=(course,hole,feet,bearing)=>{
    const config={...configuration(0,18,'front',course.hash),
      flight:{version:'terrain/5',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}}
    const h=roundCard(course,0,hole,config)
    const b=rest(h,move(h.pin,bearing,feet/3),()=>0)
    return puttRows(h,b.p,screen,11)
  }
  const single=read(coyote,10,20,210)
  assert(single.every(r=>r.kind==='break'&&r.side>0))
  const double=read(mount,13,18,255)
  assert(double.slice(0,4).every(r=>r.side<0))
  assert(double.slice(-4).every(r=>r.side>0))
  const finish=read(peoria,17,24,315)
  assert(finish.slice(0,5).every(r=>r.kind==='break'&&r.side>0))
  assert(finish.slice(-4).every(r=>r.kind==='straight'&&r.along>0))
})

test('approach dots follow each projected downhill vector with stable spacing and still flats',()=>{
  const points=[]
  const c={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(x,y){points.push([x,y])}}
  const flow=terrainDots(c,{},[[0,0],[.01,0],[0,3],[0,6]],([x,y])=>[20*y,20*x],1,()=>{},
    (_,p)=>[p[1]===0?2:p[1]===3?-2:0,0])
  flow(0)
  const first=points.splice(0)
  assert.equal(first.length,3)
  flow(100)
  assert.ok(points[0][1]<first[0][1]&&points[1][1]>first[1][1])
  assert.deepEqual(points[2],first[2])
})
