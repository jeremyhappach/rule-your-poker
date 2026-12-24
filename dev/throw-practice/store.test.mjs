import assert from 'node:assert/strict'
import test from 'node:test'
import {randomUUID} from 'node:crypto'
import {practiceStore} from './store.mjs'

const game = {
  variants:['test'], version:'practice-test/1',
  start:()=>0,
  deliver:(_,card,rival,input)=>({card:card+1, shot:{rival, input}, end:card%2 === 1}),
  winner:(_,cards)=>cards.every(c=>c === 4) ? 'tie' : null,
}
const setup = mode => {
  const {request} = practiceStore(game)
  const {id,grant,invite} = request({op:'new',variant:'test',mode})
  const a = {id,grant}, b = {id,grant:invite}
  const read = player => request({...player,op:'read'})
  const cmd = (player,seq) => ({...player,op:'throw',seq,key:randomUUID().replaceAll('-',''),input:{seq}})
  const play = (player,seq) => request(cmd(player,seq))
  return {a,b,read,cmd,play,request}
}

test('grant, sequence and receipt identity survive the turn boundary',()=>{
  const {a,b,read,cmd,request,play} = setup('sealed')
  assert.throws(()=>read({...a,grant:'unknown'}))
  const first = cmd(a,0)
  request(first)
  assert.throws(()=>play(a,0))
  assert.throws(()=>request({...first,input:{different:true}}))
  assert.throws(()=>request({...first,...b}))
  play(a,1)
  assert.equal(request(first).seq,2)
  assert.throws(()=>play(a,2))
  assert.equal(read(b).rival,0)
  assert.equal(read(b).review,null)
  play(b,0)
  assert.equal(read(a).rival,0)
  assert.equal(play(b,1).review.length,2)
  assert.equal(read(a).review[1].rival,0)
  assert.equal(read(a).rival,2)
  assert.equal(request(first).seq,2)
  for (const player of [b,a]) { play(player,2); play(player,3) }
  assert.equal(read(a).result,'Tie')
  assert.throws(()=>play(b,4))
})
test('alternating play locks the complete turn and solo never waits',()=>{
  const {a,b,play,read} = setup('live')
  assert.throws(()=>play(b,0))
  play(a,0)
  assert.throws(()=>play(b,0))
  assert.equal(read(b).rival,0)
  assert.equal(play(a,1).waiting,true)
  assert.equal(read(b).review.length,2)
  assert.throws(()=>play(a,2))
  const solo = setup('solo')
  assert.equal(solo.play(solo.a,0).waiting,false)
  assert.equal(solo.play(solo.a,1).waiting,false)
})
