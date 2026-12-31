import {dist,inside} from '../../hillCountry/rules.mjs'

// All geometry here is in survey feet, including for Links. Elevation edits
// add to the original surface. Unversioned polygons keep their hard edges.
export const modeOf=f=>f.terrainMode??'fixed'
export const blendOf=f=>modeOf(f)==='fixed'?0:f.blend??25
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>t*t*(3-2*t)
export const mix=([x,y],[a,b],t)=>[x+(a-x)*t,y+(b-y)*t]
function bounds(points){
  let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity
  for(const [x,y] of points){
    left=Math.min(left,x);right=Math.max(right,x)
    bottom=Math.min(bottom,y);top=Math.max(top,y)
  }
  return [left,bottom,right,top]
}
export function edgeDistance(points,[x,y]){
  let min=Infinity
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [u,v]=points[i],dx=points[j][0]-u,dy=points[j][1]-v
    const t=clamp(((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1))
    min=Math.min(min,(x-u-t*dx)**2+(y-v-t*dy)**2)
  }
  return Math.sqrt(min)
}
export function inPatch(points,p){
  return inside(points,p)||edgeDistance(points,p)<1e-6
}

// A polygon's average vertex can be outside it. Choose a well-inside
// point for the hill peak and for the initial slope through a concave area.
const centers=new WeakMap()
export function interior(points){
  if(centers.has(points))return centers.get(points)
  const [x,y,u,v]=bounds(points)
  let best=[(x+u)/2,(y+v)/2],clearance=0
  function consider(pt){
    if(!inside(points,pt))return
    const d=edgeDistance(points,pt)
    if(d>clearance+1e-7){best=pt;clearance=d}
  }
  consider(best)
  if(clearance<Math.min(u-x,v-y)*.35){
    for(let i=0;i<15;i++)for(let j=0;j<15;j++)consider([x+(u-x)*(i+.5)/15,y+(v-y)*(j+.5)/15])
    for(let k=1;!clearance&&k<points.length-1;k++)consider(mix(mix(points[0],points[k],.5),points[k+1],1/3))
    for(let step=Math.max(u-x,v-y)/30;Number.isFinite(step)&&step>.02;step/=2){
      const [a,b]=best
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)consider([a+i*step,b+j*step])
    }
  }
  centers.set(points,best)
  return best
}

// Ease into and out of a constant grade. At 0% the two legs are straight.
// At 100% each leg accelerates and decelerates over its entire length.
function easeGrade(t,width){
  if(!width)return t
  if(t<width)return t*t/(2*width*(1-width))
  if(t>1-width)return 1-(1-t)**2/(2*width*(1-width))
  return (t-width/2)/(1-width)
}

export function levelMask(f){
  const [x,y,u,v]=bounds(f.points),blend=blendOf(f)
  return point=>{
    const [px,py]=point
    if(px<x-blend||px>u+blend||py<y-blend||py>v+blend)return 0
    return inside(f.points,point)?1:smooth(clamp(1-edgeDistance(f.points,point)/blend))
  }
}

export function terrainSample(f){
  const mode=modeOf(f),blend=blendOf(f),rise=f.rise??0
  if(mode==='flat')return ()=>0
  const [x,y,u,v]=bounds(f.points)
  const peak=mode==='hill'?interior(f.points):null
  const [a,b]=mode==='ramp'||mode==='crest'?f.axis:[[0,0],[0,0]]
  const crest=mode==='crest'?f.peakAt/100:0
  const dx=b[0]-a[0],dy=b[1]-a[1],span=dx*dx+dy*dy
  // The legacy Green slope rotates local forward about the mean vertex.
  const angle=(f.rotation||0)*Math.PI/180
  const sx=Math.sin(angle)*(f.grade||0)/100,sy=Math.cos(angle)*(f.grade||0)/100
  const mean=i=>f.points.reduce((sum,p)=>sum+p[i],0)/f.points.length
  const mx=mean(0),my=mean(1)
  return point=>{
    const [px,py]=point
    if(px<x-blend||px>u+blend||py<y-blend||py>v+blend)return 0
    const within=inside(f.points,point)
    if(mode==='fixed')return within?rise+(px-mx)*sx+(py-my)*sy:0
    if(peak){
      const depth=blend+(within?1:-1)*edgeDistance(f.points,point)
      if(depth<=0)return 0
      return rise*smooth(depth/(depth+dist(point,peak)))
    }
    const t=clamp(((px-a[0])*dx+(py-a[1])*dy)/span)
    let height=rise*t
    if(crest){
      // Each leg goes from its own outside height to the same peak.
      // Only the perimeter of the complete edit blends back to the survey.
      const base=t<crest?f.startRise:f.endRise
      const progress=t<crest?t/crest:(1-t)/(1-crest)
      height=base+(rise-base)*easeGrade(progress,f.smoothness/200)
    }
    if(!height||within)return height
    return height*smooth(clamp(1-edgeDistance(f.points,point)/blend))
  }
}
