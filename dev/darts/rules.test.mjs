import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {practiceStore} from '../throw-practice/store.mjs'
import * as game from '../../src/lib/darts/rules.mjs'
import {sectors,land,hitAt} from '../../src/lib/darts/board.mjs'

const aim = (n,r=70)=>{
  const a=sectors.indexOf(n)*Math.PI/10
  return {x:Math.round(Math.sin(a)*r),y:Math.round(-Math.cos(a)*r),releaseMs:650}
}
const bull = {x:0,y:0,releaseMs:650}
const t20 = aim(20,103)
const miss = aim(20,182)

test('all twenty wedges, both bulls, doubles, trebles, wire boundaries and misses',()=>{
  assert.deepEqual(sectors,[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5])
  for (const n of sectors) {
    for (const [radius,multiple] of [[78,1],[103,3],[120,1],[166,2],[171,0]]) {
      assert.equal(land(aim(n,radius)).hit.points,n*multiple)
    }
  }
  assert.deepEqual([0,6.35,6.36,15.9,15.91,99.39,99.4,107.4,107.41,162,170,170.01]
    .map(r=>hitAt(0,-r).points),[50,50,25,25,20,20,60,60,20,40,40,0])
  assert.equal(hitAt(-16,-100).number,5)
  assert.equal(hitAt(16,-100).number,1)
})
test('actual landing moves with the timing input and cannot include a claimed score',()=>{
  assert.equal(land(t20).hit.label,'T20')
  assert.ok(land({...t20,releaseMs:250}).x<0)
  assert.ok(land({...t20,releaseMs:1050}).y>t20.y)
  for (const data of [{x:191},{x:NaN},{releaseMs:-1},{points:180},{y:1.2}]) {
    assert.throws(()=>land({...bull,...data}))
  }
})
for (const variant of ['501','301']) {
  test(variant+' restores the whole visit for overshoot, one remaining or a non-double zero',()=>{
    const card={...game.start(variant),score:40,opening:40}
    const first=game.deliver(variant,card,null,aim(20))
    for (const target of [bull,aim(19),aim(20)]) {
      const bust=game.deliver(variant,first.card,null,target)
      assert.equal(bust.end,true)
      assert.equal(bust.shot.bust,true)
      assert.equal(bust.shot.visitPoints,0)
      assert.equal(bust.card.score,40)
      assert.equal(bust.card.visit,2)
      assert.equal(bust.card.thrown,0)
    }
    const out=game.deliver(variant,first.card,null,aim(10,166))
    assert.equal(out.shot.finish,true)
    assert.equal(out.end,true)
    assert.equal(game.winner(variant,[out.card,card]),0)
    assert.throws(()=>game.deliver(variant,out.card,null,miss))
    const inner=game.deliver(variant,{...card,opening:50,score:50},null,bull)
    assert.equal(inner.shot.finish,true)
    assert.equal(game.winner(variant,[out.card,inner.card]),'tie')
  })
}
test('Cricket scores excess marks, closes bull, respects mutual closure and continues if behind',()=>{
  const start=()=>game.start('Cricket')
  const dart=(card,target,other=start())=>game.deliver('Cricket',card,other,target).card
  const two=dart(start(),aim(20,166))
  const twenty=dart(two,t20)
  assert.equal(twenty.marks[0],3)
  assert.equal(twenty.score,40)
  assert.equal(dart(twenty,t20,twenty).score,40)
  assert.equal(dart(twenty,aim(14,103)).score,40)
  const bullPair=dart(dart(start(),bull),bull)
  assert.equal(bullPair.score,25)
  assert.equal(bullPair.marks[6],3)
  const other={...start(),score:20}
  let card=start()
  for (const n of [20,19,18,17,16,15]) card=dart(card,aim(n,103),other)
  card=dart(dart(card,bull,other),{...bull,x:10},other)
  assert.equal(card.closed,true)
  assert.equal(game.winner('Cricket',[card,other]),null)
  const finish=game.deliver('Cricket',card,other,aim(20))
  assert.equal(finish.end,true)
  assert.equal(finish.card.score,20)
  assert.equal(game.winner('Cricket',[finish.card,other]),0)
})
function match(mode,variant) {
  const {request}=practiceStore(game)
  const {id,grant,invite}=request({op:'new',mode,variant})
  const read=g=>request({id,grant:g,op:'read'})
  const play=(g,input)=>request({id,grant:g,op:'throw',seq:read(g).seq,input,key:randomUUID().replaceAll('-','')})
  return {a:grant,b:invite,play,read}
}
test('a complete 301 leg rotates at three, including misses, and stops on an early checkout',()=>{
  const {a,b,read,play}=match('live','301')
  for (const dart of [1,2,3]) {
    assert.throws(()=>play(b,miss))
    const state=play(a,t20)
    assert.equal(state.waiting,dart===3)
  }
  assert.equal(read(b).review.length,3)
  assert.equal(read(b).rival.score,121)
  for (let i=0;i<3;i++) play(b,miss)
  for (const input of [t20,aim(11),miss]) play(a,input)
  for (let i=0;i<3;i++) play(b,miss)
  assert.equal(play(a,bull).result,'You won')
  assert.equal(read(b).review.length,1)
  assert.throws(()=>play(b,miss))
})
test('nine-dart 501 and solo Cricket end exactly on the decisive dart',()=>{
  const leg=match('solo','501')
  for (const input of [...Array(7).fill(t20),aim(19,103)]) assert.equal(leg.play(leg.a,input).result,null)
  assert.equal(leg.read(leg.a).card.score,24)
  const won=leg.play(leg.a,aim(12,166))
  assert.equal(won.card.darts,9)
  assert.equal(won.card.score,0)
  assert.equal(won.result,'Complete')
  const cricket=match('solo','Cricket')
  for (const n of [20,19,18,17,16,15]) cricket.play(cricket.a,aim(n,103))
  assert.equal(cricket.play(cricket.a,bull).result,null)
  const closed=cricket.play(cricket.a,{...bull,x:10})
  assert.equal(closed.card.darts,8)
  assert.equal(closed.result,'Complete')
  assert.throws(()=>cricket.play(cricket.a,bull))
})
test('sealed Cricket uses the last paired checkpoint on both sides, with exact playback coordinates',()=>{
  const {a,b,read,play}=match('sealed','Cricket')
  const regular=[t20,t20,miss]
  for (const input of regular) play(a,input)
  assert.equal(read(b).review,null)
  assert.deepEqual(read(b).rival,game.start('Cricket'))
  assert.throws(()=>play(a,miss))
  for (const input of regular) play(b,input)
  const state=read(b)
  assert.equal(state.rival.score,60)
  assert.equal(state.card.score,60)
  for (const {input,x,y,hit} of state.review) assert.deepEqual(land(input),{x,y,hit})
  for (const input of regular) play(b,input)
  assert.equal(read(b).card.score,60)
  assert.equal(read(a).review[0].visit,1)
})
