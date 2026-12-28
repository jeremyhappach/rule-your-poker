import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mount,freeze,reference,resolveHole} from '../../server/hillCountry/import.mjs'
import {create,apply,view} from '../../server/hillCountry/game.mjs'
import {linksStep,compactBoard,hydrateBoard} from '../../server/hillCountry/async.mjs'
import {configuration,roundCard,order,roundWind,localWind} from '../../src/lib/hillCountry/rounds.mjs'
import {rest,legal,putter,contact,band,swingDuration,dist,elevation,bearing,project,strike,recommend,clubs,inside,move} from '../../src/lib/hillCountry/rules.mjs'
import {initialAim,target,windRead,pinElevation,closeApproach} from '../../src/components/hillCountry/contours.mjs'

const flight={version:'terrain/2',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}
const cfg={...configuration(1,18),flight}
const updated={...cfg,flight:{...flight,version:'terrain/3'}}
const tee=h=>rest(h,h.tee.at,()=>0,true)
const center={club:0,aim:0,powerTap:1200,accuracyTap:2256}
const play=(h,b,input=center)=>strike(h,b,input,()=>0)
const near=(x,y,tol=.0001)=>assert(Math.abs(x-y)<tol,x+' vs '+y)

test('opening aim bisects the fairway on all four tees without reading conditions',()=>{
  for(let n=1;n<=18;n++)for(let i=0;i<4;i++){
    const h=roundCard(mount,i,n,updated),b=tee(h),club=recommend(h,b)
    const aim=initialAim(h,b,club)
    assert.equal(initialAim({...h,wind:[-15,0],terrain:null},b,club),aim)
    if(h.par===3){
      assert.equal(aim,bearing(b.p,h.pin))
      continue
    }
    // A few forward tees run out of fairway or face a gap. Test the
    // direction against the last stretch, with the marker still at full range.
    const short=n===4&&i===3||n===10&&i>=2||n===16&&i<2
    const radius=short ? .95*Math.max(...h.fairway.map(p=>dist(b.p,p))) : clubs[club][1]
    const onLine=a=>[h.fairway,...(h.fairwayIslands??[])].some(poly=>inside(poly,move(b.p,a,radius)))
    assert(onLine(aim),'aim on '+n+' '+h.tee.name)
    const room=sign=>{
      let steps=0
      while(steps<120&&onLine(aim+sign*(steps+1)*.1))steps++
      return steps
    }
    assert(Math.abs(room(1)-room(-1))<=1,'centered on '+n+' '+h.tee.name)
    near(dist(b.p,target(h,b,club,aim)),clubs[club][1])
  }
})

test('a poor lie changes the shot without shortening or steering the yardage marker',()=>{
  const h=roundCard(mount,1,1,updated),b=rest(h,[6,314],()=>2)
  assert.equal(b.ground,'rough')
  for(const k of legal(b,h)){
    const full=clubs[k][1]/(putter(k)?3:1)
    const aim=initialAim(h,b,k)
    assert.equal(aim,bearing(b.p,h.pin))
    near(dist(b.p,target(h,b,k,aim)),full)
    near(dist(target(h,b,k,90),[b.p[0]+full,b.p[1]]),0)
  }
})

test('prevailing wind is geographic, including doglegs and back-nine wrap',()=>{
  for(const side of ['front','back']){
    const config={...cfg,side}
    const speeds=new Set()
    for(const [i,n] of order(config).entries()){
      const h=roundCard(mount,1,n,config),{scene}=h
      const {heading,mph}=roundWind(flight,i)
      const {angle}=windRead(h.wind,bearing(scene.route[0],scene.route[1]))
      near((angle+scene.compass)%360,heading)
      assert.equal(windRead(h.wind,0).mph,mph)
      speeds.add(mph)
      assert.deepEqual(resolveHole(reference(h,1)),h)
      assert(mph>=1&&mph<=20)
    }
    assert(speeds.size>=3)
  }
  const north=localWind(mount.holes[2].scene,10,0)
  const south=localWind(mount.holes[3].scene,10,0)
  assert(north[1]>9&&south[1]<-9)
  const other=roundWind({...flight,seed:'85cb3874-431e-43bd-b822-0afe5fe73a14'},0)
  assert.notEqual(other.heading,roundWind(flight,0).heading)
  assert.notEqual(other.mph,roundWind(flight,0).mph)
  assert.throws(()=>roundCard(mount,1,1,{...cfg,flight:{...flight,version:'future'}}))
})

