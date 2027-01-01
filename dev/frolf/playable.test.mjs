import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {apply,create,due,recover} from '../../server/hillCountry/game.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {bradley,discField,throwDisc} from '../../server/frolf/competition.mjs'
import {BRADLEY,LOWER_910,discConfig} from '../../src/lib/frolf/identity.mjs'
import {catalog,throwStyles,COMMITTED_FLIGHT,starterBag} from '../../src/lib/frolf/discs.mjs'
import {timingFor} from '../../src/lib/frolf/throws.mjs'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {bearing,discRadius,dist} from '../../src/lib/frolf/course.mjs'
import {finishLie} from '../../src/lib/frolf/field.mjs'
import {clearLie,playableLie} from '../../src/lib/frolf/lie.mjs'
import {session} from '../../src/components/frolf/session.mjs'
import {forecast,contactHint} from '../../src/components/frolf/projection.mjs'
import {referenceFeet} from '../../src/components/frolf/flightPreview.mjs'
import {comparison} from '../../src/components/frolf/range.mjs'
import {pergola} from '../../src/lib/frolf/lower/pergola.mjs'

const config={...discConfig(18),difficulty:'medium',putt:'fixed/2',loft:'angle/1',woods:LOWER_910,discFlight:COMMITTED_FLIGHT}
const hole={number:12,hash:BRADLEY,round:config}
const field=discField(hole),p=[12.2092,110.1578]
const plan={disc:'anchor',style:'roller',angle:0,aim:bearing(p,field.pin)-10.7,power:1,loft:0,shotMode:'approach'}
const calm=[0,0],wind=[3,-1]
const range=comparison('fairway','anchor',1,calm,COMMITTED_FLIGHT).field

test('Bradley Lower 910 hole 12: leave the canopy, keep the nearby solid trunk and independent rating',()=>{
  assert.equal(Math.round(dist(p,field.pin)*3),58)
  assert.equal(playableLie(field,p),p)
  const shot=forecast(p,wind,plan,field)
  assert.equal(shot.optimal,'Optimal 125 ft')
  assert.equal(contactHint(shot,field),'Tree at 0.5 ft')
  const away=forecast(p,wind,{...plan,aim:130},field)
  assert.ok(!away.events.some(e=>e.kind==='tree'&&dist(e.p,p)<.01))
  assert.ok(away.travel>shot.travel)
  assert.equal(away.optimal,shot.optimal)
})

test('all 44 ratings agree with neutral open grass at 100%, including partial power Explore and all putts',()=>{
  for(const {id} of catalog(field)){
    const clean=comparison('fairway',id,1,calm,COMMITTED_FLIGHT).shots
    for(const style of throwStyles(field)){
      const expected=Math.round(3*clean.find(s=>s.style===style).travel)
      assert.equal(referenceFeet(id,1,field,style),expected)
      const shot=forecast(p,wind,{...plan,disc:id,power:.61,loft:8,angle:9,style},field)
      if(style==='roller')assert.equal(shot.optimal,'Optimal '+expected+' ft')
      assert.ok(shot.power<1)
    }
    for(const style of throwStyles(field,true)){
      const shot=simulate([0,0],calm,{...plan,disc:id,style,shotMode:'putt',aim:90},[],{...range,putt:'fixed/2',pin:[0,10]})
      assert.equal(Math.round(3*shot.travel),50)
    }
  }
})

test('direct and descending trunk contacts, soft rollers on roots, valid adjacent stops and OB relief',()=>{
  for(const [style,x,y,power] of [['roller',.2049,2.8915,.18],['tomahawk',1.223,.2684,.18],
      ['backhand',-.4525,25.4675,1],['forehand',.4489,24.4388,1]]){
    const column=[x,y,.75,.7],f={...range,trees:[column]}
    const input={...plan,style,aim:0,loft:30,power}
    const shot=forecast([0,0],calm,input,f)
    assert.ok(clearLie(f,shot.after),style)
    assert.ok(shot.events.some(e=>e.kind==='tree'),style)
    for(const roots of [true,false]){
      const direct={...f,trees:[[0,2,.65,12]],cover:()=>roots?{kind:'roots'}:null}
      const shot=forecast([0,0],calm,{...input,power:1,loft:0},direct)
      assert.ok(shot.events.some(e=>e.kind==='tree'))
      assert.ok(clearLie(direct,shot.after))
    }
  }
  const f={...range,trees:[[0,4,.5,9],[.8,4,.5,9]],hazard:q=>q[1]>5}
  const adjacent=[-.5-discRadius-.0001,4]
  assert.equal(playableLie(f,adjacent),adjacent)
  const shot=finishLie(f,{before:[0,0],after:[0,6],events:[],trace:[[0,0,0],[20,0,6]]})
  assert.equal(shot.penalty,1)
  assert.ok(clearLie(f,shot.after))
  assert.deepEqual(shot.landing,[0,6])
})

