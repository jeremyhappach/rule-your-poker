import {terrainAxes} from './woods.mjs'

// The survey can curve between vertices. A ray can clear the survey but
// still hit the chord drawn across a ravine (especially on the outer grid).
// Cache only static vertices for this field, never a previous camera pose.
const grids=new WeakMap()
function grid(field){
  if(grids.has(field))return grids.get(field)
  const {xs,ys}=terrainAxes(field.pin[1])
  const x=Float32Array.from(xs),y=Float32Array.from(ys)
  const z=new Float32Array(x.length*y.length).fill(NaN)
  function at(i,j){
    const k=j*x.length+i
    if(Number.isNaN(z[k]))z[k]=field.height(xs[i],ys[j])
    return z[k]
  }
  const result={x,y,at}
  grids.set(field,result)
  return result
}

function cell(axis,q){
  let lo=0,hi=axis.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(axis[mid]<=q)lo=mid
    else hi=mid
  }
  return lo
}

export function terrainTop(field,u,v){
  const {x,y,at}=grid(field),ground=field.height(u,v)
  if(u<x[0]||u>x.at(-1)||v<y[0]||v>y.at(-1))return ground
  const i=cell(x,u),j=cell(y,v)
  const a=(u-x[i])/(x[i+1]-x[i]),b=(v-y[j])/(y[j+1]-y[j])
  // woods emits ABC and ACD, split along the lower-left to upper-right edge.
  const surface=(1-Math.max(a,b))*at(i,j)+Math.min(a,b)*at(i+1,j+1)+
    (a>b?(a-b)*at(i+1,j):(b-a)*at(i,j+1))
  return Math.max(ground,surface)
}

// The maximum obstruction on each planar triangle occurs at an edge.
// Visit horizontal, vertical and diagonal crossings, plus intermediate
// samples of the continuous field for narrow authored banks.
function profile(field,from,to,visit){
  const {x,y}=grid(field),[u,v]=from,dx=to[0]-u,dy=to[1]-v
  const stops=[0,1]
  for(const [axis,start,d] of [[x,u,dx],[y,v,dy]]){
    if(!d)continue
    for(let i=cell(axis,Math.min(start,start+d));i<axis.length&&axis[i]<Math.max(start,start+d);i++){
      const t=(axis[i]-start)/d
      if(t>0&&t<1)stops.push(t)
    }
  }
  stops.sort((a,b)=>a-b)
  const length=Math.hypot(dx,dy)
  const check=t=>visit(t,terrainTop(field,u+t*dx,v+t*dy))
  for(let k=1;k<stops.length;k++){
    const a=stops[k-1],b=stops[k],mid=(a+b)/2
    const i=cell(x,u+dx*mid),j=cell(y,v+dy*mid)
    const w=x[i+1]-x[i],h=y[j+1]-y[j]
    const t=((v-y[j])*w-(u-x[i])*h)/(dx*h-dy*w)
    if(t>a&&t<b)check(t)
    // Close to a resting disc even a small lip subtends a large angle.
    const count=Math.ceil((b-a)*length/(a*length<1?.05:.25))
    for(let n=1;n<count;n++)check(a+(b-a)*n/count)
    check(b)
  }
}

// All lengths are yards. Solve for the eye elevation, tapering the sight
// line margin to zero at the disc. Shorten a blocked boom continuously,
// then check the new endpoint too (it may be directly over the crest).
export function clearTerrain(field,focus,eye,clearance=1.4){
  const base=Math.max(focus[2],terrainTop(field,focus[0],focus[1])+.015)
  const dx=eye[0]-focus[0],dy=eye[1]-focus[1],length=Math.hypot(dx,dy)
  function required(end,span){
    let z=eye[2]
    profile(field,focus,end,(t,ground)=>{
      z=Math.max(z,base+(ground-base)/t+.22,ground+clearance-(1-t)*span*2)
    })
    return z
  }
  const lift=required(eye,length)-eye[2]
  if(lift<=0)return eye
  const scale=1-.6*lift/(lift+Math.max(1,length*.5))
  const closer=[focus[0]+scale*dx,focus[1]+scale*dy,eye[2]]
  closer[2]=required(closer,length*scale)
  return closer
}