for(const config of [cfg,updated])test(config.flight.version+' Arcade, both Live seats and separately started Async boards retain one flight and replay',()=>{
  const [a,b,id]=Array.from({length:3},()=>randomUUID())
  const h=roundCard(mount,1,1,config)
  const expected=play(h,tee(h))
  for(const mode of ['arcade','live']){
    const s=create(id,a,mode,mount,1,0,0,0,config)
    if(mode==='live')apply(s,b,{id,key:randomUUID(),op:'accept',join:s.invite},1)
    for(const user of s.users)assert.deepEqual(view(s,user).h.wind,h.wind)
    const key=randomUUID()
    apply(s,a,{id,key,op:'begin',seq:0,hole:1,club:0,aim:0},10)
    s.h=resolveHole(JSON.parse(JSON.stringify(reference(s.h,1))))
    const finish={id,key:randomUUID(),op:'finish',attempt:key,hole:1,powerTap:1200,accuracyTap:2256}
    apply(s,a,finish,2270)
    assert.equal(apply(s,a,finish,2300),false)
    assert.deepEqual(view(s,a).me.shots[0].trace,expected.trace)
    if(mode==='live')assert.deepEqual(view(s,b).other.shots[0].trace,expected.trace)
  }
  for(const [user,at] of [[a,1000],[b,501000]]){
    const step=(board,intent,t)=>linksStep(board,config,id,user,intent,at+t,999999)
    const start=step(null,{type:'start'},0)
    const key=randomUUID()
    const active=compactBoard(step(start,{type:'begin',key,seq:0,club:0,aim:0},10),1)
    assert.deepEqual(active.timeout.h.round.flight,config.flight)
    const resumed=hydrateBoard(JSON.parse(JSON.stringify(active)))
    const end=step(resumed,{type:'finish',attempt:key,key:randomUUID(),powerTap:1200,accuracyTap:2256},2270)
    assert.deepEqual(end.card.shots[0].trace,expected.trace)
    assert.deepEqual(end.h.wind,h.wind)
  }
})

test('same driver, surveyed uphill, level and downhill, first contact follows terrain',()=>{
  const carries=[3,2,4].map(n=>{
    const h={...roundCard(mount,1,n,cfg),wind:[0,0]},b=tee(h)
    const hit=play(h,b),delta=elevation(h,hit.land)-elevation(h,b.p)
    const d=dist(hit.land,b.p)
    near(delta,4*260*.1175*(d/260)*(1-d/260),.001)
    return d
  })
  assert(carries[0]<254&&Math.abs(carries[1]-260)<.25&&carries[2]>266)
})

for(const config of [cfg,updated])test(config.flight.version+' all 18 holes and long clubs show neutral yardage while contact uses wind and terrain',()=>{
  for(const n of order(config)){
    const h=roundCard(mount,1,n,config),b=tee(h)
    assert.deepEqual(h.wind,roundCard(mount,1,n,cfg).wind)
    assert.deepEqual(resolveHole(reference(h,1)),h)
    const aim=bearing(b.p,h.scene.dogleg?h.scene.route[1]:h.pin)
    for(const club of legal(b,h).filter(k=>!putter(k))){
      const hit=play(h,b,{...center,aim,club})
      const marker=target(h,b,club,aim)
      near(dist(b.p,marker),clubs[club][1])
      near(bearing(b.p,marker),aim)
      assert.deepEqual(marker,target({...h,wind:[0,0],terrain:null},b,club,aim))
      near(dist(project(h,b,club,aim),hit.land),0)
      assert.deepEqual(hit.trace.find(t=>t[0]>hit.contactMs&&t[3]===0).slice(1,3),hit.land)
      assert(dist(hit.land,project({...h,wind:[0,0]},b,club,aim))>.5)
    }
  }
})

test('center, small, moderate and edge stops retain lie power, return cadence, symmetry and exact duff boundary',()=>{
  const h=roundCard(mount,1,1,cfg),old=freeze(mount,1)
  for(const b of [tee(h),rest(h,[6,314],()=>1),rest(h,[6,307],()=>0)]){
    for(const k of legal(b,h).filter(k=>!putter(k))){
      const width=band(b,k,h)
      assert.equal(width,band(b,k,old))
      assert.equal(swingDuration(h,k),swingDuration(old,k))
      for(const offset of [0,.1,.5,1,1.001]){
        const sides=[-1,1].map(sign=>{
          const at=2256-24*width*offset*sign
          const previous=contact(b,k,1200,900,at,old),current=contact(b,k,1200,900,at,h)
          assert.equal(current.duff,offset>1)
          assert.equal(current.length,previous.length)
          assert.equal(current.multiplier,previous.multiplier)
          near(current.bend,previous.bend*(1+.2*offset**2))
          return current.bend
        })
        near(sides[0],-sides[1])
      }
    }
  }
  for(const sign of [-1,1]){
    const end=play({...h,wind:[0,0]},tee(h),{...center,accuracyTap:2256-sign*24*band(tee(h),0,h)})
    const half=end.trace[25]
    assert(half[1]*sign>0&&Math.abs(half[1]-h.tee.at[0])<.3*Math.abs(end.land[0]-h.tee.at[0]))
  }
})

