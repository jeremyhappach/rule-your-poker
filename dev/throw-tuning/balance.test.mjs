// Run with Node 24. The extended sweep uses fixed taps and changes only
// the lane, so perfect timing cannot hide a repeatable setup.
import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import * as original from '../../src/lib/bowling/precision.mjs'
import * as carry from '../../src/lib/bowling/carry.mjs'
import {seed} from '../../src/lib/frolf/course.mjs'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {create,apply,view} from '../../server/hillCountry/game.mjs'
import {bradley} from '../../server/frolf/competition.mjs'
import {linksStep,compactBoard,hydrateBoard} from '../../server/hillCountry/async.mjs'
import {starterBag,ROLLER_FLIGHT,SHOT_MODES} from '../../src/lib/frolf/discs.mjs'
import {discConfig,LOWER_910,ADJUSTABLE_LOFT,FIXED_PUTT} from '../../src/lib/frolf/identity.mjs'
import {forecast} from '../../src/components/frolf/projection.mjs'
import {timingFor,resolveThrow} from '../../src/lib/frolf/throws.mjs'
import {tealCenter} from '../../src/lib/hillCountry/rules.mjs'

const first=original.start()
function delivery(start,aim,power,left){
  return {start,aim,powerMs:Math.round(power*9.1),hookMs:Math.round(515+5.15*left)}
}
const rate=(n,total)=>+(100*n/total).toFixed(1)
test('strike rates around the pocket, both sides, and straight controls',()=>{
  const rng=seed(86211)
  for(const [start,aim,power,left] of [[6,14,100,55],[6,15,100,60],[6,16,100,65],[6,15,95,60],[6,15,90,60],
    [5,15,100,60],[7,15,100,60],[-6,-15,100,-60],[6,2,93,0],[6,15,100,50],[0,0,100,0]]){
    let before=0,after=0,n=0
    const center=delivery(start,aim,power,left)
    for(let p=-20;p<=20;p+=2)for(let h=-20;h<=20;h+=2){
      const input={...center,powerMs:center.powerMs+p,hookMs:center.hookMs+h}
      const {shot}=carry.deliver(first,input,rng)
      assert.equal(shot.count,10-shot.left.length)
      assert.equal(shot.mark==='X',!shot.left.length)
      after+=+(shot.mark==='X')
      before+=+(original.deliver('Ten-pin',first,null,input).shot.mark==='X')
      n++
    }
    console.log('start,aim,power,left,old%,new%',start,aim,power,left,rate(before,n),rate(after,n))
    if(before>n*.75)assert.ok(after<n*.75&&after>n*.22)
    if(start===0)assert.ok(after<n*.1)
  }
})

test('identical release, retry safety and versioned scoring',async()=>{
  const actor=uuid(),id=uuid(),input=delivery(6,15,100,60)
  const row={id,game:'bowling',user_id:actor,ruleset:'bowling/3',revision:0,status:'active',
    state:{variant:'Ten-pin',card:first,open:[],last:[]}}
  const rpc=async(_,cmd)=>cmd.p_op==='state'?row:{...row,revision:1,state:cmd.p_state}
  const play=(requestId,shot=input)=>arcadeThrows(rpc,actor,{op:'throw',game:'bowling',id,seq:0,requestId,input:shot,controls:3})
  const req=uuid(),saved=await play(req)
  assert.deepEqual(await play(req),saved)
  assert.deepEqual((await play(uuid())).delivery.frames,saved.delivery.frames)
  await assert.rejects(play(uuid(),{...input,seed:0}),/Invalid delivery/)
  const rng=seed(119)
  let card=first
  while(!card.complete)card=carry.deliver(card,input,rng).card
  assert.equal(card.frames.length,10)
  assert.ok(card.total<300)
  assert.equal(carry.deliver(first,delivery(6,22,100,0),rng).shot.count,0)
})

if(process.env.ROLL_SWEEP)test('nearby precise releases with no tap error',()=>{
  const rng=seed(5219),rows=[]
  for(const start of [4,5,6,7,8])for(const aim of [13,14,15,16,17])for(const power of [90,95,100]){
    const pocket=Math.round(100*(aim-3)/(32-.12*power))
    for(const offset of [-4,-2,0,2,4]){
      const input=delivery(start,aim,power,pocket+offset)
      let count=0
      for(let i=0;i<64;i++)count+=+!carry.simulate(first.pins,input,rng).left.length
      rows.push({input,count})
    }
  }
  const best=rows.sort((a,b)=>b.count-a.count).slice(0,10)
  for(const r of best){
    let k=0
    for(let i=0;i<512;i++)k+=+!carry.simulate(first.pins,r.input,rng).left.length
    r.retest=rate(k,512)
    assert.ok(r.retest<80)
  }
  console.log('Fixed tap setups',rows.length,'top ten retested:',JSON.stringify(best))
})

