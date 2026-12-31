import {isGroup,layout} from './park-groups.mjs'
import {seed} from '../../../lib/frolf/course.mjs'
import {rgb,tau} from '../mesh.mjs'
import {bareAt,coverColor,detailRank,extent,isCover,parkingLines,patchFade,rootPaths,surfaceStrips} from '../../../lib/frolf/lower/surfaces.mjs'

// The shared woods mesh begins with a height grid, followed by grass and
// flowers, then the rectangular tee slab. Work on this local mesh only.
// Each cell has two triangles ABC, ACD and six floats per vertex.
const same=(v,a,b)=>v[a]===v[b]&&v[a+1]===v[b+1]&&v[a+2]===v[b+2]
function rectangle(v,i){
  return same(v,i,i+18)&&same(v,i+12,i+24)&&v[i]===v[i+30]&&v[i+6]===v[i+12]&&
    v[i+1]===v[i+7]&&v[i+13]===v[i+31]&&v[i]<v[i+6]&&v[i+1]<v[i+13]
}
function grid(v){
  let end=0,columns=0
  while(end+36<=v.length&&rectangle(v,end)){
    if(v[end+1]===v[1])columns++
    end+=36
  }
  let tee=end
  while(tee+36<=v.length&&!rectangle(v,tee))tee+=18
  if(!columns||end%(columns*36)||tee+36>v.length)throw Error('Unexpected Frolf terrain mesh.')
  const rows=end/(columns*36)
  function index(q,step,count,axis){
    let lo=0,hi=count
    while(lo+1<hi){
      const mid=(lo+hi)>>1
      if(v[mid*step+axis]<=q)lo=mid
      else hi=mid
    }
    return lo
  }
  // Interpolate on the actual displayed triangles, including the coarse
  // outer grid. Roots then follow steep ground without floating above it.
  function height(x,y){
    const col=index(x,36,columns,0),row=index(y,columns*36,rows,1)
    const i=(row*columns+col)*36
    const u=(x-v[i])/(v[i+6]-v[i]),t=(y-v[i+1])/(v[i+13]-v[i+1])
    return t<=u?(1-u)*v[i+2]+(u-t)*v[i+8]+t*v[i+14]:
      (1-t)*v[i+2]+u*v[i+14]+(t-u)*v[i+32]
  }
  return {end,tee,height}
}

const chipColors=['#6c371d','#824921','#b77443','#c78a55','#e4ad79','#683819'].map(rgb)
function addChips(extra,v,i,cover,height,rand){
  const x=v[i],y=v[i+1],dx=v[i+6]-x,dy=v[i+13]-y
  const d=Math.abs(x)+Math.abs(y)*.17
  if(d>32)return
  const count=Math.ceil(dx*dy*(d<14?16:4))
  for(let k=0;k<count;k++){
    const a=x+rand()*dx,b=y+rand()*dy
    if(cover(a,b)?.kind!=='mulch')continue
    const theta=rand()*tau,co=Math.cos(theta),si=Math.sin(theta)
    const len=.045+rand()*.12,width=.016+rand()*.033
    const point=(u,t,z)=>{
      const xx=a+u*co-t*si,yy=b+u*si+t*co
      return [xx,yy,height(xx,yy)+z]
    }
    extra.quad(point(-len,-width,.006),point(len,-width*.7,.009),
      point(len*.74,width,.023),point(-len,width*.86,.012),chipColors[Math.floor(rand()*chipColors.length)])
  }
}

// Line paint is too narrow for the ground grid's vertex colors. Project
// short ribbons onto the displayed triangles before the grid is replaced.
function addParkingLines(extra,field,cover,height){
  const white=rgb('#faf7e9')
  for(const lot of field.features){
    if(lot.kind!=='parking'||!lot.markings)continue
    for(const [a,b] of parkingLines(lot)){
      const [x,y]=field.local(a),[u,v]=field.local(b)
      if(Math.abs(x)>85||y< -56||y>field.pin[1]+71)continue
      const dx=u-x,dy=v-y,len=Math.hypot(dx,dy),steps=Math.ceil(len*3)
      const edge=(t,side)=>{
        const px=x+t*dx-side*dy/len,py=y+t*dy+side*dx/len
        return [px,py,height(px,py)+.009]
      }
      for(let i=0;i<steps;i++){
        const t=(i+.5)/steps
        if(cover(x+dx*t,y+dy*t)?.id!==lot.id)continue
        const start=i/steps,end=(i+1)/steps,half=.4/6
        extra.quad(edge(start,-half),edge(end,-half),edge(end,half),edge(start,half),white,false)
      }
    }
  }
}

