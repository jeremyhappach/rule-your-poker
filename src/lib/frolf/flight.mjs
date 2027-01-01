import {inside,check} from '../hillCountry/rules.mjs'
import {bareAt} from './lower/surfaces.mjs'
import {discFor,isPutter,tiltable,shaped,shotModes,throwStyles,specialty,releaseHeight,rollerFlight} from './discs.mjs'
import {airStep,groundStep,launch,orient,rimHeight,rockContact,rimContact} from './specialty.mjs'
import {basket,discRadius,dist,clamp,unit,rad} from './course.mjs'

import {timberField,finishLie} from './field.mjs'
import {ADJUSTABLE_LOFT,FIXED_PUTT,FULL_PUTT_FEET} from './identity.mjs'

// Survey coordinates are yards. Allow only floating-point noise at the boundary.
export const inPuttRange=(lie,field)=>dist(lie,field.pin)<=FULL_PUTT_FEET/3+1e-9
export function isPutt(lie,disc,field=timberField,shotMode){
  if(!shotModes(field)){
    check(shotMode===undefined,'Unexpected shot mode')
    return isPutter(disc)&&dist(lie,field.pin)<=14
  }
  if(shotMode==='approach')return false
  const close=inPuttRange(lie,field)
  check(shotMode===undefined||shotMode==='putt'&&close,'Invalid shot mode')
  return close
}
// Degrees relative to the normal release for this disc, power and hand.
export const lowLoft=-12,highLoft=30
export const minLoft=field=>tiltable(field)?-90:lowLoft
export const validAngle=(angle,field)=>tiltable(field)
  ? Number.isInteger(angle)&&Math.abs(angle)<=18 : [-18,0,18].includes(angle)
export function checkLoft(loft,field,putting){
  if(loft===undefined)return
  check(field.loft===ADJUSTABLE_LOFT&&(!putting||shaped(field))&&Number.isFinite(loft)&&loft>=minLoft(field)&&loft<=highLoft,'Invalid loft')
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
  if(!rows.has(k))rows.set(k,forest.filter(tree=>Math.abs(tree[1]-4*k-2)<(tree[2]>1?2.6+tree[2]:3.3)))
  return rows.get(k)
}

// Resolve the incident velocity relative to the local ground plane. A
// glancing strike retains forward travel, including uphill. A steep or
// slow impact digs in instead. Surface grain is in survey feet.
function hardGround(field,x,y,vx,vy,vz,bank){
  const patch=field.cover?.(x,y)
  const roots=patch?.kind==='roots'
  if(!roots&&(patch?.kind!=='patchy'||!bareAt(patch,...field.world([x,y]))))return
  const [sx,sy]=field.slope([x,y]).map(n=>n/100)
  const length=Math.hypot(sx,sy,1),normal=[-sx/length,-sy/length,1/length]
  const impact=(vx*sx+vy*sy-vz)/length
  const tangent=[vx,vy,vz].map((v,i)=>v+impact*normal[i])
  const speed=Math.hypot(...tangent),edge=Math.abs(bank)/45
  if(speed<7||impact<=0||impact/speed>.65-.18*edge||edge>=1)return false
  const keep=(roots?.59:.54)-.12*edge
  const bounce=Math.min(1.85,impact*(roots?.29:.24)+speed*.026)*(1-.35*edge)
  return tangent.map((v,i)=>v*keep+normal[i]*bounce)
}

