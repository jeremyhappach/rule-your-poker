import {randomUUID} from 'node:crypto'
import {create,view} from '../../server/hillCountry/game.mjs'
import {linksStep} from '../../server/hillCountry/async.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {discs,TILT_FLIGHT,profile,starterBag,validBag} from '../../src/lib/frolf/discs.mjs'
import {timingFor,resolveThrow} from '../../src/lib/frolf/throws.mjs'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {fullFlight,referenceFeet} from '../../src/components/frolf/flightPreview.mjs'
import {preferences} from '../../src/components/frolf/bags.mjs'
import {beginDisc,bradley,freezeDisc,throwDisc} from '../../server/frolf/competition.mjs'
import {FIXED_PUTT,OPEN_FAIRWAYS,ADJUSTABLE_LOFT} from '../../src/lib/frolf/identity.mjs'

const calm={pin:[0,300],height:()=>0,rough:()=>false,trees:[],slope:()=>[0,0],
  bounds:[[-400,-400],[400,-400],[400,400],[-400,400]],...profile('medium')}
const flat={style:'backhand',angle:0,aim:0}
test('each preview includes all flight, contact and rest frames and matches a centered throw at every difficulty',()=>{
  for(const d of discs){
    const {trace,land,total,carry}=fullFlight(d.id)
    assert.ok(land>0&&land<trace.length-1&&total>carry)
    let prior=Infinity
    for(const difficulty of ['easy','medium','hard']){
      const field={...calm,difficulty}
      const {passMs}=timingFor(field,d.id)
      assert.ok(passMs<prior)
      prior=passMs
      const input={...flat,disc:d.id,powerMs:passMs,releaseMs:passMs*1.88}
      const shot=resolveThrow([0,0],[0,0],input,field)
      assert.deepEqual(shot.trace,trace)
      if(d.id!=='putter'){
        const mirror=resolveThrow([0,0],[0,0],{...input,style:'forehand'},field)
        assert.equal(Math.sign(mirror.after[0]),-Math.sign(shot.after[0]))
      }
    }
  }
  assert.deepEqual(['cheetah','gazelle','xclone'].map(id=>timingFor(calm,id).passMs),[1296,1200,1104])
})
test('straight, fading, flex and turnover paths stay distinct',()=>{
  const finish=id=>3*fullFlight(id).after[0]
  const peak=id=>3*Math.max(...fullFlight(id).trace.map(t=>t[1]))
  assert.ok(peak('cheetah')<4&&Math.abs(finish('cheetah'))<10)
  assert.ok(finish('gazelle')<finish('cheetah')-6)
  assert.ok(finish('xclone')<finish('gazelle')-18)
  assert.ok(peak('helix')>10&&finish('helix')<0)
  assert.ok(finish('roadrunner')>22)
  assert.ok(finish('roc')<-12&&finish('panther')>2&&finish('stingray')>finish('panther')+10)
})
test('the player card pins the chosen discs and scales the reservation with the meter',()=>{
  const h=freezeDisc(bradley,0,0,0,{rounds:3,side:'front',woods:OPEN_FAIRWAYS,putt:FIXED_PUTT,...profile('hard')})
  const c={ball:{p:[0,0]}}
  const r={key:'try',aim:-4,club:{style:'backhand',angle:0,disc:'cheetah',bag:starterBag}}
  assert.equal(validBag(['xclone','xclone','roc','putter']),false)
  const attempt=beginDisc(h,c,r,0)
  const {passMs,endMs}=timingFor(h.round,'cheetah')
  assert.equal(attempt.due,endMs+600)
  assert.deepEqual(c.bag,starterBag)
  const shot=throwDisc(h,c,attempt,{powerTap:passMs,accuracyTap:passMs*1.88},endMs)
  assert.equal(shot.disc,'cheetah')
  assert.equal(shot.error,0)
  const other={...r,club:{...r.club,bag:['gazelle','cheetah','panther','putter']}}
  assert.throws(()=>beginDisc(h,c,other,0))
  assert.throws(()=>beginDisc(h,{ball:c.ball},other,0,c.bag))
  assert.throws(()=>beginDisc(h,c,{...r,club:{...r.club,disc:'panther'}},0))
})
test('failed saves retain a recoverable choice and stale reads cannot replace an edit',async()=>{
  let state,resolve,stored
  const next=['helix','cheetah','stingray','putter']
  const remote={load:()=>new Promise(done=>{resolve=done}),save:async()=>{throw Error('offline')}}
  const create=()=>preferences('test',remote,(ids,message,retry)=>{state={ids,message,retry}})
  const original=create(),loading=original.load()
  await original.save(next)
  resolve(starterBag)
  await loading
  assert.deepEqual(state.ids,next)
  assert.equal(state.retry,true)
  const later=create()
  await later.load()
  assert.deepEqual(state.ids,next)
  remote.save=async ids=>{stored=ids}
  await later.save(next)
  remote.load=async()=>stored
  await create().load()
  assert.deepEqual(state.ids,next)
  assert.equal(state.retry,false)
})

