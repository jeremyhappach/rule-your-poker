import {isParkingOB,lookup,openGround,withTreeBeds} from './surfaces.mjs'
import {branchGeometry,crownRadius,individualTrunkMax,knockdownChance,limbGeometry,openCrown,profiles,treeStyle} from './forest.mjs'
import {axes,elevationAt,ft,hole,line,terrainFor,visibleTo} from './model.mjs'
import {dist,inside,bearing} from '../../hillCountry/rules.mjs'
import {lowerLayout} from '../rounds.mjs'
import {seed} from '../course.mjs'
import {pergola} from './pergola.mjs'

const contains=(regions,p)=>regions.some(path=>inside(path,p))
function playable(project,n){
  const path=line(project,n)
  if(!path.length||dist(path[0],path.at(-1))<3)throw Error('Place a tee and a target at least 3 ft apart.')
  return [path[0],path.at(-1)]
}
export function structureFaces(shapes,height){
  const solids=shapes.filter(f=>f.manual&&['building','shelter'].includes(f.kind)).map(f=>{
    const roof=Math.max(...f.points.map(p=>height(...p)))+(f.height??12)/3
    const edges=f.points.map(([x,y],i)=>{
      const [a,b]=f.points[(i+1)%f.points.length]
      const d=Math.hypot(a-x,b-y)
      return {x,y,d,u:(a-x)/d,v:(b-y)/d}
    }).filter(e=>e.d>1e-5)
    return {...f,roof,edges}
  })
  return (x,y,z,dx,dy,dz,r)=>{
    let first
    function accept(t,kind,normal){
      if(t>=0&&t<=1&&(!first||first.fraction>t))first={kind,fraction:t,normal}
    }
    for(const {kind,points,roof,edges} of solids){
      if(z+dz>roof+r&&z>roof+r)continue
      if(dz<0||kind==='shelter'&&dz>0){
        const sign=dz<0?1:-1,t=(roof+sign*r-z)/dz
        if(t>=0&&t<=1&&inside(points,[x+dx*t,y+dy*t]))accept(t,'roof',[0,0,sign])
      }
      if(kind==='shelter')continue
      for(const e of edges){
        const gap=(x-e.x)*e.v-(y-e.y)*e.u
        const step=dx*e.v-dy*e.u
        if(gap*step>=0||Math.abs(gap)>Math.abs(step)+r)continue
        const normal=Math.sign(gap),t=Math.max(0,(normal*r-gap)/step)
        const along=(x+dx*t-e.x)*e.u+(y+dy*t-e.y)*e.v
        if(along>=-r&&along<=e.d+r&&z+dz*t<=roof+r)
          accept(t,'wall',[normal*e.v,-normal*e.u,0])
      }
    }
    return first
  }
}

// Each sloping trunk is a stack of horizontal circles, just like its mesh.
// Over a flight step both center and radius vary linearly with disc height.
// Solve the first inward crossing so even a thin stem stops a fast throw.
function birchSweep(inventory,height){
  const sections=[]
  for(const {collider:[x,y],branches} of inventory){
    if(!branches?.trunks)continue
    const ground=height(x,y)
    for(const {a,b,start,end} of branches.trunks){
      const rise=b[2]-a[2]
      sections.push({cx:x+a[0]/3,cy:y+a[1]/3,low:ground+a[2]/3,high:ground+b[2]/3,
        radius:start/3,sx:(b[0]-a[0])/rise,sy:(b[1]-a[1])/rise,sr:(end-start)/rise})
    }
  }
  if(!sections.length)return
  function sweep(x,y,z,dx,dy,dz,r){
    let first
    for(const {cx,cy,low,high,radius,sx,sy,sr} of sections){
      if(Math.max(z,z+dz)<low||Math.min(z,z+dz)>high)continue
      const from=dz?Math.max(0,((dz>0?low:high)-z)/dz):0
      const to=dz?Math.min(1,((dz>0?high:low)-z)/dz):1
      const u=dx-sx*dz,v=dy-sy*dz,dr=sr*dz
      const i=x-cx-sx*(z-low)+u*from,j=y-cy-sy*(z-low)+v*from
      const reach=radius+r+sr*(z-low)+dr*from
      const a=u*u+v*v-dr*dr,b=i*u+j*v-reach*dr,c=i*i+j*j-reach*reach
      const d=b*b-a*c
      if(d<=0||c<=0&&b>=0)continue
      const t=c<=0?0:c/(Math.sqrt(d)-b),fraction=from+t
      if(t<0||fraction>to||first&&fraction>=first.fraction)continue
      const nx=i+u*t,ny=j+v*t,nz=-sx*nx-sy*ny-sr*(reach+dr*t)
      const length=Math.hypot(nx,ny,nz)
      if(length>0)first={kind:'tree',fraction,normal:[nx/length,ny/length,nz/length]}
    }
    return first
  }
  sweep.blocked=(x,y,z,r)=>sections.some(({cx,cy,low,high,radius,sx,sy,sr})=>{
    if(z+r<low||z-r>high)return false
    const at=Math.max(0,Math.min(high,z)-low)
    return Math.hypot(x-cx-sx*at,y-cy-sy*at)<radius+sr*at+r
  })
  return sweep
}

