import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {bradley,discField,freezeDisc,timberCourse} from '../../server/frolf/competition.mjs'
import {BRADLEY,PARK_WOODS,CLASSIC_WOODS,OPEN_FAIRWAYS} from '../../src/lib/frolf/identity.mjs'
import {practiceStore} from '../../server/frolf/practice.mjs'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {classic,main,ledgestone,selection,total} from '../../src/lib/frolf/rounds.mjs'
import {resolveThrow,centerMs} from '../../src/lib/frolf/throws.mjs'
import {bearing,discRadius,dist,windOptions} from '../../src/lib/frolf/course.mjs'
import {classicMesh} from '../../src/components/frolf/historic.mjs'
import {resolveHole} from '../../server/hillCountry/import.mjs'
import {fields98,park98} from '../../server/frolf/round.mjs'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {passageResult} from '../../src/lib/frolf/historic.mjs'
import {puttTaps} from './competition.mjs'

test('all 18 Bradley corridors use the same trees for rendering, simulation and resume',()=>{
  const old={rounds:18,side:'front',putt:'fixed/2'}
  const current={...old,woods:PARK_WOODS}
  assert.throws(()=>freezeDisc(timberCourse,0,0,0,{...current,rounds:1}))
  assert.throws(()=>freezeDisc(bradley,0,0,0,{...current,woods:'unknown'}))
  let count=0
  for(const [i,data] of bradley.holes.entries()){
    const saved=structuredClone(freezeDisc(bradley,0,0,i,current))
    const field=discField(saved),client=withRoundRules(fieldFor(data),saved.round)
    const legacy=discField(freezeDisc(bradley,0,0,i,old))
    assert.equal(legacy.trees,data.trees)
    assert.deepEqual(field.trees,client.trees)
    assert.equal(field.woods,PARK_WOODS)
    assert.equal(field.putt,legacy.putt)
    for(const key of ['pin','tee','lines','water','roads','bounds'])assert.deepEqual(field[key],legacy[key])
    const {trees,pin}=field
    count+=trees.length
    assert.ok(trees.length>0&&trees.length<data.trees.length)
    for(const [index,tree] of trees.entries()){
      const [x,y]=tree
      assert.ok(data.trees.includes(tree))
      assert.ok(dist(tree,field.tee)>=10&&dist(tree,pin)>=8)
      assert.ok(y<0||y>pin[1]||Math.abs(x)>=5.5)
      assert.ok(trees.slice(0,index).every(other=>dist(tree,other)>=9.5))
    }
    if(i===1)assert.equal(trees.length,15)
  }
  assert.equal(count,479)
})

test('separate layouts and wraparound scorecards',()=>{
  for(const [layout,length] of [[main,5184],[ledgestone,5402]]){
    for(const side of ['front','back'])for(const rounds of [3,6,9,18]){
      const config=selection(layout,rounds,side)
      assert.equal(config.holes[0].number,side==='front'?1:10)
      if(rounds===18){
        assert.equal(config.holes.reduce((s,h)=>s+h.feet,0),length)
        assert.equal(total(config,Array(18).fill(3)).relative,-1)
      }
    }
  }
})
for(const [layout,woods,par] of [[ledgestone,PARK_WOODS,55],[classic,OPEN_FAIRWAYS,54]])
test(layout.key+' play all 18 from 10, resume, replay and finish every basket',()=>{
  const store=practiceStore()
  const request=cmd=>store.request('player',cmd)
  try{
    let c=request({op:'read'})
    c=request({op:'new',id:c.id,score:0,course:layout.key,rounds:18,side:'back',wind:0})
    for(let index=0;index<18;index++){
      const field=withRoundRules(fieldFor(c.data),c.config)
      assert.equal(field.putt,'fixed/2')
      assert.equal(field.woods,woods)
      assert.equal(c.number,(index+9)%18+1)
      if(field.hazard)assert.equal(field.hazard(field.pin),null)
      for(let i=0;i<12&&!c.done;i++){
        let best
        const aim=bearing(c.lie,field.pin),range=dist(c.lie,field.pin)
        for(const offset of [0,-4,4,-9,9,16,-16,29,-29,50,-50]){
          for(const power of (range<=14?puttTaps(c.lie,field):[1,.85,.7,.55,.4,.28,.17])){
            const input={disc:range>83?'distance':range>50?'mid':'putter',angle:0,aim:aim+offset,style:'backhand',powerMs:power*1200}
            if(range>14)input.releaseMs=centerMs
            const shot=resolveThrow(c.lie,c.wind,input,field)
            const cost=shot.remaining+(shot.penalty?60:0)
            if(!best||cost<best.cost)best={input,cost,shot}
            if(shot.holed)break
          }
          if(best.shot.holed)break
        }
        const cmd={op:'throw',id:c.id,index,key:randomUUID().replaceAll('-',''),seq:i+1,input:best.input}
        c=request(cmd)
        // Stored frames go through JSON, which serializes negative zero as zero.
        assert.deepEqual(c.shots.at(-1).trace,JSON.parse(JSON.stringify(best.shot.trace)))
        assert.equal(request(cmd).score,c.score)
      }
      assert.ok(c.done,'Hole '+c.number)
      assert.equal(request({op:'read'}).score,c.score)
      if(index<17)c=request({op:'advance',id:c.id,index})
    }
    assert.ok(c.totals.complete)
    assert.equal(c.totals.par,par)
  }finally{store.close()}
})
test('road and creek penalties on actual flights',()=>{
  const data=JSON.parse(readFileSync(new URL('bradley/ledgestone-2025.json',import.meta.url)))
  for(const [number,hazard] of [[5,'road'],[14,'creek']]){
    const field=fieldFor(data[number-1])
    let found=false
    for(let aim=-80;aim<=80&&!found;aim+=3){
      const shot=resolveThrow(field.tee,[0,0],{disc:'fairway',angle:0,style:'backhand',aim,powerMs:900,releaseMs:centerMs},field)
      if(shot.hazard===hazard){
        assert.equal(shot.penalty,1)
        assert.equal(field.hazard(shot.after),null)
        found=true
      }
    }
    assert.ok(found,hazard)
  }
})

