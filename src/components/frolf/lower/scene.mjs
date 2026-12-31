import {classicMesh as sharedMesh} from '../historic.mjs'
import {mesh,mul,rgb,tau,cross,norm,sub,up} from '../mesh.mjs'
import {seed} from '../../../lib/frolf/course.mjs'
import {paintSurfaceMesh} from './surface-mesh.mjs'
import {isParkingOB} from '../../../lib/frolf/lower/surfaces.mjs'
import {barkColor,profiles,speciesStyles} from '../../../lib/frolf/lower/forest.mjs'
import {followPassage as sharedPassage} from '../historic.mjs'
import {pergolaMesh} from './pergola-mesh.mjs'

// Lower the chase eye as it approaches the eaves on a low throw.
// The projection closure and WebGL uniforms share these same vectors.
export function followPassage(cam,passage,shot,pos,field){
  if(!passage.pergolas)return sharedPassage(cam,passage,shot,pos,field)
  for(const s of passage.pergolas){
    const [x,y]=s.local(...cam.eye),[sx,sy,sz]=s.scale
    const gap=Math.max(Math.abs(x)-3.57*sx,Math.abs(y)-4.57*sy)
    const ceiling=s.base+2.64*sz
    if(gap>=4||pos[2]>=ceiling)continue
    const low=Math.max(field.height(...cam.eye)+.35,ceiling-.48)
    const blend=Math.min(1,1-gap/4)
    if(cam.eye[2]<=low)continue
    cam.eye[2]+=(low-cam.eye[2])*blend*blend*(3-2*blend)
    cam.forward.splice(0,3,...norm(sub(pos,cam.eye)))
    cam.right.splice(0,3,...norm(cross(cam.forward,up)))
    cam.topAxis.splice(0,3,...cross(cam.right,cam.forward))
  }
}

// Build the relief inward, keeping the outer diameter and collision
// cylinder fixed. A separate noise stream leaves the crown unchanged.
function trunkMesh(m,t,ground,top,close){
  const [x,y,r]=t.collider,pine=t.treeType==='evergreen'
  const tone=rgb(barkColor(t.barkDensity,pine))
  const vase=t.form==='vase'
  if(!vase&&(t.barkDensity==null||!close)){
    m.tube([x,y,ground-.2],[x,y,top],r,r*.73,tone,close?10:6)
    return
  }
  const k=(t.barkDensity??50)/100,rand=seed(Math.round(173*x+371*y)+107)
  const sides=14+2*Math.round(12*k),rows=Math.min(16,Math.max(4,Math.ceil(top-ground)))
  let last
  for(let j=0;j<=rows;j++){
    const frac=j/rows,z=ground-.2+(top-ground+.2)*frac
    const ring=[]
    for(let i=0;i<sides;i++){
      const a=tau*(i+(rand()-.5)*.43*k)/sides
      const flare=vase?Math.max(0,1-(z-ground)/Math.min(1.6,r*1.4))**2:0
      const span=vase?1-frac*.13+flare*(.36+.16*Math.sin(7*a)) : 1-frac*.27
      const width=r*span*(1-(i%2?k*(.06+rand()*.12):0))
      ring.push([x+width*Math.cos(a),y+width*Math.sin(a),z])
    }
    for(let i=0;last&&i<sides;i++){
      const next=(i+1)%sides
      const a=last[i],b=last[next],c=ring[next],d=ring[i]
      const light=1+k*((i%2?-.48:.30)+(rand()-.5)*.39)
      m.quad(a,b,c,d,mul(tone,light))
      if(k<.5&&rand()<.36*(1-2*k)){
        // Short horizontal lenticels on light bark.
        const s=rand()*.85+.05
        const strip=(u,v,t)=>u.map((q,l)=>q+(v[l]-q)*t+(l===2?0:(q-(l?y:x))*.012))
        m.triangle(strip(a,d,s),strip(b,c,s+.015),strip(a,d,s+.046),mul(tone,.46))
      }
    }
    if(last&&j===rows){
      for(let i=0;i<sides;i++)m.triangle([x,y,z],ring[i],ring[(i+1)%sides],tone)
    }
    last=ring
  }
}

