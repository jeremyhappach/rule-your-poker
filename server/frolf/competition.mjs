import {readFileSync} from 'node:fs'
import {check} from '../../src/lib/hillCountry/rules.mjs'
import {version,windOptions} from '../../src/lib/frolf/course.mjs'
import {BRADLEY,TIMBER,isHistoricBradley,isLower,LOWER_910} from '../../src/lib/frolf/identity.mjs'
import {fieldFor,withRoundRules} from '../../src/lib/frolf/field.mjs'
import {checkLoft,isPutt,validAngle} from '../../src/lib/frolf/flight.mjs'
import {discFor,modern,validBag,throwStyles,shotModes} from '../../src/lib/frolf/discs.mjs'
import {playableLie} from '../../src/lib/frolf/lie.mjs'
import {resolveThrow,timingFor} from '../../src/lib/frolf/throws.mjs'
import {rules,fields98,lowerBase} from './round.mjs'

const data=JSON.parse(readFileSync(new URL('../../dev/frolf/bradley/ledgestone-2025.json',import.meta.url)))
rules(data)
export const bradley={id:'bradley-ledgestone',version:2025,hash:BRADLEY,rules:version,name:'Bradley Park',holes:data}
export const timberCourse={id:'timber-hollow',version:1,hash:TIMBER,rules:version,name:'Timber Hollow',holes:[null]}
const fields=data.map(fieldFor)
export function discLayout(course,settings){
  if(!isHistoricBradley(settings?.woods))return course
  check(course===bradley,'Unknown Bradley revision')
  if(isLower(settings.woods))return {id:'bradley-lower',version:settings.woods===LOWER_910?910:855}
  return {id:'bradley-1998',version:1998}
}
const parkField=(settings,index)=>isLower(settings?.woods)?lowerBase(index,settings.woods):
  (isHistoricBradley(settings?.woods)?fields98:fields)[index]
export function freezeDisc(c,tee,pin,index,settings){
  const single=settings.rounds===1
  check(tee===0&&pin===0&&Number.isInteger(index)&&index>=0&&index<c.holes.length)
  check(c===bradley||c===timberCourse&&single)
  const layout=discLayout(c,settings)
  const field=c===bradley?parkField(settings,index):fieldFor()
  const round={rounds:settings.rounds,side:settings.side,...(single?{number:index+1}:{})}
  const rules=withRoundRules(field,settings)
  if(rules.putt)round.putt=rules.putt
  if(rules.woods)round.woods=rules.woods
  if(rules.loft)round.loft=rules.loft
  if(modern(rules))Object.assign(round,{discFlight:rules.discFlight,difficulty:rules.difficulty})
  return {course:c.name,courseId:layout.id,version:layout.version,hash:c.hash,rules:version,
    teeIndex:0,tee:{name:c.name,at:[0,0]},pin:field.pin,number:index+1,surveyed:true,round}
}
export const discField=h=>withRoundRules(h.hash===TIMBER?fieldFor():parkField(h.round,h.number-1),h.round)
export function beginDisc(h,c,r,now,prior){
  const {bag,...club}=r.club??{}
  const {disc,angle,style,loft,shotMode}=club
  const field=discField(h)
  check(shotModes(field)===(shotMode!==undefined))
  const putt=isPutt(playableLie(field,c.ball.p),disc,field,shotMode)
  check(Object.keys(club).every(k=>['disc','angle','style','loft','shotMode'].includes(k))&&discFor(field,disc)&&validAngle(angle,field)&&
    throwStyles(field,putt).includes(style)&&Number.isFinite(r.aim)&&Math.abs(r.aim)<=360)
  const {passMs,endMs}=timingFor(field,disc)
  checkLoft(loft,field,putt)
  if(modern(field)){
    const locked=c.bag??prior
    check(validBag(bag,field)&&bag.includes(disc)&&(!locked||locked.every((id,i)=>bag[i]===id)),'Invalid round bag')
    c.bag=[...bag]
  }else check(bag===undefined)
  return {key:r.key,at:now,club,aim:r.aim,due:now+(putt?passMs:endMs)+600}
}
export function throwDisc(h,c,a,r,now,draw){
  const field=discField(h),lie=playableLie(field,c.ball.p),putt=isPutt(lie,a.club.disc,field,a.club.shotMode)
  const tap=putt?r.powerTap:r.accuracyTap
  check(tap<=now-a.at+600&&(!putt||r.accuracyTap==null))
  const input={...a.club,aim:a.aim,powerMs:r.powerTap,...(putt?{}:{releaseMs:r.accuracyTap})}
  const shot=resolveThrow(lie,windOptions[0],input,field,draw)
  // The immutable prior card remains the ledger origin. Keep the physical
  // release separately so replay can render a recovered historical lie.
  if(lie!==c.ball.p){shot.before=c.ball.p;shot.releaseFrom=lie}
  // Store resolved frames. Never broadcast raw timing taps to an opponent.
  const {input:ignored,...event}=shot
  return {penalty:0,...event}
}
