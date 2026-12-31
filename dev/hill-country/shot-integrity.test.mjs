import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {apply,create,due,recover,view} from '../../server/hillCountry/game.mjs'
import {mount} from '../../server/hillCountry/import.mjs'
import {bradley} from '../../server/frolf/competition.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {recoveryPlan} from '../../server/hillCountry/matches.mjs'
import {discConfig,OPEN_FAIRWAYS,FIXED_PUTT,ADJUSTABLE_LOFT} from '../../src/lib/frolf/identity.mjs'
import {configuration} from '../../src/lib/hillCountry/rounds.mjs'
import {swing} from './mount-hawley/strokes.mjs'
import {olderCard,shotJournal} from '../../src/components/hillCountry/shotRecovery.mjs'

const start=10000
for(const mode of ['arcade','live','async'])for(const disc of [false,true])for(const putt of [false,true]){
  test([mode,disc?'Frolf':'Links',putt?'putt':'regular','delivery / expiry / incomplete meter'].join(' '),()=>{
    const id=uuid(),actor=uuid(),peer=uuid()
    const cfg=disc?{...discConfig(),woods:OPEN_FAIRWAYS,putt:FIXED_PUTT,loft:ADJUSTABLE_LOFT}:configuration(1,18)
    const ord=disc?1:7
    const s=create(id,actor,mode,disc?bradley:mount,cfg.tee,0,start,ord-1,cfg)
    if(mode!=='arcade')apply(s,peer,{op:'accept',key:uuid(),id,join:s.invite},start)
    const {h}=s,card=s.cards[0]
    if(putt)card.ball=disc?{p:[h.pin[0],h.pin[1]-2]}:{p:[5.8511,211.1981],id:'green',ground:'green',range:[100,100]}
    const [b,f]=swing(h,card)
    assert.equal(f.accuracyTap===undefined,putt)
    f.attempt=b.key
    const incomplete=[{type:'finish',key:uuid(),attempt:b.key,missed:true},{...f,powerTap:undefined}]
    if(!putt)incomplete.push({...f,accuracyTap:undefined})
    const before=structuredClone(card)
    const lateTap={...f,...(putt?{powerTap:1201}:{accuracyTap:5400})}
    // The end of the meter is independent of delivery and the final lock.
    function checkDelivery(finish,{at,inputDue,due}){
      const control=finish(f,inputDue-1)
      for(const delivery of [inputDue, due-1]){
        const saved=finish(f,delivery)
        assert.equal(saved.shots[0].at,delivery)
        assert.equal(saved.score,control.score)
        assert.equal(saved.done,control.done)
        assert.deepEqual(saved.shots[0].trace,control.shots[0].trace)
        assert.throws(()=>finish(lateTap,delivery))
      }
      assert.throws(()=>finish(putt?{...f,powerTap:900}:f,at))
      assert.throws(()=>finish(f,due))
    }
    let expired,scored
    if(mode==='async'){
      const step=(board,cmd,at)=>linksStep(board,cfg,id,actor,cmd,at,start+172800000,ord)
      const board=step(null,{type:'start'},start)
      board.card=structuredClone(card)
      const attempt=step(board,b,start)
      const {inputDue}=attempt.card.attempt
      assert(attempt.deadline>inputDue)
      expired=attempt.timeout.card
      scored=step(structuredClone(attempt),f,inputDue-1).card
      for(const cmd of incomplete){
        const copy=structuredClone(attempt)
        assert.throws(()=>step(copy,cmd,inputDue-600),/invalid_shot/)
        assert.deepEqual(copy,attempt)
      }
      checkDelivery((cmd,at)=>step(structuredClone(attempt),cmd,at).card,attempt.card.attempt)
      assert.throws(()=>step(attempt.timeout,f,attempt.deadline),/invalid_shot/)
      assert.equal(attempt.timeout.score,0)
    }else{
      const run=(state,{type:op,...cmd},at)=>apply(state,actor,{id,op,hole:h.number,...cmd},at)
      run(s,b,start)
      const lost=structuredClone(s)
      const {inputDue}=card.attempt,expiry=due(s)
      assert(expiry>inputDue)
      assert.equal(recover(lost,inputDue+1),false)
      checkDelivery((cmd,at)=>{
        const copy=structuredClone(s)
        run(copy,cmd,at)
        return copy.cards[0]
      },card.attempt)
      assert(recover(lost,expiry))
      expired=lost.cards[0]
      if(mode==='live'){
        const plan=recoveryPlan(s)
        assert.deepEqual(plan[0].state.cards[0],expired)
        assert.equal(plan[0].state.turnDue,s.turnDue)
        assert.equal(plan.at(-1).state.phase,'complete')
      }
      assert.throws(()=>run(lost,f,expiry))
      for(const cmd of incomplete){
        const copy=structuredClone(s)
        assert.throws(()=>run(copy,cmd,inputDue-600))
        assert.deepEqual(copy,s)
      }
      run(s,f,inputDue-1)
      assert.equal(run(s,f,expiry+1),false)
      assert.throws(()=>run(s,{...f,powerTap:0},expiry+1))
      assert.equal(recover(s,expiry),false)
      scored=s.cards[0]
      const saved=view(JSON.parse(JSON.stringify(s)),actor)
      assert.deepEqual(saved.me.ball,scored.ball)
      assert.equal(saved.me.score,scored.score)
      if(mode==='live')assert.deepEqual(view(s,peer).other.shots[0].trace,scored.shots[0].trace)
    }
    assert.deepEqual(expired,before)
    assert.equal(scored.shots.length,1)
    assert.equal(scored.lastAttempt,b.key)
    assert.equal(scored.attempt,null)
    const shot=scored.shots[0]
    assert(!shot.whiff)
    assert.equal(scored.score,1+shot.penalty)
    assert.equal(shot.score,scored.score)
    assert.equal(scored.done,!!shot.holed)
    assert.deepEqual(disc?scored.ball.p:scored.ball,shot.after)
  })
}

