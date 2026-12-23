import test from 'node:test'
import assert from 'node:assert/strict'
import {bag,bearing,dist,height,pin,tee,trees,windOptions,version,basket} from '../../src/lib/frolf/course.mjs'
import {aimPower,simulate} from '../../src/lib/frolf/flight.mjs'
import {resolveThrow,examples,centerMs,position,strength,endMs} from '../../src/lib/frolf/throws.mjs'
import {practiceStore} from '../../server/frolf/practice.mjs'
import {camera,sample,flightRoute} from '../../src/components/frolf/view.mjs'
import {mesh} from '../../src/components/frolf/mesh.mjs'
import {player} from '../../src/components/frolf/player.mjs'
import {timberField,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {puttTaps} from './competition.mjs'

const wind=windOptions[0]
const base={disc:'fairway',style:'backhand',angle:0,aim:0,power:1}
const clean=(input={},w=[0,0])=>simulate(tee,w,{...base,...input},[])
const putt=p=>({disc:'putter',aim:bearing(p,pin),style:'backhand',angle:0,powerMs:aimPower(p)*1200})
test('four distinct ranges, higher power increases range, and discs retain their configuration',()=>{
  const ranges=bag.map(d=>clean({disc:d.id}).travel)
  assert.ok(ranges.every((n,i)=>!i||n+8<ranges[i-1]))
  for(const d of bag){
    assert.ok(clean({disc:d.id,power:.67}).travel<clean({disc:d.id}).travel)
    for(const key of ['speed','glide','turn','fade'])assert.ok(Number.isFinite(d[key]))
  }
})
test('backhand turns right then fades left, forehand reverses, and bank changes the line',()=>{
  for(const [style,sign] of [['backhand',1],['forehand',-1]]){
    const flat=clean({style}),early=sample(flat.trace,2400)
    assert.ok(early[0]*sign>.25&&early[3]*sign>0)
    assert.ok(sample(flat.trace,5100)[3]*sign<0)
    assert.ok((flat.after[0]-early[0])*sign<0)
    assert.ok(sign*(clean({style,angle:-18}).after[0]-flat.after[0])<0)
    assert.ok(sign*(clean({style,angle:18}).after[0]-flat.after[0])>0)
  }
})
test('timing uses the visible strength through the turn and separate release pass',()=>{
  assert.equal(position(centerMs),12)
  assert.equal(strength(1200,false),1)
  assert.ok(strength(1240,false)<1)
  assert.equal(strength(1240,true),undefined)
  assert.equal(strength(endMs,false),undefined)
  const a=resolveThrow(tee,wind,examples[0])
  const b=resolveThrow(tee,wind,{...examples[0],releaseMs:centerMs-120})
  assert.ok(dist(a.after,b.after)>3)
  for(const bad of [{disc:'club'},{powerMs:-1},{angle:90},{releaseMs:400},{aim:Infinity},{power:1},{style:'other'}]){
    assert.throws(()=>resolveThrow(tee,wind,{...examples[0],...bad}))
  }
})
test('wind affects lateral drift and carry',()=>{
  assert.ok(clean({},[6,0]).after[0]>clean({},[-6,0]).after[0])
  assert.notEqual(clean({},[0,-8]).travel,clean({},[0,8]).travel)
})
test('the example releases clear opposite sides of the fork and repeat identically',()=>{
  const shots=examples.map(i=>resolveThrow(tee,wind,i))
  const atFork=shots.map(s=>s.trace.find(f=>f[2]>=35)[1])
  assert.ok(atFork[0]<trees[4][0]&&atFork[2]>trees[4][0])
  for(const s of shots){
    assert.ok(s.travel>78&&s.remaining<13)
    assert.deepEqual(s,resolveThrow(tee,wind,JSON.parse(JSON.stringify(s.input))))
    assert.ok(s.trace.every((q,i)=>i===0||s.trace[i-1][0]<q[0]))
  }
})
test('tree kicks deflect and shorten a throw, and terrain supports skips, slides and rolls',()=>{
  const hit=simulate(tee,wind,base)
  assert.equal(hit.events[0].kind,'tree')
  assert.ok(hit.travel<clean(base,wind).travel*.6)
  assert.ok(dist(hit.after,hit.events[0].p)>1)
  const skip=resolveThrow(tee,wind,examples[0])
  assert.deepEqual(skip.events.map(e=>e.kind),['skip','slide'])
  assert.ok(dist(skip.after,skip.events[0].p)>1)
  const roll=clean({disc:'distance',power:.7})
  assert.equal(roll.events[0].kind,'roll')
  assert.ok(Math.abs(roll.trace.at(-1)[3]-height(...roll.after)-.018)<.001)
  assert.ok(height(...pin)>height(0,40)+3)
})
test('power-only putts hit the chains then sink, short, long and off-line putts miss',()=>{
  const p=[0,82]
  for(const w of windOptions){
    const shot=resolveThrow(p,w,putt(p))
    assert.equal(shot.holed,true)
    assert.deepEqual(shot.events.map(e=>e.kind),['chains','caught'])
    assert.ok(shot.trace.at(-1)[3]-height(...pin)<basket.rim)
    assert.equal(shot.remaining,0)
  }
  for(const bad of [{aim:6},{powerMs:125},{powerMs:1199}]){
    assert.equal(resolveThrow(p,wind,{...putt(p),...bad}).holed,false)
  }
  assert.throws(()=>resolveThrow(p,wind,{...putt(p),releaseMs:centerMs}))
})
test('both hands meet the saved release and chase camera keeps it in view across the landing',()=>{
  for(const s of [...examples.map(e=>resolveThrow(tee,wind,e)),resolveThrow([0,86],wind,putt([0,86]))]){
    const hand=player(mesh(),s.before,s.aim,s.style,s.putting,1)
    assert.ok(Math.hypot(...hand.map((v,i)=>v-s.trace[0][i+1]))<.001)
    let prev
    for(let t=s.contactMs;t<s.ms;t+=16){
      const cam=camera(s,t,390,470,false),p=cam.project(sample(s.trace,t).slice(0,3))
      assert.ok(p&&p[0]>0&&p[0]<390&&p[1]>0&&p[1]<470)
      if(prev)assert.ok(Math.hypot(...cam.eye.map((v,i)=>v-prev[i]))<1.3)
      prev=cam.eye
    }
  }
})
test('approach inspection follows the bank, first tree and landing as preview power changes',()=>{
  const lie=resolveThrow(tee,wind,{...examples[0],disc:'fairway',powerMs:720,aim:-3}).after
  const input={...base,disc:'putter',aim:bearing(lie,pin)-12.5}
  const shot=simulate(lie,wind,input)
  const route=flightRoute(shot)
  assert.equal(Math.round(dist(lie,pin)*3),132)
  assert.equal(Math.round(dist(lie,route.hit.p)*3),63)
  assert.equal(route.time(route.stops.tree),route.hit.ms)
  assert.equal(route.time(route.stops.lie),shot.contactMs)
  assert.equal(route.time(route.stops.landing),shot.events.find(e=>e.kind==='slide').ms)
  const clear=simulate(lie,wind,{...input,power:.7})
  assert.equal(flightRoute(clear).hit,undefined)
  assert.equal(Math.round(clear.travel*3),109)
  const copy=structuredClone(shot)
  for(const yaw of [-150,-24,44,165])for(const zoom of [.5,1,3.5]){
    for(const stop of ['lie','tree','landing','basket']){
      const ms=route.time(route.stops[stop])
      const cam=camera(shot,ms,320,340,false,{stop,zoom,yaw})
      const target=stop==='basket'?[...pin,height(...pin)+1]:sample(shot.trace,ms).slice(0,3)
      const [x,y]=cam.project(target)
      assert.ok(x>0&&x<320&&y>0&&y<340)
    }
  }
  assert.deepEqual(shot,copy)
})
test('landing means the first skip, and the flight path includes the final slide',()=>{
  const shot=resolveThrow(tee,wind,examples[0])
  const route=flightRoute(shot)
  assert.equal(route.time(route.stops.landing),shot.events[0].ms)
  assert.equal(route.time(1),shot.trace.at(-1)[0])
  assert.ok(route.stops.landing<1)
})
test('separate owners, stale and duplicate requests, replay after finish and new cards',()=>{
  const db=practiceStore()
  try{
    const read=()=>db.request('one',{op:'read'})
    const {id}=read()
    const first={op:'throw',id,key:'1'.repeat(32),seq:1,input:examples[1]}
    assert.throws(()=>db.request('two',first))
    const a=db.request('one',first)
    assert.equal(a.score,1)
    assert.equal(a.rules,version)
    assert.deepEqual(a,db.request('one',first))
    assert.throws(()=>db.request('one',{...first,key:'2'.repeat(32)}))
    assert.throws(()=>db.request('one',{...first,input:examples[2]}))
    const field=withRoundRules(timberField,a.config)
    const input=puttTaps(a.lie,field).map(p=>({...putt(a.lie),powerMs:p*1200}))
      .find(i=>resolveThrow(a.lie,a.wind,i,field).holed)
    assert.ok(input)
    const second={...first,seq:2,key:'3'.repeat(32),input}
    const b=db.request('one',second)
    assert.equal(b.done,true)
    assert.equal(b.score,2)
    assert.deepEqual(b,read())
    assert.deepEqual(b,db.request('one',first))
    assert.deepEqual(b,db.request('one',second))
    assert.throws(()=>db.request('one',{...second,seq:3,key:'4'.repeat(32)}))
    assert.equal(db.request('two',{op:'read'}).score,0)
    const next=db.request('one',{op:'new',id,score:2,wind:2})
    assert.notEqual(next.id,id)
    assert.deepEqual(next.wind,windOptions[2])
    assert.throws(()=>db.request('one',first))
  }finally{db.close()}
})
test('the card counts actual throws beyond eight',()=>{
  const db=practiceStore()
  try{
    let state=db.request('three',{op:'read'})
    for(let seq=1;seq<=9;seq++){
      state=db.request('three',{op:'throw',id:state.id,key:String(seq).repeat(32),seq,
        input:{...examples[0],powerMs:45}})
    }
    assert.equal(state.done,false)
    assert.equal(state.score,9)
  }finally{db.close()}
})