export function simulate(lie,wind,{disc,style,angle,aim,power,error=0,loft,shotMode},forest,field=timberField,draw){
  const {height,pin,rough,slope,bounds}=field
  forest??=field.trees
  // Only courses with playable foliage supply this per-flight contact test.
  const foliage=forest===field.trees&&field.foliage?.([lie,disc,style,angle,aim,power,error,loft])
  const d=discFor(field,disc)
  const putting=isPutt(lie,disc,field,shotMode),shape=shaped(field)
  check(d&&throwStyles(field,putting).includes(style)&&validAngle(angle,field))
  check([power,error,aim].every(Number.isFinite)&&power>0&&power<=1&&Math.abs(error)<=1&&Math.abs(aim)<=360)
  const spin=style==='backhand'?1:-1
  checkLoft(loft,field,putting)
  const rated=d.launch??(20+d.speed*1.32)
  const contactMs=putting?445:740,trace=[],events=[]
  const [ux,uy]=unit(aim+error*(putting?0:13))
  const cross=dot(...wind,uy,-ux),head=-dot(...wind,ux,uy)
  const variable=rollerFlight(field)&&style==='roller'
  if(variable)check(typeof draw==='function','Missing roller conditions')
  const motion=specialty(style)?launch(d,style,angle,loft??0,power,aim+error*13,wind,rated):null
  let [x,y]=lie,z=height(x,y)+(putting?puttHeight:releaseHeight(style))
  let t=0,bank=spin*angle,holed=false,grounded=false,bounced=false,rolling=false,treeHit=null
  if(motion)bank=motion.bank
  const at=()=>contactMs+Math.round(t*1000)
  function mark(){
    const frame=[at(),round(x),round(y),round(z),round(bank)]
    // Preserve the legacy prefix. Unwrapped angles interpolate through full
    // revolutions without reversing the stamp or flipping at north.
    if(motion)frame.push(round(motion.heading),round(motion.pitch),round(motion.spin))
    if(trace.at(-1)?.[0]===frame[0])trace.pop()
    trace.push(frame)
  }
  const event=(kind,details)=>{events.push({kind,ms:at(),p:[round(x),round(y)],...details});mark()}
  const g=7.8,dt=1/100
  const fixed=putting&&field.putt===FIXED_PUTT
  let speed,vz
  if(motion){
    speed=motion.speed
    vz=motion.vz
  }else if(fixed){
    const launch=fixedLaunch(power,g,dt)
    speed=launch.speed
    vz=launch.vz
    if(shape&&loft){
      const pitch=clamp(loft*rad,-Math.PI/2-Math.atan2(vz,speed),Math.atan2(speed,vz))
      const forward=speed*Math.cos(pitch)-vz*Math.sin(pitch)
      vz=speed*Math.sin(pitch)+vz*Math.cos(pitch)
      speed=Math.max(0,forward)
    }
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
  for(let step=1;step<=(motion?2400:1000);step++){
    t=step*dt
    const v=Math.hypot(vx,vy)||.001
    const floor=height(x,y)
    if(motion){
      motion.bank=bank
      if(grounded){
        if(rolling&&(v<3.1||Math.abs(bank-90)>51)){
          rolling=false
          vx*=.48;vy*=.48
          event('fall')
        }
        if(!rolling&&v<.15)break
        ;[vx,vy]=groundStep(motion,field,x,y,vx,vy,dt,rolling)
      }else if(!bounced){
        ;[vx,vy,vz]=airStep(motion,t,dt,vx,vy,vz,wind,d.glide)
      }else{
        motion.pitch+=(Math.atan2(vz,v)/rad-motion.pitch)*dt*4
      }
      bank=motion.bank
      if(!rolling)motion.omega*=Math.exp(-dt*(grounded?5:.18))
      motion.spin+=motion.omega*dt
      orient(motion,vx,vy)
    }else if(grounded){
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
        const natural=turn-fade-(d.earlyLeft??0)*clamp((ratio-.52)/.23,0,1)
        const held=shape?.34+.66*Math.exp(-t*.38):Math.exp(-t*.74)
        const target=spin*(natural+angle*held)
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
      if(shape&&bank){
        const side=Math.sin(bank*rad)*2.6*clamp(v/9,0,1)
        vx+=side*uy*dt
        vy-=side*ux*dt
      }
      vx+=wind[0]*.038*dt
      vy+=wind[1]*.038*dt
    }
    const dx=vx*dt,dy=vy*dt
    const gravity=putting||bounced?g:0
    const dz=grounded?height(x+dx,y+dy)-floor:(vz-gravity*dt/2)*dt
    vz-=gravity*dt
    // Only fields supplying solid geometry participate. Resolve at the
    // first contact so a fast throw cannot skip through a thin wall.
    let solid=field.sweep?.(x,y,z,dx,dy,dz,discRadius)
    if(field.rocks?.length){
      const rock=rockContact(field,x,y,z,dx,dy,dz)
      if(rock&&(!solid||rock.fraction<solid.fraction))solid=rock
    }
    if(solid){
      const {fraction,normal:[a,b,c]}=solid
      x+=dx*fraction+a*.001;y+=dy*fraction+b*.001;z+=dz*fraction+c*.001
      const normal=vx*a+vy*b+vz*c
      const keep=variable&&grounded ? .42+.21*draw() : c>0 ? .995 : .6
      vx=keep*(vx-normal*a)-.32*normal*a
      vy=keep*(vy-normal*b)-.32*normal*b
      vz=keep*(vz-normal*c)-.32*normal*c
      if(motion){
        if(grounded){rolling=false;vz=0}
        motion.omega*=.4
        orient(motion,vx,vy)
      }else bank*=.6
      bounced=true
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
        if(motion){motion.pitch=0;motion.omega=0}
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
      const reach=r>1?r+.6:1.2
      if(Math.abs(a-x)>reach||Math.abs(b-y)>reach)continue
      const R=r+discRadius
      if(tree===treeHit&&Math.hypot(x-a,y-b)<=R+.0001)continue
      if(near(x,y,dx,dy,tree)[0]>R)continue
      const top=height(a,b)+high
      if(z>top){
        if(z+dz>top)continue
        const f=(top-z)/dz
        if(Math.hypot(x+f*dx-a,y+f*dy-b)<=R){
          // Descending onto a short column can miss the inward side test.
          const u=x+f*dx-a,w=y+f*dy-b,n=Math.hypot(u,w)
          x=a+(n?u/n:-ux)*(R+.01);y=b+(n?w/n:-uy)*(R+.01);z=top
          vx*=.18;vy*=.18;vz=0;rolling=false;bounced=true;hit=true
          event('tree')
          break
        }
        if(Math.hypot(x+dx-a,y+dy-b)>R)continue
      }
      const length=Math.hypot(x-a,y-b)||1
      const nx=(x-a)/length,ny=(y-b)/length,normal=dot(vx,vy,nx,ny)
      if(normal>=0)continue
      treeHit=tree
      x=a+nx*(R+.01);y=b+ny*(R+.01)
      const bounce=variable&&grounded?1.18+.5*draw():1.52
      vx=(vx-bounce*normal*nx)*.48;vy=(vy-bounce*normal*ny)*.48
      vz=Math.min(0,vz*.4)
      if(motion){
        rolling=false
        motion.omega*=.38
        orient(motion,vx,vy)
      }else bank*=.6
      bounced=true;hit=true;event('tree')
      break
    }
    if(hit)continue
    if(foliage&&!grounded){
      const contact=foliage(x,y,z,dx,dy,dz,discRadius)
      if(contact){
        const {fraction,part,treeId}=contact
        x+=dx*fraction;y+=dy*fraction;z+=dz*fraction
        // The branches absorb forward speed and tip the disc toward
        // the ground. Continue with the same gravity and landing rules.
        vx*=.32;vy*=.32;vz=Math.min(vz*.52,-v*.18)
        if(motion)motion.omega*=.4
        else bank*=.6
        bounced=true
        event('tree',{part,treeId})
        continue
      }
    }
    if(!inside(bounds,[x+dx,y+dy])){
      event('edge')
      if(!motion||grounded)break
      // At the survey edge retain the legal endpoint, resolving the drop
      // instead of snapping a high overhand flight down in one frame.
      vx=vy=0;vz=Math.min(0,vz);bounced=true
      continue
    }
    x+=dx;y+=dy;z+=dz
    const land=height(x,y)
    if(motion&&!grounded&&z<=land+rimHeight(bank)){
      z=land+rimHeight(bank)
      const [gx,gy]=slope([x,y])
      const impact=Math.abs(vz-(vx*gx+vy*gy)/100)
      const edge=Math.abs(Math.sin(bank*rad))
      if(!bounced&&!motion.overhead&&v>5&&edge>.69){
        grounded=rolling=true
        const keep=variable?rimContact(motion,field,x,y,edge,impact,draw):clamp(.92-.14*(1-edge)-.012*impact,.53,.91)
        if(variable)bank=motion.bank
        vx*=keep;vy*=keep
        event('roll')
      }else if(!bounced&&motion.overhead&&edge<.52&&v>6&&!rough(x,y)&&
        impact<v*(1.12+.16*motion.stability)&&Math.abs(motion.pitch)<56){
        vz=Math.min(2.4,impact*.26)
        vx*=.62;vy*=.62;bounced=true
        event('skip')
      }else{
        grounded=true
        const keep=bounced?.38:clamp(.52-.22*edge-.011*impact,.16,.52)
        vx*=keep;vy*=keep
        event('slide')
      }
    }else if(!motion&&!grounded&&z<=land+groundHeight+(fixed?1e-9:0)){
      z=land+groundHeight
      const hop=shape&&!bounced&&!putting?hardGround(field,x,y,vx,vy,vz,bank):undefined
      if(hop){
        ;[vx,vy,vz]=hop
        bank*=.6;bounced=true;event('skip')
      }else if(!bounced&&!putting&&v>7&&Math.abs(bank)>45){
        grounded=rolling=true
        bank=Math.sign(bank)*82
        vx*=.61;vy*=.61;event('roll')
      }else if(!bounced&&!putting&&!rough(x,y)&&hop!==false&&v>9&&Math.abs(bank)<45&&(d.driver??d.speed>=7)){
        vz=Math.min(2.23,Math.abs(vz)*.41)
        vx*=.57;vy*=.57;bank*=.55;bounced=true;event('skip')
      }else{
        grounded=true
        const keep=putting?puttSlide:bounced?.38:.46
        vx*=keep;vy*=keep;event('slide')
      }
    }
    if(grounded)z=land+(motion?rimHeight(bank):rolling?discRadius:.018)
    if(step%5===0)mark()
  }
  if(!holed&&motion){
    // Settle the rim onto the local plane, retaining the face it fell on.
    const [gx,gy]=slope([x,y]),u=Math.sin(motion.heading*rad),w=Math.cos(motion.heading*rad)
    const rest=Math.round(bank/180)*180-Math.atan((gx*w-gy*u)/100)/rad
    const pitch=Math.atan((gx*u+gy*w)/100)/rad
    const floor=height(x,y)+groundHeight
    mark()
    for(let i=1;i<=6;i++){
      t+=.05
      const blend=1/(7-i)
      bank+=(rest-bank)*blend
      motion.pitch+=(pitch-motion.pitch)*blend
      motion.spin+=motion.omega*.05*(1-i/6)
      z+=(floor-z)*blend
      mark()
    }
  }else if(!holed){bank=0;z=height(x,y)+.018;mark()}
  const after=holed?pin:[round(x),round(y)]
  return finishLie(field,{before:lie,after,wind,disc,style,angle,...(loft===undefined?{}:{loft}),aim,power,error,putting,holed,trace,events,contactMs,
    ms:at()+650,travel:round(dist(lie,after)),remaining:round(dist(after,pin))})
}
