import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import * as darts from '../../src/lib/darts/precision.mjs'
import {land as classicLand,sectors,targets} from '../../src/lib/darts/board.mjs'
import * as bowl from '../../src/lib/bowling/precision.mjs'
import {rack,simulate as classicRoll} from '../../src/lib/bowling/lane.mjs'
import {camera} from '../../src/components/bowling/view.mjs'
import {session} from './session.mjs'

const center={x:0,y:0,verticalMs:520,horizontalMs:470}
const pocket={start:6,aim:2,powerMs:846,hookMs:515}
function aim(n,r=103){
  const angle=sectors.indexOf(n)*Math.PI/10
  const x=Math.round(Math.sin(angle)*r),y=Math.round(-Math.cos(angle)*r)
  return {x,y,verticalMs:Math.round(520+Math.abs(y)*520/196),
    horizontalMs:Math.round(470+Math.abs(x)*470/196)}
}

test('two independent painted coordinates, no assistance, both passes and edge misses',()=>{
  assert.equal(darts.land(center).hit.points,50)
  assert.equal(darts.land({...center,verticalMs:1560,horizontalMs:1410}).hit.points,50)
  const high=darts.land({...center,verticalMs:240})
  assert.deepEqual([high.x,high.y,high.hit.label],[0,-105.54,'T20'])
  const right=darts.land({...center,horizontalMs:720})
  assert.deepEqual([right.x,right.y,right.hit.label],[104.26,0,'T6'])
  assert.equal(darts.land({...center,verticalMs:0}).hit.points,0)
  assert.equal(darts.land({...center,horizontalMs:486}).hit.points,25)
  assert.equal(darts.land({...center,verticalMs:537}).hit.points,25)
  assert.equal(darts.land({...center,verticalMs:532,horizontalMs:482}).hit.points,25)
  assert.equal(darts.land({...center,x:103,y:18}).hit.label,'Bull')
  for(const bad of [{...center,verticalMs:-1},{...center,horizontalMs:100.5},
    {...center,x:190},{...center,hit:{}},{x:0,y:0,releaseMs:650}])assert.throws(()=>darts.land(bad))
  for(const n of sectors)for(const [radius,multiple] of [[75,1],[103,3],[166,2]]){
    const hit=darts.land(aim(n,radius)).hit
    assert.deepEqual([hit.number,hit.multiplier],[n,multiple])
  }
})

test('Cricket marks, overflow points, three-dart visits and bull closure',()=>{
  let card=darts.start('Cricket')
  for(const [i,input] of [aim(20),aim(20),...targets.slice(1,6).map(n=>aim(n)),center,center].entries()){
    const shot=darts.deliver('Cricket',card,null,input)
    assert.equal(shot.shot.dart,i%3+1)
    assert.equal(shot.end,i%3===2)
    card=shot.card
  }
  assert.deepEqual(card.marks,Array(7).fill(3))
  assert.equal(card.score,85)
  assert.equal(darts.winner('Cricket',[card]),0)
})

test('301 visit rollback and bull checkout, 501 nine-darter',()=>{
  for(const variant of ['301','501']){
    let card=darts.start(variant)
    const play=input=>{const r=darts.deliver(variant,card,null,input);card=r.card;return r}
    if(variant==='301'){
      for(let i=0;i<4;i++)play(aim(20))
      assert.equal(card.score,61)
      assert.ok(play(aim(20)).shot.bust)
      assert.equal(card.score,121)
      assert.equal(card.thrown,0)
      play(aim(20));play(aim(11,70));play(center)
    }else{
      for(let i=0;i<7;i++)play(aim(20))
      play(aim(19))
      assert.ok(play(aim(12,166)).shot.finish)
    }
    assert.equal(card.score,0)
    assert.equal(darts.winner(variant,[card]),0)
  }
})

test('longer projection, forward ball travel, readable short-screen pins',()=>{
  for(const [w,h] of [[320,210],[390,454],[430,515]]){
    const before=camera(w,h,0,false),now=camera(w,h,0,true)
    assert.ok(now.slope/(1+now.perspective)>1.18*before.slope/(1+before.perspective))
    assert.ok(now.unit*15/(1+now.perspective)>25)
    let prior=-1
    for(let z=0;z<=720;z+=12){
      const relative=z-camera(w,h,z,true).focus
      assert.ok(relative>prior)
      prior=relative
    }
  }
})