// Unedited survey trees have a measured crown center and width but no
// individual forks in the course data. Approximate their leaf envelope.
const surveyCrown=[[0,.24],[.28,.89],[.58,1],[.86,.69],[1,0]]
function touchesStick(x,y,z,r,a,b,start,end){
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
  const i=x-a[0],j=y-a[1],k=z-a[2]
  const t=Math.max(0,Math.min(1,(u*i+v*j+w*k)/(u*u+v*v+w*w||1)))
  return (i-u*t)**2+(j-v*t)**2+(k-w*t)**2<=(r+start+(end-start)*t)**2
}
function touchesLimb(branch,x,y,z,r,wood){
  const {stem,elbow,tip,radius,depth,forks}=branch
  const leaves=(p,w,h)=>((x-p[0])**2+(y-p[1])**2)/(w+r)**2+((z-p[2])/h)**2<=1
  function stick(a,b,start,end){
    return touchesStick(x,y,z,r,a,b,wood*start,wood*end)
  }
  if(leaves(tip,radius,depth)||stick(stem,elbow,.47,.26)||stick(elbow,tip,.26,.08))return true
  for(const fork of forks){
    if(leaves(fork,radius*.96,depth*1.16)||stick(elbow,fork,.17,.05))return true
  }
  return false
}

// An open crown has gaps even in summer. Test wood and individual clumps
// instead of a solid canopy or an invisible stem above the fork.
function branchContact(branches,x,y,z,r){
  for(const {a,b,start,end} of branches.wood){
    if(z<Math.min(a[2],b[2])-start-r||z>Math.max(a[2],b[2])+start+r)continue
    if(touchesStick(x,y,z,r,a,b,start,end))return z<branches.fork?'limb':'crown'
  }
  for(const {at,span,dz} of branches.leaves){
    if(((x-at[0])**2+(y-at[1])**2)/(span+r)**2+((z-at[2])/dz)**2<=1)return z<branches.fork?'limb':'crown'
  }
}