// Follow the same tapered rings used for solid contacts. The short, broken
// dark seams sit on the facets so they stay visible on the leaning stems.
function birchMesh(m,t,point,close){
  const sides=close?16:8,rand=seed(4277)
  const bark=rgb(barkColor(t.barkDensity,false,true))
  for(const {a,b,start,end} of t.branches.trunks){
    const rise=b[2]-a[2]
    const ring=(i,f,extra=0)=>{
      const theta=tau*i/sides,r=start+f*(end-start)+extra
      return point([a[0]+f*(b[0]-a[0])+r*Math.cos(theta),
        a[1]+f*(b[1]-a[1])+r*Math.sin(theta),a[2]+f*rise])
    }
    const foot=a[2]===0?-.32/rise:0
    for(let i=0;i<sides;i++){
      m.quad(ring(i,foot),ring(i+1,foot),ring(i+1,1),ring(i,1),mul(bark,1.09+.09*rand()))
      m.triangle(point(b),ring(i,1),ring(i+1,1),bark)
    }
    if(!close)continue
    for(let z=rand()*.45;z<rise;z+=.19+rand()*.48){
      const f=z/rise,i=Math.floor(rand()*sides)
      const scar=rand()<.4
      const size=Math.min(.24,(start+f*(end-start))*(scar?.62:.19),rise-z)/rise
      const color=scar?'#2e2822':rand()<.5?'#62564e':'#968f80'
      const mark=(j,k)=>ring(i+j,f+k*size,.006)
      // Taper both ends of each scar, with a raised dark knot in the middle.
      const edges=scar?[[0,0],[.28,.56],[.36,1],[.32,.76],[0,0]]:[[0,0],[.08,1],[.3,.85],[.2,.2]]
      for(let j=1;j<edges.length;j++){
        const [lo,hi]=edges[j-1],[p,q]=edges[j]
        m.quad(mark(j-1,lo),mark(j,p),mark(j,q),mark(j-1,hi),color)
      }
    }
  }
}