test('recover a historical lie once without editing its drive, including overlapping geometry and structures',()=>{
  const [x,y]=field.trees.find(t=>dist(p,t)<1)
  const origin=[x,y],prior={after:origin,score:1}
  const card={shots:[prior],ball:{p:origin},score:1}
  const copy=structuredClone(card)
  const {power,aim,...club}=plan
  const release=throwDisc(hole,card,{aim,at:0,club},{powerTap:1100,accuracyTap:2400},2600,()=>.5)
  assert.deepEqual(card,copy)
  assert.deepEqual(release.before,origin)
  assert.deepEqual(release.releaseFrom,playableLie(field,origin))
  assert.deepEqual(release.trace[0].slice(1,3),release.releaseFrom)
  assert.ok(clearLie(field,release.releaseFrom))
  assert.equal(playableLie(field,release.releaseFrom),release.releaseFrom)
  const roof=pergola({rotation:0,width:18,depth:24,height:14.25,points:[[0,0]]},()=>0)
  for(const [f,lie] of [[{...range,trees:[[0,1,1,4],[0,2,1,4]]},[0,1]],
      [{...range,rocks:[[0,5,1,.8]]},[0,5]],
      [{...range,pergolas:[roof],height:()=>roof.floor},[2.36,0]]]){
    assert.ok(!clearLie(f,lie))
    const q=playableLie(f,lie)
    assert.ok(clearLie(f,q))
    assert.deepEqual(q,playableLie(f,lie))
    assert.ok(dist(q,f.pin)>=dist(lie,f.pin))
  }
})

test('a deadline hole-out returns to Async review without resending a locked throw on reentry',async()=>{
  const id=uuid(),userId=uuid(),key=uuid()
  const entry={body:{id,op:'stroke',key},lock:{key:uuid(),seq:2,powerTap:900},revision:3}
  const slot=['frolf-finish',userId,'async',id].join(':')
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let saved=JSON.stringify(entry)
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>k===slot?saved:null,removeItem:k=>{if(k===slot)saved=null}
  }})
  try{
    const submitted={id,phase:'submitted',completedHole:1,now:7000}
    const calls=[]
    const request=session({id,userId,asyncBoard:{afterHole(){}},send:async cmd=>{calls.push(cmd);return submitted}})
    assert.deepEqual(await request({op:'read'}),{v:submitted})
    assert.deepEqual(calls,[{op:'read',id,recoverAttempt:key}])
    assert.equal(request.pending(),false)
    assert.equal(saved,null)
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  }
})

const club={disc:'xclone',style:'roller',angle:0,loft:0,shotMode:'approach',bag:starterBag}
const {passMs,endMs}=timingFor(config,club.disc)
for(const mode of ['arcade','live','async'])test(mode+' locked power is final across disconnect, duplicate finish and late retry',()=>{
  const id=uuid(),actor=uuid(),game=create(id,actor,mode,bradley,0,0,0,0,config)
  const start={op:'begin',id,key:uuid(),hole:1,seq:0,club,aim:0}
  if(mode==='async'){
    const step=(b,intent,now)=>linksStep(structuredClone(b),config,id,actor,intent,now,100000)
    const first=step(null,{type:'start'},0)
    const {op,hole,...args}=start
    const locked=step(first,{...args,type:'begin',powerTap:passMs},passMs)
    assert.equal(locked.card.score,0)
    assert.equal(locked.timeout.card.score,1)
    assert.equal(locked.timeout.card.shots[0].error,-1)
    assert.equal(locked.timeout.card.shots[0].accuracyExpired,true)
    const tap={...args,type:'stroke',key:uuid(),hole,attempt:args.key,powerTap:passMs,accuracyTap:passMs*1.88}
    const landed=step(locked,tap,endMs)
    assert.equal(landed.card.shots.length,1)
    assert.equal(landed.deadline,null)
    assert.throws(()=>step(landed,tap,endMs+5000))
    assert.throws(()=>step(locked.timeout,tap,endMs+5000))
    return
  }
  if(mode==='live'){
    apply(game,uuid(),{id,op:'accept',join:game.invite,key:uuid()},0)
    apply(game,actor,start,0)
  }
  const lock={...start,key:uuid(),powerTap:passMs,...(mode==='live'?{attempt:start.key}:{})}
  const stroke={...start,op:'stroke',key:uuid(),attempt:lock.key,powerTap:passMs,accuracyTap:passMs+250}
  assert.throws(()=>apply(structuredClone(game),actor,stroke,endMs))
  assert.ok(apply(game,actor,lock,passMs))
  assert.equal(apply(game,actor,lock,passMs),false)
  assert.throws(()=>apply(structuredClone(game),actor,{...lock,key:uuid()},passMs))
  for(const change of [{powerTap:900},{aim:1},{attempt:uuid()},{seq:1},{hole:2},{op:'finish'}]){
    assert.throws(()=>apply(structuredClone(game),actor,{...stroke,...change},endMs))
  }
  const saved=structuredClone(game),at=due(game)
  assert.ok(recover(saved,at))
  assert.equal(saved.cards[0].score,1)
  assert.equal(saved.cards[0].shots[0].error,-1)
  assert.equal(saved.cards[0].shots[0].accuracyExpired,true)
  assert.equal(recover(saved,at),false)
  assert.throws(()=>apply(saved,actor,stroke,at+1))
  const expired={...stroke,accuracyTap:endMs},s=structuredClone(game)
  assert.ok(apply(s,actor,expired,endMs))
  assert.deepEqual(s.cards[0].shots[0].trace,saved.cards[0].shots[0].trace)
  assert.ok(apply(game,actor,stroke,endMs))
  assert.equal(apply(game,actor,stroke,endMs),false)
  assert.equal(game.cards[0].shots.length,1)
  assert.equal(game.cards[0].shots[0].error,1)
  assert.equal(game.cards[0].score,1)
})
