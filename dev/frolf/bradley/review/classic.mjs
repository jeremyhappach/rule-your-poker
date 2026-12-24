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

export function classicField(layout,data,survey){
  const [tee,end]=layout.holes[1]
  if(layout.version!==data.version||JSON.stringify(layout.box)!==JSON.stringify(survey.box)||
      dist(tee,data.ends[0])||dist(end,data.ends[1]))throw Error('Regenerate the inventory for this layout.')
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
  const bush=guardBush(pin)
  const trees=[...inventory.map(t=>t.collider),...bush.columns]
  const bounds=[[-58,-30],[58,-30],[58,pin[1]+40],[-58,pin[1]+40]]
  const bearing=(Math.atan2(dx,-dy)*180/Math.PI+360)%360
  return {course:layout.version,number:2,feet,pin,tee:[0,0],ref,bearing,mapPoint,local,
    lines,roads:[],water:[],height,slope,bounds,trees,inventory,bush,rough:()=>false,
    loft:ADJUSTABLE_LOFT,putt:FIXED_PUTT}
}

export function vegetationHit(field,event){
  if(event.kind!=='tree')return null
  return field.bush.columns.some(([x,y,r])=>Math.hypot(event.p[0]-x,event.p[1]-y)<r+.15)?'Bush':'Trunk'
}
