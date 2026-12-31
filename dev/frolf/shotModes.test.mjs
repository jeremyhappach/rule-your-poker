import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {create,apply,view} from '../../server/hillCountry/game.mjs'
import {timberCourse,discField,beginDisc} from '../../server/frolf/competition.mjs'
import {SHOT_MODES,SHAPED_FLIGHT,SHAPED_FOUR,starterBag,throwStyles} from '../../src/lib/frolf/discs.mjs'
import {resolveThrow,centerMs,passMs} from '../../src/lib/frolf/throws.mjs'
import {isPutt,simulate} from '../../src/lib/frolf/flight.mjs'
import {referenceFeet} from '../../src/components/frolf/flightPreview.mjs'

const config={difficulty:'medium',discFlight:SHOT_MODES,putt:'fixed/2',loft:'angle/1',rounds:1,side:'front'}
const flat={...config,pin:[0,0],trees:[],height:()=>0,slope:()=>[0,0],rough:()=>false,
  bounds:[[-400,-400],[400,-400],[400,400],[-400,400]]}
const plan={disc:'putter',style:'backhand',angle:0,loft:0}
const lie=[0,-10],wind=[0,0]
const putt={...plan,aim:90,powerMs:passMs,shotMode:'putt'}
const approach={...putt,shotMode:'approach',releaseMs:centerMs}

test('new lies default to Putt through exactly 50 ft, and preserve all historical cutoffs',()=>{
  for(const ft of [30,42,43,49.9,50,50.01,51]){
    const from=[0,-ft/3]
    for(const disc of starterBag){
      assert.equal(isPutt(from,disc,flat),ft<=50)
      assert.equal(isPutt(from,disc,flat,'approach'),false)
    }
    for(const discFlight of [SHAPED_FLIGHT,SHAPED_FOUR]){
      const old={...flat,discFlight}
      assert.equal(isPutt(from,'putter',old),ft<=42)
      assert.equal(isPutt(from,'roc',old),false)
      assert.throws(()=>resolveThrow(from,wind,approach,old))
    }
  }
  assert.deepEqual(throwStyles(flat),['backhand','forehand','tomahawk','roller'])
  assert.throws(()=>resolveThrow([0,-17],wind,putt,flat))
  for(const input of [{...putt,shotMode:undefined},{...putt,shotMode:'drive'},{...putt,style:'roller'},
    {...putt,releaseMs:centerMs},{...approach,releaseMs:undefined}]){
    assert.throws(()=>resolveThrow(lie,wind,input,flat))
  }
})

test('one putter can use both meters and previews follow the selected mode, power and conditions',()=>{
  const distance=referenceFeet('putter',1,flat)
  assert.equal(distance,199)
  assert.equal(Math.round(3*resolveThrow(lie,wind,putt,flat).travel),50)
  assert.equal(Math.round(3*resolveThrow(lie,wind,approach,flat).travel),distance)
  for(const style of throwStyles(flat)){
    for(const power of [.5,1]){
      const slope={...flat,height:x=>x*.08,slope:()=>[8,0]}
      const input={...approach,style,powerMs:passMs*power}
      const preview=simulate(lie,[-6,0],{...input,power},undefined,slope)
      const release=resolveThrow(lie,[-6,0],input,slope)
      assert.equal(release.putting,false)
      assert.deepEqual(release.trace,preview.trace)
      assert.equal(referenceFeet('putter',1,slope),distance)
    }
  }
})

test('Live reservations lock mode and recover an identical release only once',()=>{
  const id=uuid(),user=uuid(),game=create(id,user,'live',timberCourse,0,0,0,0,config)
  apply(game,uuid(),{id,op:'accept',key:uuid(),join:game.invite},0)
  const field=discField(game.h),card=game.cards[0]
  card.ball.p=[field.pin[0],field.pin[1]-10]
  const club={...plan,shotMode:'approach',bag:starterBag}
  const start={id,op:'begin',aim:90,seq:0,key:uuid(),hole:1,club}
  assert.throws(()=>beginDisc(game.h,card,{...start,club:{...club,shotMode:'auto'}},0))
  apply(game,user,start,0)
  const request={...start,op:'stroke',attempt:start.key,key:uuid(),powerTap:passMs,accuracyTap:centerMs}
  assert.throws(()=>apply(structuredClone(game),user,{...request,club:{...club,shotMode:'putt'},accuracyTap:undefined},1500),/Release changed/)
  apply(game,user,request,centerMs)
  assert.equal(apply(game,user,structuredClone(request),centerMs+1),false)
  assert.throws(()=>apply(game,user,{...request,club:{...club,shotMode:'putt'}},centerMs+2),/Duplicate request changed/)
  const shots=view(game,user).me.shots
  assert.equal(shots.length,1)
  assert.equal(shots[0].putting,false)
})
