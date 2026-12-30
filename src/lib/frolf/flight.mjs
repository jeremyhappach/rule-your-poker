import {inside,check} from '../hillCountry/rules.mjs'
import {discFor,isPutter,tiltable} from './discs.mjs'
import {basket,discRadius,dist,clamp,unit,rad} from './course.mjs'

import {timberField,finishLie} from './field.mjs'
import {ADJUSTABLE_LOFT,FIXED_PUTT,FULL_PUTT_FEET} from './identity.mjs'

export const isPutt=(lie,disc,{pin}=timberField)=>isPutter(disc)&&dist(lie,pin)<=14
// Degrees relative to the normal release for this disc, power and hand.
export const lowLoft=-12,highLoft=30
export const minLoft=field=>tiltable(field)?-90:lowLoft
export const validAngle=(angle,field)=>tiltable(field)
  ? Number.isInteger(angle)&&Math.abs(angle)<=18 : [-18,0,18].includes(angle)
export function checkLoft(loft,field,putting){
  if(loft===undefined)return
  check(field.loft===ADJUSTABLE_LOFT&&!putting&&Number.isFinite(loft)&&loft>=minLoft(field)&&loft<=highLoft,'Invalid loft')
}
export const puttRange=(lie,{pin,putt}=timberField)=>putt===FIXED_PUTT?FULL_PUTT_FEET/3:Math.max(3,dist(lie,pin)*1.38)
export const aimPower=(lie,h=timberField)=>dist(lie,h.pin)/puttRange(lie,h)
const slideDrag=6.3,puttSlide=.19,puttHeight=1.14,groundHeight=.018

// In level, calm conditions the flight and slide together cover the
// selected distance. Solve distance = speed*time + slideSpeed²/(2*drag).
// Flight time is in whole simulation steps, from a soft drop to a high lob.
function fixedLaunch(power,g,dt){
  const distance=FULL_PUTT_FEET/3*power
  const time=Math.round((.54+1.04*power)/dt)*dt
  // The ground integrator brakes before moving on each step.
  const effectiveTime=time-puttSlide*dt/2
  const speed=2*distance/(effectiveTime+Math.sqrt(effectiveTime**2+2*puttSlide**2*distance/slideDrag))
  const vz=g*time/2-(puttHeight-groundHeight)/time
  return {speed,vz}
}
const round=n=>Math.round(n*10000)/10000
const dot=(x,y,a,b)=>x*a+y*b
// Continuous horizontal contact along each step, including low rim hits between frames.
function near(x,y,dx,dy,p){
  const f=clamp(dot(p[0]-x,p[1]-y,dx,dy)/(dx*dx+dy*dy||1),0,1)
  return [Math.hypot(x+dx*f-p[0],y+dy*f-p[1]),f]
}

// A four-yard strip includes a full step plus trunk and disc radius at each edge.
const strips=new WeakMap()
function nearby(y,forest){
  if(!strips.has(forest))strips.set(forest,new Map())
  const rows=strips.get(forest)
  const k=Math.floor(y/4)
  if(!rows.has(k))rows.set(k,forest.filter(tree=>Math.abs(tree[1]-4*k-2)<3.3))
  return rows.get(k)
}

