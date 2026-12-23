import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {bradley,discField,freezeDisc,timberCourse} from '../../server/frolf/competition.mjs'
import {BRADLEY,PARK_WOODS} from '../../src/lib/frolf/identity.mjs'
import {practiceStore} from '../../server/frolf/practice.mjs'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {main,ledgestone,selection,total} from '../../src/lib/frolf/rounds.mjs'
import {resolveThrow,centerMs} from '../../src/lib/frolf/throws.mjs'
import {bearing,dist} from '../../src/lib/frolf/course.mjs'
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
test('play all 18 from 10, resume, replay and finish every basket',()=>{
  const store=practiceStore()
  const request=cmd=>store.request('player',cmd)
  try{
    let c=request({op:'read'})
    c=request({op:'new',id:c.id,score:0,course:ledgestone.key,rounds:18,side:'back',wind:0})
    for(let index=0;index<18;index++){
      const field=withRoundRules(fieldFor(c.data),c.config)
      assert.equal(field.putt,'fixed/2')
      assert.equal(field.woods,PARK_WOODS)
      assert.equal(c.number,(index+9)%18+1)
      assert.equal(field.hazard(field.pin),null)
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
        assert.deepEqual(c.shots.at(-1).trace,best.shot.trace)
        assert.equal(request(cmd).score,c.score)
      }
      assert.ok(c.done,'Hole '+c.number)
      assert.equal(request({op:'read'}).score,c.score)
      if(index<17)c=request({op:'advance',id:c.id,index})
    }
    assert.ok(c.totals.complete)
    assert.equal(c.totals.par,55)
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
