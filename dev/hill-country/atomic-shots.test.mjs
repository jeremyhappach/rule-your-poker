import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {apply,create,recover,view} from '../../server/hillCountry/game.mjs'
import {hawley,mount,reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {hillMatch} from '../../server/hillCountry/matches.mjs'
import {bearing,flight,rest,surface} from '../../src/lib/hillCountry/rules.mjs'
import {configuration} from '../../src/lib/hillCountry/rounds.mjs'
import {shotJournal} from '../../src/components/hillCountry/shotRecovery.mjs'
import {swing} from './mount-hawley/strokes.mjs'

const start=100000
function setup(mode,putt=false){
  const actor=uuid(),peer=uuid(),id=uuid()
  const s=create(id,actor,mode,mount,1,0,start,17,configuration(1,18))
  if(mode!=='arcade')apply(s,peer,{op:'accept',key:uuid(),id,join:s.invite},start)
  if(putt)s.cards[0].ball=rest(s.h,[s.h.pin[0],s.h.pin[1]-.25],()=>0)
  const [b,f]=swing(s.h,s.cards[0])
  const begin={id,op:'begin',hole:18,seq:0,club:b.club,aim:b.aim,key:b.key}
  const cmd={...begin,op:'stroke',key:f.key,powerTap:f.powerTap,...(putt?{}:{accuracyTap:f.accuracyTap}),...(mode==='live'?{attempt:b.key}:{})}
  return {s,actor,peer,begin,cmd}
}

for(const mode of ['arcade','live','async']){
  for(const putt of [false,true])test(mode+' '+(putt?'cup':'drive')+' path, retry, late replay, stale and changed payload',()=>{
    const {s,actor,peer,cmd}=setup(mode,putt)
    const before=structuredClone(s),preview=flight(s.h,s.cards[0].ball,cmd)
    assert(!('after' in preview))
    assert.throws(()=>apply(s,mode==='async'?uuid():peer,cmd,start+10000))
    for(const bad of [{hole:17},{seq:1},{powerTap:0},{club:91},{score:1},{missed:true}]){
      assert.throws(()=>apply(s,actor,{...cmd,...bad},start+10000))
    }
    assert.deepEqual(s,before)
    assert(apply(s,actor,cmd,start+10000))
    const concurrent=structuredClone(before)
    apply(concurrent,actor,cmd,start+10000)
    assert.deepEqual(s,concurrent)
    const c=s.cards[0],e=c.shots[0]
    assert.deepEqual(e.trace,preview.trace)
    assert.deepEqual(c.ball,e.after)
    assert.equal(c.score,1+e.penalty)
    assert.equal(c.done,putt)
    assert.equal(c.lastAttempt,cmd.key)
    if(putt)assert.equal(c.ball,null)
    const committed=structuredClone(s)
    assert.equal(apply(s,actor,cmd,start+90000),false)
    assert.throws(()=>apply(s,actor,{...cmd,key:uuid()},start+90000))
    assert.throws(()=>apply(s,actor,{...cmd,aim:cmd.aim+.1},start+90000))
    assert.deepEqual(s,committed)
  })

  for(const putt of [true,false])test(mode+' incomplete '+(putt?'putt':'drive')+' leaves the original shot available',()=>{
    const {s,actor,cmd}=setup(mode,putt)
    const {powerTap,accuracyTap,...fields}=cmd
    const before=structuredClone(s)
    const incomplete=[{...fields,missed:true},{...fields,accuracyTap}]
    if(!putt)incomplete.push({...fields,powerTap})
    for(const attempt of incomplete){
      assert.throws(()=>apply(s,actor,attempt,start+3500))
      assert.deepEqual(s,before)
    }
    assert(apply(s,actor,cmd,start+4000))
    assert.equal(s.cards[0].shots.length,1)
    assert.equal(s.cards[0].score,1+s.cards[0].shots[0].penalty)
  })

  test(mode+' same completed input survives failed submit, failed read and remount',async()=>{
    const {s,actor,cmd,begin}=setup(mode)
    const v=()=>({...view(s,actor),revision:7,now:start+2800})
    const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
    const stamp=()=>({segment:1,revision:7})
    const calls=[]
    const make=send=>shotJournal({slot:'test',storage,send,liveBoard:mode==='live',asyncBoard:mode==='async'?{stamp}:null})
    const {key,id,op,hole,seq,...fields}=cmd
    const first=make(async body=>{if(body.op==='stroke')calls.push(body);throw Error('offline')})
    first.stageStroke(v(),key,fields)
    await assert.rejects(first.reconcile(v()),/offline/)
    if(mode==='live')apply(s,actor,begin,start+2200)
    const fresh=make(async body=>{
      if(body.op==='read')return v()
      calls.push(body)
      apply(s,actor,cmd,start+2800)
      throw Error('lost reply')
    })
    const [a,b]=await Promise.all([fresh.reconcile(v()),fresh.reconcile(v())])
    assert.deepEqual(a,b)
    assert.equal(a.me.score,s.cards[0].shots[0].score)
    assert.equal(a.me.shots.length,1)
    assert.equal(calls.length,2)
    assert.deepEqual(calls[0],calls[1])
    assert.equal(data.size,0)
  })
}

test('pond relief and penalty commit together and survive duplicate delivery',()=>{
  const actor=uuid(),id=uuid(),s=create(id,actor,'arcade',hawley,1,0,start,8)
  const c=s.cards[0],input={op:'stroke',id,key:uuid(),hole:9,seq:0,club:0,
    powerTap:310,accuracyTap:2256,aim:bearing(c.ball.p,s.h.pin)}
  assert(apply(s,actor,input,start+3000))
  assert.equal(apply(s,actor,input,start+9000),false)
  assert.equal(c.shots.length,1)
  assert.equal(c.shots[0].hazard,'water')
  assert.equal(c.shots[0].penalty,1)
  assert.equal(c.score,2)
  assert.deepEqual(c.ball,c.shots[0].after)
  assert(!['water','out'].includes(surface(s.h,c.ball.p)))
})

test('Live respects the reserved turn through its boundary and cannot charge again on timeout',()=>{
  const {s,actor,begin,cmd}=setup('live')
  const end=s.turnDue
  assert.throws(()=>apply(s,actor,cmd,end))
  apply(s,actor,begin,end-100)
  assert.throws(()=>apply(s,actor,{...cmd,attempt:uuid()},end+1000))
  assert.throws(()=>apply(s,actor,{...cmd,aim:0},end+1000))
  apply(s,actor,cmd,end+2500)
  assert(!recover(s,end+5500))
  assert.equal(s.cards[0].shots.length,1)
})

for(const mode of ['arcade','live'])test(mode+' service sends one atomic write and rehydrates duplicate from receipt',async()=>{
  const {s,actor,cmd}=setup(mode)
  s.h.round.flight={version:'terrain/4',seed:uuid()}
  cmd.spin=[.45,-.6]
  s.h=reference(s.h,1)
  const trace=flight(resolveHole(s.h),s.cards[0].ball,cmd).trace
  let writes=0,row={state:s,now:start+3000,revision:1}
  const rpc=async(name,{p_action,p_state,p_revision})=>{
    if(p_action!=='read'){
      assert.equal(p_action,'stroke')
      assert.equal(p_revision,1)
      row={state:p_state,now:row.now,revision:2}
      writes++
    }
    return structuredClone(row)
  }
  const send=()=>mode==='live'?hillMatch(rpc,actor,cmd):hillArcade(rpc,actor,cmd)
  const v=await send()
  assert.equal(v.me.shots.length,1)
  assert.deepEqual(v.me.shots[0].trace,trace)
  assert.deepEqual((await send()).me,v.me)
  assert.equal(writes,1)
})