export function simulate(lie,wind,{disc,style,angle,aim,power,error=0,loft},forest,field=timberField){
  const {height,pin,rough,slope,bounds}=field
  forest??=field.trees
  const d=discFor(field,disc)
  check(d&&['backhand','forehand'].includes(style)&&validAngle(angle,field))
  check([power,error,aim].every(Number.isFinite)&&power>0&&power<=1&&Math.abs(error)<=1&&Math.abs(aim)<=360)
  const putting=isPutt(lie,disc,field),spin=style==='backhand'?1:-1
  checkLoft(loft,field,putting)
  const rated=d.launch??(20+d.speed*1.32)
  const contactMs=putting?445:740,trace=[],events=[]
  const [ux,uy]=unit(aim+error*(putting?0:13))
  const cross=dot(...wind,uy,-ux),head=-dot(...wind,ux,uy)
  let [x,y]=lie,z=height(x,y)+(putting?puttHeight:1.34)
  let t=0,bank=spin*angle,holed=false,grounded=false,bounced=false,rolling=false,treeHit=null
  const at=()=>contactMs+Math.round(t*1000)
  function mark(){
    const frame=[at(),round(x),round(y),round(z),round(bank)]
    if(trace.at(-1)?.[0]===frame[0])trace.pop()
    trace.push(frame)
  }
  const event=kind=>{events.push({kind,ms:at(),p:[round(x),round(y)]});mark()}
  const g=7.8,dt=1/100
  const fixed=putting&&field.putt===FIXED_PUTT
  let speed,vz
  if(fixed){
    const launch=fixedLaunch(power,g,dt)
    speed=launch.speed
    vz=launch.vz
  }else if(putting){
    // Pre-existing cards and offers keep their original target-relative arc.
    const range=puttRange(lie,field)*power
    speed=5.5+range*.54
    vz=(height(...pin)+puttHeight-z)/Math.max(.05,range/speed)+g*(range/speed)/2
  }else{
    speed=rated*Math.pow(power,.79)*(style==='forehand'?.969:1)
    vz=1+power*2.75
    if(loft){
      // Rotate the existing velocity without adding energy or altering bank.
      // Very soft taps can already be almost vertical. Never launch backwards.
      const pitch=Math.min(Math.atan2(speed,vz),loft*rad)
      const forward=speed*Math.cos(pitch)-vz*Math.sin(pitch)
      vz=speed*Math.sin(pitch)+vz*Math.cos(pitch)
      speed=Math.max(0,forward)
    }
  }
  const climb=loft>0?Math.sin(loft*rad):0
  let vx=ux*speed,vy=uy*speed
  const rootZ=height(...pin)
  mark()
  for(let step=1;step<=1000;step++){
    t=step*dt
    const v=Math.hypot(vx,vy)||.001
    const floor=height(x,y)
    if(grounded){
      const [gx,gy]=slope([x,y])
      const drag=(rolling?2.5:slideDrag)*(rough(x,y)?1.8:1)
      if(v<.15||v<drag*dt)break
      vx-=dt*(vx*drag/v+gx*.104)
      vy-=dt*(vy*drag/v+gy*.104)
      bank*=rolling?1:.9
    }else if(!putting&&!bounced){
      // Airspeed relative to the disc's rating determines when turn gives way to fade.
      const fast=clamp((v+.47*head)/rated,0,1.3)
      if(d.launch){
        // Relax toward a bank, so the early turn cannot accumulate into late roll.
        const ratio=fast/d.scale
        const turn=d.right*clamp((ratio-.74)/.26,0,1.15)
        const fade=d.left*clamp((.70-ratio)/.28,0,1)*clamp(fast/.46,0,1)
        const target=spin*(turn-fade+angle*Math.exp(-t*.74))
        bank+=(target-bank)*dt/.26
      }else{
        const turn=-d.turn*9*clamp((fast-.59)/.41,0,1.6)
        const fade=d.fade*10.2*clamp((.76-fast)/.43,0,1)
        bank=clamp(bank+dt*(spin*(turn-fade)-bank*.24+cross*.21),-72,72)
      }
      const side=Math.sin(bank*rad)*8.7
      const drag=.225-.009*(d.glide-4)+climb*climb
      // Keep headwind drag and reduce only the transverse push on new molds.
      const correction=d.launch ? .12*cross : 0
      const ax=side*vy/v-drag*vx+wind[0]*.16-correction*uy
      const ay=-side*vx/v-drag*vy+wind[1]*.16+correction*ux
      vx+=ax*dt
      vy+=ay*dt
      const lift=clamp(fast*1.45,0,1.08)*Math.cos(bank*rad)
      vz-=dt*(4.45-(2.43+d.glide*.18)*lift)
      if(climb&&vz>0)vz-=dt*climb*vz
    }else if(putting&&!bounced){
      vx+=wind[0]*.038*dt
      vy+=wind[1]*.038*dt
    }
    const dx=vx*dt,dy=vy*dt
    const gravity=putting||bounced?g:0
    const dz=grounded?height(x+dx,y+dy)-floor:(vz-gravity*dt/2)*dt
    vz-=gravity*dt
    // Only fields supplying solid geometry participate. Resolve at the
    // first contact so a fast throw cannot skip through a thin wall.
    const solid=field.sweep?.(x,y,z,dx,dy,dz,discRadius)
    if(solid){
      const {fraction,normal:[a,b,c]}=solid
      x+=dx*fraction+a*.001;y+=dy*fraction+b*.001;z+=dz*fraction+c*.001
      const normal=vx*a+vy*b+vz*c,keep=c>0?.995:.6
      vx=keep*(vx-normal*a)-.32*normal*a
      vy=keep*(vy-normal*b)-.32*normal*b
      vz=keep*(vz-normal*c)-.32*normal*c
      bank*=.6;bounced=true
      // A slide down the same surface is one contact in the replay.
      if(c>0&&events.at(-1)?.kind===solid.kind)mark()
      else event(solid.kind)
      continue
    }
    if(Math.abs(x-pin[0])<1&&Math.abs(y-pin[1])<1){
      const [gap,f]=near(x,y,dx,dy,pin)
      const h=z+f*dz-rootZ
      if(gap<=basket.chains+.015&&h>=basket.rim+.018&&h<=basket.top&&v<21){
        x+=f*dx;y+=f*dy;z+=f*dz
        event('chains')
        bank=spin*26;t+=.105
        x=pin[0]+(x-pin[0])*.35;y=pin[1]+(y-pin[1])*.35;z=rootZ+1
        mark()
        t+=.22;bank=0;x=pin[0]-ux*.145;y=pin[1]-uy*.145;z=rootZ+basket.base+.03
        event('caught');holed=true;break
      }
      if(!bounced&&((gap<basket.radius+discRadius&&h>=basket.base&&h<basket.rim+.018)||
        (gap<.14&&h<basket.base)||(gap<.35&&h>=basket.top&&h<basket.top+.1))){
        vx*=-.28;vy*=-.28;vz=.6;bounced=true;event('metal');continue
      }
    }
    let hit=false
    for(const tree of nearby(y,forest)){
      const [a,b,r,high]=tree
      if(Math.abs(a-x)>1.2||Math.abs(b-y)>1.2||tree===treeHit)continue
      const R=r+discRadius
      if(near(x,y,dx,dy,tree)[0]>R||z>height(a,b)+high)continue
      const length=Math.hypot(x-a,y-b)||1
      const nx=(x-a)/length,ny=(y-b)/length,normal=dot(vx,vy,nx,ny)
      if(normal>=0)continue
      treeHit=tree
      x=a+nx*(R+.01);y=b+ny*(R+.01)
      vx=(vx-1.52*normal*nx)*.48;vy=(vy-1.52*normal*ny)*.48
      vz=Math.min(0,vz*.4);bank*=.6;bounced=true;hit=true;event('tree')
      break
    }
    if(hit)continue
    if(!inside(bounds,[x+dx,y+dy])){event('edge');break}
    x+=dx;y+=dy;z+=dz
    const land=height(x,y)
    if(!grounded&&z<=land+groundHeight+(fixed?1e-9:0)){
      z=land+groundHeight
      if(!bounced&&!putting&&v>7&&Math.abs(bank)>45){
        grounded=rolling=true
        bank=Math.sign(bank)*82
        vx*=.61;vy*=.61;event('roll')
      }else if(!bounced&&!putting&&!rough(x,y)&&v>9&&Math.abs(bank)<45&&(d.driver??d.speed>=7)){
        vz=Math.min(2.23,Math.abs(vz)*.41)
        vx*=.57;vy*=.57;bank*=.55;bounced=true;event('skip')
      }else{
        grounded=true
        const keep=putting?puttSlide:bounced?.38:.46
        vx*=keep;vy*=keep;event('slide')
      }
    }
    if(grounded)z=land+(rolling?discRadius:.018)
    if(step%5===0)mark()
  }
  if(!holed){bank=0;z=height(x,y)+.018;mark()}
  const after=holed?pin:[round(x),round(y)]
  return finishLie(field,{before:lie,after,wind,disc,style,angle,...(loft===undefined?{}:{loft}),aim,power,error,putting,holed,trace,events,contactMs,
    ms:at()+650,travel:round(dist(lie,after)),remaining:round(dist(after,pin))})
}
