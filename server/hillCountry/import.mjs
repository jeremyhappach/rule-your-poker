import {isDisc} from '../../src/lib/frolf/identity.mjs'
import {bradley,timberCourse,freezeDisc,discLayout} from '../frolf/competition.mjs'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {check,version,inside,surface,dist} from '../../src/lib/hillCountry/rules.mjs'
import {MOUNT,PEORIA,COYOTE,OLMOS,peoriaArea,isGolfRound,roundCard} from '../../src/lib/hillCountry/rounds.mjs'

const count=(n,max=9999)=>Number.isInteger(n)&&n>0&&n<=max
const vec=(v,lim=1200)=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=lim)
const label=s=>typeof s==='string'&&/^[a-zA-Z0-9 .’'-]{1,48}$/.test(s)
function polygon(a,max=160) {
  check(Array.isArray(a)&&a.length>=3&&a.length<=max&&a.every(p=>vec(p)),'Invalid polygon')
  let area=0
  const side=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
  for(let i=0;i<a.length;i++){
    const p=a[i],q=a[(i+1)%a.length]
    area+=side([0,0],p,q)
    check(dist(p,q)>.01,'Duplicate vertex')
    for(let j=i+2;j<a.length;j++){
      if(i===0&&j===a.length-1)continue
      const r=a[j],s=a[(j+1)%a.length]
      check(side(p,q,r)*side(p,q,s)>0||side(r,s,p)*side(r,s,q)>0||
        [0,1].some(k=>Math.max(p[k],q[k])<Math.min(r[k],s[k])||Math.max(r[k],s[k])<Math.min(p[k],q[k])),'Self-intersection')
    }
  }
  check(Math.abs(area)>1,'Empty surface')
}
export function validate(c) {
  return validatePackage(c,160000)
}
function validatePackage(c,limit) {
  check(JSON.stringify(c).length<=limit&&c.schema===1&&c.rules===version&&c.units==='yd','Unsupported format')
  check(typeof c.id==='string'&&/^[a-z][a-z0-9-]{1,39}$/.test(c.id)&&count(c.version)&&label(c.name)&&label(c.theme),'Course identity')
  check(count(c.meterMs,2400)&&c.meterMs>=700&&vec(c.wind,25),'Invalid pace or wind')
  check(Array.isArray(c.holes)&&count(c.holes.length,18),'Holes')
  for(const [i,h] of c.holes.entries()){
    check(h.putting===undefined||h.putting==='power','Unknown putting configuration')
    check(h.shotModel===undefined||h.shotModel==='contact/1','Unknown shot model')
    if(h.shotModel){
      const {mounds,green}=h.terrain??{}
      check(h.putting==='power'&&h.revision>=3&&Array.isArray(mounds)&&mounds.length<=32&&
        mounds.every(m=>Array.isArray(m)&&m.length===5&&m.every(Number.isFinite)&&m[2]>=1&&m[3]>=1&&Math.abs(m[4])<=30)&&
        Array.isArray(green)&&green.length===5&&green.every(Number.isFinite)&&Math.abs(green[3])<=1&&green[4]>=1,'Bad terrain')
    }
    check(h.number===i+1&&count(h.revision)&&[3,4,5].includes(h.par)&&count(h.handicap,18),'Hole identity')
    for(const a of [h.bounds,h.green,h.fairway,...h.fairwayIslands??[],...h.rough,...h.sand,...h.water])polygon(a,limit>160000?256:160)
    if(h.terrain?.survey!==undefined){
      const {x,y,width,height,yards1024}=h.terrain.survey??{}
      check(h.shotModel==='contact/1'&&vec([x,y])&&count(width)&&count(height)&&width>=5&&height>=5&&
        h.bounds.every(([u,v])=>u>=x+2&&v>=y+2&&u<=x+width-3&&v<=y+height-3)&&
        typeof yards1024==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(yards1024)&&
        Buffer.byteLength(yards1024,'base64')===width*height*2&&yards1024.length%4===0,'Invalid elevation grid')
    }
    check([h.green,h.fairway,...h.fairwayIslands??[],...h.rough,...h.sand,...h.water].every(a=>a.every(p=>inside(h.bounds,p))),'Surface outside course')
    check(h.pins.length&&h.pins.every(p=>vec(p)&&surface(h,p)==='green'),'Bad pin')
    check(h.tees.length&&h.tees.every(t=>label(t.name)&&vec(t.at)&&count(t.yards,900)&&['fairway','rough'].includes(surface(h,t.at))&&dist(t.at,h.pins[0])<=t.yards+5),'Bad tee')
    check((!h.water.length||h.relief.length)&&h.relief.every(p=>vec(p)&&['rough','fairway'].includes(surface(h,p))),'Bad relief')
    check(vec(h.slope,4)&&h.elevation.length>1&&h.elevation.every((p,j)=>vec(p)&&(!j||h.elevation[j-1][0]<p[0])),'Terrain')
    check(h.trees.every(a=>a.length===4&&vec(a.slice(0,2))&&a.slice(2).every(v=>Number.isFinite(v)&&v>0&&v<45))&&h.landmarks.every(m=>label(m.name)&&vec(m.at)),'Landmarks')
  }
  return {...c,hash:createHash('sha256').update(JSON.stringify(c)).digest('hex')}
}
export function freeze(c,tee=0,pin=0,index=0,settings={rounds:18,side:'front'}){
  if(isDisc(c.hash))return freezeDisc(c,tee,pin,index,settings)
  const h=c.holes[index]
  check(h&&Number.isInteger(index),'Hole index')
  check(Number.isInteger(tee)&&h.tees[tee]&&Number.isInteger(pin)&&h.pins[pin])
  if(isGolfRound(c.hash))return structuredClone(roundCard(c,tee,index+1,settings))
  return structuredClone({...h,course:c.name,courseId:c.id,hash:c.hash,theme:c.theme,version:c.version,rules:c.rules,
    accuracy:h.shotModel==='contact/1'?'return/2':undefined,
    ...(c.id==='mount-hawley'&&c.version===4&&c.holes.length===9?{frontNine:true,scorecard:c.sources.scorecard.holes.slice(0,9)}:{}),
    tee:h.tees[tee],pin:h.pins[pin],meterMs:c.meterMs,wind:c.wind})
}
export const hill=validate(JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/hill-country.json',import.meta.url))))
// Only the checked-in course uses the expanded terrain budget. Uploaded cards
// keep their existing limit. Historical snapshots carry their frozen geometry.
export const hawley=validatePackage(JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/mount-hawley-v4.json',import.meta.url))),4000000)
export const mount=validatePackage(JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/mount-hawley-v5.json',import.meta.url))),5000000)
check(mount.hash===MOUNT,'Survey changed')
export const peoria=validatePackage(JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/peoria-v1.json',import.meta.url))),5000000)
check(peoria.hash===PEORIA,'Peoria survey changed')
export const coyote=validatePackage(JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/coyote-v1.json',import.meta.url))),5000000)
check(coyote.hash===COYOTE,'Coyote Creek survey changed')
export const olmos=validatePackage(JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/olmos-v1.json',import.meta.url))),5000000)
check(olmos.hash===OLMOS,'Olmos Basin survey changed')
export const areaSurveys=peoriaArea.map(({id,hash,tee,pars})=>{
  const course=validatePackage(JSON.parse(readFileSync(new URL('../../src/lib/hillCountry/'+id+'-v1.json',import.meta.url))),5000000)
  check(course.hash===hash&&course.id===id&&course.version===1&&course.holes.length===18&&
    course.holes.every((h,i)=>h.tees.length===1&&h.tees[0].name===tee&&h.par===Number(pars[i])),'Regional survey changed')
  return course
})
export const courseByHash=hash=>[hill,hawley,mount,peoria,coyote,olmos,...areaSurveys,bradley,timberCourse].find(c=>c.hash===hash)

// Live recovery plans repeat the active hole in each future state. Bind a
// compact reference to the immutable survey instead of copying its DEM.
export function reference({courseId,course,hash,version,rules,number,frontNine,round,tee,pin},teeIndex){
  if(round)return {courseId,course,hash,version,rules,number,surveyed:true,teeIndex,round,tee,pin}
  return {courseId,course,hash,version,rules,number,frontNine,teeIndex}
}
export function resolveHole(h){
  if(!(h.frontNine||h.surveyed)||h.terrain)return h
  const c=courseByHash(h.hash)
  const layout=isDisc(h.hash)?discLayout(c,h.round):c
  check(c&&h.courseId===layout.id&&h.version===layout.version&&h.rules===c.rules,'Unknown course version')
  return freeze(c,h.teeIndex,0,h.number-1,h.round)
}