// Includes the observed slow reservation followed by a finish past 5.4s,
// and a lost response plus a recovery read at the transport bounds.
for(const elapsed of [1991,2357,5500,20100]){
  test('Async hole 9 keeps a putt across a slow start acknowledgment, delivery at '+elapsed+' ms',async()=>{
    const id=uuid(),user=uuid(),cfg=configuration(1,18)
    const step=(b,intent,ms)=>linksStep(b,cfg,id,user,intent,start+ms,start+86400000,9)
    let board=step(null,{type:'start'},0)
    const {card,h}=board
    card.ball={p:[7.0015,156.602],id:'green',ground:'green',range:[100,100]}
    card.score=2
    card.shots=[{seq:1},{seq:2}]
    const key=uuid(),finishKey=uuid()
    const begin={type:'begin',key,seq:2,club:5,aim:-4.3}
    let revision=1
    const stamp=()=>({segment:9,revision})
    const view=ms=>({id,phase:'play',me:structuredClone(board.card),h,now:start+ms,...stamp()})
    const calls=[]
    const journal=shotJournal({asyncBoard:{stamp},send:async body=>{
      calls.push(body)
      const {id:child,op,revision:rev,segment,...fields}=body
      assert.equal(child,id)
      if(op==='read')return view(elapsed+100)
      assert.equal(rev,2)
      assert.equal(segment,9)
      board=step(board,{type:op,...fields},elapsed)
      revision++
      return view(elapsed+50)
    }})
    // The tap is staged before the start acknowledgment supplies the revision.
    const entry=journal.stage(view(0),finishKey,key,{powerTap:600})
    board=step(board,begin,0)
    revision++
    assert.equal(board.card.attempt.inputDue,start+1800)
    const ack=view(elapsed-200)
    const [a,b]=await Promise.all([journal.reconcile(ack,entry),journal.reconcile(ack,entry)])
    assert.deepEqual(a,b)
    assert.equal(a.me.score,3)
    assert.equal(a.me.shots.length,3)
    assert.equal(a.me.shots[2].powerTap,600)
    assert.equal(a.me.lastAttempt,key)
    assert.equal(a.me.attempt,null)
    assert.equal(calls.length,1)
    assert.equal(calls[0].key,finishKey)
    assert.equal(journal.pending,null)
  })
}

function fixture(send){
  const data=new Map()
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  const begin={id:uuid(),revision:7,phase:'play',h:{number:7,hash:'course'},now:100,me:{score:1,shots:[{}],done:false,attempt:{key:uuid(),due:5500}}}
  const committed={...begin,revision:8,me:{lastAttempt:begin.me.attempt.key,score:2,shots:[{},{}],done:true,attempt:null}}
  let revision=6,segment=13
  const create=()=>shotJournal({storage,slot:'shot',send,asyncBoard:{stamp:()=>({revision,segment})}})
  const journal=create()
  const entry=journal.stage(begin,uuid(),begin.me.attempt.key,{powerTap:965})
  return {data,begin,committed,create,entry,journal,stamp:(r,s=13)=>{revision=r;segment=s}}
}

