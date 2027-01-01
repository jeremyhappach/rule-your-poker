import {playableLie} from './lie.mjs'
import {modern,profile} from './discs.mjs'
import {inside,check,elevation,grade} from '../hillCountry/rules.mjs'
import {dist,pin,trees,bounds,tee,height,slope,rough,par,clamp,courseId} from './course.mjs'
import {historicField} from './historic.mjs'
import {lowerField} from './lower/engine.mjs'
import {classic,ledgestone} from './rounds.mjs'
import {isLower,CLASSIC_WOODS,isHistoricBradley,OPEN_FAIRWAYS,ADJUSTABLE_LOFT,FIXED_PUTT,PARK_WOODS} from './identity.mjs'

function parkTrees({trees,pin}){
  // Work in survey yards. Leave the throwing line, pad and basket open,
  // then keep spaced groups along both edges and a looser outer grove.
  const kept=[]
  for(const tree of trees){
    const [x,y]=tree
    if(Math.hypot(x,y)<10||Math.hypot(x,y-pin[1])<8)continue
    if(y>=0&&y<=pin[1]&&Math.abs(x)<5.5)continue
    const spacing=9.5
    if(kept.some(([u,v])=>Math.hypot(x-u,y-v)<spacing))continue
    kept.push(tree)
  }
  return kept
}

// Survey objects are cached. Never stamp a match's rules on a shared hole.
export function withRoundRules(field,settings){
  const {putt,woods,loft}=settings??{}
  const historic=field.course===classic.key||isLower(field.revision)
  check(isHistoricBradley(woods)===historic&&(!(isLower(woods)||isLower(field.revision))||woods===field.revision),'Bradley revision mismatch')
  const custom=settings?.discFlight!==undefined
  if(custom)check(modern(settings),'Unknown flight profile')
  if(putt===undefined&&woods===undefined&&loft===undefined&&!custom)return field
  const result={...field,...(custom?profile(settings.difficulty,settings.discFlight):{})}
  if(loft!==undefined){
    check(loft===ADJUSTABLE_LOFT,'Unknown launch model')
    result.loft=loft
  }
  if(putt!==undefined){
    check(putt===FIXED_PUTT,'Unknown putt version')
    result.putt=putt
  }
  if(isHistoricBradley(woods)){
    result.woods=woods
    if(woods===OPEN_FAIRWAYS){
      check(Array.isArray(field.cleared),'Missing Bradley fairway survey')
      const removed=new Set(field.cleared)
      result.inventory=field.inventory.filter(tree=>!removed.has(tree.id))
      result.trees=[...result.inventory.map(tree=>tree.collider),...field.bush.columns]
    }
  }else if(woods!==undefined){
    check(woods===PARK_WOODS&&field.course===ledgestone.key,'Unknown tree layout')
    result.woods=woods
    result.trees=parkTrees(field)
  }
  return result
}

export const timberField={number:1,course:courseId,feet:285,par,tee,pin,trees,bounds,height,slope,rough}

const side=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
function crosses(line,p){
  // Count crossings from a known in-bounds point. A flight can cross the
  // same edge twice and finish legally. The final lie determines the penalty.
  let parity=false
  const origin=[0,clamp(p[1],0,line.limit)]
  let a=line.points[0],left=side(origin,p,a)>0
  for(let i=1;i<line.points.length;i++){
    const b=line.points[i],right=side(origin,p,b)>0
    if(left!==right&&(side(a,b,p)>0)!==(side(a,b,origin)>0))parity=!parity
    a=b;left=right
  }
  return parity
}
export function fieldFor(data){
  if(!data)return timberField
  if(isLower(data.revision))return lowerField(data)
  if(data.revision===CLASSIC_WOODS)return historicField(data)
  const {number,feet,par,survey,roads,trees,water,lines}=data
  const expected=ledgestone.holes[number-1]
  check(expected&&expected.feet===feet&&par===expected.par)
  const length=feet/3
  const info={shotModel:'contact/1',surveyed:true,terrain:{survey}}
  const margins=[[-59,-23],[59,-23],[59,length+34],[-59,length+34]]
  const boundaries=roads.map(points=>({points,limit:length}))
  const waterEdges=water.map(points=>({points,limit:length}))
  function hazard(p){
    if(boundaries.some(line=>crosses(line,p)))return number===1?'path':'road'
    for(const edge of waterEdges){
      if(inside(edge.points,p)||number!==16&&crosses(edge,p))return 'creek'
    }
    return null
  }
  const at=(x,y)=>elevation(info,[x,y])
  return {course:ledgestone.key,number,feet,par,tee:[0,0],pin:[0,length],trees,
    height:at,slope:p=>grade(info,p),bounds:margins,lines,water,roads,hazard,
    rough:(x,y)=>Math.abs(x)>14&&dist([x,y],[0,length])>10}
}

// Preserve the actual resting point in the replay. Apply relief to the next
// lie once, from the last legal part of the flight, including ground travel.
export function finishLie(field,shot){
  const result=boundaryLie(field,shot)
  if(result.holed)return result
  const after=playableLie(field,result.after)
  if(after===result.after)return result
  return {...result,landing:result.landing??result.after,after,remaining:dist(after,field.pin)}
}
function boundaryLie(field,shot){
  if(shot.holed||!field.hazard)return shot
  const hazard=field.hazard(shot.after)
  if(!hazard)return shot
  const valid=p=>!field.hazard(p)&&inside(field.bounds,p)
  let lie=shot.before,illegal=shot.after
  for(let i=shot.trace.length-1;i>=0;i--){
    const p=shot.trace[i].slice(1,3)
    if(valid(p)){lie=p;break}
    illegal=p
  }
  for(let i=0;i<16;i++){
    const mid=lie.map((v,j)=>(v+illegal[j])/2)
    if(valid(mid))lie=mid
    else illegal=mid
  }
  const delta=dist(lie,shot.before)
  const mark=lie.map((v,j)=>v+(shot.before[j]-v)*Math.min(1,1.09361/(delta||1)))
  const after=valid(mark)?mark:lie
  const events=shot.events.concat({kind:hazard,ms:shot.trace.at(-1)[0],p:shot.after})
  return {...shot,hazard,penalty:1,landing:shot.after,events,after,remaining:dist(after,field.pin)}
}