function authoredTree(m,offset,t,field){
  const [x,y,r,h]=t.collider,ground=field.height(x,y)
  const base=ground+t.crownBase/3,span=h-t.crownBase/3
  const [cx,cy]=t.center.map(v=>v/3),w=t.radius/3
  const pine=t.treeType==='evergreen'
  const rng=seed(Math.round(31*x+103*y+71*h))
  const leaf=rgb(speciesStyles[t.treeSpecies]?.leaf||(pine?['#2c6653','#36745f','#225943'][Math.floor(3*rng())]:
    ['#609538','#639341','#789e47','#508634'][Math.floor(4*rng())]))
  const close=Math.abs(x)<23&&y>-9&&y<field.pin[1]+15
  const sides=close?14:8
  const index=()=>offset+m.data.length/6
  const start=index()
  const point=([u,v,z])=>[x+u/3,y+v/3,ground+z/3]
  const birch=!!t.branches?.trunks
  if(birch)birchMesh(m,t,point,close)
  else trunkMesh(m,t,ground,t.branches?ground+t.branches.fork/3:base+span*.76,close)
  const crown=index()
  if(t.branches){
    const vase=t.form==='vase'
    const bark=rgb(barkColor(t.barkDensity,pine,birch))
    for(const {a,b,start,end} of t.branches.wood){
      const p=point(a),q=point(b)
      const sides=vase?(start>.65?10:start>.16?6:4):close?4:3
      const color=mul(bark,.9+.24*rng())
      m.tube(p,q,start/3,end/3,color,sides)
      if(vase&&start>.24)m.oval(p,start/3,start/3,start/3,color,sides,4)
    }
    const noise=()=>.79+.25*rng()
    for(const {at,span,dz,tone} of t.branches.leaves){
      m.oval(point(at),span/3,span/3,dz/3,mul(leaf,tone),vase||birch&&close?7:close?6:4,vase||birch&&close?4:3,noise)
    }
    return {x,y,r,h:t.branches.height/3,start,crown,end:index()}
  }
  if(close&&span>.5){
    for(let i=0;i<6;i++){
      const a=i*2.4,level=base+span*(.21+.08*i)
      m.tube([x,y,Math.max(base,level-.19*span)],[cx+w*.61*Math.cos(a),cy+w*.61*Math.sin(a),level],
        r*.52,r*.12,'#644733',4)
    }
  }
  // Fork out from the trunk below the crown. Keep the lowest leaf at
  // the chosen clearance and build overlapping clusters along each fork.
  const bark=barkColor(t.barkDensity,pine)
  const leaves=seed(79),noise=()=>.78+.22*leaves()
  for(const {stem,elbow,tip,radius,depth,level,forks} of t.limbs){
    m.tube(stem,elbow,r*.47,r*.26,bark,5)
    m.tube(elbow,tip,r*.26,r*.08,bark,5)
    const color=mul(leaf,.87+.24*level)
    m.oval(tip,radius,radius,depth,color,close?8:5,4)
    for(const [i,fork] of forks.entries()){
      m.tube(elbow,fork,r*.17,r*.05,bark,4)
      m.oval(fork,radius*.96,radius*.96,depth*1.16,mul(color,i?1.14:.94),7,4,noise)
    }
  }
  let previous
  const phase=rng()*tau
  for(const [frac,rad] of profiles[t.form]){
    const ring=Array.from({length:sides},(_,i)=>{
      const a=phase+i*tau/sides
      const radius=w*rad*(i%2===0?1:.77+rng()*.2)
      const dz=frac===0||frac===1?0:(rng()-.5)*.075
      return [cx+Math.cos(a)*radius,cy+Math.sin(a)*radius,base+span*(frac+dz)]
    })
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides,color=mul(leaf,(.73+frac*.41)*(.82+rng()*.34))
      if(!previous)m.triangle([cx,cy,base],ring[j],ring[i],color)
      else if(!rad)m.triangle(previous[i],previous[j],ring[i],color)
      else m.quad(previous[i],previous[j],ring[j],ring[i],color)
    }
    previous=ring
  }
  return {x,y,r,h,start,crown,end:index()}
}

// Render whole shrubs instead of drawing hundreds of overlapping leaf meshes
// per shrub. The simulator still uses the same short collision columns.
function authoredBush(m,field,[x,y,r,h]){
  const z=field.height(x,y),rng=seed(Math.round(31*x+103*y))
  const noise=()=>.86+.14*rng()
  m.oval([x,y,z+.48*h],r,r,.52*h,'#49772f',10,6,noise)
  const close=Math.abs(x)<24&&y>-12&&y<field.pin[1]+15
  const count=close?9:4
  for(let i=0;i<count;i++){
    const a=i*tau/count,level=.29+.29*rng(),radius=r*(.43+.13*rng())
    const point=[x+r*.53*Math.sin(a),y+r*.53*Math.cos(a),z+h*level]
    m.oval(point,radius,radius,h*.39,i%2?'#7c9e40':'#608831',close?7:5,close?4:3,noise)
  }
}

