import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {server} from './serve.mjs'
import {dist,geo,guideMatrix,toMap,contours,heights,sideOf,directionGap,walkTo,walkLength,betweenBridges} from './map.mjs'
import {fieldFor,withRoundRules} from '../../../../src/lib/frolf/field.mjs'
import {PARK_WOODS} from '../../../../src/lib/frolf/identity.mjs'
import {classicField,vegetationHit,crestPassage,passageResult} from './classic.mjs'
import {classicMesh} from './classic-scene.mjs'
import {simulate} from '../../../../src/lib/frolf/flight.mjs'
import {bearing,discRadius} from '../../../../src/lib/frolf/course.mjs'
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
  assert.equal((await request('/classic.html')).status,200)
  assert.equal((await request('/classic.html?tee=previous')).status,200)
  assert.equal((await request('/classic.html?tee=unknown')).status,404)
  assert.equal((await request('/classic.py')).status,404)
  assert.equal((await request('/classic.json','POST')).status,404)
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

test('the private 1998 layout preserves the reviewed line and walking links',()=>{
  const {holes:routes,walkViaAfter,previous}=read('route-98.json')
  assert.equal(routes.length,18)
  assert.deepEqual(routes[1],[[2000,2010],[1995,2680]])
  assert.deepEqual(previous.tee,[1860,2095])
  assert.equal(sideOf(...routes[4]),-1)
  assert.equal(sideOf(...routes[6]),1)
  assert.ok(directionGap(...routes[10],...routes[11])>170)
  assert.ok(walkLength([routes[11][1],...walkViaAfter[12],routes[12][0]])>1800)
})

test('the previous 1998 tee keeps its original throws, matching visible trunks and playable guard',
  {skip:process.env.BRADLEY_SURVEY!=='1'},()=>{
    const survey=read('../../../../test-results/bradley/new/survey.json')
    const layout=read('route-98.json'),data=read('../../../../test-results/bradley/new/classic.json')
    assert.throws(()=>classicField(layout,{...data,version:'other'},survey))
    const field=classicField(layout,data,survey,true),original=fieldFor(holes[1])
    assert.notEqual(field.course,original.course)
    assert.equal(field.course,'bradley-1998/review-1')
    assert.equal(field.sweep,undefined)
    assert.equal(original.feet,192)
    assert.equal(original.trees,holes[1].trees)
    near(field.mapPoint(field.tee),layout.previous.tee)
    near(field.mapPoint(field.pin),layout.holes[1][1])
    near(field.local(field.mapPoint([9,37])),[9,37])
    assert.ok(Math.abs(field.feet-316.43)<.1)
    assert.ok(Math.abs(field.bearing-167)<.1)
    assert.ok(Math.abs(field.height(...field.pin)*3+8.68)<.15)
    assert.equal(field.height(...field.tee),0)
    assert.ok(Math.abs(field.height(0,55))<.2)
    const {vertices,forest}=classicMesh(field)
    assert.ok(vertices.every(Number.isFinite))
    assert.equal(forest.length,field.inventory.length)
    assert.equal(new Set(field.inventory.map(t=>t.id)).size,forest.length)
    assert.ok(forest.length>50)
    for(const [i,{x,y,r,h,start,crown}] of forest.entries()){
      assert.deepEqual([x,y,r,h],field.trees[i])
      near([x*3,y*3],field.inventory[i].stem)
      for(let j=start;j<crown;j++){
        const gap=Math.hypot(vertices[6*j]-x,vertices[6*j+1]-y)
        assert.ok(Math.abs(gap-r)<.0001)
      }
    }
    const shot=(lie,opts)=>simulate(lie,[0,0],{disc:'mid',style:'backhand',power:.6,aim:0,angle:0,...opts},undefined,field)
    const [x,y,r]=field.inventory.find(t=>t.id==='IL-24471570-14719930').collider
    const contact=shot([x,y-5]).events[0]
    assert.equal(vegetationHit(field,contact),'Trunk')
    assert.ok(Math.abs(dist(contact.p,[x,y])-r-discRadius)<.02)
    const guard=s=>s.events.some(e=>vegetationHit(field,e)==='Bush')
    assert.ok(guard(shot([0,91],{loft:0})))
    assert.ok(!guard(shot([0,91],{loft:28})))
    const drive=shot(field.tee,{disc:'fairway',aim:6.5,power:1,loft:4})
    assert.ok(drive.remaining<3)
    const putt=shot(drive.after,{disc:'putter',aim:bearing(drive.after,field.pin),power:.25})
    assert.ok(putt.holed)
    assert.deepEqual(putt.after,field.pin)
  })