// Only actual trees participate. Woodland density changes planting sites,
// never the odds of hitting an invisible obstacle between those sites.
function foliageTest(field){
  const entries=[],rows=new Map()
  for(const t of field.inventory){
    const [x,y,r,h]=t.collider,ground=field.height(x,y)
    const [u,v]=t.center.map(q=>q/3),w=t.radius/3
    const base=ground+(t.treeType?t.crownBase/3:h*.34)
    const profile=profiles[t.form]??surveyCrown
    const spread=t.branches||t.limbs.length?w+r:0
    const left=Math.min(x-spread,u-w),right=Math.max(x+spread,u+w)
    const low=Math.min(y-spread,v-w),high=Math.max(y+spread,v+w)
    function part(x,y,z,disc){
      if(x<left-disc||x>right+disc||y<low-disc||y>high+disc)return
      if(t.branches)return branchContact(t.branches,3*(x-t.collider[0]),3*(y-t.collider[1]),3*(z-ground),3*disc)
      for(const branch of t.limbs)if(touchesLimb(branch,x,y,z,disc,r))return 'limb'
      if(z<base||z>ground+h)return
      const level=(z-base)/(ground+h-base)
      if((x-u)**2+(y-v)**2<=(w*crownRadius(profile,level)+disc)**2)return 'crown'
    }
    entries.push({t,part,low,high})
  }
  // Cache only the eight-yard strips actually crossed by a throw.
  function nearby(y,r){
    const row=Math.floor(y/8)
    if(!rows.has(row))rows.set(row,entries.filter(e=>e.low-r<=(row+1)*8&&e.high+r>=row*8))
    return rows.get(row)
  }
  // One deterministic draw per encountered tree. The same physical throw
  // must resolve identically in the preview, server simulation and replay.
  return shot=>{
    let key=field.number
    for(const c of JSON.stringify(shot))key=Math.imul(key,31)+c.charCodeAt(0)
    const roll=seed(key>>>0)
    const tested=new Set(),leaving=new Set()
    let initial=true
    return (x,y,z,dx,dy,dz,r)=>{
      // Trace in travel order at sub-disc spacing, including throws
      // crossing a thin branch between the 10 ms physics samples.
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/r))
      for(let i=0;i<=steps;i++){
        const fraction=i/steps,b=y+dy*fraction
        for(const entry of nearby(b,r)){
          const t=entry.t
          if(tested.has(t.id))continue
          const part=entry.part(x+dx*fraction,b,z+dz*fraction,r)
          // A legal lie can be under a low canopy. Allow departure only
          // through the foliage already touching the release. Solid stems
          // still collide, as does re-entry after clearing these leaves.
          if(!part){leaving.delete(t.id);continue}
          if(initial&&i===0)leaving.add(t.id)
          if(leaving.has(t.id))continue
          tested.add(t.id)
          if(roll()<knockdownChance(t,part)/100)return {part,treeId:t.id,fraction}
        }
        initial=false
      }
    }
  }
}

