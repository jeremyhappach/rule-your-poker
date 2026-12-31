import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {comparison} from '../../src/components/frolf/range.mjs'
import {discAxes} from '../../src/components/frolf/player.mjs'
import {sample,camera} from '../../src/components/frolf/view.mjs'
import {FOUR_FLIGHT,starterBag} from '../../src/lib/frolf/discs.mjs'
import {discConfig,OPEN_FAIRWAYS} from '../../src/lib/frolf/identity.mjs'
import {timingFor,resolveThrow} from '../../src/lib/frolf/throws.mjs'
import {apply,view,create} from '../../server/hillCountry/game.mjs'
import {linksStep,compactBoard,hydrateBoard} from '../../server/hillCountry/async.mjs'
import {bradley,discField,beginDisc} from '../../server/frolf/competition.mjs'
import {createHash} from 'node:crypto'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {profile,TILT_FLIGHT,tiltDiscs} from '../../src/lib/frolf/discs.mjs'
import {ADJUSTABLE_LOFT,FIXED_PUTT} from '../../src/lib/frolf/identity.mjs'

const calm=[0,0]
const range={height:()=>0,slope:()=>[0,0],pin:[0,400],trees:[],rough:()=>false,
  bounds:[[-500,-500],[500,-500],[500,500],[-500,500]],loft:ADJUSTABLE_LOFT,putt:FIXED_PUTT}
function baseline(version){
  const field={...range,...profile('medium',version)}
  const hash=createHash('sha256')
  for(const {id:disc} of tiltDiscs)for(const style of ['backhand','forehand']){
    for(const [power,angle,loft,wind] of [[1,0,0,calm],[.55,-18,9,[3,-1]],[.87,14,-7,[2,-9]]]){
      const shot=simulate([0,0],wind,{disc,style,angle,aim:4,loft,power},undefined,field)
      hash.update(JSON.stringify(shot))
    }
    if(['anchor','putter','glide'].includes(disc))
      hash.update(JSON.stringify(simulate([0,388],calm,{disc,style,angle:0,aim:0,power:.72},undefined,field)))
  }
  return hash.digest('hex')
}

const field={...range,...profile('medium',FOUR_FLIGHT)}
const shot=(style,options={},course=field,wind=calm)=>simulate([0,0],wind,{
  style,disc:'cheetah',angle:0,aim:0,power:1,loft:0,...options},undefined,course)
const example=(scene,index=3)=>comparison(scene,'cheetah',1).shots[index]
const at=(s,event)=>s.trace.find(row=>row[0]===s.events.find(e=>e.kind===event)?.ms)
const maximum=s=>Math.max(...s.trace.map(row=>row[3]))

test('72 saved conventional releases and putts remain byte-for-byte identical to a034c52ce',()=>{
  for(const version of [TILT_FLIGHT,FOUR_FLIGHT]){
    assert.equal(baseline(version),'8cf788efd7ba77f0116c80590c5325af38c866293bb25ea1623fdb393eb19b6e')
  }
})

