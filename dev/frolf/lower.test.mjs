import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bradley,discField,freezeDisc} from '../../server/frolf/competition.mjs'
import {resolveHole} from '../../server/hillCountry/import.mjs'
import {LOWER_855,LOWER_910,OPEN_FAIRWAYS} from '../../src/lib/frolf/identity.mjs'
import {SHOT_MODES} from '../../src/lib/frolf/discs.mjs'
import {lower,lower910,selection} from '../../src/lib/frolf/rounds.mjs'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {lowerHoles} from '../../src/lib/frolf/lower/model.mjs'
import {classicMesh} from '../../src/components/frolf/lower/scene.mjs'
import {isGroup,listener,projectGroup,nearPass} from '../../src/components/frolf/lower/park-groups.mjs'
import {actorsMesh,Draw,passplan} from '../../src/components/frolf/lower/park-people.mjs'
import {sceneActors,sceneFurniture} from '../../src/components/frolf/lower/park-scenes.mjs'
import {withParkGroups} from '../../src/components/frolf/lower/park-placements.mjs'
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

test('910 resumes its own fields and group locations while 855 keeps the original tees',()=>{
  const project=JSON.parse(readFileSync('src/lib/hillCountry/lower-910.json'))
  const cfg={...settings,woods:LOWER_910,discFlight:SHOT_MODES}
  assert.throws(()=>lowerHoles({...project,version:911}))
  assert.equal(Math.round(lower910.holes.reduce((sum,h)=>sum+h.feet,0)),6390)
  const expected=[['hackySack',1,-13,35],['hackySack',18,-13,40],['drumCircle',18,-22,382],
    ['bubbleBlanket',4,10,29],['guitarsAndTwirls',8,16,51]]
  for(const [index,data] of lowerHoles(project).entries()){
    const h=freezeDisc(bradley,0,0,index,cfg),old=open(index)
    assert.equal(h.version,910)
    assert.deepEqual(h.pin,[0,lower910.holes[index].feet/3])
    assert.equal(h.pin[1]!==old.pin[1],[6,11].includes(index+1))
    assert.throws(()=>resolveHole({...h,round:old.round}))
    assert.throws(()=>resolveHole({...old,round:h.round}))
    const field=discField(resolveHole(JSON.parse(JSON.stringify(h))))
    const client=withRoundRules(fieldFor(data),h.round)
    assert.equal(field.hazard(field.pin),null)
    assert.equal(field.hazard(field.tee),null)
    assert.deepEqual(play(field),play(client))
    const groups=field.features.filter(isGroup)
    assert.equal(groups.length,expected.length)
    for(const [i,[kind,n,x,y]] of expected.entries()){
      if(index!==n-1)continue
      assert.equal(groups[i].kind,kind)
      const g=projectGroup(groups[i],field)
      assert.deepEqual(g.target.slice(0,2).map(v=>Math.round(v*3)),[x,y])
    }
  }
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

test('the original 855 survey retains its two group polygons and unchanged throws',()=>{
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

test('887 replaces only the visible groups and keeps all 18 signed fields intact',()=>{
  const expected=[
    ['hackySack',1,-13,35,5],['hackySack',18,-19,37,5],['drumCircle',18,-29,337,7],
    ['bubbleBlanket',4,22,28,3],['guitarsAndTwirls',8,22,50,4]
  ]
  for(let i=0;i<18;i++){
    const field=discField(open(i)),before=field.features.slice()
    const scene=withParkGroups(field),groups=scene.features.filter(isGroup)
    assert.equal(groups.length,expected.length)
    assert.deepEqual(scene.features.filter(f=>!isGroup(f)),before.filter(f=>!isGroup(f)))
    assert.deepEqual(withParkGroups(scene).features,scene.features)
    assert.deepEqual(play(scene),play(field))
    assert.deepEqual(field.features,before)
    for(const [index,[kind,n,x,y,count]] of expected.entries()){
      const f=groups[index],g=projectGroup(f,scene)
      assert.equal(f.kind,kind)
      assert.equal(g.actors.length,count)
      for(const actor of g.actors)assert.ok(inside(f.points,scene.world(actor.base)))
      if(i!==n-1)continue
      assert.deepEqual(g.target.slice(0,2).map(v=>Math.round(v*3)),[x,y])
      assert.equal(scene.hazard(g.target),null)
      if(!g.ensemble)continue
      assert.equal(f.rotation,n===4?240:180)
      assert.equal(g.ring,undefined)
      assert.ok(sceneFurniture(g,scene.height).every(Number.isFinite))
      const mesh=new Draw()
      const first=sceneActors(mesh,g,1.4,scene.height,false).slice()
      const next=sceneActors(mesh,g,1.72,scene.height,false)
      assert.ok(first.length&&first.every(Number.isFinite)&&next.every(Number.isFinite))
      assert.ok(first.some((v,k)=>v!==next[k]))
      assert.ok(sceneActors(mesh,g,2,scene.height,true).length<first.length)
      if(n===4)assert.ok(g.bubbles.length&&g.bubbles.flat().every(Number.isFinite))
      else assert.equal(g.bubbles,undefined)
    }
  }
})
