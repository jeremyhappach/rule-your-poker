import {inside,dist} from '../../hillCountry/rules.mjs'
import {seed} from '../course.mjs'
import {edgeDistance,interior} from './grading.mjs'

export const covers=['patchy','mulch','roots']
// Parking belongs to Access in the toolbox and shares the ground paint stack.
export const isCover=f=>f?.kind==='parking'||covers.includes(f?.kind)
export const isParkingOB=f=>f.kind==='parking'&&f.outOfBounds
export const openGround=f=>f.kind==='patchy'||f.kind==='parking'
export function patchDepth(points,tree){
  if(tree){
    const [x,y]=tree.points[0],radius=tree.rootRadius
    const start=Math.min(radius*.9,(tree.trunk??0)/2)
    return (u,v)=>Math.max(0,(radius-Math.hypot(u-x,v-y))/(radius-start))
  }
  const radius=edgeDistance(points,interior(points))
  return (x,y)=>radius?edgeDistance(points,[x,y])/radius:1
}
export function fadeWeight(depth,percent){
  const t=percent?Math.min(1,depth*100/percent):1
  return t*t*(3-2*t)
}
export function patchFade(f){
  if((f.kind!=='patchy'&&!f.rootTree)||!f.edgeFade)return null
  const depth=patchDepth(f.points,f.rootTree)
  return (x,y)=>fadeWeight(depth(x,y),f.edgeFade)
}
export function extent(points){
  let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity
  for(const [a,b] of points){
    x=Math.min(x,a);y=Math.min(y,b);u=Math.max(u,a);v=Math.max(v,b)
  }
  return [x,y,u,v]
}

// Lay out the same rows in survey feet for the map and both playtests.
// The first edge sets the direction. Face opposing stalls into a drive
// aisle, with a single row on shallow lots. Clip paint to the actual lot.
const lotLines=new WeakMap()
export function parkingLines(f){
  if(!f.markings)return []
  if(lotLines.has(f.points))return lotLines.get(f.points)
  const [origin]=f.points,next=f.points.find(p=>dist(p,origin)>.01)
  if(!next)return []
  const d=dist(origin,next),u=(next[0]-origin[0])/d,v=(next[1]-origin[1])/d
  const coordinates=f.points.map(([x,y])=>[(x-origin[0])*u+(y-origin[1])*v,
    (y-origin[1])*u-(x-origin[0])*v])
  const [left,bottom,right,top]=extent(coordinates)
  const point=(x,y)=>[origin[0]+u*x-v*y,origin[1]+v*x+u*y]
  const lines=[],width=right-left,depth=top-bottom
  const count=Math.floor((width-1)/9),start=left+(width-count*9)/2
  if(count<1||depth<10||!Number.isFinite(width+depth))return []
  // Bound work on unusually large imports. The local park fits either way.
  if(width>6000||depth>6000)return []
  function row(y,length){
    let adjacent=false
    for(let i=0;i<count;i++){
      const x=start+i*9
      // Omit partial stalls where the outline turns into the row.
      const fits=[x,x+9].every(q=>[y,y+length/2,y+length].every(t=>inside(coordinates,[q,t])))
      if(fits){
        const a=point(x,y),b=point(x+9,y)
        if(!adjacent)lines.push([a,point(x,y+length)])
        lines.push([a,b],[b,point(x+9,y+length)])
      }
      adjacent=fits
    }
  }
  if(depth<48){
    const dir=Math.abs(bottom)<=Math.abs(top)?1:-1
    row(dir>0?bottom+1:top-1,dir*Math.min(18,depth-2))
  }else{
    const pairs=Math.max(1,Math.round(depth/60)),pitch=depth/pairs
    const length=Math.min(18,(pitch-18)/2)
    for(let i=0;i<pairs;i++){
      row(bottom+i*pitch+1,length)
      row(bottom+(i+1)*pitch-1,-length)
    }
  }
  lotLines.set(f.points,lines)
  return lines
}
// A root bed belongs to its trunk. Derive it in survey feet for paint
// and play only, so moving or removing a tree never leaves a second edit.
const beds=new WeakMap()
export function treeBed(tree){
  if(tree.kind!=='tree'||!tree.rootRadius)return null
  if(!beds.has(tree)){
    const [x,y]=tree.points[0],r=tree.rootRadius
    const points=Array.from({length:96},(_,i)=>{
      const angle=i*Math.PI/48
      return [x+r*Math.cos(angle),y+r*Math.sin(angle)]
    })
    beds.set(tree,{kind:'roots',id:'roots/'+tree.id,hole:tree.hole,points,rootTree:tree,edgeFade:tree.rootFade??0})
  }
  return beds.get(tree)
}
export function withTreeBeds(features){
  const beds=features.map(treeBed).filter(Boolean)
  return beds.length?[...features,...beds]:features
}