function addRoots(extra,field,cover,height,fades,top){
  if(!field.features.some(f=>f.kind==='roots'))return
  const trees=field.features.filter(f=>f.kind==='tree')
  const visible=p=>{
    const [x,y]=field.local(p)
    return Math.abs(x)<85&&y>=-56&&y<=field.pin[1]+71
  }
  for(const patch of field.features.filter(f=>f.kind==='roots')){
    const fade=fades.get(patch.id)
    for(const segment of rootPaths(patch,trees,visible)){
      const {a,b}=segment
      const w=segment.w*(fade?.(...a)??1),end=segment.end*(fade?.(...b)??1)
      if(w<.001&&end<.001)continue
      const [x,y]=field.local(a),[u,v]=field.local(b)
      if(Math.abs(x)>73||y< -44||y>field.pin[1]+58)continue
      if((fade?top:cover)((x+u)/2,(y+v)/2)?.id!==patch.id)continue
      const p=[x,y,height(x,y)+.006],q=[u,v,height(u,v)+.006]
      // A low, tapered ridge with a sunlit crest. Far trunks only
      // need the main runs, keeping large woodland patches lightweight.
      const far=Math.abs(x)>16||y< -10||y>field.pin[1]+20
      if(far&&w<.32)continue
      const r=w/5,s=end/5,dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
      if(!len)continue
      const edge=([a,b,z],width,rise)=>[a-dy/len*width,b+dx/len*width,z+rise]
      const start=edge(p,0,r*.85),tip=edge(q,0,s*.85)
      extra.quad(edge(p,r,0),start,tip,edge(q,s,0),'#e8ab69')
      extra.quad(start,edge(p,-r,0),edge(q,-s,0),tip,'#b6733c')
      if(!far&&w>.22)extra.oval(p,r,r,r*.77,'#bf7c49',5,2)
    }
  }
}

// The shared grid is coarser outside the fairway. Split painted cells
// along the same triangle diagonal so color boundaries can be finer
// without changing the underlying slope, tee or physics.
function subdivide(v,i,n,extra,colorAt,cuts){
  const x=v[i],y=v[i+1],dx=v[i+6]-x,dy=v[i+13]-y
  function vertex(xx,yy,cx=xx,cy=yy){
    const u=(xx-x)/dx,t=(yy-y)/dy
    const value=offset=>{
      const a=i+offset
      return t<=u?(1-u)*v[a]+(u-t)*v[a+6]+t*v[a+12]:
        (1-t)*v[a]+u*v[a+12]+(t-u)*v[a+30]
    }
    // Sample just inside this piece so the two sides of the very same
    // edge share elevation but can have different surface colors.
    const color=colorAt(xx+(cx-xx)*.0001,yy+(cy-yy)*.0001,[value(3),value(4),value(5)])
    return [[xx,yy,value(2)],color]
  }
  if(cuts?.length){
    const a=[x,y],b=[x+dx,y],c=[x+dx,y+dy],d=[x,y+dy]
    for(const triangle of [[a,b,c],[a,c,d]]){
      for(const piece of surfaceStrips(triangle,cuts,true)){
        const cx=piece.reduce((sum,p)=>sum+p[0],0)/piece.length
        const cy=piece.reduce((sum,p)=>sum+p[1],0)/piece.length
        const pts=piece.map(([u,v])=>vertex(u,v,cx,cy))
        for(let j=2;j<pts.length;j++){
          for(const pt of [pts[0],pts[j-1],pts[j]])extra.vertex(...pt)
        }
      }
    }
    return
  }
  let previous
  for(let j=0;j<=n;j++){
    const row=[]
    for(let k=0;k<=n;k++){
      row.push(vertex(x+dx*k/n,y+dy*j/n))
      if(k&&j){
        const a=previous[k-1],b=previous[k],c=row[k],d=row[k-1]
        for(const pt of [a,b,c,a,c,d])extra.vertex(...pt)
      }
    }
    previous=row
  }
}

