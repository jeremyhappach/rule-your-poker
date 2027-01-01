import {discRadius,dist,bearing as aimBearing} from './course.mjs'
import {CLASSIC_WOODS} from './identity.mjs'
import {classic} from './rounds.mjs'
import {check} from '../hillCountry/rules.mjs'

export function toMap(ref,[x,y]){
  const [a,b]=ref.tee,dx=ref.pin[0]-a,dy=ref.pin[1]-b
  const scale=3/ref.length
  return [a+scale*(dx*y-dy*x),b+scale*(dy*y+dx*x)]
}

export function heights({side,step=4,feet10,x:x0=0,y:y0=0,width=side,height=side}){
  const bytes=Uint8Array.from(atob(feet10),x=>x.charCodeAt(0)),view=new DataView(bytes.buffer)
  const read=(x,y)=>view.getInt16(2*(y*width+x),true)/10
  return ([x,y])=>{
    const u=x/step-x0,v=y/step-y0
    if(u<0||v<0||u>width-1||v>height-1)return null
    const i=Math.min(Math.floor(u),width-2),j=Math.min(Math.floor(v),height-2)
    const row=k=>read(i,k)*(i+1-u)+read(i+1,k)*(u-i)
    return row(j)*(j+1-v)+row(j+1)*(v-j)
  }
}

const decoded=new WeakMap()
function surface(relief){
  if(!decoded.has(relief))decoded.set(relief,heights(relief))
  return decoded.get(relief)
}

export function guardBush(pin) {
  // Player memory, estimated footprint. Overlapping short collision columns
  // stay within the flight model's broad-phase radius even at driver speed.
  const center=[-5/3,pin[1]-17/3],columns=[]
  for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
    const d=(i/3.3)**2+(j/2.4)**2
    if(d>1)continue
    columns.push([center[0]+i*.75,center[1]+j*.75,.59,1.45+2.35*Math.sqrt(1-d)])
  }
  return {center,columns}
}

// Clip a flight step against a convex solid. Each plane has an outward
// unit normal and an offset. Expand by the disc radius before clipping.
function intersect(planes,x,y,z,dx,dy,dz,r){
  let enter=-Infinity,leave=1,normal
  for(const plane of planes){
    const [a,b,c,d]=plane
    const gap=a*x+b*y+c*z-d-r,step=a*dx+b*dy+c*dz
    if(Math.abs(step)<1e-10){
      if(gap>0)return
      continue
    }
    const t=-gap/step
    if(step>0)leave=Math.min(t,leave)
    else if(t>enter){enter=t;normal=plane}
    if(enter>leave)return
  }
  if(enter>=-1e-8)return {fraction:Math.max(0,enter),normal:normal.slice(0,3)}
}

// Player recollection, in yards. The DEM supplies grade only. Both end
// faces are open below the roof. The mesh uses these same cross sections.
export function crestPassage(height){
  const x=.25,y=50,front=y-3,back=y+3,half=5/3,outer=half+.25
  const base=height(x,y),ceiling=base+10/3,eave=ceiling+.2,ridge=eave+.8
  const walls=[[x-outer,x-half],[x+half,x+outer]]
  const sides=(a,b)=>[[-1,0,0,-a],[1,0,0,b],[0,-1,0,-front],[0,1,0,back]]
  const solids=walls.map(([a,b])=>({kind:'wall',planes:[...sides(a,b),[0,0,1,ceiling]]}))
  const slope=(ridge-eave)/outer
  solids.push({kind:'roof',planes:[...sides(x-outer,x+outer),[0,0,-1,-ceiling],
    ...[-slope,slope].map(s=>[s,0,1,ridge+s*x].map(n=>n/Math.hypot(s,1)))]})
  function sweep(u,v,z,du,dv,dz,r){
    if(Math.max(v,v+dv)<front-r||Math.min(v,v+dv)>back+r||
       Math.max(u,u+du)<x-outer-r||Math.min(u,u+du)>x+outer+r)return
    let first
    for(const {kind,planes} of solids){
      const hit=intersect(planes,u,v,z,du,dv,dz,r)
      if(hit&&(!first||hit.fraction<first.fraction))first={kind,...hit}
    }
    return first
  }
  function blocked(u,v,z,r){
    return solids.some(({planes})=>planes.every(([a,b,c,d])=>a*u+b*v+c*z<=d+r))
  }
  return {x,y,base,front,back,half,outer,walls,ceiling,eave,ridge,sweep,blocked}
}

export function passageResult({passage},shot){
  if(!passage)return
  const contact=shot.events.find(e=>e.kind==='wall'||e.kind==='roof')
  if(contact)return contact.kind==='wall'?'Hit wall':'Hit roof'
  const {front,back,x,half,outer,ceiling}=passage
  // Require both crossings so a throw stopping inside does not count.
  function crossing(y){
    const i=shot.trace.findIndex(row=>row[2]>=y)
    if(i<=0)return
    const [,a,b,c]=shot.trace[i-1],[,u,v,w]=shot.trace[i]
    const t=(y-b)/(v-b),side=a+t*(u-a)-x
    if(side < -outer)return 'Left of passage'
    if(side > outer)return 'Right of passage'
    if(c+t*(w-c)>ceiling)return 'Over roof'
    if(Math.abs(side)<half)return 'Through passage'
  }
  const start=crossing(front),end=crossing(back)
  if(start===end)return start
}

function surveyFrame({ends:[tee,end],feet}){
  const units=dist(tee,end),dx=(end[0]-tee[0])/units,dy=(end[1]-tee[1])/units
  const k=(feet/3)/units
  const local=([x,y])=>[(-(x-tee[0])*dy+(y-tee[1])*dx)*k,((x-tee[0])*dx+(y-tee[1])*dy)*k]
  return {local,dx,dy}
}

