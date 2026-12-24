import {add,mul,mesh,rgb,tau,display} from '../../../../src/components/frolf/mesh.mjs'
import {camera,sample} from '../../../../src/components/frolf/view.mjs'
import {discMesh} from '../../../../src/components/frolf/player.mjs'
import {woods,drawBasket,basketPoint} from '../../../../src/components/frolf/woods.mjs'
import {bag,seed,unit,clamp} from '../../../../src/lib/frolf/course.mjs'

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
    const cam=camera(shot,ms,w,h,false,scout,field)
    if(!scout){
      // Move from a standing viewpoint into the game's chase camera.
      const shift=(shot.putting?3.15:4.15)*clamp(1-(ms-shot.contactMs)/600,0,1)
      const [x,y]=unit(shot.aim)
      cam.eye[0]+=x*shift;cam.eye[1]+=y*shift
    }
    const body=mesh(),chains=shot.events.find(e=>e.kind==='chains')
    drawBasket(body,chains?ms-chains.ms:-1,target)
    const color=bag.find(d=>d.id===shot.disc).color
    const [x,y,z,bank]=sample(shot.trace,ms),pos=[x,y,z]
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
    if(!planning||!guide||scout)return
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
