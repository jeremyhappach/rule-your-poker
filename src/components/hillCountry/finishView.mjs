import {bearing,dist,putter} from '../../lib/hillCountry/rules.mjs'
import {greenHeight} from './contours.mjs'
import {ease,mix} from './tracking.mjs'

// Diameters in inches projected in the same yard coordinate system as the trace.
const ballRadius=1.68/72,cupRadius=4.25/72
const limit=(x,n)=>n*Math.tanh(x/n)
const circle=(c,x,y,r,color)=>{
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill()
}

// Plan from the closest point on each segment. A hard putt can cross the
// cup between samples. Never use the penalty relocation as a roll.
export function finishPlan(e,h){
  const putt=putter(e.club),contact=e.contactMs??0
  const path=e.penalty?e.trace.slice(0,-2):e.trace
  const end=path.at(-1)
  if(!putt){
    const land=path.find(q=>q[0]>contact&&q[3]===0)??end
    const start=land.slice(1,3)
    return {start,face:bearing(e.before.p,start),roll:dist(start,end.slice(1)),at:land[0],end:end[0]}
  }
  let near=Infinity,at=contact
  for(let i=1;i<path.length;i++){
    const [t,x,y]=path[i-1],[next,u,v]=path[i]
    if(next<=contact)continue
    const dx=u-x,dy=v-y
    const ratio=((h.pin[0]-x)*dx+(h.pin[1]-y)*dy)/(dx*dx+dy*dy||1)
    const f=Math.min(1,Math.max(0,ratio))
    const d=dist([x+dx*f,y+dy*f],h.pin)
    if(d<near){near=d;at=mix(t,next,f)}
  }
  return {putt,near,closest:at,at:Math.max(contact,at-460),end:Math.max(contact+100,at-60),
    start:h.pin,face:bearing(e.before.p,h.pin)}
}

export function lensFrame(plan,state,t,w,H){
  const {p,approach,flight}=state
  const {putt,start,face,at,end}=plan
  const distance=dist(p,start)
  // A fast overhit can travel many yards in the final half second.
  // Ease in on proximity too, then stay overhead beyond the cup.
  const proximity=!putt||t>=plan.closest?1:ease((5-distance)/(4.35-Math.min(3,plan.near)))
  const alpha=putt?(plan.near>3?0:Math.min(proximity,ease((t-at)/(end-at)))):approach
  if(!alpha)return
  const small=Math.min(w,H),angle=face*Math.PI/180
  const co=Math.cos(angle),si=Math.sin(angle)
  const progress=ease((t-at)/Math.max(1,end-at))
  // Track long runouts, then settle as speed drops. Keep the hole and
  // the ball inside the same overhead frame as the putt comes alongside.
  const span=putt?1.28+limit(distance*1.65,2.45):
    1.85+Math.min(2.5,plan.roll*.32)*(1-progress)+19*(1-ease((flight-.65)/.35))
  const scale=small/span,depth=putt?1:.72
  const dx=(p[0]-start[0])*co-(p[1]-start[1])*si
  const dy=(p[0]-start[0])*si+(p[1]-start[1])*co
  const u=w*.5+(putt?limit(dx*scale*.5,w*.32):limit(dx*scale,w*.24))
  const v=putt?H*.5-limit(dy*scale*.5,H*.32):H*.67-limit(dy*scale*depth,H*(dy<0?.21:.32))
  return {alpha,u,v,scale,co,si,depth,r:scale*ballRadius,cup:scale*cupRadius}
}

// A small seamless tile stays fixed to the turf when the camera moves.
let grain
function grass(){
  if(grain)return grain
  grain=document.createElement('canvas')
  grain.width=grain.height=192
  const g=grain.getContext('2d')
  let n=173
  const rand=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<13000;i++){
    g.fillStyle=i%2?'#18341426':'#fff6c325'
    g.fillRect(rand()*192,rand()*192,1,1+rand()*2)
  }
  return grain
}

function outline(poly){
  const path=new Path2D()
  for(const [x,y] of poly)path.lineTo(x,y)
  path.closePath()
  return path
}

// Intersect the measured green with level planes every half inch. Reuse
// 4-yard tiles through a whole shot, including replay seeks and the bounce.
function contours(h,x,y){
  const lines=new Path2D()
  const sample=(i,j)=>[x+i/4,y+j/4,greenHeight(h,h.pin,[x+i/4,y+j/4])*72]
  const row=j=>Array.from({length:17},(_,i)=>sample(i,j))
  let prev=row(0)
  for(let j=1;j<=16;j++){
    const next=row(j)
    for(let i=1;i<=16;i++){
      const corners=[prev[i-1],prev[i],next[i],next[i-1]]
      const z=corners.map(p=>p[2])
      for(let level=Math.ceil(Math.min(...z));level<Math.max(...z);level++){
        let pen=false
        corners.forEach(([a,b,c],k)=>{
          const [u,v,w]=corners[(k+1)%4]
          if((c>level)===(w>level))return
          const f=(level-c)/(w-c)
          lines[pen?'lineTo':'moveTo'](mix(a,u,f),mix(b,v,f))
          pen=!pen
        })
      }
    }
    prev=next
  }
  return lines
}

