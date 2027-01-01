// Dimensions are the slab footprint and ground-to-ridge height in feet.
// Geometry below uses the simulator's yards, +Y from the entrance to the exit.
export const pergolaSize={width:18,depth:24,height:14.25}
export const slab=.12
const rad=Math.PI/180
// One rigid frame for map picking, mesh placement and swept contacts. The
// hole heading is removed exactly once when converting a survey to Frolf.
function frame(f,heading){
  const a=f.rotation*rad-heading,c=Math.cos(a),s=Math.sin(a)
  const [x,y]=f.points[0]
  const vector=(u,v)=>[u*c-v*s,u*s+v*c]
  const normal=(u,v,z)=>[u*c+v*s,-u*s+v*c,z]
  const local=(u,v)=>vector(u-x,v-y)
  const world=(u,v)=>[x+u*c+v*s,y-u*s+v*c]
  return {local,vector,world,normal}
}

// Solid timbers. Keep the spaces between the posts and under the seat open.
export const timbers=[]
function timber(kind,x,y,w,d,low,high){
  timbers.push({kind,lo:[x-w/2,y-d/2,low],hi:[x+w/2,y+d/2,high]})
}
for(const side of [-1,1]){
  for(const y of [-3.55,0,3.55])timber('post',side*2.36,y,.28,.28,slab,2.99)
  timber('beam',side*2.36,0,.245,7.63,2.65,3.04)
  timber('beam',side*2.36,0,.16,7.06,3.04,3.38)
  timber('beam',0,side*3.55,4.56,.12,3.04,3.28)
}
for(const y of [-3.55,0,3.55]){
  timber('beam',0,y,5.16,.22,2.64,2.92)
  timber('beam',0,y,5.45,.15,2.92,3.04)
}
for(const y of [-2.92,-1.03,1.03,2.92])timber('bench',-2.05,y,.17,.19,slab,.55)
for(const x of [-2.14,-1.96])timber('bench',x,0,.171,6.54,.55,.625)

// Four hips meet at a short ridge. The rise at the corners falls away
// towards the center of each eave. Use the same surface on both faces.
export function roofPoint(side,u,r){
  const a=3.57*r,b=1+a
  const z=4.70-1.88*r+.214*r**3+.317*r**4*u**8
  return [[a*u,-b,z],[a,b*u,z],[-a*u,b,z],[-a,-b*u,z]][side]
}
export const roofDepth=.15
const intervals=[-1,-.93,-.83,-.68,-.45,0,.45,.68,.83,.93,1]
// Clip against one convex piece. Plane distances and the moving radius
// are measured AFTER resizing, so a disc stays round for unequal scales.
function clip(planes,p,d,r){
  let enter=-Infinity,leave=1,normal
  for(const plane of planes){
    const [a,b,c,k]=plane
    const gap=a*p[0]+b*p[1]+c*p[2]-k-r
    const step=a*d[0]+b*d[1]+c*d[2]
    if(Math.abs(step)<1e-10){
      // Survey rotation can leave a point on an edge a few ulps outside.
      if(gap>1e-9)return
    }else{
      const t=-gap/step
      if(step>0)leave=Math.min(leave,t)
      else if(t>enter){enter=t;normal=plane}
      if(enter>leave)return
    }
  }
  if(enter>=-1e-8)return {fraction:Math.max(0,enter),normal:normal.slice(0,3)}
}
function box(lo,hi){
  return [[1,0,0,hi[0]],[-1,0,0,-lo[0]],[0,1,0,hi[1]],[0,-1,0,-lo[1]],[0,0,1,hi[2]],[0,0,-1,-lo[2]]]
}
function roofPieces(scale){
  const panels=[]
  function face(a,b,c){
    const [u,v,w]=b.map((q,i)=>q-a[i]),[x,y,z]=c.map((q,i)=>q-a[i])
    const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x
    if(Math.abs(nz)<1e-12)return
    const length=Math.hypot(nx,ny,nz)*Math.sign(nz)
    const A=nx/length,B=ny/length,C=nz/length,D=A*a[0]+B*a[1]+C*a[2]
    const planes=[[A,B,C,D],[-A,-B,-C,roofDepth*scale[2]*C-D]]
    function edge(p,q){
      const dx=q[0]-p[0],dy=q[1]-p[1],d=Math.hypot(dx,dy)*Math.sign(nz)
      planes.push([dy/d,-dx/d,0,(dy*p[0]-dx*p[1])/d])
    }
    edge(a,b);edge(b,c);edge(c,a)
    panels.push(planes)
  }
  for(let s=0;s<4;s++){
    let last
    for(let j=0;j<=6;j++){
      const row=intervals.map(t=>roofPoint(s,t,j/6).map((v,i)=>scale[i]*v))
      if(last)for(let i=1;i<row.length;i++){
        face(last[i-1],row[i-1],row[i])
        face(last[i-1],row[i],last[i])
      }
      last=row
    }
  }
  return panels
}

