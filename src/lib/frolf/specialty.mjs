import {clamp,discRadius,rad} from './course.mjs'
import {releaseBank,shotPitch} from './discs.mjs'

// The course is measured in yards, the survey reports grade in percent.
// The local forward, right and up axes rotate with the disc's heading.
export function launch(d,style,angle,loft,power,aim,wind,rated){
  const overhead=style==='tomahawk'
  const stability=clamp(((d.left??d.fade*8)-(d.right??-d.turn*8))/26,-1,1)
  const speed=rated*Math.pow(power,.79)*(overhead?.93:1)
  const pitch=shotPitch(style,loft)
  const bank=releaseBank(style,angle)
  const head=-wind[0]*Math.sin(aim*rad)-wind[1]*Math.cos(aim*rad)
  return {overhead,stability,bank,pitch,heading:aim,spin:0,omega:speed*(overhead?1.86:-2.25),
    speed:speed*Math.cos(pitch*rad),vz:speed*Math.sin(pitch*rad),
    // A resistant disc pans later. A headwind increases airspeed and torque.
    turnover:clamp(1.31+.29*stability+.28*(1-power)-.014*angle-.022*head,.78,2.15)}
}

export function airStep(s,t,dt,vx,vy,vz,wind,glide){
  const v=Math.hypot(vx,vy)||.001
  const ax=vx-wind[0],ay=vy-wind[1]
  const air=Math.hypot(ax,ay)
  const cross=(wind[0]*vy-wind[1]*vx)/v
  const ratio=clamp(air/26,.1,1.45)
  const pitch=Math.atan2(vz,v)/rad
  const flat=s.overhead&&pitch<0?clamp((s.bank-245)/95,0,.85):0
  s.pitch+=(pitch*(1-flat)-s.pitch)*dt*3.8
  let side,lift,drag
  if(s.overhead){
    // Pan through the underside. The same bank determines both the sign
    // of lateral lift and the vertical load, including inverted flight.
    const inverted=t/s.turnover
    const torque=clamp(.78+.22*ratio+.009*cross,.65,1.2)
    const rotate=(inverted<1?86:115)*torque/s.turnover
    s.bank+=Math.min(rotate*dt,(360-s.bank)*dt*4.4)
    const b=s.bank*rad
    side=Math.sin(b)*(s.bank<180?5.8:11.7)*clamp(.46+ratio,.6,1.3)
    lift=Math.cos(b)*(1.65+glide*.23)*ratio
    drag=.14+.005*air+.048*Math.abs(Math.sin(b))
  }else{
    // A roller first flies on a steep cut. The faster the relative air,
    // the more an understable mold stands up before touching down.
    s.bank+=(17-10*s.stability)*ratio*dt
    s.bank=Math.min(129,s.bank)
    side=3.6*Math.sin(s.bank*rad)*ratio
    lift=3.4*Math.cos(s.bank*rad)*ratio
    drag=.115+.0032*air
  }
  return [vx+dt*(side*vy/v-drag*ax),vy+dt*(-side*vx/v-drag*ay),
    vz+dt*(lift-7.8-vz*.08)]
}

export function orient(s,vx,vy){
  if(Math.hypot(vx,vy)>.12){
    const h=Math.atan2(vx,vy)/rad
    s.heading+=((h-s.heading+900)%360+360)%360-180
  }
}
export const rimHeight=bank=>.018+(discRadius-.018)*Math.abs(Math.sin(bank*rad))

// Variation is sampled per patch of ground, independent of frame rate.
// A leaning rim digs in. Bare roots give stronger glancing kicks than turf.
function terrain(field,x,y){
  const kind=field.cover?.(x,y)?.kind
  if(kind==='roots')return [6.7,3.7]
  if(kind==='mulch')return [5.5,2.1]
  if(kind==='patchy')return [3.25,1.75]
  if(kind==='sand')return [8,1.35]
  if(['path','road','parking','concrete'].includes(kind))return [1.86,.68]
  return field.rough(x,y)?[5,2.3]:[2.18,1]
}