test('abandon accepts only a pinned Frolf revision and uses the signed-in actor',async()=>{
  const user=randomUUID(),id=randomUUID(),calls=[]
  const rpc=async(name,args)=>{
    calls.push([name,args])
    return {state:{id,phase:'abandoned',users:[user]},revision:4}
  }
  const request={op:'abandon',id,revision:3,frolf:true}
  for(const change of [{frolf:false},{id:'bad'},{revision:null},{revision:-1},{revision:2.1},
    {actor:randomUUID()},{state:{}},{multiplayer:true}]){
    await assert.rejects(hillArcade(rpc,user,{...request,...change}),/invalid_action/)
  }
  assert.equal(calls.length,0)
  assert.deepEqual(await hillArcade(rpc,user,request),{id,phase:'abandoned',revision:4})
  assert.deepEqual(calls,[['arcade_hill_country',{p_action:'abandon',p_actor:user,p_version:BRADLEY,p_run:id,
    p_revision:3,p_state:null,p_expiry:null}]])
})

test('1998 freezes 18 surveyed pins and preserves the same tree identities across views',()=>{
  const byId=new Map()
  for(const [i,data] of park98.entries()){
    const settings={rounds:18,side:'front',woods:CLASSIC_WOODS,putt:'fixed/2'}
    const saved=freezeDisc(bradley,0,0,i,settings)
    assert.equal(saved.courseId,'bradley-1998')
    assert.equal(saved.version,1998)
    assert.deepEqual(resolveHole(structuredClone(saved)),saved)
    const server=discField(saved),client=withRoundRules(fieldFor(data),saved.round)
    assert.deepEqual(saved.pin,client.pin)
    assert.deepEqual(server.trees,client.trees)
    assert.ok(Math.abs(server.pin[1]*3-data.feet)<.001)
    assert.equal(new Set(data.trees.map(t=>t.id)).size,data.trees.length)
    for(const t of client.inventory){
      const point=client.mapPoint(t.collider),other=byId.get(t.id)
      if(other){
        assert.ok(dist(point,other.point)<3,'map projection '+t.id)
        assert.deepEqual(t.collider.slice(2),other.size)
      }
      byId.set(t.id,{point,size:t.collider.slice(2)})
    }
    const legacy=freezeDisc(bradley,0,0,i,{...settings,woods:PARK_WOODS})
    assert.equal(resolveHole(legacy).version,2025)
    assert.throws(()=>resolveHole({...saved,round:legacy.round}))
    assert.throws(()=>withRoundRules(fieldFor(data),legacy.round))
    const args=[client.tee,[0,0],{disc:'fairway',angle:0,power:1,aim:0,style:'backhand'},undefined]
    assert.deepEqual(simulate(...args,client),simulate(...args,server))
  }
  assert.equal(byId.size,728)
  const h=fields98[1],shot=simulate(h.tee,[0,0],{disc:'distance',style:'backhand',power:.9,angle:0,aim:0},undefined,h)
  assert.equal(passageResult(h,shot),'Through passage')
  assert.ok(fields98[2].height(...fields98[2].pin)*3>23)
  assert.ok(fields98[4].height(...fields98[4].pin)*3< -44)
  assert.ok(fields98[8].height(...fields98[8].pin)*3< -35)
  assert.ok(fields98.slice(12,16).every(h=>h.lines.some(([kind])=>kind==='stream')))
})

const openSettings={rounds:18,side:'front',woods:OPEN_FAIRWAYS,putt:'fixed/2',loft:'angle/1'}
const openField=i=>discField(freezeDisc(bradley,0,0,i,openSettings))