test('later holes use only this player’s bag even if another default is available',()=>{
  const [id,a,b]=[randomUUID(),randomUUID(),randomUUID()]
  const config={course:bradley.hash,version:bradley.rules,tee:0,pin:0,rounds:3,side:'front',
    woods:OPEN_FAIRWAYS,putt:FIXED_PUTT,...profile('easy')}
  const next=create(id,a,'arcade',bradley,0,0,0,1,config)
  const second=['gazelle','helix','stingray','putter']
  next.mode='live'
  next.users.push(b)
  next.cards.push(structuredClone(next.cards[0]))
  next.events=[]
  next.history=[{cards:[{bag:starterBag},{bag:second}]}]
  assert.deepEqual(view(next,a).me.bag,starterBag)
  assert.deepEqual(view(next,b).me.bag,second)
  assert.equal(view(next,a).other.bag,undefined)
  const board=linksStep(null,config,id,b,{type:'start'},10,100000,2,0,second)
  assert.deepEqual(board.card.bag,second)
  assert.throws(()=>linksStep(board,config,id,b,{type:'begin',seq:0,key:randomUUID(),aim:0,
    club:{style:'backhand',angle:0,disc:'cheetah',bag:starterBag}},100,100000,2))
})

const tilt={...calm,...profile('medium',TILT_FLIGHT),loft:ADJUSTABLE_LOFT,putt:FIXED_PUTT}
test('putters trade straightness and timing for distance, preserving the close putt',()=>{
  const ids=['anchor','putter','glide']
  const passes=ids.map(id=>timingFor(tilt,id).passMs)
  assert.ok(passes[0]>passes[1]&&passes[1]>passes[2])
  assert.deepEqual(ids.map(id=>referenceFeet(id,1)),[155,199,224])
  assert.ok(Math.abs(fullFlight('anchor').after[0])<1)
  assert.ok(fullFlight('putter').after[0]<0&&fullFlight('glide').after[0]>0)
  for(const id of ids){
    const bag=[...starterBag.slice(0,3),id]
    assert.equal(validBag(bag,tilt),true)
    assert.equal(validBag(bag,calm),id==='putter')
    assert.ok(simulate([0,290],[0,0],{...flat,disc:id,power:.5},[],tilt).putting)
  }
  assert.ok(!validBag(['xclone','cheetah','anchor','putter'],tilt))
})
test('full and fractional distances are independent of aim, tree contacts and release tilt',()=>{
  const shot=(angle,loft,aim=0,field=tilt)=>simulate([0,0],[0,0],
    {...flat,angle,loft,aim,power:1,disc:'roc'},[[0,9,.8,4]],field)
  assert.ok(shot(0,0).events.some(e=>e.kind==='tree'))
  assert.ok(!shot(-11,24).events.some(e=>e.kind==='tree'))
  assert.ok(shot(0,0).travel<shot(0,0,35).travel)
  assert.ok(shot(9,-90).travel<2)
  assert.deepEqual([.5,.75,1].map(p=>referenceFeet('roc',p)),[86,158,232])
  for(const [a,l] of [[19,0],[-19,0],[0,-91],[0,31]])assert.throws(()=>shot(a,l))
  assert.throws(()=>shot(-11,0,0,calm))
  assert.throws(()=>shot(0,-26,0,{...calm,loft:ADJUSTABLE_LOFT}))
})
