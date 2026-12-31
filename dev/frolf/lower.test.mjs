import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bradley,discField,freezeDisc} from '../../server/frolf/competition.mjs'
import {resolveHole} from '../../server/hillCountry/import.mjs'
import {LOWER_855,OPEN_FAIRWAYS} from '../../src/lib/frolf/identity.mjs'
import {lower,selection} from '../../src/lib/frolf/rounds.mjs'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {lowerHoles} from '../../src/lib/frolf/lower/model.mjs'
import {classicMesh} from '../../src/components/frolf/lower/scene.mjs'
import {isGroup,listener,projectGroup,nearPass} from '../../src/components/frolf/lower/park-groups.mjs'
import {actorsMesh,Draw,passplan} from '../../src/components/frolf/lower/park-people.mjs'
import {inside} from '../../src/lib/hillCountry/rules.mjs'

const survey=JSON.parse(readFileSync('src/lib/hillCountry/lower-855.json'))
const holes=lowerHoles(survey)
const settings={rounds:18,side:'front',putt:'fixed/2',loft:'angle/1',discFlight:'bag/2',difficulty:'medium',woods:LOWER_855}
const open=(i,woods=LOWER_855)=>freezeDisc(bradley,0,0,i,{...settings,woods})
const play=field=>simulate(field.tee,[0,0],{disc:'xclone',style:'backhand',power:1,angle:0,aim:field.teeAim},undefined,field)

test('all 18 Lower Bradley pins, scorecards, terrain and flight agree across admission, client and resume',()=>{
  assert.equal(Math.round(lower.holes.reduce((n,h)=>n+h.feet,0)),6560)
  assert.deepEqual(selection(lower,3,'back').holes.map(h=>h.number),[10,11,12])
  let caught=0
  for(const [index,data] of holes.entries()){
    const h=open(index)
    assert.equal(h.courseId,'bradley-lower')
    assert.equal(h.version,855)
    assert.deepEqual(h.pin,[0,lower.holes[index].feet/3])
    const field=discField(resolveHole(JSON.parse(JSON.stringify(h))))
    const client=withRoundRules(fieldFor(data),h.round)
    assert.equal(field.par,3)
    assert.equal(field.hazard(field.pin),null)
    assert.equal(field.hazard(field.tee),null)
    const shot=play(field)
    assert.deepEqual(shot,play(client))
    assert.ok(shot.trace.every(p=>p.every(Number.isFinite)))
    if(shot.events.some(e=>e.part))caught++
    if(index===4)assert.ok(field.teeAim>20)
  }
  assert.ok(caught>0)
  assert.ok(classicMesh(discField(open(0))).vertices.every(Number.isFinite))
})

test('a saved 1998 round retains its old basket and cannot acquire revision 855 by changing its tag',()=>{
  const legacy=open(0,OPEN_FAIRWAYS),current=open(0)
  assert.equal(legacy.pin[1],67.448)
  assert.equal(Math.round(current.pin[1]*3),443)
  assert.throws(()=>resolveHole({...legacy,round:current.round}))
  assert.throws(()=>resolveHole({...current,round:legacy.round}))
  assert.throws(()=>withRoundRules(fieldFor(holes[0]),legacy.round))
  assert.deepEqual(discField(resolveHole(legacy)).pin,legacy.pin)
})

test('both groups remain inside the same survey polygons, react and animate without changing a throw',()=>{
  const field=discField(open(0)),adjacent=discField(open(1))
  const groups=field.features.filter(isGroup)
  const before=play(field)
  assert.equal(groups.length,2)
  for(const f of groups){
    const g=projectGroup(f,field),other=projectGroup(f,adjacent)
    const xy=g.target.slice(0,2).map(v=>Math.round(v*3))
    assert.deepEqual(xy,g.ring?[25,37]:[-29,309])
    assert.equal(g.actors.length,g.ring?5:7)
    assert.equal(field.hazard(g.target),null)
    for(const [i,a] of g.actors.entries()){
      const world=field.world(a.base)
      assert.ok(inside(f.points,world))
      assert.ok(Math.hypot(...adjacent.world(other.actors[i].base).map((x,j)=>x-world[j]))<1e-7)
    }
    const [x,y,z]=g.actors[0].base
    assert.ok(nearPass(g.actors[0],[[0,x-4,y,z+1],[60,x+4,y,z+1]],g.ring).strength>.8)
    const ear=eye=>listener({eye,right:[1,0,0]},g.target).gain
    assert.ok(ear(g.target)>ear([x+16,y,z]))
    assert.equal(ear([x+40,y,z]),0)
    if(g.ring)g.passes=passplan(g.actors,field.height)
    const mesh=new Draw()
    const first=actorsMesh(mesh,g,0,field.height,0,false).slice()
    const next=actorsMesh(mesh,g,.75,field.height,750,false)
    assert.ok(next.length>0&&next.every(Number.isFinite)&&first.some((v,i)=>v!==next[i]))
  }
  const clean={...survey,features:survey.features.filter(f=>!isGroup(f))}
  assert.deepEqual(play(withRoundRules(fieldFor(lowerHoles(clean)[0]),settings)),before)
})