test('the lower tee climbs to the crest and preserves the pin, bush and common survey stems',
  {skip:process.env.BRADLEY_SURVEY!=='1'},()=>{
    const survey=read('../../../../test-results/bradley/new/survey.json')
    const layout=read('route-98.json'),data=read('../../../../test-results/bradley/new/classic.json')
    const field=classicField(layout,data,survey),previous=classicField(layout,data,survey,true)
    assert.throws(()=>classicField(layout,{...data,previous:undefined},survey),/Regenerate/)
    assert.equal(field.course,'bradley-1998/review-2')
    assert.ok(Math.abs(field.feet-353.07)<.1)
    assert.ok(Math.abs(field.bearing-180.43)<.1)
    near(field.mapPoint(field.tee),layout.holes[1][0])
    near(field.mapPoint(field.pin),previous.mapPoint(previous.pin))
    near(field.mapPoint(field.bush.center),previous.mapPoint(previous.bush.center))
    for(const [i,col] of field.bush.columns.entries()){
      near(field.mapPoint(col),previous.mapPoint(previous.bush.columns[i]))
      assert.deepEqual(col.slice(2),previous.bush.columns[i].slice(2))
    }
    const {vertices,forest}=classicMesh(field)
    assert.ok(vertices.every(Number.isFinite))
    const existing=new Map(previous.inventory.map(t=>[t.id,t.collider]))
    assert.equal(new Set(field.inventory.map(t=>t.id)).size,forest.length)
    let common=0
    for(const [i,{x,y,r,h}] of forest.entries()){
      assert.deepEqual([x,y,r,h],field.trees[i])
      const other=existing.get(field.inventory[i].id)
      if(!other)continue
      // Survey coordinates are rounded to .01 ft. The two aerial overlays
      // use different local scales and should agree within one map pixel.
      assert.ok(3*Math.abs(dist([x,y],field.pin)-dist(other,previous.pin))<.02)
      near(field.mapPoint([x,y]),previous.mapPoint(other),1)
      common++
    }
    assert.ok(common>70)
    const profile=Array.from({length:Math.ceil(field.pin[1])},(_,i)=>3*field.height(0,i))
    const rise=Math.max(...profile)
    assert.equal(profile.indexOf(rise),field.passage.y)
    assert.ok(Math.abs(rise-9.48)<.1)
    assert.ok(Math.abs(rise-3*field.height(...field.pin)-9.43)<.1)
  })

test('passage has two open ends, solid sides and a roof even between simulation steps',()=>{
  const {x,y,base,front,back,half,outer,ceiling,ridge,sweep}=crestPassage(()=>3)
  for(const sign of [-1,1]){
    assert.equal(sweep(x,sign>0?front-1:back+1,base+1,0,sign*8,0,discRadius),undefined)
    const wall=sweep(x,y,base+1,sign*4,0,0,discRadius)
    assert.equal(wall.kind,'wall')
    assert.equal(wall.normal[0],-sign)
    assert.ok(Math.abs(wall.fraction*4+discRadius-half)<1e-6)
    const outside=sweep(x+sign*(outer+1),y,base+1,-sign*3,0,0,discRadius)
    assert.equal(outside.normal[0],sign)
  }
  assert.equal(sweep(x,y,ceiling-1,0,0,2,discRadius).kind,'roof')
  assert.equal(sweep(x,y,ridge+1,0,0,-2,discRadius).kind,'roof')
})

test('lower tee supports both bypasses, collisions and a complete drive and putt through the passage',
  {skip:process.env.BRADLEY_SURVEY!=='1'},()=>{
    const survey=read('../../../../test-results/bradley/new/survey.json')
    const field=classicField(read('route-98.json'),read('../../../../test-results/bradley/new/classic.json'),survey)
    const drive=(aim,loft=-1)=>simulate(field.tee,[0,0],
      {disc:'distance',style:'backhand',power:1,aim,angle:0,loft},undefined,field)
    for(const [aim,loft,result] of [[-5,-1,'Left of passage'],[2,-1,'Right of passage'],
        [-3,-1,'Hit wall'],[1,-1,'Hit wall'],[-1.5,0,'Hit roof'],[-1.5,2,'Over roof']]){
      const shot=drive(aim,loft)
      assert.equal(passageResult(field,shot),result)
      assert.ok(shot.trace.flat().every(Number.isFinite))
    }
    const through=drive(-1.5)
    assert.deepEqual(through,drive(-1.5))
    assert.equal(passageResult(field,through),'Through passage')
    assert.ok(through.events.some(e=>vegetationHit(field,e)==='Bush'))
    const deflected=simulate(field.tee,[0,0],{disc:'mid',style:'backhand',power:.8,
      aim:-4.5,angle:0,loft:2},undefined,field)
    assert.deepEqual(deflected.events.map(e=>e.kind),['tree','roof','slide'])
    const putt=simulate(through.after,[0,0],{disc:'putter',style:'backhand',angle:0,
      aim:bearing(through.after,field.pin),power:.35},undefined,field)
    assert.ok(putt.holed)
    assert.equal(passageResult(field,putt),undefined)
  })
