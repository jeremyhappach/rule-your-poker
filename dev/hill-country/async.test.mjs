import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {linksStep} from '../../server/hillCountry/async.mjs'
import {hill,freeze} from '../../server/hillCountry/import.mjs'
import {dist} from '../../src/lib/hillCountry/rules.mjs'

const config={tee:0,pin:0,version:hill.rules,course:hill.hash}
const child=randomUUID(),player=randomUUID()
const step=(board,intent,time=1000,settings=config)=>linksStep(board,settings,child,player,{key:randomUUID(),...intent},time,100000)
const start={type:'start'}
const drive={type:'begin',seq:0,club:0,aim:-1.2}

test('Links admits only the frozen course and legal meter inputs',()=>{
  assert.throws(()=>step(null,start,1000,{...config,course:'unknown'}),/invalid_course/)
  const initial=step(null,start,1000,{...config,tee:1,pin:1})
  assert.deepEqual(initial.h,freeze(hill,1,1))
  assert.throws(()=>step(initial,start),/invalid_course/)
  assert.throws(()=>step(initial,{type:'accept'}),/invalid_action/)
  assert.throws(()=>step(initial,{...drive,seq:1}),/invalid_shot/)
  assert.throws(()=>step(initial,drive,100000),/invalid_shot/)
})

test('the disconnected meter uses the shared whiff transition, including at expiry',()=>{
  const current=step(step(null,start),drive,99999)
  const missed=current.timeout
  assert.equal(current.score,0)
  assert.equal(missed.score,1)
  assert.equal(missed.card.shots[0].whiff,true)
  assert.equal(missed.card.shots[0].at,current.deadline)
  assert.equal(missed.card.attempt,null)
  assert.throws(()=>step(current,{type:'finish',attempt:current.card.attempt.key,powerTap:100},current.deadline),/invalid_shot/)
})

test('drive, approach and putt produce one replayable sealed card',()=>{
  let board=step(null,start),now=1000
  for(let seq=0;seq<3;seq++){
    const short=dist(board.card.ball.p,board.h.pin)<2
    board=step(board,{type:'begin',seq,club:[0,3,5][seq],aim:[-1.2,-1.5,short?-21.5:-4][seq]},now)
    now+=seq===2?650:1890
    board=step(board,{type:'finish',attempt:board.card.attempt.key,powerTap:[1190,860,short?260:615][seq],
      ...(seq===2?{}:{accuracyTap:2256})},now)
    now=board.card.ready
  }
  assert.equal(board.phase,'stage_complete')
  assert.equal(board.score,3)
  assert.equal(board.card.shots.at(-1).holed,true)
  assert.equal(board.card.shots.length,3)
  assert.throws(()=>step(board,{...drive,seq:3},now),/invalid_shot/)
})
