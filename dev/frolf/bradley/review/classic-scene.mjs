import {add,mul,mesh,rgb,tau,display,cross,norm,sub,up} from '../../../../src/components/frolf/mesh.mjs'
import {camera,sample} from '../../../../src/components/frolf/view.mjs'
import {discMesh} from '../../../../src/components/frolf/player.mjs'
import {woods,drawBasket,basketPoint} from '../../../../src/components/frolf/woods.mjs'
import {bag,seed,unit,clamp} from '../../../../src/lib/frolf/course.mjs'

// The finish and roof shape are illustrative. In particular the gable
// closes only the roof space, leaving a clear line through both ends.
function drawPassage(m,{x,base,front,back,outer,walls,ceiling,eave,ridge}){
  const rng=seed(19982),stone=rgb('#d0b999')
  function block(a,b,start,end,low,high,col){
    for(const [l,r] of [[a,b],[b,a]]){
      const [u,v]=l<r?[start,end]:[end,start]
      m.quad([l,u,low],[r,u,low],[r,u,high],[l,u,high],col)
      m.quad([r,u,low],[r,v,low],[r,v,high],[r,u,high],col)
    }
  }
  for(const [a,b] of walls){
    block(a+.007,b-.007,front+.007,back-.007,base-.5,ceiling,'#776a54')
    for(let i=0;i<14;i++){
      const top=ceiling-i*.27
      for(let y=front-(i%2)*.32;y<back;y+=.64){
        const tint=(.88+rng()*.18)*(i<2?.8:1)
        block(a,b,Math.max(y,front),Math.min(y+.63,back),top-.26,top,mul(stone,tint))
      }
    }
  }
  const l=x-outer,r=x+outer
  block(l,r,front,back,ceiling,eave,'#8a6040')
  m.quad([l,front,ceiling],[l,back,ceiling],[r,back,ceiling],[r,front,ceiling],'#60513f')
  for(const [a,b] of [[front,back],[back,front]]){
    const [u,v]=a===front?[l,r]:[r,l]
    m.triangle([u,a,eave],[v,a,eave],[x,a,ridge],'#c09460')
    for(const t of [u,v]){
      m.tube([t,a,eave],[x,a,ridge],.055,.055,'#493c2f',6)
    }
    m.quad([u,a,eave],[x,a,ridge],[x,b,ridge],[u,b,eave],'#4a6761')
    for(let y=front+.3;y<back;y+=.3)
      m.tube([u,y,eave],[x,y,ridge],.018,.018,'#364b48',4)
  }
}