const profile={difficulty:'medium',discFlight:ROLLER_FLIGHT,loft:ADJUSTABLE_LOFT,putt:FIXED_PUTT}
const throwPlan={disc:'xclone',style:'roller',angle:0,loft:0,aim:0,shotMode:'approach'}
const lie=[0,0],wind=[0,0]
const {passMs}=timingFor(profile,throwPlan.disc)
const taps={...throwPlan,powerMs:passMs,releaseMs:passMs*(2-tealCenter/100)}
function range(kind,xs=0,ys=0){
  return {...profile,pin:[0,400],height:(x,y)=>(x*xs+y*ys)/100,slope:()=>[xs,ys],
    rough:()=>kind==='rough',world:([x,y])=>[3*x,3*y],cover:()=>({kind,barren:50}),
    bounds:[[-500,-500],[500,-500],[500,500],[-500,500]],
    trees:kind==='trunk'?[[2.55,42,.83,16]]:[],rocks:kind==='rock'?[[2.55,42,1.3,1.1]]:[]}
}
const stats=values=>[.1,.5,.9].map(f=>Math.round(3*values.toSorted((a,b)=>a-b)[Math.floor(f*values.length)]))
test('X-Clone, full power, calm, neutral tilt. Distances and sideways spread in feet',()=>{
  const rng=seed(42871),medians=[]
  for(const surface of [['grass'],['grass',0,7],['grass',0,-7],['grass',8],['rough'],['patchy'],['roots'],['mulch'],['rock'],['trunk']]){
    const field=range(...surface)
    const shots=Array.from({length:500},()=>resolveThrow(lie,wind,taps,field,rng))
    const distance=stats(shots.map(s=>s.travel)),lateral=stats(shots.map(s=>s.after[0]))
    const old=['backhand','forehand','roller'].map(style=>Math.round(3*resolveThrow(lie,wind,{...taps,style},{...field,discFlight:SHOT_MODES}).travel))
    const preview=forecast(lie,wind,{...throwPlan,power:1},field)
    assert.deepEqual(preview,forecast(lie,wind,{...throwPlan,power:1},field))
    assert.match(preview.optimal,/^Optimal \d+ ft$/)
    assert.equal(preview.range,undefined)
    assert.ok(distance[2]>distance[0]+10&&lateral[2]>lateral[0]+10)
    assert.ok(shots.every(s=>s.travel>=0&&s.trace.at(-1)[1]===s.after[0]))
    console.log(surface,'BH/FH/old',old,'p10/50/90',distance,'lateral',lateral,'estimate',preview.optimal)
    medians.push(distance[1])
  }
  const [flat,up,down,side,rough,patchy,roots,mulch,rock,trunk]=medians
  assert.ok(flat>315&&flat<390&&down>flat&&up<flat&&side<flat)
  assert.ok(rough<patchy&&patchy<flat&&roots<rough&&mulch<flat&&rock<flat&&trunk<flat)
  assert.throws(()=>resolveThrow(lie,wind,taps,range('grass')),/Missing roller conditions/)
  const cast=extra=>resolveThrow(lie,wind,{...taps,...extra},range('grass'),seed(38))
  assert.ok(cast({powerMs:passMs*.65}).travel<cast({}).travel)
  assert.notDeepEqual(cast({angle:15}).after,cast({angle:-15}).after)
  assert.notDeepEqual(cast({releaseMs:passMs*1.76}).after,cast({}).after)
})

test('one accepted roller across retry, reconnect, alternate request key and playback',()=>{
  const id=uuid(),actor=uuid(),other=uuid()
  const cfg={...discConfig(18),...profile,woods:LOWER_910}
  const game=create(id,actor,'arcade',bradley,0,0,0,0,cfg)
  const {aim,...club}=throwPlan
  const cmd={op:'stroke',id,key:uuid(),seq:0,hole:1,club:{...club,bag:starterBag},aim,
    powerTap:taps.powerMs,accuracyTap:taps.releaseMs}
  const copy=structuredClone(game)
  assert.throws(()=>apply(game,other,cmd,3000))
  assert.throws(()=>apply(game,actor,{...cmd,seed:1},3000))
  assert.ok(apply(game,actor,cmd,3000))
  assert.equal(apply(game,actor,cmd,3100),false)
  assert.ok(apply(copy,actor,{...cmd,key:uuid()},3000))
  const replay=view(JSON.parse(JSON.stringify(game)),actor).me.shots
  assert.equal(replay.length,1)
  assert.deepEqual(replay[0].trace,copy.cards[0].shots[0].trace)
  assert.equal(replay[0].optimal,undefined)
  const start=linksStep(null,cfg,id,actor,{type:'start'},0,90000)
  const {op,...intent}=cmd
  const board=linksStep(start,cfg,id,actor,{...intent,type:op},3000,90000)
  const hydrated=hydrateBoard(JSON.parse(JSON.stringify(compactBoard(board,0))))
  assert.deepEqual(hydrated.card.shots[0].trace,replay[0].trace)
})