test('an older meter timeout is discarded on reload without resubmitting or undoing saved shots',async()=>{
  for(const op of ['finish','stroke']){
    const calls=[]
    const f=fixture(body=>calls.push(body))
    f.stamp(7)
    const {powerTap,...body}=f.entry.body
    const value=JSON.stringify({...f.entry,body:{...body,op,missed:true}})
    for(const card of [f.begin,f.committed]){
      f.data.set('shot',value)
      const journal=f.create()
      assert.equal(await journal.reconcile(card),card)
      assert.equal(journal.pending,null)
      assert.equal(f.data.size,0)
    }
    assert.deepEqual(calls,[])
  }
})

test('reload between tap and begin response pins the matching revision exactly once',async()=>{
  const calls=[]
  const f=fixture(async body=>{calls.push(structuredClone(body));return f.committed})
  f.stamp(7)
  const reopened=f.create()
  assert.equal((await reopened.reconcile(f.begin)).me.score,2)
  assert.deepEqual(calls,[{...f.entry.body,revision:7,segment:13}])
  assert.equal(f.data.size,0)
  await reopened.reconcile(f.committed)
  assert.equal(calls.length,1)
})

test('lost acknowledgment or stale rejection reads the committed card without re-execution',async()=>{
  for(const status of [409,503]){
    const calls=[]
    const f=fixture(async body=>{
      calls.push(body.op)
      if(body.op==='finish')throw Object.assign(Error('conflict'),{status})
      return f.committed
    })
    f.stamp(7)
    const v=await f.journal.reconcile(f.begin)
    assert.deepEqual(v,f.committed)
    assert.deepEqual(calls,['finish','read'])
    assert.equal(f.data.size,0)
    assert(olderCard(v,f.begin))
    assert(olderCard(v,{...f.begin,revision:v.revision}))
  }
})

test('offline retry survives reload and peer progress, and retains the exact payload',async()=>{
  const calls=[]
  let offline=true
  const f=fixture(async body=>{
    if(body.op==='finish')calls.push(structuredClone(body))
    if(offline)throw Error('offline')
    return f.committed
  })
  f.stamp(7)
  await assert.rejects(f.journal.reconcile(f.begin),/offline/)
  assert.equal(f.data.size,1)
  offline=false
  f.stamp(8)
  await f.create().reconcile({...f.begin,revision:8})
  assert.equal(calls.length,2)
  assert.deepEqual(calls[0],calls[1])
  assert.equal(f.data.size,0)
})

test('superseded callbacks, new hole, segment, attempt and expired commands never resubmit',async()=>{
  for(const change of ['attempt','hole','segment','expiry','run','sequence']){
    const f=fixture(()=>assert.fail('unexpected write'))
    const v=structuredClone(f.begin)
    f.stamp(7,change==='segment'?15:13)
    if(change==='attempt')v.me.attempt.key=uuid()
    if(change==='hole')v.h.number++
    if(change==='run')v.id=uuid()
    if(change==='sequence')v.me.shots.push({})
    if(change==='expiry')v.now=v.me.attempt.due
    await f.journal.reconcile(v)
  }
  const failed=Promise.withResolvers()
  const f=fixture(()=>failed.promise)
  f.stamp(7)
  let active=true
  const stale=f.journal.reconcile(f.begin,f.entry,()=>active)
  active=false
  const next=f.create().stage(f.begin,uuid(),uuid(),{powerTap:555})
  failed.reject(Error('old callback'))
  await assert.rejects(stale,/old callback/)
  assert.equal(f.create().pending.body.key,next.body.key)
})

test('two concurrent callbacks share one delivery, even before the acknowledgment',async()=>{
  let calls=0
  const ack=Promise.withResolvers()
  const f=fixture(async()=>{calls++;return ack.promise})
  f.stamp(7)
  const first=f.journal.reconcile(f.begin)
  const second=f.journal.reconcile(f.begin)
  assert.equal(calls,1)
  ack.resolve(f.committed)
  assert.deepEqual(await Promise.all([first,second]),[f.committed,f.committed])
  await f.journal.reconcile(f.committed)
  assert.equal(calls,1)
})

test('a failed final stroke cannot close a seven-stroke card or count toward a Live pickup',()=>{
  const actor=uuid(),id=uuid()
  const s=create(id,actor,'live',mount,1,0,start,6,configuration(1,18))
  apply(s,uuid(),{id,op:'accept',key:uuid(),join:s.invite},start)
  const c=s.cards[0]
  c.score=7
  c.miss=1
  const before=structuredClone(c)
  const [{type:op,...b}]=swing(s.h,c)
  apply(s,actor,{...b,op,id,hole:7},start)
  const plan=recoveryPlan(s)
  assert.deepEqual(plan[0].state.cards[0],before)
  assert.equal(plan[0].state.events.length,0)
  assert.equal(plan[0].state.phase,'play')
  assert.equal(plan[1].at,s.turnDue)
  assert.equal(plan[1].state.cards[0].shots.at(-1).pickup,true)
})