test('historical wind and rolls are stable, including all putters on and off the green',()=>{
  const h=roundCard(mount,1,1,cfg),old=freeze(mount,1),newer=roundCard(mount,1,1,updated)
  assert.deepEqual(old.wind,[4.24264,4.24264])
  assert.deepEqual(resolveHole(reference(old,1)),old)
  for(const p of [[6,320],[6,314],[6,307],[-6.6785,298.8108]]){
    const b=rest(h,p,()=>0)
    assert.equal(closeApproach(h,b),b.ground!=='green')
    for(const club of [5,6,7]){
      const input={club,aim:2,powerTap:817}
      assert.deepEqual(play(h,b,input),play(old,b,input))
      assert.deepEqual(play({...newer,wind:[-12,9]},b,input),play(old,b,input))
    }
  }
})

// A planar profile isolates wind and grade from changes in the landing surface.
function slope(grade=0,wind=[0,0],config=updated){
  const h=roundCard(mount,1,10,config)
  return {...h,surveyed:false,wind,trees:[],slope:[0,0],terrain:{mounds:[],green:[0,0,0,0,1]},
    elevation:[[0,0],[500,5*grade]]}
}

test('MPH and direction change carry and drift with loft and actual distance',()=>{
  const b=tee(slope())
  const land=(wind,club=0,powerTap=1200,aim=0,config=updated)=>
    play(slope(0,wind,config),b,{...center,club,powerTap,aim}).land.map((x,i)=>x-b.p[i])
  const cross=mph=>land([mph,0])[0]
  near(cross(0),0)
  near(cross(15),cross(5)*3)
  near(cross(-15),-cross(15))
  near(land([15,0])[1],260)
  near(land([0,-15])[1],260-cross(15))
  near(land([0,15])[1],260+cross(15))
  near(land([15,0],0,1200,90)[0],260+cross(15))
  near(land([15,0],0,1200,0,cfg)[0],19.5)
  const iron=land([15,0],3)[0],chip=land([15,0],17,240)[0]
  assert(cross(15)>28&&cross(15)<33&&iron>22&&iron<cross(15))
  assert(chip>0&&chip<.4)
  // The more lofted of two equal-distance shots drifts farther.
  assert(land([15,0],4,900)[0]>land([15,0],3,660)[0])
  near(land([15,0],17,120)[0],chip/4)
})

test('signed elevation scales drive, approach and chip carry on the actual line of flight',()=>{
  for(const [club,powerTap] of [[0,1200],[3,1200],[17,240]]){
    const input={...center,club,powerTap}
    const at=grade=>{
      const h=slope(grade),b=tee(h)
      const hit=play(h,b,input)
      assert.equal(hit.hitTree,false)
      return dist(b.p,hit.land)
    }
    const [drop,down,level,up,rise]=[-5,-2,0,2,5].map(at)
    assert(drop>down&&down>level&&level>up&&up>rise)
    assert(drop-level>level*.08&&level-rise>level*.08)
    const h=slope(5),b=tee(h)
    near(dist(b.p,play(h,b,{...input,aim:90}).land),level)
    assert.equal(pinElevation(slope(),b.p),'Level')
    assert.match(pinElevation(slope(-2),b.p),/^↓ .* ft downhill$/)
  }
})

test('Mount Hawley 10 shows the climb and leaves a centered 149-yard approach short after rollout',()=>{
  const h={...roundCard(mount,1,10,updated),wind:[0,0]}
  const b=rest(h,[-48.6026,192.0034],()=>0)
  const input={...center,club:3,powerTap:1195,aim:bearing(b.p,h.pin)}
  assert.equal(b.ground,'fairway')
  assert.equal(pinElevation(h,b.p),'↑ 9 ft uphill')
  near(dist(b.p,h.pin),149.4,.01)
  const old=play({...h,round:cfg},b,input),hit=play(h,b,input)
  near(dist(b.p,old.land),145.95,.01)
  near(dist(b.p,hit.land),142.06,.01)
  near(dist(b.p,target(h,b,3,input.aim)),150)
  assert(dist(b.p,hit.after.p)<147)
  near(dist(project(h,b,3,input.aim,149.375),hit.land),0)
})