export function paintSurfaceMesh(vertices,extra,field){
  // Clear only the occupied circle, even if the outline spans a wide lawn.
  const occupied=field.features.filter(isGroup).map(g=>field.local(layout(g).center))
  if(!field.cover&&!occupied.length)return
  const v=vertices,{end,tee,height}=grid(v)
  const cover=(x,y)=>{
    const f=field.cover?.(x,y)
    if(!f)return null
    const hazard=field.hazard([x,y])
    return !hazard||hazard==='out'&&f.kind==='parking'?f:null
  }
  const boxes=field.shapes.filter(isCover).map(f=>extent(f.points))
  // Only split cells crossed by a parking edge. Test both axis bounds and
  // whether the cell straddles the line through the two endpoints.
  const lots=field.shapes.filter(f=>f.kind==='parking').map(({points})=>({
    points,edges:points.map(([x,y],i)=>{
      const [u,v]=points[(i+1)%points.length]
      return (a,b,c,d)=>Math.min(x,u)<=c&&Math.max(x,u)>=a&&Math.min(y,v)<=d&&Math.max(y,v)>=b&&
        Math.abs((a+c-2*x)*(v-y)-(b+d-2*y)*(u-x))<=Math.abs(v-y)*(c-a)+Math.abs(u-x)*(d-b)+1e-8
    })
  }))
  const mulch=field.features.some(f=>f.kind==='mulch')
  // Use the editor's survey coordinates for both pattern and fade. Reveal
  // any earlier paint first, then the original lit terrain at this vertex.
  const fades=new Map()
  for(const f of field.features){
    const opacity=patchFade(f)
    if(opacity)fades.set(f.id,opacity)
  }
  const colorAt=(x,y,base)=>{
    let f=cover(x,y)
    if(!f)return base
    const [a,b]=field.world([x,y])
    const light=Math.min(1.15,.78+base[1]*.39)/255
    const color=[0,0,0]
    let remaining=1
    while(f){
      const weight=remaining*(fades.get(f.id)?.(a,b)??1)
      const paint=coverColor(f,a,b)
      for(let i=0;i<3;i++)color[i]+=paint[i]*light*weight
      remaining-=weight
      if(!remaining)return color
      f=field.cover(x,y,f)
    }
    return color.map((value,i)=>value+remaining*base[i])
  }
  // Individual tufts and chips cannot be partly transparent. Thin them
  // in the same proportions without rerolling them on every flyover.
  const detail=(x,y)=>{
    let f=cover(x,y)
    if(!f||!fades.has(f.id))return f
    const [a,b]=field.world([x,y])
    let rank=detailRank(a,b)
    while(f){
      const opacity=fades.get(f.id)?.(a,b)??1
      if(rank<opacity)return f
      rank=(rank-opacity)/(1-opacity)
      f=field.cover(x,y,f)
    }
  }
  const replace=[]
  // Keep large park-wide fills bounded. Once the detail budget is spent,
  // paint original ground vertices instead of adding more triangles.
  let budget=60000
  for(let i=0;i<end;i+=36){
    const x=v[i],y=v[i+1],right=v[i+6],top=v[i+13]
    if(!boxes.some(([a,b,c,d])=>x<c&&right>a&&y<d&&top>b))continue
    if(mulch)addChips(extra,v,i,detail,height,seed(9001+i))
    const coarse=right-x>1||top-y>1
    const n=coarse?5:2
    const cuts=lots.length?lots.filter(lot=>lot.edges.some(hit=>hit(x,y,right,top))).map(lot=>lot.points):null
    if(budget>=n*n&&(coarse||Math.abs(x)<15||cuts?.length)){
      subdivide(v,i,n,extra,colorAt,cuts)
      replace.push(i);budget-=n*n
    }else{
      for(const j of [i,i+6,i+12,i+30]){
        const color=colorAt(v[j],v[j+1],v.subarray(j+3,j+6))
        v.set(color,j+3)
      }
      v.copyWithin(i+21,i+3,i+6);v.copyWithin(i+27,i+15,i+18)
    }
  }
  // Each tuft starts with three blades sharing their first two points.
  // Suppress its flower with it. Degenerate triangles leave the camera's
  // tree cutaway ranges and all tree, tee and landmark vertices intact.
  let hide=false
  for(let i=end;i<tee;i+=18){
    if(same(v,i,i+18)&&same(v,i,i+36)&&same(v,i+6,i+24)&&same(v,i+6,i+42)){
      const f=detail(v[i],v[i+1])
      hide=(f&&bareAt(f,...field.world([v[i],v[i+1]])))||
        occupied.some(([x,y])=>(x-v[i])**2+(y-v[i+1])**2<3.35**2)
    }
    if(hide)v.fill(0,i,i+18)
  }
  addRoots(extra,field,detail,height,fades,cover)
  addParkingLines(extra,field,detail,height)
  for(const i of replace)v.fill(0,i,i+36)
  return {end,tee}
}
