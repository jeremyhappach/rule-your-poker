import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate} from '../../src/lib/frolf/flight.mjs'
import {timberField} from '../../src/lib/frolf/field.mjs'
import {camera,sample,visibleDisc} from '../../src/components/frolf/view.mjs'
import {clearTerrain,terrainTop} from '../../src/components/frolf/terrainCamera.mjs'
import {basketPoint,woods} from '../../src/components/frolf/woods.mjs'
import {followPassage} from '../../src/components/frolf/historic.mjs'

const lie=[0,30]
const field=height=>({...timberField,trees:[],rough:()=>true,height,pin:[0,54]})
const drive=h=>simulate(lie,[0,0],{style:'backhand',disc:'fairway',power:.64,aim:0,angle:0},[],h)
const banks={
  uphill:(x,y)=>(y-30)*.74,
  downhill:(x,y)=>(30-y)*.74,
  creek:(x,y)=>4*Math.tanh((25.7-y)*1.6),
  ravine:(x,y)=>Math.abs(y-30)*1.5,
  uneven:(x,y)=>2*Math.sin(x*1.4-y*1.3)+Math.sin(.8*y),
  hillside:(x,y)=>6*Math.exp(-(((y-27)/.92)**2))
}
function check(h,cam,point,w,H){
  const {eye}=cam
  assert.ok(eye[2]-terrainTop(h,...eye)>=1.4-1e-6,'eye clearance')
  for(const axis of [cam.forward,cam.right,cam.topAxis])assert.ok(Math.abs(Math.hypot(...axis)-1)<1e-6)
  const screen=cam.project(point)
  assert.ok(screen&&screen[0]>0&&screen[0]<w&&screen[1]>0&&screen[1]<H,'subject in frame')
  for(let i=1;i<48;i++){
    const [x,y,z]=point.map((v,j)=>v+(eye[j]-v)*i/48)
    assert.ok(z>=terrainTop(h,x,y)-1e-6,'unobstructed line to disc')
  }
}
for(const [name,height] of Object.entries(banks)){
  test(name+' — aiming, release blend, flight, landing, Explore and replay',()=>{
    const h=field(height),s=drive(h),saved=structuredClone(s)
    const basket=basketPoint(h)
    assert.equal(basket[2],height(...h.pin))
    for(const [w,H] of [[1448,659],[390,510]]){
      const pose=(ms,scout)=>camera(s,ms,w,H,false,scout,h)
      const start=pose(0),flag=start.project([...h.pin,basket[2]+2.04])
      assert.ok(flag&&flag[1]>0&&flag[1]<H,'basket in frame')
      if(name==='downhill'){
        assert.ok(start.eye[1]>lie[1]-4.65)
        assert.ok(start.forward[2]<-.1)
      }
      for(let i=0;i<=180;i++){
        const ms=i?s.contactMs+(s.ms-s.contactMs)*(i-1)/179:0
        const pos=visibleDisc(h,sample(s.trace,ms))
        const cam=pose(ms)
        check(h,cam,pos,w,H)
        if(i%12===0){
          const replay=camera(saved,ms,w,H,false,null,h)
          assert.deepEqual(replay.eye,cam.eye)
          assert.deepEqual(replay.forward,cam.forward)
          for(const [yaw,zoom] of [[35,1.6],[-135,.5],[180,3.5]]){
            check(h,pose(ms,{yaw,zoom,stop:'flight'}),pos,w,H)
          }
        }
      }
    }
    assert.deepEqual(s,saved)
  })
}

test('both endpoints are safe but the blend crosses a high bank',()=>{
  const h=field(banks.hillside),s=drive(h)
  for(let t=0;t<=100;t++){
    const cam=camera(s,0,900,610,false,null,h,{progress:t/100})
    assert.ok(cam.eye[2]>=terrainTop(h,...cam.eye)+1.4-1e-6)
  }
  const end=camera(s,0,900,610,false,null,h,{progress:1}),start=camera(s,0,900,610,false,null,h)
  assert.deepEqual(end.eye,start.eye)
  assert.ok(Math.hypot(...end.forward.map((n,i)=>n-start.forward[i]))<1e-6)
  const cam=camera(s,s.contactMs+1,900,610,false,null,h)
  followPassage(cam,{front:30,back:36,x:0,outer:1,ceiling:1.8},s,s.trace[0].slice(1,4),h)
  assert.ok(cam.eye[2]>=terrainTop(h,...cam.eye)+1.4-1e-6)
})

test('a disc landing immediately beside a ridge stays visible through the final hold',()=>{
  const h=field((x,y)=>Math.max(0,5-Math.abs(y-47)*3))
  const s={before:lie,aim:0,contactMs:740,trace:[[740,0,30,1.34,0],[1500,0,46,6,0],[2000,0,48.7,.018,0]]}
  for(let t=1500;t<=2650;t+=10){
    const p=visibleDisc(h,sample(s.trace,t))
    check(h,camera(s,t,900,610,false,null,h),p,900,610)
  }
})

test('coarse grid triangles can stand above the survey, with no change to the flat camera',()=>{
  const h=field((x,y)=>Math.abs(x+73)+Math.abs(y+45))
  const {vertices:v}=woods(h)
  const center=[(v[0]+v[12])/2,(v[1]+v[13])/2]
  assert.equal(h.height(...center),0)
  assert.equal(terrainTop(h,...center),(v[2]+v[14])/2)
  const eye=[...center,1.63]
  assert.ok(clearTerrain(h,[...center,3],eye)[2]>=3.4)
  const flat=field(()=>0),s=drive(flat)
  assert.deepEqual(camera(s,0,900,610,false,null,flat).eye,[0,25.35,1.63])
})