export function lowerField({project,number:n,revision}){
  const [start,end]=playable(project,n)
  const {local,world,angle}=axes(start,end),feet=dist(start,end),length=feet/3
  const pin=[0,length],tee=[0,0]
  const z=elevationAt(project,n,terrainFor(project)),datum=z(start)
  const height=(x,y)=>(z(world([x,y]))-datum)/3
  const slope=([x,y])=>[(height(x+.1,y)-height(x-.1,y))*500,(height(x,y+.1)-height(x,y-.1))*500]
  const features=withTreeBeds(visibleTo(project,n))
  const shapes=features.map(f=>({...f,points:f.points.map(local)}))
  const regions=(...types)=>shapes.filter(f=>types.includes(f.kind)).map(f=>f.points)
  const near=([x,y])=>Math.abs(x)<81&&y>=-50&&y<=length+65
  const inventory=[],columns=[],shrubs=[],guard=[],lines=[],water=regions('pond'),ob=regions('ob')
  ob.push(...shapes.filter(isParkingOB).map(f=>f.points))
  const roughAreas=regions('woods','rough'),clear=regions('grass','clearing','fairway','corridor')
  const roads=[]
  const lineKinds={road:'service',bridge:'service',path:'footway',creek:'stream'}
  for(const f of shapes){
    const [x,y]=f.points[0]
    if(lineKinds[f.kind]){
      if(f.hazardEdge)roads.push(f.points)
      else lines.push([lineKinds[f.kind],f.points])
    }
    if(!near([x,y]))continue
    if(f.kind==='tree'){
      const center=ft([x,y])
      if(f.crown){
        const a=local(start.map((v,i)=>v+f.crown[i]))
        center[0]+=3*a[0];center[1]+=3*a[1]
      }
      const t=f.treeType||f.barkDensity!=null||f.limbDensity!=null||openCrown(f)?treeStyle(f):f
      const branches=openCrown(t)?branchGeometry(t,angle):null
      const tree={id:f.id,center,radius:t.width/2,treeType:t.treeType,form:t.form,crownBase:t.crownBase,barkDensity:f.barkDensity,
        treeSpecies:t.treeSpecies,limbDensity:t.limbDensity,limbHeight:t.limbHeight,
        collider:[x,y,Math.min(individualTrunkMax,t.trunk)/6,(t.form==='vase'?branches.fork:t.height)/3]}
      if(branches)tree.branches=branches
      tree.limbs=branches?[]:limbGeometry(tree,height,length)
      inventory.push(tree)
    }
    if(f.kind==='bush'){
      const r=f.width/6,parts=Math.ceil(r/.75),step=r/parts
      const historic=f.id==='guard'&&!f.manual
      if(!historic)shrubs.push([x,y,r,f.height/3])
      for(let i=1-parts;i<parts;i++)for(let j=1-parts;j<parts;j++){
        if(Math.hypot(i,j)>parts-.4)continue
        const column=[x+i*step,y+j*step,step,f.height/3]
        columns.push(column)
        if(historic)guard.push(column)
      }
    }
  }
  const cover=lookup(shapes)
  const rough=(x,y)=>{
    const top=cover?.(x,y)
    if(top)return !openGround(top)
    if(contains(clear,[x,y]))return false
    return contains(roughAreas,[x,y])
  }
  // Historic reference streams and roads do not by themselves establish OB.
  const hazard=p=>contains(ob,p)?'out':contains(water,p)?'creek':null
  const bounds=regions('bounds')[0]??[[-58,-30],[58,-30],[58,length+40],[-58,length+40]]
  if(!inside(bounds,tee)||!inside(bounds,pin)||hazard(tee)||hazard(pin))throw Error('A tee or target is outside play or in a marked hazard.')
  const field={number:n,par:hole(project,n).par,pin,tee,feet,height,slope,rough,lines,roads,water,
    hazard,bounds,inventory,bush:{columns,shrubs,guard},
    trees:[...inventory.filter(t=>!t.branches?.trunks).map(t=>t.collider),...columns],
    course:lowerLayout(revision).key,revision,teeAim:bearing(tee,local(line(project,n)[1])),
    rocks:shapes.filter(f=>f.kind==='rock').map(f=>[...f.points[0],f.width/6,f.height/3]),
    shapes,local,world,cover,features,azimuth:Math.atan2(end[0]-start[0],end[1]-start[1])}
  if(inventory.length)field.foliage=foliageTest(field)
  function addSweep(sweep){
    if(!sweep)return
    const previous=field.sweep
    field.sweep=(...args)=>{
      const a=previous?.(...args),b=sweep(...args)
      return !b||a&&a.fraction<b.fraction?a:b
    }
  }
  if(shapes.some(f=>f.manual&&['building','shelter'].includes(f.kind)))addSweep(structureFaces(shapes,height))
  const birch=birchSweep(inventory,height)
  addSweep(birch)
  const buildings=shapes.filter(f=>f.manual&&['building','shelter'].includes(f.kind))
  field.blocked=(x,y,z,r)=>birch?.blocked(x,y,z,r)||buildings.some(f=>{
    if(f.kind==='shelter')return f.points.some(([u,v])=>Math.hypot(x-u,y-v)<.14+r)
    return inside(f.points,[x,y])||f.points.some(([u,v],i)=>{
      const [a,b]=f.points[(i+1)%f.points.length],dx=a-u,dy=b-v
      const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)))
      return Math.hypot(x-u-t*dx,y-v-t*dy)<r
    })
  })
  const shelters=shapes.filter(f=>f.kind==='pergola').map(f=>pergola(f,height,angle))
  if(shelters.length){
    for(const structure of shelters)addSweep(structure.sweep)
    const pad=(x,y)=>{
      let top
      for(const s of shelters)if(s.contains(x,y)&&(!top||s.floor>top.floor))top=s
      return top
    }
    field.pergolas=shelters
    // Opt into the viewer's chase-camera callback. There is no historic
    // approach cutoff for the basket marker on a manually placed asset.
    field.passage={pergolas:shelters,front:-Infinity}
    // Leave the terrain mesh untouched. A vertical lip must not turn into
    // a ramp across the ground grid or cause a spurious downhill impulse.
    field.survey={height,rough,cover,slope}
    field.height=(x,y)=>pad(x,y)?.floor??height(x,y)
    field.slope=p=>pad(...p)?[0,0]:slope(p)
    field.rough=(x,y)=>!pad(x,y)&&rough(x,y)
    const concrete={kind:'road'}
    field.cover=(x,y)=>pad(x,y)?concrete:cover?.(x,y)
  }
  return field
}