// The normal grass, survey surface, tee and path rasterization, with a
// separate measured canopy instead of the game's illustrative tree model.
export function classicMesh(field){
  const {vertices,pin}=woods({...field,trees:[]})
  const m=mesh(),forest=[],rng=seed(199802)
  const choose=colors=>rgb(colors[Math.floor(rng()*colors.length)])
  const shade=new Map()
  function shadow(x,y,r,amount){
    for(let j=Math.floor(y-r);j<=y+r;j++){
      if(!shade.has(j))shade.set(j,[])
      shade.get(j).push([x,y,r*r,amount])
    }
  }
  const noisy=()=>.84+rng()*.29
  const offset=()=>vertices.length/6+m.data.length/6
  for(const {collider,center,radius} of field.inventory){
    const [x,y,r,h]=collider,z=field.height(x,y),start=offset()
    const [u,v]=center.map(n=>n/3),w=radius/3
    const bark=choose(['#765842','#705240','#654938','#68513d'])
    const leaf=choose(['#588039','#779642','#426838','#4f793a','#779242','#638a45'])
    const close=Math.abs(x)<27&&y>-14&&y<pin[1]+22
    // The flight cylinder and rendered stem have identical x, y, radius
    // and top. Lower forks and leaves do not create extra trunk collisions.
    const sides=close?14:7
    const edge=(a,up)=>[x+r*Math.cos(a),y+r*Math.sin(a),z+up]
    for(let i=0;i<sides;i++){
      const a=tau*i/sides,b=tau*(i+1)/sides
      const strip=mul(bark,.79+rng()*.31)
      m.quad(edge(a,-.26),edge(b,-.26),edge(b,h),edge(a,h),strip)
      if(!close)continue
      for(let k=0;k<9;k++){
        const at=rng()*h*.46,span=.2+rng()*1.4
        m.triangle(edge(a,at),edge(a+.11,at+.08),edge(a,at+span),mul(strip,.52+rng()*.38))
      }
    }
    const crown=offset()
    shadow(x,y,r*3,.46)
    for(let j=0;j<h*.45;j+=.43)shadow(x+j,y+j*.44,r*1.75,.35)
    shadow(u+h*.42,v+h*.19,w*1.22,.34)
    const count=close?12:6
    for(let j=0;j<count;j++){
      const a=j*2.4+u,span=w*(.43+rng()*.26)
      const node=[u+span*Math.cos(a),v+span*Math.sin(a),z+h*(.48+rng()*.35)]
      const base=[x,y,z+h*(.23+.16*rng())]
      const elbow=[x+(node[0]-x)*.59+Math.cos(a),y+(node[1]-y)*.59+Math.sin(a),base[2]+(node[2]-base[2])*.48]
      m.tube(base,elbow,r*.66,r*.36,bark,5)
      m.tube(elbow,node,r*.37,r*.09,bark,5)
      const spread=w*(.44+rng()*.26)
      m.oval(node,spread,spread*.94,Math.min(.16*h,spread*1.25),mul(leaf,.77+.36*rng()),close?8:6,close?5:3,noisy)
      if(close){
        const tip=add(elbow,[span*.68*Math.cos(a+.5),span*.68*Math.sin(a+.5),h*.084])
        m.tube(elbow,tip,r*.28,r*.05,bark,4)
        m.oval(tip,spread*.6,spread*.55,spread*.45,mul(leaf,.72+rng()*.23),6,4,noisy)
      }
    }
    m.oval([u,v,z+h*.88],w*.68,w*.63,h*.12,mul(leaf,1.07),9,5,noisy)
    forest.push({x,y,r,h,start,crown,end:offset()})
  }
  if(field.passage){
    const {x,front,back,outer}=field.passage
    for(let y=front+.5;y<back;y+=1.2)shadow(x+.45,y,outer+.85,.4)
    drawPassage(m,field.passage)
  }
  // All guard lobes have a physical footprint. Keep these visible even
  // in the basket camera so the approach and the available gaps are clear.
  for(const [x,y,r,h] of field.bush.columns){
    const z=field.height(x,y)
    shadow(x+.8,y+.25,r*1.45,.36)
    m.tube([x,y,z-.05],[x,y,z+h*.8],.07,.025,'#65472d',5)
    m.oval([x,y,z+h*.49],r,r,h*.49,'#34572e',9,6,noisy)
    for(let i=0;i<13;i++){
      const angle=tau*i/13,level=.15+.76*rng(),rad=r*.61
      const point=[x+rad*Math.sin(angle),y+rad*Math.cos(angle),z+h*level]
      const col=choose(['#557b31','#80a340','#628d38','#426b33'])
      m.oval(point,.36,.34,.43,mul(col,.73+level*.4),6,4,noisy)
    }
  }
  for(let i=0;i<vertices.length;i+=6){
    let k=1
    const x=vertices[i],y=vertices[i+1]
    for(const [a,b,rr,p] of shade.get(Math.floor(y))||[]){
      const gap=((a-x)**2+(b-y)**2)/rr
      if(gap<1)k*=1-p*Math.min(1,3*(1-gap))*(.72+.28*rng())
    }
    for(let j=i+3;j<=i+5;j++)vertices[j]*=Math.max(.48,k)
  }
  const all=new Float32Array(vertices.length+m.data.length)
  all.set(vertices);all.set(m.data,vertices.length)
  return {vertices:all,forest,pin}
}