export function lookup(features){
  const layers=features.filter(isCover).reverse().map(f=>({f,box:extent(f.points)}))
  if(!layers.length)return null
  // The mesh can reveal a previously painted material through the fade.
  // Ground travel always uses the top polygon at full strength.
  const below=new Map(layers.map(({f},i)=>[f,i+1]))
  return (x,y,after)=>{
    for(let i=below.get(after)??0;i<layers.length;i++){
      const {f,box:[a,b,u,v]}=layers[i]
      if(x>=a&&x<=u&&y>=b&&y<=v&&inside(f.points,[x,y]))return f
    }
  }
}

// Partition at polygon vertices and edge crossings. Links needs the remaining
// ground after a cut. The mesh keeps both sides to paint sharp pavement edges.
export function surfaceStrips(poly,paths,keepCovered=false){
  const [left,bottom,right,top]=extent(poly)
  const cuts=paths.filter(path=>{
    const [x,y,u,v]=extent(path)
    return left<u&&right>x&&bottom<v&&top>y
  })
  if(!cuts.length)return [poly]
  const edges=[],levels=new Set([bottom,top])
  for(const [index,path] of [poly,...cuts].entries()){
    for(let i=0,j=path.length-1;i<path.length;j=i++){
      const [x,y]=path[j],[a,b]=path[i]
      if(y===b)continue
      const lo=Math.max(bottom,Math.min(y,b)),hi=Math.min(top,Math.max(y,b))
      if(lo>=hi)continue
      levels.add(lo);levels.add(hi)
      const slope=(a-x)/(b-y),at=t=>x+(t-y)*slope
      for(const edge of edges){
        const start=Math.max(lo,edge.lo),end=Math.min(hi,edge.hi)
        if(start>=end||slope===edge.slope)continue
        const cross=start+(edge.at(start)-at(start))/(slope-edge.slope)
        if(cross>start&&cross<end)levels.add(cross)
      }
      edges.push({lo,hi,at,slope,index})
    }
  }
  const ys=[...levels].sort((a,b)=>a-b),result=[]
  for(let i=1;i<ys.length;i++){
    const a=ys[i-1],b=ys[i],mid=(a+b)/2
    const row=edges.filter(e=>e.lo<mid&&mid<e.hi).sort((p,q)=>p.at(mid)-q.at(mid))
    const active=new Set()
    let start
    for(const edge of row){
      if(active.has(edge.index))active.delete(edge.index)
      else active.add(edge.index)
      if(start&&edge.at(mid)>start.at(mid)+1e-8)
        result.push([[start.at(a),a],[edge.at(a),a],[edge.at(b),b],[start.at(b),b]])
      start=active.has(0)&&(keepCovered||active.size===1)?edge:null
    }
  }
  return result
}
// A periodic noise field in feet keeps the same pattern at all zoom levels,
// on different holes and when converting the park into a local playtest.
export const tileFeet=96,pixelsPerFoot=5
const size=tileFeet*pixelsPerFoot
const wrap=(v,n)=>(v%n+n)%n
function hash(x,y){
  let n=Math.imul(x+19231,374761393)^Math.imul(y+329,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
function noise(x,y,n){
  x*=n/size;y*=n/size
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
  const u=a*a*(3-2*a),v=b*b*(3-2*b)
  const row=k=>hash(i,k)*(1-u)+hash((i+1)%n,k)*u
  return row(j)*(1-v)+row((j+1)%n)*v
}
let ranks
function field(){
  if(ranks)return ranks
  const counts=new Uint32Array(1024),values=new Uint16Array(size*size)
  for(let i=0;i<values.length;i++){
    const x=i%size,y=Math.floor(i/size)
    const v=noise(x,y,10)*.42+noise(x,y,23)*.31+noise(x,y,47)*.16+noise(x,y,113)*.07+hash(x,y)*.04
    counts[values[i]=Math.floor(v*1024)]++
  }
  // Equalize the distribution so a slider at 60 clears about 60% of a tile.
  let sum=0
  for(let i=0;i<counts.length;i++){
    const n=counts[i]
    counts[i]=Math.floor((sum+n*.5)*100/values.length)
    sum+=n
  }
  ranks=Uint8Array.from(values,v=>counts[v])
  return ranks
}
export function bareRank(x,y){
  const i=wrap(Math.floor(x*pixelsPerFoot),size),j=wrap(Math.floor(y*pixelsPerFoot),size)
  return field()[j*size+i]
}
export const bareAt=(f,x,y)=>f.kind!=='patchy'||bareRank(x,y)<f.barren
// Stable choices for individual grass tufts and chips in the transition.
export const detailRank=(x,y)=>hash(Math.floor(x*pixelsPerFoot),Math.floor(y*pixelsPerFoot))
const grass=[119,158,67],soil=[183,138,89],chips=[137,78,43],earth=[129,93,62]
export function coverColor(f,x,y){
  const grain=hash(Math.floor(x*pixelsPerFoot),Math.floor(y*pixelsPerFoot))
  if(f.kind==='parking'){
    const gray=Math.round(78+grain*20+noise(x*pixelsPerFoot,y*pixelsPerFoot,13)*12)
    return [gray-5,gray,gray+4]
  }
  const base=f.kind==='roots'?earth:f.kind==='mulch'?chips:bareAt(f,x,y)?soil:grass
  const light=.77+.32*grain+.13*hash(Math.floor(x),Math.floor(y))
  return base.map(v=>Math.round(light*v))
}

// Branches are deterministic in world feet. Use trunks inside the outline or
// just beyond it. A standalone root bed gets one center when no tree is near.
export function rootPaths(f,trees,visible=()=>true){
  const [left,bottom,right,top]=extent(f.points)
  const anchors=[]
  const owner=f.rootTree
  for(const t of owner?[owner]:trees){
    if(t.kind!=='tree'||t.hole&&f.hole&&t.hole!==f.hole)continue
    const [p]=t.points,[x,y]=p
    if(x<left-10||x>right+10||y<bottom-10||y>top+10)continue
    if(!inside(f.points,p)&&!f.points.some(([a,b],i)=>{
      const [u,v]=f.points[(i+1)%f.points.length],dx=u-a,dy=v-b
      const k=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)))
      return dist([a+k*dx,b+k*dy],p)<10
    }))continue
    anchors.push({p,width:Math.min(1.4,Math.max(.52,(t.trunk||1.2)*.74))})
  }
  if(!anchors.length)anchors.push({p:interior(f.points),width:1})
  const paths=[]
  for(const {p,width} of anchors){
    if(!visible(p))continue
    let key=1+Math.floor(hash(Math.round(p[0]*10),Math.round(p[1]*10))*1e8)
    if(owner){
      // Keep the arrangement attached to the tree as it moves or grows.
      key=1
      for(const ch of owner.id)key=(Math.imul(31,key)+ch.charCodeAt(0))>>>0
    }
    const rng=seed(key)
    function grow(start,angle,length,base,depth){
      let a=start,heading=angle
      const count=Math.ceil(length/1.2)
      for(let i=0;i<count;i++){
        heading+=(rng()-.5)*.72+(angle-heading)*.32
        const b=[a[0]+length/count*Math.cos(heading),a[1]+length/count*Math.sin(heading)]
        const w=base*(1-i/count*.93)
        paths.push({a,b,w,end:w-base*.93/count})
        if(depth&&i>0&&i<count-2&&rng()<.19)
          grow(b,heading+(rng()<.5?1:-1)*(.5+rng()*.6),length*.32,w*.51,depth-1)
        a=b
      }
    }
    const turn=rng()*Math.PI
    for(let i=0;i<8;i++)grow(p,turn+i*Math.PI/4+rng()*.34,11+rng()*12,width*(.62+.38*rng()),2)
    if(owner){
      const scale=owner.rootRadius/Math.max(...paths.map(s=>dist(s.b,p)))
      const size=Math.min(1,owner.rootRadius/4)
      const resize=q=>q.map((v,i)=>p[i]+(v-p[i])*scale)
      for(const s of paths){
        s.a=resize(s.a);s.b=resize(s.b);s.w*=size;s.end*=size
      }
    }
  }
  return paths
}