function ground(h,c){
  const green=outline(h.green),bounds=outline(h.bounds)
  const fairways=[h.fairway,...h.fairwayIslands??[]].map(outline)
  const rough=h.rough.map(outline),sand=h.sand.map(outline),water=h.water.map(outline)
  const radius=Math.max(...h.green.map(p=>dist(p,h.pin)))
  const tiles=new Map()
  const texture=c.createPattern(grass(),'repeat')
  const mow=document.createElement('canvas')
  mow.width=mow.height=128
  const stripes=mow.getContext('2d')
  const fade=stripes.createLinearGradient(0,0,128,0)
  for(const [x,color] of [[0,'#f5ffbb12'],[.48,'#f5ffbb16'],[.5,'#16381509'],[.98,'#16381510'],[1,'#f5ffbb12']])
    fade.addColorStop(x,color)
  stripes.fillStyle=fade;stripes.fillRect(0,0,128,128)
  const bands=c.createPattern(mow,'repeat')
  bands.setTransform(new DOMMatrix().rotate(32).scale(2.5/128))
  texture.setTransform(new DOMMatrix().scale(1/124))
  function paint(path,color){c.fillStyle=color;c.fill(path)}
  return (p,scale,extent)=>{
    c.save();c.clip(bounds)
    paint(bounds,'#48732f')
    for(const area of fairways){
      paint(area,'#72a849')
      paint(area,bands)
    }
    for(const area of rough)paint(area,'#48732f')
    const onApproach=extent<15&&dist(h.pin,p)<radius+extent
    c.lineWidth=.55;c.strokeStyle='#679841';c.stroke(green)
    paint(green,'#91be55')
    paint(green,bands)
    if(onApproach){
      c.save();c.clip(green)
      c.lineWidth=1.15/scale;c.strokeStyle='#f5ffbbb0'
      for(let x=Math.floor((p[0]-extent)/4)*4;x<p[0]+extent;x+=4){
        for(let y=Math.floor((p[1]-extent)/4)*4;y<p[1]+extent;y+=4){
          const key=x+','+y
          if(!tiles.has(key))tiles.set(key,contours(h,x,y))
          c.stroke(tiles.get(key))
        }
      }
      c.restore()
    }
    for(const area of sand){
      c.strokeStyle='#ae9258';c.lineWidth=.12;c.stroke(area)
      paint(area,'#e9d29b')
    }
    for(const area of water)paint(area,'#347f95')
    c.fillStyle=texture
    c.fillRect(p[0]-extent,p[1]-extent,2*extent,2*extent)
    c.restore()
  }
}

export function finishView(c,w,H,h){
  let plan,paint,light
  return (e,t,state,x,y,r,lift=0)=>{
    const original={x,y,r,lift}
    if(e.whiff)return original
    plan??=finishPlan(e,h)
    const lens=lensFrame(plan,state,t,w,H)
    if(!lens)return original
    const {alpha,u,v,scale,co,si,depth,cup}=lens,{p}=state
    const extent=Math.hypot(w,H)/scale/depth
    paint??=ground(h,c)
    c.save()
    c.globalAlpha=alpha
    c.fillStyle='#486932';c.fillRect(0,0,w,H)
    c.save()
    c.translate(u,v)
    c.transform(scale*co,-scale*si*depth,-scale*si,-scale*co*depth,0,0)
    c.translate(-p[0],-p[1])
    paint(p,scale,extent)
    c.restore()
    if(!light){
      light=c.createRadialGradient(w*.42,H*.38,0,w*.46,H*.42,Math.hypot(w,H)*.65)
      light.addColorStop(0,'#fffbbc1c');light.addColorStop(.56,'#39592208');light.addColorStop(1,'#0b260f66')
    }
    c.fillStyle=light;c.fillRect(0,0,w,H)
    c.translate(u,v)
    c.transform(scale*co,-scale*si*depth,-scale*si,-scale*co*depth,0,0)
    c.translate(-p[0],-p[1])
    // Show only the travelled line, never a prediction of the result.
    if(plan.putt){
      c.beginPath()
      for(const [ms,a,b] of e.trace){
        if(ms>=t)break
        c.lineTo(a,b)
      }
      c.lineTo(...p)
      c.lineCap='round';c.lineJoin='round'
      c.lineWidth=4/scale;c.strokeStyle='#102c166b';c.stroke()
      c.lineWidth=2/scale;c.strokeStyle='#fff8cce6';c.stroke()
    }
    const [a,b]=h.pin
    circle(c,a,b,cup/scale*1.1,'#fffee4')
    circle(c,a,b,cup/scale,'#15251b')
    circle(c,a,b-cup/scale*.17,cup/scale*.78,'#08130d')
    c.restore()
    const clearance=Math.min(H*.45,v*.8)
    return {x:mix(x,u,alpha),y:mix(y,v,alpha),r:mix(r,lens.r,alpha),
      lift:mix(lift,limit(state.height*scale*.7,clearance),alpha)}
  }
}
