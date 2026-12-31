import {inside} from '../../../lib/hillCountry/rules.mjs'
import {edgeDistance,interior} from '../../../lib/frolf/lower/grading.mjs'

// Offsets in yards, facing the viewer at map bottom. These casts have
// specific roles and a shared rug, unlike the variable-sized rings.
const casts={
  bubbleBlanket:{width:14,people:[
    [-1.06,-.09,.57,.971,1],[.018,.465,-.11,1.045,0],[1.05,-.12,-.63,.997,2]]},
  guitarsAndTwirls:{width:20,people:[
    [-.689,.48,.255,.986,3],[.689,.48,-.255,1.025,4],
    [-2.034,.052,0,1.023,5],[2.034,.052,0,.987,6]]}
}
const castFor=kind=>Object.hasOwn(casts,kind)?casts[kind]:null
export const isGroup=f=>f?.kind==='drumCircle'||f?.kind==='hackySack'||!!castFor(f?.kind)
const rad=Math.PI/180
// Compute the ring in the survey frame. Projecting a hole before finding
// this center could move a shared group each time the tee bearing changes.
export function layout(f){
  const ring=f.kind==='hackySack',count=f.participants
  const center=interior(f.points)
  const room=edgeDistance(f.points,center)
  const cast=castFor(f.kind)
  if(cast){
    if(room<cast.width/2-1e-6||!inside(f.points,center))return null
    const angle=-(f.orientation+(f.rotation??0))*rad,c=Math.cos(angle),s=Math.sin(angle)
    const places=cast.people.map(([x,y,turn,k,i])=>({
      point:[center[0]+3*(x*c-y*s),center[1]+3*(y*c+x*s)],yaw:angle+Math.PI+turn,k,i
    }))
    return {center,places,angle}
  }
  // Reserve a footprint around every actor for hands, feet, rugs and chairs.
  const radius=Math.min(ring?5.64:6.45,room-(ring?2.6:3.05))
  const minimum=Math.max(ring?3.1:3.45,(ring?1.27:1.49)*1.5/Math.sin(Math.PI/count))
  if(radius<minimum||!inside(f.points,center))return null
  const places=Array.from({length:count},(_,j)=>{
    const angle=(j+.5)*2*Math.PI/count-(f.orientation+(f.rotation??0))*rad+.039*Math.sin(j*6.88+1)
    const r=radius*(.974+.023*Math.sin(3.7*j+.32))
    const point=[center[0]+r*Math.sin(angle),center[1]-r*Math.cos(angle)]
    return {point,yaw:angle+.065*Math.sin(j*2.5)}
  })
  return {center,places,ring}
}

export function projectGroup(f,field){
  const {center,places,ring,angle}=layout(f)
  const ground=point=>{
    const [x,y]=field.local(point)
    return [x,y,field.height(x,y)]
  }
  if(angle!==undefined){
    const actors=places.map(({point,yaw,k,i})=>({base:ground(point),yaw:yaw+field.azimuth,k,i}))
    return {kind:f.kind,ensemble:true,actors,target:ground(center),yaw:angle+field.azimuth}
  }
  const actors=places.map(({point,yaw},j)=>{
    const i=[0,2,3,4,1,5,6,7][j],chair=!ring&&(i===2||i===7)
    const k=.988+.063*Math.cos(i*4.7+.7)
    return {base:ground(point),yaw:yaw+field.azimuth,k,i,j,chair,
      drum:[.183+.014*Math.cos(i*7),chair?.486:.427,chair?.818:.444+.035*Math.cos(i*3)]}
  })
  return {ring,actors,target:ground(center)}
}

// The closest point on each segment avoids missed reactions at high speed.
// This only reads the finished flight. No collision or event is registered.
export function nearPass(actor,trace,ring){
  const [x,y,base]=actor.base,z=base+(ring?1.38:actor.chair?1.16:.84)*actor.k
  let distance=2.18,time=0
  for(let i=1;i<trace.length;i++){
    const [ms,a,b,c]=trace[i-1],[end,u,v,w]=trace[i]
    const dx=u-a,dy=v-b,dz=w-c
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy+(z-c)*dz)/(dx*dx+dy*dy+dz*dz||1)))
    const d=Math.hypot(a+t*dx-x,b+t*dy-y,c+t*dz-z)
    if(d<distance){distance=d;time=ms+t*(end-ms)}
  }
  return {time,strength:Math.min(1,(2.18-distance)/1.44)}
}
export function reaction(pass,ms,index){
  if(!pass?.strength)return 0
  const dt=ms-pass.time+180-24*(index%3)
  const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)
  return pass.strength*ease(dt/225)*(1-ease((dt-340)/750))
}

export function listener(camera,target){
  const {eye,right}=camera,dx=target[0]-eye[0],dy=target[1]-eye[1],dz=target[2]-eye[2]
  // Keep ground sounds audible on an elevated flyover.
  const distance=Math.hypot(dx,dy,dz*.45)
  const t=camera.ortho?0:Math.max(0,Math.min(1,(27-distance)/22))
  return {range:Math.hypot(dx,dy,dz),gain:1.52*t*t*(3-2*t),
    pan:(dx*right[0]+dy*right[1])/Math.max(3,distance)}
}