export function rimContact(s,field,x,y,edge,impact,draw){
  const [,grain]=terrain(field,x,y)
  const noise=()=>draw()*2-1
  const cut=1-edge
  s.ground={noise,next:0,drag:1+.16*noise(),grain}
  s.bank+=noise()*(2.6+grain*1.9+impact*.26)
  return clamp(.848-.38*cut-.014*impact-.028*(grain-1)+.06*noise(),.36,.89)
}

// Positive grade rises along the direction of travel. Cross grade tips
// the wheel downhill. The flat ground drag is always dissipative.
export function groundStep(s,field,x,y,vx,vy,dt,rolling){
  const v=Math.hypot(vx,vy)||.001,u=vx/v,w=vy/v
  const [gx,gy]=field.slope([x,y])
  const along=(gx*u+gy*w)/100,across=(gx*w-gy*u)/100
  const patch=s.ground
  let drag,grain
  if(patch){
    [drag,grain]=terrain(field,x,y)
  }else{
    const surface=field.cover?.(x,y)?.kind
    drag=({roots:5.9,mulch:4.4,patchy:2.35,sand:7.5,path:1.1,road:1.1})[surface]??
      (field.rough(x,y)?3.8:1.76)
  }
  const targetPitch=Math.atan(along)/rad
  s.pitch=targetPitch
  const tilt=-Math.atan(across)/rad
  if(!rolling){
    const rest=Math.round(s.bank/180)*180+tilt
    s.bank+=(rest-s.bank)*dt*11
    const speed=Math.max(0,v-dt*(4.5+drag+7.8*along))
    return [u*speed,w*speed]
  }
  const lean=s.bank-90
  const uneven=across-(s.lastCross??across)
  s.lastCross=across
  // Couple forward travel to rim speed, then let precession and gravity
  // take over as angular momentum decays.
  s.omega=-v/discRadius
  const slow=clamp(1-Math.abs(s.omega)/100,0,1)
  s.bank+=dt*((3.2-2.8*s.stability)+lean*(.044+.57*slow)-across*51)-uneven*19
  let kick=0
  if(patch){
    patch.next-=v*dt
    if(patch.next<=0||patch.grain!==grain){
      const {noise}=patch
      const severity=grain*(1+.7*Math.abs(across)+Math.abs(lean)/80)
      const deflection=noise()*severity
      kick=deflection*(.041+.022*slow)
      s.bank+=deflection*2.9
      patch.grain=grain
      patch.next=8+4*noise()
      patch.loss=1+.14*noise()+.05*Math.abs(deflection)
    }
    drag*=patch.drag*patch.loss
  }
  const resistance=drag+.0013*v*v+.00083*lean*lean+Math.abs(uneven)*25
  const speed=Math.max(0,v-dt*(resistance+7.8*along))
  const turn=kick+dt*(Math.sin(lean*rad)*(4.8+6*slow)-across*9.8)/Math.max(v,2)
  return [(u*Math.cos(turn)+w*Math.sin(turn))*speed,(w*Math.cos(turn)-u*Math.sin(turn))*speed]
}

// Sweep the rim through the same rounded boulder drawn by the view.
// Intersect in ellipsoid space, then return the world-space normal.
export function rockContact(field,x,y,z,dx,dy,dz){
  let first
  for(const [a,b,r,h] of field.rocks){
    const R=r+discRadius,H=h+discRadius
    if(Math.abs(x-a)>R+Math.abs(dx)||Math.abs(y-b)>R+Math.abs(dy))continue
    const u=(x-a)/R,v=(y-b)/R,w=(z-field.height(a,b))/H
    const i=dx/R,j=dy/R,k=dz/H
    const A=i*i+j*j+k*k,B=u*i+v*j+w*k,C=u*u+v*v+w*w-1
    const D=B*B-A*C
    if(B>=0||D<0)continue
    const fraction=Math.max(0,(-B-Math.sqrt(D))/A)
    if(fraction>1||fraction>=first?.fraction)continue
    const n=[(u+i*fraction)/R,(v+j*fraction)/R,(w+k*fraction)/H]
    const size=Math.hypot(...n)
    first={kind:'rock',fraction,normal:n.map(value=>value/size)}
  }
  return first
}
