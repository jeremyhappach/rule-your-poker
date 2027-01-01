import {add,sub,dot,norm,mul,cross,up,mesh,lerp,tau,display} from './mesh.mjs'
import {classicMesh} from './historic.mjs'
import {classicMesh as lowerMesh,followPassage} from './lower/scene.mjs'
import {mountGroups} from './lower/park.mjs'
import {withParkGroups} from './lower/park-placements.mjs'
import {isLower,LOWER_855} from '../../lib/frolf/identity.mjs'
import {clearTerrain,terrainTop} from './terrainCamera.mjs'
import {timberField} from '../../lib/frolf/field.mjs'
import {discFor,releaseBank} from '../../lib/frolf/discs.mjs'
import {unit,clamp,dist,feet} from '../../lib/frolf/course.mjs'
import {woods,drawBasket,basketPoint} from './woods.mjs'
import {discMesh,player} from './player.mjs'
import {mix,ease} from '../hillCountry/tracking.mjs'

export function sample(trace,ms){
  const i=trace.findIndex(p=>p[0]>ms)
  const a=trace[i<0?trace.length-1:Math.max(0,i-1)],b=trace[i]??a
  return lerp(a,b,clamp((ms-a[0])/(b[0]-a[0]||1),0,1)).slice(1)
}
// Between recorded frames a straight interpolation can cut a convex lip.
// Keep the displayed disc above the surface without editing the saved shot.
export function visibleDisc(field,frame){
  const [x,y,z]=frame
  return [x,y,Math.max(z,terrainTop(field,x,y)+.015)]
}
// Locate the camera along the simulated arc, including the path after a
// deflection or skip. Travel is measured in world space, not replay time.
export function flightRoute(shot){
  const {trace,events}=shot
  const lengths=[0]
  for(let i=1;i<trace.length;i++){
    const a=trace[i-1],b=trace[i]
    lengths.push(lengths[i-1]+Math.hypot(b[1]-a[1],b[2]-a[2],b[3]-a[3]))
  }
  const total=lengths.at(-1)
  const hit=events.find(e=>e.kind==='tree')
  const landing=events.find(e=>['skip','slide','roll','edge','caught'].includes(e.kind))
  function fraction(event){
    if(!event||!total)return 1
    const index=trace.findIndex(p=>p[0]>=event.ms)
    return (lengths[index]??total)/total
  }
  return {
    hit,stops:{lie:0,tree:fraction(hit),landing:fraction(landing),basket:1},
    time(t){
      const d=t*total,i=lengths.findIndex(n=>n>=d)
      if(i<=0)return trace[i===0?0:trace.length-1][0]
      return mix(trace[i-1][0],trace[i][0],(d-lengths[i-1])/(lengths[i]-lengths[i-1]))
    }
  }
}
export function camera(shot,ms,w,h,map,scout,field=timberField,tour,hudBottom=0){
  const {height,pin}=field,target=basketPoint(field)
  const {before,aim,contactMs,trace,putting}=shot
  const dir=[...unit(aim),0],right=cross(dir,up),base=[...before,height(...before)]
  let f=Math.max(h*.985,w*.57)*(tour?mix(.73,1,ease(tour.progress/.43)):1)
  let eye,forward,ortho=0
  if(tour){
    // A rising approach along the actual survey, a close pass at the
    // chains, then a pullback that meets the ordinary player camera.
    const t=tour.progress,out=ease(t/.52),back=ease((t-.55)/.45)
    const glide=out*(1-back),drop=ease((t-.77)/.23)
    const length=dist(before,pin)
    const side=6*Math.sin(t*Math.PI*2)
    const track=lerp(base,target,glide)
    const x=track[0]+side,y=track[1]-mix(15,7,glide)
    const lift=mix(14,5,glide)+Math.sin(glide*Math.PI)*clamp(length*.21,13,25)
    const high=[x,y,height(x,y)+lift]
    const look=mix(10,0,glide)+10*Math.sin(glide*Math.PI)
    const focus=[track[0],track[1]+look,height(track[0],track[1]+look)+1]
    const start=drop?camera(shot,0,w,h,false,null,field,null,hudBottom):null
    const anchor=start?lerp(focus,trace[0].slice(1,4),drop):focus
    const preferred=start?lerp(high,start.eye,drop):high
    eye=clearTerrain(field,anchor,preferred)
    forward=norm(sub(focus,high))
    if(start){
      f=mix(f,start.lens[1]*h/2,drop)
      forward=norm(lerp(forward,start.forward,drop))
    }
    if(eye!==preferred){
      const turn=sub(norm(sub(anchor,eye)),norm(sub(anchor,preferred)))
      forward=norm(add(forward,turn))
    }
  }else if(scout){
    const p=sample(trace,ms)
    const focus=scout.stop==='basket'?add(target,[0,0,1]):visibleDisc(field,p)
    const ground=height(...focus)
    // Look down the intended line from the side so the trunk, disc and
    // ground are visible together. Orbit and zoom never change shot aim.
    const look=[...unit(aim+scout.yaw),0]
    const range=clamp(dist(before,pin)*.35,6,17)/scout.zoom
    const center=[focus[0],focus[1],Math.max(ground+.65,focus[2]-.11*range)]
    eye=clearTerrain(field,focus,add(add(center,mul(look,-range)),[0,0,.63*range]),1.5)
    forward=norm(sub(center,eye))
  }else if(map){
    const mid=lerp(base,target,.5)
    // Frame both endpoints inside the HUD and aim controls.
    forward=[0,0,-1]
    const inset=Math.min(.33*h,96)
    ortho=Math.max((dist(pin,before)+14)*f/(h-inset*1.72),Math.abs(mid[0])*2*f/w+38*f/w,52)
    eye=[mid[0],mid[1]+.18*inset*ortho/f,100]
    eye[2]=Math.max(eye[2],terrainTop(field,eye[0],eye[1])+1.5)
  }else{
    const fly=ms-contactMs
    const now=visibleDisc(field,sample(trace,ms))
    const lift=ease(fly/(putting?800:880))
    const duration=trace.at(-1)[0]-contactMs
    const land=ease((fly-duration*.5)/Math.max(1,duration*.5))
    const distance=putting?3.65:4.65
    const normal=add(base,add(mul(dir,-distance),[0,0,putting?1.48:1.63]))
    const release=trace[0].slice(1,4)
    const start=lift<1?clearTerrain(field,base,clearTerrain(field,release,normal)):normal
    const back=putting?mix(3.9,2.6,land):mix(9,5.8,land)
    const follow=add(add(now,mul(dir,-back)),add(mul(right,putting?.54:1.52),[0,0,putting?.64:mix(2.15,2.58,land)]))
    // Keep the entire handoff in view, even on a long drive. Follow the
    // recorded position immediately and blend the camera offset independently.
    const travel=mul(sub(now,release),ease(fly/450))
    const preferred=lerp(add(start,travel),follow,lift)
    eye=lift?clearTerrain(field,now,preferred,mix(1.4,1.55,lift)):start
    let pitch=putting?-.155:-.093
    if(lift<1){
      const range=dist(start,base),toPin=sub(target,start),depth=dot(toPin,dir)
      const aligned=depth>0&&Math.abs(dot(toPin,right))<depth*w/(2*f)
      const top=Math.min(h*.4,hudBottom+h*.04)
      const pinAngle=aligned?Math.atan2(toPin[2]+2.04,depth):0
      // Gradually include the lie and the basket as the normal pose becomes
      // obstructed or the uphill basket reaches the top of the playable area.
      const adjust=Math.max(ease((distance-range)/.5),
        aligned?ease((pinAngle-Math.atan2(h*.5-top,f)+.14)/.14):0)
      const lofted=!putting&&(shot.style==='tomahawk'||shot.loft>0||target[2]>base[2])
      if(adjust||lofted){
        const releaseAngle=Math.atan2(release[2]-start[2],range)
        let high=releaseAngle
        for(const [,x,y,z] of trace){
          const d=(x-start[0])*dir[0]+(y-start[1])*dir[1]
          if(d>0)high=Math.max(high,Math.atan2(z-start[2],d))
        }
        // Keep the existing high-arc framing on unobstructed throws.
        let fit=f,tilt=Math.atan(pitch)
        if(lofted){
          fit=Math.min(f,(h*.74-top)/2/Math.tan((high-releaseAngle)/2))
          tilt=Math.max(tilt,high-Math.atan2(h*.5-top,fit))
        }
        if(adjust){
          const low=Math.atan2(base[2]-start[2],range)
          high=Math.max(high,Math.atan2(base[2]+2-start[2],range),aligned?pinAngle:-Infinity)
          const margin=Math.min(h*.4,h*.5-top)
          const wide=Math.min(f,margin/Math.tan((high-low)/2))
          tilt=mix(tilt,(low+high)/2,adjust)
          fit=mix(fit,wide,adjust)
        }
        pitch=Math.tan(tilt)
        f=mix(fit,f,lift)
      }
    }
    const track=norm(sub(now,eye))
    forward=norm(lerp(add(dir,[0,0,pitch]),track,lift))
    if(lift>0&&lift<1){
      // A nearby bank can force a much steeper pitch before the ordinary
      // chase has caught up. Keep the release inside the narrower lens edge.
      const gap=Math.acos(clamp(dot(track,forward),-1,1))
      const limit=Math.atan2(Math.min(w,h)*.39,f)
      if(gap>limit)forward=norm(lerp(track,forward,limit/gap))
    }
  }
  const r=map&&!scout?[1,0,0]:norm(cross(forward,up)),topAxis=cross(r,forward)
  return {eye,forward,right:r,topAxis,cutaway:tour?12:scout?Math.max(0,.77*dist(eye,scout.stop==='basket'?target:sample(trace,ms))):0,lens:[2*f/w,2*f/h],ortho,
    project(p){
      const delta=sub(p,eye),z=ortho||dot(delta,forward)
      if(z<=.12)return
      return [w*.5+f*dot(delta,r)/z,h*.5-f*dot(delta,topAxis)/z,f/z]
    }}
}
function path(c,cam,points,col,width,dash=[]){
  c.beginPath()
  let drawing=false
  for(const p of points){
    const q=cam.project(p)
    if(!q){drawing=false;continue}
    if(drawing)c.lineTo(q[0],q[1])
    else c.moveTo(q[0],q[1])
    drawing=true
  }
  c.setLineDash(dash);c.strokeStyle=col;c.lineWidth=width;c.stroke();c.setLineDash([])
}
function tag(c,w,h,p,text,fill,ink,occupied){
  if(!p||p[0]<-5||p[0]>w+5||p[1]<20||p[1]>h-20)return
  c.font='800 12px system-ui'
  const half=c.measureText(text).width/2+10
  // Prefer the space immediately above the point. Near the horizon or
  // inside a cluster of markers, try either side and then below instead.
  const positions=[[0,-30],[half+21,-14],[-half-21,-14],[0,30],[0,-57]]
  for(const [dx,dy] of positions){
    const x=clamp(p[0]+dx,half+6,w-half-6),y=p[1]+dy
    if(y<14||y>h-14||occupied.some(([u,v,a,b])=>Math.abs(x-u)<half+a+4&&Math.abs(y-v)<15+b))continue
    occupied.push([x,y,half,11])
    c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(x,y);c.lineWidth=1.5;c.strokeStyle=fill;c.stroke()
    c.beginPath();c.roundRect(x-half,y-11,half*2,22,8);c.fillStyle=fill;c.fill()
    c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y)
    break
  }
}
function ring(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=color;c.lineWidth=2;c.stroke()
}
function beacon(c,cam,target,marker,w,h){
  const side=dot(sub(target,cam.eye),cam.right)<0?-1:1
  const edge=!marker||marker[0]<16||marker[0]>w-16
  const x=edge?(side===1?w-18:18):marker[0]
  const y=clamp(marker?.[1]??h/2,Math.min(h*.42,84),Math.max(h*.55,h-72))
  c.save()
  c.translate(x,y)
  if(edge)c.rotate(-side*Math.PI/2)
  c.beginPath()
  c.moveTo(0,0);c.lineTo(-9,-13);c.lineTo(9,-13);c.closePath()
  c.strokeStyle='#102723';c.lineWidth=5;c.stroke()
  c.fillStyle='#ffdd42';c.fill()
  c.restore()
}
export function createView(canvas,overlay,field=timberField,signal,audio){
  const {height,pin}=field,target=basketPoint(field)
  const lower=isLower(field.revision)
  const scenery=field.revision===LOWER_855?withParkGroups(field):field
  const course=lower?lowerMesh(scenery):field.inventory?classicMesh(field):woods(field)
  const groups=lower&&signal?mountGroups(canvas,scenery,audio,signal):null
  function bind(){
    const draw=display(canvas,course)
    return groups?groups.bind(draw):draw
  }
  let render=bind()
  const c=overlay.getContext('2d')
  const chrome=canvas.closest('#scene')?.querySelectorAll('.hud,#tools,#aim,#loftPanel,#scoutHint,#tour')??[]
  const hud=canvas.closest('#scene')?.querySelector('.hud')
  let w,h,ratio,last
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;ratio=Math.min(2,window.devicePixelRatio)
    for(const el of [canvas,overlay]){
      el.width=Math.round(w*ratio);el.height=Math.round(h*ratio)
    }
    if(last)paint(...last)
  }
  canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
  canvas.addEventListener('webglcontextrestored',()=>{render=bind();resize()},{signal})
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  signal?.addEventListener('abort',()=>{
    observer.disconnect()
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  },{once:true})
  resize()
  function paint(shot,ms,map,plan,scout,tour){
    last=[shot,ms,map,plan,scout,tour]
    if(!w||!h)return
    canvas.style.background=map&&!scout?'#335e43':''
    const cam=camera(shot,ms,w,h,map,scout,field,tour,hud?hud.offsetTop+hud.offsetHeight:0)
    const body=mesh(),{before,style,aim,angle,disc,trace,events,contactMs,putting}=shot
    const chains=events.find(e=>e.kind==='chains')
    drawBasket(body,chains?ms-chains.ms:-1,target)
    const phase=ms/contactMs
    const hand=!scout&&phase<1.9&&player(body,before,aim,style,putting,phase,height)
    const col=discFor(field,disc).color
    const frame=sample(trace,ms),pos=ms<contactMs?hand:visibleDisc(field,frame)
    const bank=ms<contactMs?releaseBank(style,angle):frame[3]
    discMesh(body,pos,bank,frame[4]??aim,col,ms,frame[5],frame[6])
    if(field.passage&&!tour&&!map&&!scout&&ms>contactMs)followPassage(cam,field.passage,shot,pos,field)
    // Cull only scenery between the eye and the subject. All overlays,
    // the basket, player and disc stay in their original projections.
    const focus=ms<contactMs&&!scout?trace[0].slice(1,4):pos
    if(!map&&!tour){
      cam.clearDepth=Math.max(0,dot(sub(focus,cam.eye),cam.forward)+.04)
      cam.actorEnd=body.data.length/6
      if(!scout)cam.cutaway=dist(cam.eye,focus)+.7
    }
    for(const [x,y,r,h] of field.rocks??[])body.oval([x,y,height(x,y)],r,r,h,'#867c6f',12,6)
    groups?.flight(plan||tour||scout||map?null:shot,ms)
    render(cam,body,pos)
    c.setTransform(ratio,0,0,ratio,0,0)
    c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round'
    const marker=cam.project(add(target,[0,0,2.04]))
    const tags=[]
    if(map&&!tour&&field.roads){
      for(const line of [...field.roads,...field.water]){
        const points=line.map(([x,y])=>[x,y,height(x,y)+.12])
        path(c,cam,points,'#4a1921',4,[8,5])
        path(c,cam,points,'#ff6660',2.5,[8,5])
      }
    }
    if(tour){
      const tee=cam.project([...field.tee,height(...field.tee)+.2])
      if(tee)tags.push([tee,'Tee','#f6fff7','#0b2623'])
    }else if(plan||map){
      const pts=trace.filter(q=>!putting||q[0]<=(chains?.ms??Infinity)).map(q=>q.slice(1,4))
      const end=putting&&!map?null:cam.project(pts.at(-1))
      const start=cam.project([...before,height(...before)+.04])
      if(!map&&!putting){
        // The flight line starts where the player will release.
        const shadow=pts.map(([x,y])=>[x,y,height(x,y)+.035])
        path(c,cam,shadow,'#1434297d',2,[2,5])
      }
      path(c,cam,pts,'#10352f93',4)
      path(c,cam,pts,col,2.35,[6,4])
      if(end){
        const r=clamp(end[2]*(putting?.315:2.35),6,map?24:30)
        c.beginPath();c.ellipse(end[0],end[1],r,map?r:r*.47,0,0,tau)
        c.fillStyle=col+'65';c.fill();c.strokeStyle='#fff7d3';c.lineWidth=2;c.stroke()
      }
      if(map){
        if(start)ring(c,start[0],start[1],6,'#fff')
        if(end&&marker&&Math.hypot(end[0]-marker[0],end[1]-marker[1])>38)tags.push([end,shot.penalty?'OB +1':feet(shot.travel)+' ft projected',shot.penalty?'#ff957a':col,'#082921'])
      }
    }
    if(!plan&&ms>=contactMs){
      const pts=trace.filter(q=>q[0]>=ms-(map?10000:595)&&q[0]<ms).map(q=>q.slice(1,4))
      pts.push(pos)
      path(c,cam,pts,col+'aa',3)
      const p=cam.project(pos)
      if(p&&(!shot.holed||ms<trace.at(-1)[0])){
        const sz=clamp(p[2]*.147,4,17)
        ring(c,p[0],p[1],sz+2,'#102a2280')
        ring(c,p[0],p[1],sz+1,'#fff9d7')
        if(map){c.fillStyle=col;c.fill()}
      }
    }
    if((!field.passage||before[1]>=field.passage.front)&&!map&&!scout&&(!shot.holed||ms<contactMs))beacon(c,cam,target,marker,w,h)
    if(marker&&(!field.passage||map||scout||before[1]>=field.passage.front)&&(plan||map)&&(!putting||map||scout)&&(!scout||scout.stop==='basket')){
      if(map)ring(c,marker[0],marker[1],5,'#ffcb35')
      tags.unshift([marker,'Basket · '+feet(dist(before,pin))+' ft','#ffcf50','#1f2d1c'])
    }
    const sign=cam.project([-1.83,.33,.965])
    if(plan&&!tour&&!shot.powerLocked){
      const hit=events.find(e=>e.kind==='tree')
      if(hit){
        const xy=cam.project(sample(trace,hit.ms).slice(0,3))
        if(xy){
          const [x,y]=xy
          c.beginPath();c.arc(x,y,9,0,tau);c.fillStyle='#ed4539';c.fill()
          ring(c,x,y,9,'#fff')
          c.beginPath();c.moveTo(x-3,y-3);c.lineTo(x+3,y+3)
          c.moveTo(x-3,y+3);c.lineTo(x+3,y-3);c.stroke()
          tags.unshift([xy,'Tree · '+feet(dist(before,hit.p))+' ft','#a42420','#fff'])
        }
      }
      if(scout&&scout.stop!=='basket'){
        const q=cam.project(pos)
        if(q&&(!hit||Math.abs(hit.ms-ms)>30)){
          ring(c,q[0],q[1],Math.max(7,q[2]*.16),'#19312d')
          ring(c,q[0],q[1],Math.max(8,q[2]*.16+1),'#fffde4')
        }
      }
    }
    if(tags.length){
      const occupied=tags.map(([[x,y]])=>[x,y,10,10])
      for(const el of chrome){
        if(el.hidden)continue
        const a=el.offsetWidth/2,b=el.offsetHeight/2
        occupied.push([el.id==='scoutHint'?w/2:el.offsetLeft+a,el.offsetTop+b,a,b])
      }
      for(const args of tags)tag(c,w,h,...args,occupied)
    }
    if(!map&&sign&&sign[2]>57&&phase<1){
      c.textAlign='center';c.textBaseline='middle';c.font='900 '+Math.round(sign[2]*.22)+'px system-ui';c.fillStyle='#fff5ce'
      c.fillText(String(field.number),sign[0],sign[1])
    }
  }
  return paint
}