// park/1998-2. Half-widths in feet along the reviewed routes, including
// both legs of 5 and 7. Keep the passage on 2, the ring on 4, the guarded
// green on 6 and the wooded drop on 9. Hole 10 opens out after the drop.
const fairwayFeet=[30,5,14,12,14,11,12,15,6,20,15,15,17,14,14,14,14,15]
function fairwayExclusions(holes){
  // A stem can appear in several holes. Decide once across the whole park
  // before a client selects a single hole or a back-nine start.
  const excluded=new Set()
  for(const h of holes){
    const {local}=surveyFrame(h)
    const path=h.route.map(p=>local(p).map(n=>3*n))
    const width=fairwayFeet[h.number-1]
    function clearance([x,y]){
      let gap=Infinity
      for(let i=1;i<path.length;i++){
        const [u,v]=path[i-1],a=path[i][0]-u,b=path[i][1]-v
        const t=Math.max(0,Math.min(1,((x-u)*a+(y-v)*b)/(a*a+b*b)))
        gap=Math.min(gap,Math.hypot(x-u-a*t,y-v-b*t))
      }
      return gap
    }
    for(const tree of h.trees){
      if(h.number===6&&dist(tree.stem,[0,h.feet])<12)continue
      // Reserve room for trunk and disc. On 1 allow for offset crown
      // centers and the full modeled spread over the tee and approach.
      if(clearance(tree.stem)<width+3*(trunkRadius(tree)+discRadius)||
         h.number===1&&clearance(tree.center)<width+1.55*tree.radius)excluded.add(tree.id)
    }
  }
  return excluded
}
const trunkRadius=t=>Math.min(.39,Math.max(.14,t.radius/60))

// A single grid is shared by all 18 views. The course file is independent
// of imagery and each saved round selects its revision before loading it.
export function historicHoles({holes,relief,previous}){
  check(holes.length===18&&relief&&previous,'Missing Bradley survey')
  const second=holes[1]
  const landmarks={previous,second:{tee:second.ends[0],pin:second.ends[1],length:second.feet},mulch:holes[7].ends[1]}
  const excluded=fairwayExclusions(holes)
  return holes.map((h,i)=>{
    check(h.number===i+1&&h.revision===CLASSIC_WOODS&&h.feet===classic.holes[i].feet&&h.par===classic.holes[i].par,'Unknown Bradley survey')
    return {...h,relief,landmarks,cleared:h.trees.filter(t=>excluded.has(t.id)).map(t=>t.id)}
  })
}

export function historicField(data){
  const {number,par,lines,ends:[tee,end],landmarks:{previous,second,mulch}}=data
  const feet=data.feet,pin=[0,feet/3],ref={tee,pin:end,length:feet}
  const {local,dx,dy}=surveyFrame(data)
  const mapPoint=p=>toMap(ref,p)
  const ground=surface(data.relief),datum=ground(tee)
  function height(x,y){
    const z=ground(mapPoint([x,y]))
    if(z===null)throw Error('Outside the Bradley elevation survey.')
    return (z-datum)/3
  }
  const slope=([x,y])=>[(height(x+.1,y)-height(x-.1,y))*500,(height(x,y+.1)-height(x,y-.1))*500]
  const visible=([x,y])=>Math.abs(x)<68&&y>-41&&y<pin[1]+50
  const inventory=data.trees.map(t=>{
    const r=trunkRadius(t)
    return {...t,collider:[t.stem[0]/3,t.stem[1]/3,r,t.height/3]}
  })
  const guard=p=>local(toMap(previous,p))
  const bush=guardBush([0,previous.length/3])
  bush.center=guard(bush.center)
  bush.columns=visible(bush.center)?bush.columns.map(([x,y,r,h])=>[...guard([x,y]),r,h]):[]
  // Project the same structure into adjacent holes, including its collision
  // planes. Only the second hole follows the passage with the chase camera.
  const project=p=>number===2?p:local(toMap(second,p))
  const center=project([.25,50])
  const structure=visible(center)?crestPassage((x,y)=>height(...project([x,y]))):null
  let sweep=structure?.sweep
  if(structure&&number!==2){
    const [u,v]=project([0,0]),[a,b]=project([1,0])
    const scale=Math.hypot(a-u,b-v),cos=(a-u)/scale,sin=(b-v)/scale
    structure.project=project
    const rotate=(x,y)=>[(x*cos+y*sin)/scale,(y*cos-x*sin)/scale]
    const blocked=structure.blocked
    structure.blocked=(x,y,z,r)=>blocked(...rotate(x-u,y-v),z,r)
    sweep=(x,y,z,dx,dy,dz,r)=>{
      const hit=structure.sweep(...rotate(x-u,y-v),z,...rotate(dx,dy),dz,r)
      if(!hit)return
      const [i,j,k]=hit.normal
      return {...hit,normal:[i*cos-j*sin,i*sin+j*cos,k]}
    }
  }
  const trees=[...inventory.map(t=>t.collider),...bush.columns]
  const bounds=[[-58,-30],[58,-30],[58,pin[1]+40],[-58,pin[1]+40]]
  const bearing=(Math.atan2(dx,-dy)*180/Math.PI+360)%360
  const teeAim=data.route.length>2?aimBearing([0,0],local(data.route[1])):0
  return {course:classic.key,teeAim,number,par,feet,pin,tee:[0,0],ref,bearing,mapPoint,local,
    passage:number===2?structure:null,structure,sweep,mulch:local(mulch),
    lines,roads:[],water:[],height,slope,bounds,trees,inventory,cleared:data.cleared,bush,rough:()=>false}
}
