import {discAxes} from './player.mjs'
import {sample} from './view.mjs'
import {cross} from './mesh.mjs'
import {rad} from '../../lib/frolf/course.mjs'

const tau=Math.PI*2
function dot(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill()
}
function poly(c,pts,color,width=0){
  c.beginPath()
  for(const [x,y] of pts)c.lineTo(x,y)
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  else{c.closePath();c.fillStyle=color;c.fill()}
}
function surface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight
  const ratio=Math.min(2,window.devicePixelRatio)
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
  }
  const c=canvas.getContext('2d')
  c.setTransform(ratio,0,0,ratio,0,0)
  c.clearRect(0,0,w,h)
  return {c,w,h}
}
function projection(yaw,elevation){
  const a=yaw*rad,e=elevation*rad
  return ([x,y,z])=>[y*Math.cos(a)+x*Math.sin(a),
    (x*Math.cos(a)-y*Math.sin(a))*Math.sin(e)-z*Math.cos(e)]
}

// Project a rotating rim, the raised top and the stamp in the same local
// basis as the WebGL disc. The underside has a recessed, darker rim.
export function detail(canvas,shot,ms){
  const {c,w,h}=surface(canvas)
  const [,,,bank,heading,pitch,spin]=sample(shot.trace,ms)
  const axes=discAxes(bank,heading??shot.aim,pitch,spin??Math.min(ms,shot.trace.at(-1)[0])*.022)
  const project=projection(57,24)
  const [nx,ny]=project(axes.normal),[ax,ay]=project(axes.stamp)
  const [bx,by]=project(cross(axes.normal,axes.stamp))
  const face=ax*by-ay*bx<0?1:-1
  const size=Math.min(w,h)*.42
  c.translate(w/2,h/2)
  function ring(r,z){
    return Array.from({length:65},(_,i)=>{
      const a=tau*i/64
      return [size*(r*(ax*Math.cos(a)+bx*Math.sin(a))+nx*z),
        size*(r*(ay*Math.cos(a)+by*Math.sin(a))+ny*z)]
    })
  }
  for(let i=-5;i<6;i++)poly(c,ring(1,i*face*.022),i<0?'#192b32':'#718686')
  poly(c,ring(1,.14*face),shot.color)
  poly(c,ring(.9,.142*face),face===1?'#ffffff40':'#12242dd0')
  poly(c,ring(.69,.143*face),'#183435a0',1)
  if(face===1){
    dot(c,0,0,2,'#193730')
    poly(c,ring(.59,.144).slice(0,17),'#1a3439',3)
  }else poly(c,ring(.76,-.145).slice(0,10),shot.color,3)
}

export function paintRange(canvas,{field,shots},scene,ms,selected,yaw,elevation){
  const {c,w,h}=surface(canvas)
  if(!w||!h)return
  const coords=projection(yaw,elevation)
  const points=shots.flatMap(s=>s.trace.map(p=>p.slice(1,4)))
  const ground=(x,y)=>[x,y,field.height(x,y)]
  const length=Math.max(32,...points.map(p=>p[1]))
  const width=Math.max(12,...points.map(p=>Math.abs(p[0])))+4
  const grid=[ground(-width,0),ground(width,0),ground(width,length),ground(-width,length)]
  const bounds=[...points,...grid,...field.trees.map(([x,y,,z])=>[x,y,z])].map(coords)
  const extents=[0,1].map(i=>[Math.min(...bounds.map(p=>p[i])),Math.max(...bounds.map(p=>p[i]))])
  const [[left,right],[top,bottom]]=extents
  const scale=Math.min((w-56)/(right-left),(h-66)/(bottom-top))
  function screen(p){
    const [x,y]=coords(p)
    return [w/2+(x-(left+right)/2)*scale,h/2+(y-(bottom+top)/2)*scale]
  }
  const pt=(x,y)=>screen(ground(x,y))
  const bg=c.createLinearGradient(0,0,0,h)
  bg.addColorStop(0,'#193e43');bg.addColorStop(1,'#0c262b')
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.lineJoin='round';c.lineCap='round'
  const step=length>105?25:10
  for(let y=0;y<length;y+=step){
    const end=Math.min(length,y+step)
    poly(c,[pt(-width,y),pt(width,y),pt(width,end),pt(-width,end)],
      scene==='rough'?'#4d5239':y/step%2?'#235344':'#265d4c')
  }
  for(const x of [-width,0,width])poly(c,[pt(x,0),pt(x,length)],x?'#58816e':'#84ac97',1)
  c.font='bold 11px system-ui';c.textAlign='center';c.fillStyle='#bad1c9'
  for(let y=0;y<=length;y+=step){
    poly(c,[pt(-width,y),pt(width,y)],'#d3f3cd25',1)
    const [x,v]=pt(width,y)
    if(w>=540||y%(2*step)===0)c.fillText(y?3*y+' ft':'TEE',x,v+17)
  }
  for(const [x,y,r,z] of [...field.trees,...field.rocks]){
    const [u,v]=pt(x,y)
    c.fillStyle='#05191655';c.beginPath()
    c.ellipse(u,v,Math.max(6,r*scale*2),Math.max(3,r*scale*.7),0,0,tau);c.fill()
    const crown=scene==='tree'?10:scene==='trunk'?5:r
    const tree=scene==='tree'||scene==='trunk'
    if(tree)poly(c,[pt(x,y),screen([x,y,z*.78])],'#a37c51',Math.max(3,scale*r*2))
    const [cx,cy]=screen([x,y,tree?z-5:0])
    const tall=tree?5:z
    const radius=Math.max(4,crown*scale)
    const rise=Math.max(3,scale*Math.hypot(tall*Math.cos(elevation*rad),crown*Math.sin(elevation*rad)))
    const tint=c.createLinearGradient(cx,cy-rise,cx,cy+rise)
    tint.addColorStop(0,scene==='rock'?'#d2cec0':'#9ab967')
    tint.addColorStop(1,scene==='rock'?'#787267':'#245538')
    c.fillStyle=tint;c.beginPath();c.ellipse(cx,cy,radius,rise,0,0,tau);c.fill()
    if(tree){c.fillStyle='#eef8ce';c.fillText(3*z+' ft',cx+radius*.73,cy-rise-8)}
  }
  for(const s of [...shots.filter(s=>s!==selected),selected]){
    const t=ms+s.contactMs
    const active=s===selected
    const now=sample(s.trace,t)
    const trail=s.trace.filter(q=>q[0]<=t).map(q=>screen(q.slice(1,4)))
    const points=s.trace.map(q=>screen(q.slice(1,4)))
    const [x,y]=screen(now)
    c.globalAlpha=active?1:.77
    c.setLineDash([4,5])
    poly(c,points,s.color+'99',1.6)
    c.setLineDash([])
    poly(c,[...trail,[x,y]],s.color,active?3.4:2.1)
    if(active){
      c.setLineDash([2,4])
      poly(c,[pt(...now),[x,y]],'#ffffffbd',1.3)
      c.setLineDash([])
      for(const e of s.events){
        if(e.ms>t)continue
        const [u,v]=screen(sample(s.trace,e.ms))
        dot(c,u,v,4,['tree','rock'].includes(e.kind)?'#ff7a72':'#effbf7')
      }
    }
    dot(c,x,y,active?7:5,'#071d24')
    dot(c,x,y,active?5:3.5,s.color)
    c.globalAlpha=1
  }
}
