import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {create,apply,recover,due,view} from '../../server/hillCountry/game.mjs'
import {timberCourse,discField} from '../../server/frolf/competition.mjs'
import {lowerBase} from '../../server/frolf/round.mjs'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {resolveThrow} from '../../src/lib/frolf/throws.mjs'
import {SHAPED_FLIGHT,TILT_FLIGHT,starterBag} from '../../src/lib/frolf/discs.mjs'
import {fullFlight} from '../../src/components/frolf/flightPreview.mjs'
import {tiltDefaults} from '../../src/components/frolf/tiltDefaults.mjs'
import {player} from '../../src/components/frolf/player.mjs'

const config={difficulty:'medium',discFlight:SHAPED_FLIGHT,putt:'fixed/2',loft:'angle/1',rounds:1,side:'front'}
const field={...config,pin:[0,300],trees:[],height:()=>0,slope:()=>[0,0],rough:()=>false,
  bounds:[[-400,-400],[400,-400],[400,400],[-400,400]]}
const shot=(disc,angle=0,power=1,course=field,style='backhand',loft=0)=>
  simulate([0,0],[0,0],{disc,style,angle,loft,aim:0,power},undefined,course)
const portion=(s,t)=>s.trace.find(([ms])=>ms>=s.contactMs+(s.events[0].ms-s.contactMs)*t)
test('held bank, mold-specific turn, early fade, flex and frozen preview caches',()=>{
  const hyzer=shot('panther',-18),flat=shot('panther'),over=shot('panther',18)
  for(const t of [.25,.50,.75,.95]){
    assert.ok(portion(hyzer,t)[4]<-8)
    assert.ok(portion(hyzer,t)[1]<portion(flat,t)[1]&&portion(flat,t)[1]<portion(over,t)[1])
  }
  assert.ok(hyzer.after[0]*3< -40&&flat.after[0]>0)
  const x=shot('xclone'),flex=shot('xclone',18)
  assert.ok(portion(x,.25)[4]<-4&&portion(x,.5)[1]<-2)
  assert.ok(portion(flex,.25)[4]>4&&portion(flex,.75)[4]<-8)
  assert.ok(portion(flex,.75)[1]>flex.after[0]&&flex.after[0]>0)
  assert.ok(shot('xclone',0,1,field,'forehand').after[0]>0)
  assert.notDeepEqual(fullFlight('xclone',{discFlight:TILT_FLIGHT}).trace,x.trace)
  assert.deepEqual(fullFlight('xclone',field).trace,x.trace)
})
test('bank and loft shape sloped putts, neutral retains fixed range and resolved replay',()=>{
  for(const grade of [-.12,.12]){
    const green={...field,pin:[1,11],height:(_,y)=>grade*y,slope:()=>[0,grade*100]}
    const a=shot('anchor',-18,.8,green),b=shot('anchor',18,.8,green)
    assert.ok(a.after[0]<0&&b.after[0]>0)
    assert.ok(shot('anchor',0,.8,green,'backhand',8).travel>shot('anchor',0,.8,green,'backhand',-8).travel)
    const r=resolveThrow([0,0],[0,0],{disc:'anchor',aim:0,angle:-18,loft:0,style:'backhand',powerMs:1296*.8},green)
    assert.deepEqual(a.trace,r.trace)
    assert.equal(r.contactMs,445)
    assert.throws(()=>shot('anchor',0,1,{...green,discFlight:TILT_FLIGHT},'backhand',1))
  }
  assert.ok(Math.abs(shot('anchor',0,1,{...field,pin:[1,12]}).travel*3-50)<.01)
})
test('root and bare strikes depend on speed, approach and local slope',()=>{
  const elm={...lowerBase(5),...config}
  const drive=shot('xclone',0,.85,elm)
  const [first,second]=drive.events
  assert.equal(elm.cover(...first.p).kind,'roots')
  assert.equal(first.kind,'skip')
  assert.equal(second.kind,'slide')
  assert.ok(elm.height(...second.p)>elm.height(...first.p))
  assert.ok(second.p[1]-first.p[1]>1&&second.p[1]-first.p[1]<4)
  const slow=shot('cheetah',0,.95,elm)
  assert.equal(elm.cover(...slow.events[0].p).kind,'roots')
  assert.equal(slow.events[0].kind,'slide')
  const bare={...field,world:p=>p,cover:()=>({kind:'patchy',barren:100})}
  assert.equal(shot('panther',0,1,bare,'backhand',-6).events[0].kind,'skip')
  assert.equal(shot('panther',0,.1,bare).events[0].kind,'slide')
  assert.equal(shot('panther',0,1,bare,'backhand',-55).events[0].kind,'slide')
  assert.equal(shot('panther',0,1,{...bare,cover:()=>({kind:'patchy',barren:0})},'backhand',-6).events[0].kind,'slide')
})
test('same release across Live expiry, lost reply, stale turn, competing keys and changed retries',()=>{
  const actor=uuid(),peer=uuid(),id=uuid(),now=10000
  const state=create(id,actor,'live',timberCourse,0,0,now,0,config)
  apply(state,peer,{op:'accept',id,key:uuid(),join:state.invite},now)
  const start={op:'begin',id,key:uuid(),seq:0,hole:1,club:{disc:'xclone',style:'backhand',loft:7,angle:16,bag:starterBag},aim:-7}
  const body={...start,op:'stroke',attempt:start.key,key:uuid(),powerTap:995,accuracyTap:2075}
  apply(state,actor,start,now)
  assert.throws(()=>apply(structuredClone(state),actor,{...body,aim:3},now+3000))
  const saved=structuredClone(state)
  recover(saved,due(saved))
  const expired=structuredClone(saved)
  recover(expired,expired.turnDue)
  assert.throws(()=>apply(expired,actor,body,expired.turnDue+1))
  assert.throws(()=>apply(saved,peer,body,now+6000))
  apply(state,actor,body,now+3000)
  apply(saved,actor,body,now+6000)
  assert.equal(apply(saved,actor,body,now+7000),false)
  assert.throws(()=>apply(saved,actor,{...body,key:uuid()},now+7000))
  assert.throws(()=>apply(saved,actor,{...body,powerTap:900},now+7000))
  const result=view(saved,actor).me
  assert.deepEqual(result.shots,view(state,actor).me.shots)
  assert.equal(result.shots.length,1)
  assert.equal(result.score,1)
  assert.equal(result.lastAttempt,body.key)
  assert.equal(result.shots[0].angle,16)
  assert.equal(result.shots[0].loft,7)
  assert.ok(!('input' in view(saved,peer).other.shots[0]))
  assert.equal(discField(saved.h).discFlight,SHAPED_FLIGHT)
})
test('saved defaults survive remount, account switch, offline fallback and a stale load',async()=>{
  const cache=new Map()
  globalThis.localStorage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)}
  let release
  const a=uuid(),b=uuid(),remote={loadTilts:()=>new Promise(r=>{release=r}),saveTilt:async()=>{}}
  const prefs=tiltDefaults(a,remote),pending=prefs.load()
  const row={disc:'anchor',angle:12,loft:-4}
  await prefs.save(row)
  release([{...row,angle:-8}])
  await pending
  assert.equal(prefs.get('anchor').angle,12)
  assert.equal(tiltDefaults(a).get('anchor').loft,-4)
  assert.equal(tiltDefaults(b).get('anchor').angle,0)
  assert.equal(tiltDefaults(a).get('roc').angle,0)
  delete globalThis.localStorage
})
test('both directions reach the exact backhand release origin after a cross-body pull',()=>{
  const mesh={tube(){},oval(){},triangle(){}}
  for(const aim of [-80,80,180]){
    const at=t=>player(mesh,[1,2],aim,'backhand',false,t,()=>3)
    const lateral=([x,y])=>(x-1)*Math.cos(aim*Math.PI/180)-(y-2)*Math.sin(aim*Math.PI/180)
    assert.ok(lateral(at(.56))<-.8&&lateral(at(.81))<-.4)
    assert.deepEqual(at(1),[1,2,4.34])
    assert.ok(lateral(at(1.4))>.2)
  }
})