test('repeatable pocket, lost carry on soft throws, split, gutter and spare',()=>{
  const strike=bowl.simulate(rack,pocket)
  assert.deepEqual(strike.left,[])
  assert.deepEqual(strike,bowl.simulate(rack,pocket))
  assert.ok(strike.contact>classicRoll(rack,{...pocket,powerMs:1070,hookMs:725}).contact)
  assert.ok(bowl.simulate(rack,{...pocket,powerMs:500}).left.length)
  assert.ok(bowl.simulate(rack,{...pocket,aim:22}).gutter)
  assert.deepEqual(bowl.simulate(rack,{...pocket,powerMs:848,hookMs:530}).left,[7,10])
  const spare={...pocket,powerMs:500}
  let card=bowl.start()
  const play=input=>{const r=bowl.deliver('Ten-pin',card,null,input);card=r.card;return r.shot}
  for(let i=0;i<9;i++)play(pocket)
  assert.deepEqual(play(spare).left,[8])
  assert.equal(play({...pocket,aim:-6}).mark,'/')
  assert.equal(card.complete,false)
  play(pocket)
  assert.equal(card.complete,true)
  assert.equal(card.total,279)
})

test('same default line, tighter strike and bull timing across a fixed input grid',()=>{
  let before=0,after=0,oldBulls=0,newBulls=0
  for(const power of [.65,.75,.85,.93,1]){
    for(let dt=-60;dt<=60;dt+=3){
      const shot=(powerMs,hookMs)=>({...pocket,powerMs,hookMs:hookMs+dt})
      before+=+!classicRoll(rack,shot(Math.round(1150*power),725)).left.length
      after+=+!bowl.simulate(rack,shot(Math.round(910*power),515)).left.length
    }
  }
  for(let dh=-60;dh<=60;dh+=3)for(let dx=-60;dx<=60;dx+=3){
    oldBulls+=+(classicLand({x:0,y:0,releaseMs:650+dh}).hit.points===50)
    newBulls+=+(darts.land({...center,verticalMs:520+dh,horizontalMs:470+dx}).hit.points===50)
  }
  console.log({deliveries:205,before,after,offsetPairs:1681,oldBulls,newBulls})
  assert.ok(after>0 && after<before*.75)
  assert.ok(newBulls>0 && newBulls<oldBulls*.1)
})

test('Arcade session isolates owners and supports retries, results, abandon, and resume',()=>{
  const a=session(),b=session()
  try{
    for(const [game,variant,inputs,score] of [
      ['bowling','Ten-pin',Array(12).fill(pocket),300],
      ['darts','Cricket',[...targets.slice(0,6).map(n=>aim(n)),center,center],8],
    ]){
      const cmd=(op,props={})=>({op,game,variant,requestId:randomUUID(),...props})
      const {id}=a.request(cmd('start'))
      assert.throws(()=>b.request(cmd('state',{id})))
      for(const [seq,input] of inputs.entries()){
        if(game==='darts'){
          const {horizontalMs,...heightLock}=input
          a.request(cmd('height',{id,seq:seq*2,input:heightLock}))
          assert.deepEqual(a.request(cmd('state',{id})).heightLock,heightLock)
        }
        const play=cmd('throw',{id,seq:game==='darts'?seq*2+1:seq,input})
        const state=a.request(play)
        assert.equal(state.version,game+'/2')
        assert.equal(a.request(play).seq,play.seq+1)
        assert.throws(()=>a.request({...play,requestId:randomUUID()}))
        assert.deepEqual(a.request(cmd('state',{id})).card,state.card)
        if(seq===0)assert.equal(a.request(cmd('leaderboard')).active.seq,play.seq+1)
      }
      const board=a.request(cmd('leaderboard',{id}))
      assert.equal(board.result.score,score)
      assert.equal(board.active,null)
      assert.equal(board.rows[0].score,score)
      const next=a.request(cmd('start'))
      a.request(cmd('abandon',next))
      assert.equal(a.request(cmd('leaderboard')).active,null)
      assert.equal(b.request(cmd('leaderboard')).rows.length,0)
    }
  }finally{a.close();b.close()}
})
