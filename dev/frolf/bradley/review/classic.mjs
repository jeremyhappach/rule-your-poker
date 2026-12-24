// Review-only field. It has no match hash or database registration.
import {dist,heights,toMap} from './map.mjs'
import {ADJUSTABLE_LOFT,FIXED_PUTT} from '../../../../src/lib/frolf/identity.mjs'

function guardBush(pin) {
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
  return {x,y,base,front,back,half,outer,walls,ceiling,eave,ridge,sweep}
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

export function classicField(layout,inventoryData,survey,previous=false){
  const [current,end]=layout.holes[1],original=inventoryData.previous
  const tee=previous?layout.previous.tee:current,data=previous?original:inventoryData
  if(layout.version!==inventoryData.version||layout.previous.version!==original?.version||
      JSON.stringify(layout.box)!==JSON.stringify(survey.box)||
      dist(current,inventoryData.ends[0])||dist(end,inventoryData.ends[1])||
      dist(layout.previous.tee,original.ends[0])||dist(end,original.ends[1]))
    throw Error('Regenerate the inventory for this layout.')
  const feet=data.feet,pin=[0,feet/3],ref={tee,pin:end,length:feet}
  const units=dist(tee,end),dx=(end[0]-tee[0])/units,dy=(end[1]-tee[1])/units
  const k=pin[1]/units
  const local=([x,y])=>[(-(x-tee[0])*dy+(y-tee[1])*dx)*k,((x-tee[0])*dx+(y-tee[1])*dy)*k]
  const mapPoint=p=>toMap(ref,p)
  const ground=heights(survey.relief),datum=ground(tee)
  function height(x,y){
    const z=ground(mapPoint([x,y]))
    if(z===null)throw Error('Outside the Bradley elevation survey.')
    return (z-datum)/3
  }
  const slope=([x,y])=>[(height(x+.1,y)-height(x-.1,y))*500,(height(x,y+.1)-height(x,y-.1))*500]
  const lines=Object.values(layout.roads).map(line=>['service',line.map(local)])
  // Remove likely branches over pavement. Roads are a surface reference,
  // not evidence of a historical out-of-bounds rule.
  function onDrive([x,y]){
    return lines.some(([,points])=>points.slice(1).some(([u,v],i)=>{
      const [a,b]=points[i],p=u-a,q=v-b
      const t=Math.min(1,Math.max(0,((x-a)*p+(y-b)*q)/(p*p+q*q)))
      return Math.hypot(x-a-p*t,y-b-q*t)<3
    }))
  }
  const inventory=[]
  for(const t of data.trees){
    const [x,y]=t.stem.map(v=>v/3)
    if(onDrive([x,y]))continue
    // Diameter is a proxy, never a measured stem width or age.
    const r=Math.min(.39,Math.max(.14,t.radius/60))
    inventory.push({...t,collider:[x,y,r,t.height/3]})
  }
  // Keep the guard rooted to the same survey coordinates as the first
  // review, even when the new tee changes the bearing of the fairway.
  const bush=guardBush([0,original.feet/3])
  if(!previous){
    const old={tee:layout.previous.tee,pin:end,length:original.feet}
    const move=p=>local(toMap(old,p))
    bush.center=move(bush.center)
    bush.columns=bush.columns.map(([x,y,r,h])=>[...move([x,y]),r,h])
  }
  const passage=previous?null:crestPassage(height)
  const trees=[...inventory.map(t=>t.collider),...bush.columns]
  const bounds=[[-58,-30],[58,-30],[58,pin[1]+40],[-58,pin[1]+40]]
  const bearing=(Math.atan2(dx,-dy)*180/Math.PI+360)%360
  return {course:data.version,number:2,feet,pin,tee:[0,0],ref,bearing,mapPoint,local,passage,sweep:passage?.sweep,
    lines,roads:[],water:[],height,slope,bounds,trees,inventory,bush,rough:()=>false,
    loft:ADJUSTABLE_LOFT,putt:FIXED_PUTT}
}

export function vegetationHit(field,event){
  if(event.kind!=='tree')return null
  return field.bush.columns.some(([x,y,r])=>Math.hypot(event.p[0]-x,event.p[1]-y)<r+.15)?'Bush':'Trunk'
}
