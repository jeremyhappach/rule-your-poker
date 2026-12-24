import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {practiceStore} from '../throw-practice/store.mjs'
import * as game from '../../src/lib/bowling/rules.mjs'
import {rack,simulate} from '../../src/lib/bowling/lane.mjs'

const line = {start:6,aim:2,powerMs:1070,hookMs:725}
const gutter = {...line,aim:22}
function play(rolls) {
  return rolls.reduce((card,count)=>{
    assert.ok(count<=card.pins.length)
    return game.record(card,card.pins.slice(count)).card
  },game.start())
}
const nine = Array(18).fill(0)
test('perfect game, all fives, all nines and all gutters',()=>{
  for (const [rolls,total] of [[Array(12).fill(10),300],[Array(21).fill(5),150],
    [Array(10).fill([9,0]).flat(),90],[Array(20).fill(0),0]]) {
    const card=play(rolls)
    assert.equal(card.complete,true)
    assert.equal(card.total,total)
    assert.equal(card.frames.length,10)
    assert.throws(()=>game.record(card,[]))
  }
})
test('bonus rolls stay unscored until known, then accumulate across frame boundaries',()=>{
  assert.equal(play([10,10]).frames[0].total,null)
  assert.deepEqual(play([10,10,6,4]).frames.map(f=>f.total),[26,46,null])
  assert.equal(play([10,10,6,4,3]).total,59)
  assert.equal(play([0,10,10]).total,20)
  assert.equal(play([10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1]).total,167)
})
test('tenth earns exactly one fill after a spare and keeps a partial rack after X7',()=>{
  assert.equal(play([...nine,8,1]).complete,true)
  assert.equal(play([...nine,8,2]).complete,false)
  assert.equal(play([...nine,8,2,10]).total,20)
  const seven=play([...nine,10,7])
  assert.equal(seven.pins.length,3)
  assert.throws(()=>game.record(seven,[1]))
  const spare=play([...nine,10,7,3])
  assert.deepEqual(spare.frames[9].rolls.map(r=>r.mark),['X','7','/'])
  assert.equal(spare.total,20)
  assert.equal(play([...nine,10,10]).pins.length,10)
  assert.equal(play([...nine,10,10,8]).total,28)
  assert.equal(play([...nine,10,0,10]).frames[9].rolls[2].mark,'/')
})
test('split detection includes diagonal gaps and pins missing immediately ahead',()=>{
  for (const leave of [[7,10],[3,10],[5,6],[2,10],[2,3],[4,6,7]]) assert.ok(game.split(leave))
  for (const leave of [[1,7,10],[2,4,5,8],[3,6,10],[10],[]]) assert.ok(!game.split(leave))
})
test('contact, carry, open leaves, hook, gutter and targeting a surviving pin',()=>{
  const strike=simulate(rack,line)
  assert.equal(strike.left.length,0)
  assert.deepEqual(JSON.parse(JSON.stringify(strike)),simulate(rack,line))
  assert.ok(strike.frames.some(f=>f.length>2 && f.length<12))
  const center=simulate(rack,{...line,aim:0})
  assert.deepEqual(center.left,[4,6])
  assert.deepEqual(simulate(center.left,{...line,aim:12}).left,[4])
  assert.ok(simulate(rack,gutter).gutter)
  assert.deepEqual(simulate(rack,gutter).left,rack)
  assert.notDeepEqual(simulate(rack,{...line,hookMs:0}).left,strike.left)
  assert.ok(simulate(rack,{...line,powerMs:100}).contact>strike.contact)
  for (const input of [{aim:23},{start:17},{powerMs:-1},{hookMs:Infinity},{pins:10}]) {
    assert.throws(()=>simulate(rack,{...line,...input}))
  }
})
test('a complete paired server game seals frames, including all three fill deliveries',()=>{
  const {request}=practiceStore(game)
  const {id,grant,invite}=request({op:'new',variant:'Ten-pin',mode:'sealed'})
  const read=g=>request({id,grant:g,op:'read'})
  const roll=(g,input)=>request({id,grant:g,op:'throw',input,seq:read(g).seq,key:randomUUID().replaceAll('-','')})
  for (let number=1;number<=10;number++) {
    if (number===10) {
      assert.equal(roll(grant,line).waiting,false)
      assert.equal(roll(grant,line).waiting,false)
    }
    assert.equal(roll(grant,line).sealed,true)
    assert.equal(read(invite).rival.frames.length,number-1)
    assert.throws(()=>roll(grant,line))
    assert.equal(roll(invite,gutter).open.length,1)
    const view=roll(invite,gutter)
    assert.equal(view.review.length,number===10 ? 3 : 1)
    assert.equal(view.review[0].mark,'X')
  }
  assert.equal(read(grant).result,'You won')
  assert.equal(read(invite).result,'Opponent won')
  assert.equal(read(invite).rival.total,300)
  assert.throws(()=>roll(invite,line))
  assert.equal(game.winner('Ten-pin',[read(grant).card,read(grant).card]),'tie')
})
