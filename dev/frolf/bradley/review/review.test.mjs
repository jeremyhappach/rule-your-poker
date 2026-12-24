import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {server} from './serve.mjs'
import {dist,geo,guideMatrix,toMap,contours,heights,sideOf,directionGap,walkTo,walkLength,betweenBridges} from './map.mjs'
import {fieldFor,withRoundRules} from '../../../../src/lib/frolf/field.mjs'
import {PARK_WOODS} from '../../../../src/lib/frolf/identity.mjs'
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)))
const holes=read('../ledgestone-2025.json')
const near=(a,b,tolerance=.001)=>assert.ok(dist(a,b)<tolerance,JSON.stringify({a,b}))

test('north-up map projects yards right and forward and registers a rotated diagram',()=>{
  const ref={tee:[100,100],pin:[200,100],length:300,marks:[[100,20],[122,460]]}
  near(toMap(ref,[5,30]),[130,105])
  const [a,b,c,d,u,v]=guideMatrix(ref)
  for(const [i,[x,y]] of ref.marks.entries()){
    near([a*2*x+c*2*(576-y)+u,b*2*x+d*2*(576-y)+v],i?ref.pin:ref.tee)
  }
})

test('private server is read only and excludes raw sources, credentials and directories',async t=>{
  const local=server().listen(0,'127.0.0.1')
  t.after(()=>local.close())
  await once(local,'listening')
  const request=(path,method='GET')=>fetch('http://127.0.0.1:'+local.address().port+path,{method})
  assert.equal((await request('/')).status,200)
  for(const path of ['/24461470.laz','/.env','/layout.pdf','/src/','/survey.py','/../.git/config'])
    assert.equal((await request(path)).status,404)
  assert.equal((await request('/course.json','POST')).status,404)
})

test('doglegs and roadside landmarks use the thrower’s right on a north-up map',()=>{
  assert.equal(sideOf([0,9],[0,1],[2,1]),1)
  assert.equal(sideOf([0,9],[0,1],[-2,1]),-1)
  assert.equal(sideOf([0,1],[0,9],[-2,1]),1)
  assert.equal(sideOf([0,1],[0,9],[0,7]),0)
})

test('opposing fairways use the smaller angle and reject zero-length lines',()=>{
  const origin=[0,0]
  assert.equal(directionGap(origin,[2,0],[4,5],[1,5]),180)
  assert.equal(directionGap(origin,[-1,1],origin,[-1,-1]),90)
  assert.equal(directionGap(origin,origin,[4,5],[1,5]),null)
})

test('the walk from 12 to 13 keeps both waypoints off the throw',()=>{
  const marks={b12:[0,0],cross13:[0,4],along13:[3,4],t13:[3,0]}
  assert.deepEqual(walkTo(13,marks),[marks.b12,marks.cross13,marks.along13,marks.t13])
  assert.equal(walkLength(walkTo(13,marks)),11)
  assert.equal(dist(marks.b12,marks.t13),3)
  assert.deepEqual(walkTo(13,{b12:marks.b12}),[])
  assert.deepEqual(walkTo(13,{b12:marks.b12,t13:marks.t13}),[marks.b12,marks.t13])
  assert.deepEqual(walkTo(13,{...marks,cross13:undefined}),[marks.b12,marks.along13,marks.t13])
  const withReference={...marks,bridge:betweenBridges[0]}
  assert.deepEqual(walkTo(13,withReference),walkTo(13,marks))
  assert.equal(sideOf([0,1],[0,0],[-1,0]),-1)
  assert.equal(sideOf([0,0],[0,1],[1,1]),-1)
})

// Reference inputs are private. Run this check explicitly after importing.
test('18 projections, profiles, hole 2 evidence and current field parity',
  {skip:process.env.BRADLEY_SURVEY!=='1'},()=>{
    const data=read('../../../../test-results/bradley/new/survey.json')
    assert.equal(data.holes.length,18)
    const height=heights(data.relief)
    const {tee,pin,length}=data.holes[1]
    const ft=walkLength(betweenBridges)*length/dist(tee,pin)
    assert.ok(Math.abs(ft-509.2)<2)
    assert.equal(height([-1,2]),null)
    assert.equal(height([4097,4096]),null)
    assert.ok(Number.isFinite(height([4096,4096])))
    let count=0
    for(const [index,ref] of data.holes.entries()){
      const h=holes[index],base=fieldFor(h),game=withRoundRules(base,{woods:PARK_WOODS})
      assert.equal(ref.number,index+1)
      assert.equal(base.trees,h.trees)
      assert.ok(Math.abs(ref.length-h.feet)<.5)
      near(toMap(ref,game.tee),ref.tee)
      near(toMap(ref,game.pin),ref.pin,.2)
      assert.equal(ref.profile.length,101)
      assert.ok(ref.profile.every(Number.isFinite))
      assert.equal(ref.profile.at(-1),ref.rise)
      near(geo(data.box,ref.tee),h.start,1e-7)
      near(geo(data.box,ref.pin),h.end,1e-7)
      assert.ok(Math.abs(height(ref.pin)-height(ref.tee)-ref.rise)<.6)
      const [a,b,c,d,u,v]=guideMatrix(ref)
      for(const [i,[x,y]] of ref.marks.entries()){
        assert.ok(x>0&&x<324&&y>0&&y<576)
        near([a*2*x+c*2*(576-y)+u,b*2*x+d*2*(576-y)+v],i?ref.pin:ref.tee)
      }
      assert.ok(contours(game).flat(2).every(Number.isFinite))
      count+=game.trees.length
    }
    assert.equal(count,479)
    assert.equal(data.holes[1].rise,-3.39)
    assert.ok(data.pilot.padBearing>12&&data.pilot.padBearing<16)
    assert.ok(data.pilot.length>180&&data.pilot.length<183)
    assert.equal(data.crowns.length,new Set(data.crowns.map(t=>t.id)).size)
    assert.ok(data.crowns.some(t=>t.low)&&data.crowns.some(t=>!t.low))
    assert.ok(data.crowns.every(t=>t.radius>0&&t.high>=20&&t.high<130))
  })