// Darken the existing ground beneath the new foliage in local yard units.
function shadeGround(vertices,field){
  for(const s of field.pergolas??[]){
    const [sx,sy,sz]=s.scale,[cx,cy]=s.point([0,0,0])
    const radius=Math.hypot(3.6*sx,4.6*sy)+2*sz+1
    for(let i=0;i<vertices.length;i+=6){
      const x=vertices[i],y=vertices[i+1]
      if(Math.abs(x-cx)>radius||Math.abs(y-cy)>radius)continue
      const [u,v]=s.local(x-1.48*sz,y-.73*sz)
      const inset=Math.min(3.57*sx-Math.abs(u),4.57*sy-Math.abs(v))
      const k=1-.39*Math.max(0,Math.min(1,inset+.5))
      for(let j=i+3;j<i+6;j++)vertices[j]*=k
    }
  }
  const rows=new Map()
  const shadow=(x,y,w,h)=>{
    const a=x+h*.23,b=y+h*.1
    for(let i=Math.floor(b-w);i<=b+w;i++){
      if(!rows.has(i))rows.set(i,[])
      rows.get(i).push([a,b,w*w])
    }
  }
  for(const t of field.inventory)if(t.treeType){
    if(t.branches){
      const [x,y,r,h]=t.collider
      shadow(x,y,r*1.5,h)
      for(const {at,span} of t.branches.leaves)shadow(x+at[0]/3,y+at[1]/3,span/3,at[2]/3)
    }else shadow(t.center[0]/3,t.center[1]/3,t.radius/3,t.collider[3])
  }
  for(const bush of field.bush.shrubs)shadow(...bush)
  if(!rows.size)return
  for(let i=0;i<vertices.length;i+=6){
    const x=vertices[i],y=vertices[i+1],local=rows.get(Math.floor(y))
    if(!local)continue
    let light=1
    for(const [a,b,rr] of local){
      const d=((x-a)**2+(y-b)**2)/rr
      if(d<1)light=Math.min(light,1-.36*Math.min(1,3*(1-d)))
    }
    for(let j=i+3;j<i+6;j++)vertices[j]*=light
  }
}

// Reuse the historical ground and tree renderer before adding the 855 detail.
export function classicMesh(field){
  // The historic mesh treats passage as the original walled structure.
  // Keep our chase camera hook out of that renderer.
  const terrain=field.survey?{...field,...field.survey,passage:undefined}:field
  const base=sharedMesh({...terrain,inventory:field.inventory.filter(t=>!t.treeType),bush:{columns:field.bush.guard}})
  const extra=mesh()
  shadeGround(base.vertices,field)
  paintSurfaceMesh(base.vertices,extra,terrain)
  for(const s of field.pergolas??[]){
    const [x,y]=s.point([0,0,0])
    pergolaMesh(extra,s,Math.abs(x)<30&&y>-15&&y<field.pin[1]+20)
  }
  for(const bush of field.bush.shrubs)authoredBush(extra,field,bush)
  const height=field.height
  for(const tree of field.inventory){
    if(tree.treeType)base.forest.push(authoredTree(extra,base.vertices.length/6,tree,field))
  }
  for(const f of field.shapes){
    const boundary=f.kind==='ob'||isParkingOB(f)
    if(f.passage||!f.manual||!boundary&&!['building','shelter','landmark'].includes(f.kind))continue
    const pts=f.points
    if(!pts.some(([x,y])=>Math.abs(x)<75&&y>=-44&&y<=field.pin[1]+60))continue
    const [x,y]=pts[0]
    if(f.kind==='landmark'){
      extra.tube([x,y,height(x,y)],[x,y,height(x,y)+2],.1,.1,'#e68739')
      continue
    }
    const top=Math.max(...pts.map(q=>height(...q)))+(f.height??12)/3
    const mid=[pts.reduce((v,q)=>v+q[0],0)/pts.length,pts.reduce((v,q)=>v+q[1],0)/pts.length,top]
    for(const [i,a] of pts.entries()){
      const b=pts[(i+1)%pts.length],A=[...a,top],B=[...b,top]
      const low=[...a,height(...a)],next=[...b,height(...b)]
      if(f.kind==='building'||f.kind==='shelter'){
        if(f.kind==='building')extra.quad(low,next,B,A,'#c4b490')
        else extra.tube(low,A,.14,.14,'#ae936c')
        extra.triangle(A,B,mid,'#855e41')
      }else if(boundary)extra.tube(low,[...a,low[2]+1.1],.07,.07,'#fff4df')
    }
  }
  const vertices=new Float32Array(base.vertices.length+extra.data.length)
  vertices.set(base.vertices);vertices.set(extra.data,base.vertices.length)
  return {...base,vertices}
}