export function pergola(f,ground,heading=0){
  const {local,vector,world,normal}=frame(f,heading)
  const scale=[f.width/pergolaSize.width,f.depth/pergolaSize.depth,f.height/pergolaSize.height]
  const [sx,sy,sz]=scale,w=3*sx,l=4*sy
  // A flat pad sits above the high side of the grade. Extend its skirt
  // into the low side without altering the underlying course survey.
  let base=-Infinity,bottom=Infinity
  const cols=Math.ceil(w*2),rows=Math.ceil(l*2)
  for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
    const z=ground(...world(w*(2*i/cols-1),l*(2*j/rows-1)))
    base=Math.max(base,z);bottom=Math.min(bottom,z)
  }
  const floor=base+slab*sz
  const point=([x,y,z])=>[...world(x*sx,y*sy),base+z*sz]
  const [cx,cy]=f.points[0],reach=Math.hypot(w,l)
  const contains=(x,y)=>{
    if(Math.abs(x-cx)>reach||Math.abs(y-cy)>reach)return false
    const [u,v]=local(x,y)
    return Math.abs(u)<=w&&Math.abs(v)<=l
  }
  const wood=timbers.map(({kind,lo,hi})=>({kind,planes:box(lo.map((v,i)=>v*scale[i]),hi.map((v,i)=>v*scale[i]))}))
  const foundation=box([-w,-l,bottom-base-.02],[w,l,slab*sz])
  // The map preview and most throws never reach the roof. Build these
  // planes at most once, only for a nearby high flight.
  let roof
  function sweep(x,y,z,dx,dy,dz,r){
    if(Math.abs(x-cx)>1.2*reach+Math.abs(dx)+r||Math.abs(y-cy)>1.2*reach+Math.abs(dy)+r)return
    const [u,v]=local(x,y),[du,dv]=vector(dx,dy)
    if(Math.abs(u)>3.6*sx+Math.abs(du)+r||Math.abs(v)>4.6*sy+Math.abs(dv)+r||
      Math.min(z,z+dz)>base+4.75*sz+r)return
    const p=[u,v,z-base],d=[du,dv,dz]
    let first
    function test(kind,planes){
      const hit=clip(planes,p,d,r)
      if(!hit||first&&hit.fraction>=first.fraction)return
      // The flight integrator owns the horizontal concrete surface, including
      // skip, roll, slide and the next lie. Only the exposed lip deflects.
      if(kind==='foundation'&&(hit.normal[2]!==0||z+dz*hit.fraction>floor+.018))return
      first={kind,...hit}
    }
    if(Math.min(z,z+dz)<=floor+.018)test('foundation',foundation)
    for(const part of wood)test(part.kind,part.planes)
    if(Math.max(z,z+dz)+r>=base+2.88*sz){
      roof??=roofPieces(scale)
      for(const planes of roof)test('roof',planes)
    }
    if(first)return {...first,normal:normal(...first.normal)}
  }
  function blocked(x,y,z,r){
    const [u,v]=local(x,y)
    if(Math.abs(u)>w+r||Math.abs(v)>l+r)return false
    if(!contains(x,y)&&z<floor)return true
    return wood.some(({planes})=>planes.every(([a,b,c,d])=>a*u+b*v+c*(z-base)<=d+r))
  }
  return {id:f.id,point,local,scale,floor,base,blocked,bottom:(bottom-base)/sz-.02,contains,sweep}
}
