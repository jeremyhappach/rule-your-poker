import {dist,bearing,check} from '../../hillCountry/rules.mjs'
import {lowerLayout} from '../rounds.mjs'
import {LOWER_855,LOWER_910} from '../identity.mjs'
import {interior,levelMask,modeOf,terrainSample} from './grading.mjs'

export const times=(p,f)=>p.map(v=>v*f)
export const ft=p=>times(p,3)
export const yd=p=>times(p,1/3)
export const turn=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[1]*Math.cos(a)+p[0]*Math.sin(a)]
const rad=Math.PI/180
export function axes([x,y],pin){
  const angle=bearing([x,y],pin)*rad
  return {angle,local:([u,v])=>yd(turn([u-x,v-y],angle)),world:p=>turn(ft(p),-angle).map((v,i)=>v+(i?y:x))}
}
// Native USGS survey crop. Signed byte deltas in tenths of a foot,
// with -128 escaping to a full little-endian sample for steep changes.
function groundGrid({left,top,width,height,grid}){
  const bytes=atob(grid),samples=new Int16Array(width*height)
  let at=0,value=0
  for(let i=0;i<samples.length;i++){
    const d=bytes.charCodeAt(at++)<<24>>24
    value=d===-128?(bytes.charCodeAt(at++)|bytes.charCodeAt(at++)<<8)<<16>>16:value+d
    samples[i]=value
  }
  check(at===bytes.length,'Incomplete Lower Bradley terrain')
  return ([x,y])=>{
    const u=Math.max(0,Math.min(width-1,(x+99)/2-left))
    const v=Math.max(0,Math.min(height-1,(4999-y)/2-top))
    const i=Math.min(width-2,Math.floor(u)),j=Math.min(height-2,Math.floor(v))
    const row=k=>samples[k*width+i]*(1+i-u)+samples[k*width+i+1]*(u-i)
    return (row(j)*(1+j-v)+row(j+1)*(v-j))/10
  }
}

const surveys=new WeakMap()
export function terrainFor(project){
  if(!surveys.has(project))surveys.set(project,groundGrid(project.terrain))
  return surveys.get(project)
}

// Stand membership is baked per hole. A cleared site or individual edit
// cannot be repopulated when the same patch is viewed from another tee.
export function lowerHoles(project){
  const revision=project.version===910?LOWER_910:LOWER_855
  const layout=lowerLayout(revision)
  check(project.id==='bradley-lower'&&[855,910].includes(project.version)&&project.holes.length===18,'Unknown Lower Bradley course')
  return project.holes.map(({number,feet,par},i)=>{
    const h=layout.holes[i]
    check(number===h.number&&feet===h.feet&&par===h.par,'Lower Bradley scorecard mismatch')
    return {revision,number,feet,par,project}
  })
}

export function visibleTo(p,n){
  return [...p.features.filter(f=>!f.hole||f.hole===n),...hole(p,n).trees.map(i=>p.plants[i])]
}
export const hole=(p,n)=>p.holes[n-1]
export function active(p,n,k){
  const list=p.features.filter(f=>f.hole===n&&f.kind===k)
  return list.find(f=>f.id===hole(p,n)[k])??list[0]
}
export function line(p,n){
  const a=active(p,n,'tee'),b=active(p,n,'target'),route=active(p,n,'route')
  if(!a||!b)return []
  const start=a.points[0],end=b.points[0]
  const pts=route?.points.slice()??[]
  if(pts.length&&p.features.some(f=>f.hole===n&&f.kind==='tee'&&dist(pts[0],f.points[0])<.1))pts.shift()
  if(pts.length&&p.features.some(f=>f.hole===n&&f.kind==='target'&&dist(pts.at(-1),f.points[0])<.1))pts.pop()
  return [start,...pts,end]
}
export function elevationAt(p,n,survey){
  const flat=!!hole(p,n).flatSurvey
  const datum=flat?survey(active(p,n,'tee').points[0]):null
  const ground=point=>datum??survey(point)
  const patches=[],areas=[]
  for(const f of p.features){
    if(f.hole&&f.hole!==n||!['terrain','slope'].includes(f.kind))continue
    if(modeOf(f)!=='flat')patches.push(terrainSample(f))
    else if(!flat)areas.push({id:f.id,level:survey(interior(f.points)),weight:levelMask(f)})
  }
  // Resolve overlapping flat areas in drawing order before adding any
  // authored grades. Switching the survey off bypasses only the base relief.
  return point=>{
    const z=ground(point)
    let delta=0
    for(const area of areas)delta+=(area.level-z-delta)*area.weight(point)
    for(const patch of patches)delta+=patch(point)
    return z+delta
  }
}