test('overhand passes the crown, inverts, reverses lateral velocity and flattens before sliding',()=>{
  const [bh,fh,over]=comparison('tree','cheetah',1).shots
  for(const s of [bh,fh])assert.ok(at(s,'tree'))
  assert.equal(at(over,'tree'),undefined)
  assert.ok(over.trace[0][4]>75)
  const top=over.trace.find(p=>p[2]>=32)
  assert.ok(top[3]>15&&Math.abs(top[1])<10)
  const inverted=over.trace.find(p=>p[4]>180)
  assert.ok(discAxes(...inverted.slice(4)).normal[2]<-.9)
  assert.ok(Math.max(...over.trace.map(p=>p[1]))>over.after[0]+6)
  assert.ok(at(over,'slide')[4]>340)
  assert.ok(Math.abs(at(over,'slide')[6])<28)
  assert.ok(at(example('skip',2),'skip'))
  assert.equal(over.trace.at(-1)[4],360)
  const time=s=>s.trace.find(p=>p[4]>=180)[0]
  assert.ok(time(shot('tomahawk',{disc:'xclone'}))>time(shot('tomahawk',{disc:'roadrunner'})))
  assert.ok(time(shot('tomahawk',{angle:15}))<time(over))
  assert.ok(maximum(shot('tomahawk',{power:.7}))<maximum(over))
  assert.ok(maximum(shot('tomahawk',{loft:10}))>maximum(over))
  assert.ok(time(shot('tomahawk',{},field,[0,-7]))<time(over))
})
test('roller couples spin to the moving rim, curves, falls and stops on the local plane',()=>{
  const roller=example('fairway'),roll=at(roller,'roll'),fall=at(roller,'fall')
  assert.ok(roller.trace[0][4]>60&&roll[0]>roller.contactMs+300&&roll[4]>75)
  assert.ok(fall[0]>roll[0]+2000&&fall[4]>roll[4]&&fall[5]>roll[5])
  const i=roller.trace.indexOf(roll)
  const spin=j=>Math.abs(roller.trace[j+1][7]-roller.trace[j][7])
  assert.ok(spin(i+4)>spin(i+90)&&spin(roller.trace.length-2)===0)
  assert.ok(roller.travel>example('fairway',0).travel)
  assert.ok(example('uphill').travel<roller.travel&&example('downhill').travel>roller.travel)
  assert.ok(example('rough').travel<roller.travel)
  assert.ok(example('side').after[0]<0&&roller.after[0]>0)
  const [under,over]=comparison('stability','cheetah',1).shots
  assert.ok(under.after[0]>0&&over.after[0]<0&&at(under,'roll')[4]>at(over,'roll')[4])
  assert.ok(shot('roller',{angle:-17}).after[0]<roller.after[0])
  for(const surface of ['roots','mulch','patchy']){
    const s=shot('roller',{},{...field,cover:()=>({kind:surface})})
    assert.ok(s.travel<roller.travel)
  }
  assert.equal(roller.trace.at(-1)[4]%180,0)
  assert.deepEqual(roller.trace.at(-1).slice(1,3),roller.after)
  assert.notDeepEqual(shot('roller',{},field,[7,0]).after,roller.after)
})
test('obstacles interrupt the roll and out-of-bounds relief happens once, after travel',()=>{
  for(const id of ['trunk','bush','rock']){
    const s=example(id)
    assert.ok(at(s,id==='rock'?'rock':'tree')[0]>at(s,'roll')[0])
    assert.ok(s.travel<example('fairway').travel*.5)
  }
  const s=shot('roller',{},{...field,hazard:p=>p[1]>76?'creek':null})
  assert.equal(s.penalty,1)
  assert.deepEqual(s.landing,s.trace.at(-1).slice(1,3))
  assert.ok(s.after[1]<76&&s.landing[1]>76)
})
test('all molds, powers, wind, steep loft and tilt produce finite increasing traces',()=>{
  for(const style of ['tomahawk','roller'])for(const {id:disc} of tiltDiscs){
    for(const [power,angle,loft] of [[.001,-18,-90],[.5,0,0],[1,18,30],[1,-18,0]]){
      const s=shot(style,{power,angle,loft,disc},field,[2,-9])
      assert.ok(s.trace.every((f,i)=>f.length===8&&f.every(Number.isFinite)&&(!i||f[0]>s.trace[i-1][0])))
      assert.ok(s.trace.at(-1)[0]<24000)
      assert.deepEqual(sample(s.trace,s.ms).slice(0,2),s.after)
      for(const row of s.trace.filter((_,i)=>i%10===0)){
        const {normal,stamp}=discAxes(...row.slice(4))
        assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-8)
        assert.ok(Math.abs(stamp.reduce((sum,n,i)=>sum+n*normal[i],0))<1e-8)
      }
    }
  }
})
for(const style of ['tomahawk','roller']){
  const club={style,disc:'cheetah',bag:starterBag,angle:4,loft:0}
  const settings={...discConfig(3),difficulty:'medium',woods:OPEN_FAIRWAYS,putt:FIXED_PUTT,loft:ADJUSTABLE_LOFT,discFlight:FOUR_FLIGHT}
  test(style+' is rejected on historical cards and close putts, including forged starts',()=>{
    const game=create(uuid(),uuid(),'arcade',bradley,0,0,0,0,{...settings,discFlight:TILT_FLIGHT})
    assert.throws(()=>beginDisc(game.h,game.cards[0],{aim:0,club},0))
    assert.throws(()=>shot(style,{},{...field,discFlight:TILT_FLIGHT}))
    assert.throws(()=>shot(style,{disc:'putter'},{...field,pin:[0,10]}))
    assert.throws(()=>shot(style,{angle:19}))
    assert.throws(()=>shot(style,{loft:31}))
    assert.throws(()=>shot('unknown'))
  })
  test(style+' uses the same timing in every adapter and replays the exact saved pose',()=>{
    for(const difficulty of ['easy','medium','hard']){
      const id=uuid(),user=uuid(),other=uuid(),cfg={...settings,difficulty}
      const game=create(id,user,'arcade',bradley,0,0,0,0,cfg)
      const h=discField(game.h),{passMs}=timingFor(h,club.disc)
      const start={key:uuid(),seq:0,club,aim:0}
      const finish={key:uuid(),attempt:start.key,powerTap:passMs,accuracyTap:passMs*1.88}
      const request={...finish,id,op:'finish',hole:1}
      apply(game,user,{...start,id,op:'begin',hole:1},0)
      assert.throws(()=>apply(game,other,request,3000))
      apply(game,user,request,3000)
      assert.equal(apply(game,user,request,3000),false)
      const actual=view(game,user).me.shots[0]
      const {bag,...plan}=club
      const expected=resolveThrow([0,0],[3,-1],{...plan,aim:0,powerMs:passMs,releaseMs:finish.accuracyTap},h)
      assert.deepEqual(actual.trace,expected.trace)
      assert.notDeepEqual(resolveThrow([0,0],[3,-1],{...expected.input,releaseMs:passMs*1.74},h).after,actual.after)
      let board
      for(const [type,params,now] of [['start',{},0],['begin',start,0],['finish',finish,3000]]){
        board=linksStep(board,cfg,id,user,{type,...params},now,90000)
        board=hydrateBoard(JSON.parse(JSON.stringify(compactBoard(board,0))))
      }
      const match={...game,mode:'async',users:[user,other],cards:[board.card,{...game.cards[0],review:'opened'}]}
      const replay=view(match,other).other.shots[0]
      assert.equal(replay.input,undefined)
      assert.deepEqual(replay.trace,actual.trace)
      assert.deepEqual(replay.events,actual.events)
      assert.equal(replay.ms,actual.ms)
      assert.deepEqual(replay.after,actual.after)
      assert.equal(board.card.ready,3000+actual.ms)
      for(const f of replay.trace){
        const cam=camera(replay,f[0],390,510,false,null,h)
        assert.ok(cam.project(f.slice(1,4)))
      }
    }
  })
}