test('Lower 1 has a clear 60-foot lane through the tee, basket and full canopy',()=>{
  const h=openField(0),{vertices,forest}=classicMesh(h)
  assert.equal(forest.length,h.inventory.length)
  for(const [index,{x,y,r,h:height,start,end}] of forest.entries()){
    assert.deepEqual([x,y,r,height],h.trees[index])
    // Distance from each complete tree bounding box to the tee-pin segment.
    // Include branches and leaves even though they have no collision cylinder.
    let left=Infinity,right=-Infinity,front=Infinity,back=-Infinity
    for(let j=6*start;j<6*end;j+=6){
      left=Math.min(left,vertices[j]);right=Math.max(right,vertices[j])
      front=Math.min(front,vertices[j+1]);back=Math.max(back,vertices[j+1])
    }
    assert.ok(Math.hypot(Math.max(0,left,-right),Math.max(0,front-h.pin[1],-back))>=10,h.inventory[index].id)
  }
  // Both throws used to clip a stem before reaching the green.
  const saved=discField(freezeDisc(bradley,0,0,0,{...openSettings,woods:CLASSIC_WOODS}))
  for(const [style,aim,power] of [['backhand',3,.74],['forehand',-5,.82]]){
    const input={disc:'fairway',style,angle:0,loft:0,aim,powerMs:power*1200,releaseMs:centerMs}
    const shoot=field=>resolveThrow(field.tee,windOptions[0],input,field)
    assert.ok(shoot(saved).events.some(e=>e.kind==='tree'))
    const shot=shoot(h)
    assert.ok(!shot.events.some(e=>e.kind==='tree'))
    assert.ok(shot.remaining*3<10)
  }
})

test('Lower 13 no longer catches every flat drive just 36 feet from the tee',()=>{
  const field=openField(12)
  const previous=discField(freezeDisc(bradley,0,0,12,{...openSettings,woods:CLASSIC_WOODS}))
  for(const style of ['backhand','forehand'])for(const disc of ['mid','fairway','distance']){
    const args=[field.tee,windOptions[0],{disc,style,angle:0,aim:0,power:1},undefined]
    const before=simulate(...args,previous).events.find(e=>e.kind==='tree')
    assert.ok(before&&Math.abs(before.p[1]*3-36)<1)
    assert.ok(!simulate(...args,field).events.some(e=>e.kind==='tree'&&e.p[1]<field.pin[1]))
  }
})

test('revised Bradley keeps one survey across views, legal throws and all 18 resumed holes',()=>{
  const visible=new Map()
  const minFeet=[30,5,14,12,14,5,12,15,6,20,15,15,17,14,14,14,14,15]
  for(const [i,data] of park98.entries()){
    const saved=freezeDisc(bradley,0,0,i,openSettings)
    const h=discField(resolveHole(structuredClone(saved)))
    const client=withRoundRules(fieldFor(data),saved.round)
    assert.deepEqual(client.trees,h.trees)
    assert.deepEqual(h.trees,[...h.inventory.map(t=>t.collider),...h.bush.columns])
    assert.deepEqual(h.pin,fields98[i].pin)
    assert.deepEqual(h.bush,fields98[i].bush)
    assert.equal(fields98[i].inventory.length,data.trees.length)
    const kept=new Set(h.inventory.map(t=>t.id))
    for(const {id} of data.trees){
      if(visible.has(id))assert.equal(kept.has(id),visible.get(id),id)
      visible.set(id,kept.has(id))
    }
    // Independent clearance check in simulator yards, including the turns on 5 and 7.
    const path=data.route.map(h.local)
    for(const {collider:[x,y,r],id} of h.inventory){
      for(let j=1;j<path.length;j++){
        const [a,b]=path[j-1],[c,d]=path[j],length=dist(path[j-1],path[j])
        const u=(c-a)/length,v=(d-b)/length
        const t=Math.max(0,Math.min(length,(x-a)*u+(y-b)*v))
        const gap=dist([x,y],[a+t*u,b+t*v])-r-discRadius
        assert.ok(gap*3>=minFeet[i],'Hole '+h.number+' '+id)
      }
    }
    for(const style of ['backhand','forehand']){
      const args=[h.tee,windOptions[0],{disc:'fairway',style,angle:0,aim:h.teeAim,power:.85},undefined]
      const shot=simulate(...args,h)
      assert.deepEqual(shot,simulate(...args,client))
      assert.ok(!shot.events.some(e=>e.kind==='tree'&&e.p[1]<h.pin[1]),'Hole '+h.number+' '+style)
    }
  }
  assert.equal(visible.size,728)
  assert.equal([...visible.values()].filter(Boolean).length,633)
  const second=openField(1)
  const drive=simulate(second.tee,[0,0],{disc:'distance',style:'backhand',power:.9,angle:0,aim:0},undefined,second)
  assert.equal(passageResult(second,drive),'Through passage')
  // Keep the ring on 4, the guard on 6 and both sides of the wooded drop on 9.
  for(const [i,radius] of [[3,14],[5,4]]){
    const prior=fields98[i].inventory.filter(t=>dist(t.collider,fields98[i].pin)<=radius)
    assert.ok(prior.length>=2)
    assert.deepEqual(openField(i).inventory.filter(t=>dist(t.collider,fields98[i].pin)<=radius),prior)
  }
  for(const side of [-1,1])assert.ok(openField(8).inventory.some(({stem:[x,y]})=>x*side>0&&x*side<10&&y>0&&y<144))
})