// Keep the chase camera on the same side of the wall as the disc. The
// standard offset would fly through the roof and lose the disc at the crest.
function followPassage(cam,passage,shot,pos){
  const {x,front,back,ceiling,outer}=passage
  const t=clamp(Math.min((cam.eye[1]-front+16)/12,(back+10-cam.eye[1])/10),0,1)
  if(!t)return
  const entry=shot.trace.find(row=>row[2]>=front)
  if(!entry||shot.before[1]>=front)return
  const side=entry[1]-x,blend=t*t*(3-2*t)
  if(Math.abs(side)>outer+3)return
  if(Math.abs(side)>outer){
    const offset=Math.sign(side)*Math.max(Math.abs(side),outer+.9)
    cam.eye[0]+=(x+offset-cam.eye[0])*blend
  }else if(entry[3]<ceiling){
    cam.eye[0]+=(x-cam.eye[0])*blend
    cam.eye[2]+=(ceiling-.7-cam.eye[2])*blend
  }else return
  // Keep the existing projection and the WebGL camera in agreement.
  const forward=norm(sub(pos,cam.eye)),right=norm(cross(forward,up))
  cam.forward.splice(0,3,...forward)
  cam.right.splice(0,3,...right)
  cam.topAxis.splice(0,3,...cross(right,forward))
}

export function renderer(canvas,overlay,field){
  const render=display(canvas,classicMesh(field)),target=basketPoint(field)
  const ctx=overlay.getContext('2d')
  return (shot,ms,view,planning,guide)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const scale=Math.min(2,devicePixelRatio||1)
    for(const c of [canvas,overlay]){
      if(c.width!==Math.round(w*scale))c.width=Math.round(w*scale)
      if(c.height!==Math.round(h*scale))c.height=Math.round(h*scale)
    }
    const scout=view==='basket'?{stop:'basket',yaw:-shot.aim-38,zoom:1.18}:null
    const close=view==='passage'&&field.passage
    const cam=close?camera({...shot,before:[close.x,close.front-9],aim:0,loft:0,putting:false},0,w,h,false,null,field)
      :camera(shot,ms,w,h,false,scout,field)
    if(close){
      cam.eye[1]+=4.15;cam.eye[2]+=.95
    }else if(!scout){
      // Move from a standing viewpoint into the game's chase camera.
      const shift=(shot.putting?3.15:4.15)*clamp(1-(ms-shot.contactMs)/600,0,1)
      const [x,y]=unit(shot.aim)
      cam.eye[0]+=x*shift;cam.eye[1]+=y*shift
    }
    const body=mesh(),chains=shot.events.find(e=>e.kind==='chains')
    drawBasket(body,chains?ms-chains.ms:-1,target)
    const color=bag.find(d=>d.id===shot.disc).color
    const [x,y,z,bank]=sample(shot.trace,ms),pos=[x,y,z]
    if(field.passage&&view==='play'&&ms>shot.contactMs)followPassage(cam,field.passage,shot,pos)
    if(!planning&&ms>=shot.contactMs)discMesh(body,pos,bank,shot.aim,color,ms)
    render(cam,body,pos)
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h)
    if(planning&&guide||!planning){
      const trace=planning?shot.trace:shot.trace.filter(row=>row[0]<=ms&&row[0]>ms-600)
      ctx.beginPath()
      for(const [,x,y,z] of trace){
        const pt=cam.project([x,y,z])
        if(pt)ctx.lineTo(pt[0],pt[1])
      }
      ctx.setLineDash(planning?[8,6]:[])
      ctx.strokeStyle='#102b2b9c';ctx.lineWidth=4;ctx.stroke()
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])
    }
    if(!planning||!guide||scout||close)return
    // The pin is below the skyline here. Its tag would cover the opening.
    if(field.passage&&shot.before[1]<field.passage.front)return
    const p=cam.project(add(target,[0,0,1.8]))
    if(!p||p[0]<0||p[0]>w)return
    const xx=clamp(p[0],48,w-48),yy=clamp(p[1]-58,20,h-22)
    ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(xx,yy)
    ctx.strokeStyle='#ffdf68';ctx.lineWidth=2;ctx.stroke()
    ctx.fillStyle='#153e36';ctx.beginPath();ctx.roundRect(xx-39,yy-13,78,26,13);ctx.fill()
    ctx.fillStyle='#ffe083';ctx.textAlign='center';ctx.font='bold 13px system-ui'
    ctx.fillText(Math.round(3*Math.hypot(shot.before[0],field.pin[1]-shot.before[1]))+' ft',xx,yy+5)
  }
}
