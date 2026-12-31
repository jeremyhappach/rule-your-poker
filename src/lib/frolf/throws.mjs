import {check,meterPercent,tealCenter,swingDuration} from '../hillCountry/rules.mjs'
import {discFor,modern,shotModes} from './discs.mjs'
import {clamp} from './course.mjs'
import {isPutt,simulate} from './flight.mjs'

// Reuse the Links outward and return passes. No club contact or ball rules.
// The two meter indices select only timing (two passes or a power-only putt).
const meter={meterMs:1200,putting:'power',shotModel:'contact/1',accuracy:'return/2'}
export const passMs=meter.meterMs
export const centerMs=Math.round(passMs*(2-tealCenter/100))
export const endMs=swingDuration(meter,0)
export function timingFor(field,id){
  if(!modern(field))return {passMs,endMs}
  const global={easy:1.2,medium:1,hard:.8}[field.difficulty]
  const demand={Novice:1.08,Intermediate:1,Expert:.92}[discFor(field,id)?.demand]
  check(global&&demand)
  const T=Math.round(passMs*global*demand)
  return {passMs:T,endMs:swingDuration({...meter,meterMs:T},0)}
}
export const position=(ms,T=passMs)=>meterPercent(meter,0,T,ms)
export function strength(ms,putt,T=passMs){
  if(!Number.isFinite(ms)||ms<=0||ms>1.5*T)return
  if(ms>T&&(putt||position(ms,T)<50))return
  return position(ms,T)/100
}

export function resolveThrow(lie,wind,input,field,draw){
  const {disc,style,angle,aim,powerMs,releaseMs,loft,shotMode}=input
  check(shotModes(field)===(shotMode!==undefined))
  check(discFor(field,disc)&&Object.keys(input).every(k=>
    ['disc','style','angle','aim','powerMs','releaseMs','loft','shotMode'].includes(k)))
  const {passMs,endMs}=timingFor(field,disc)
  const putt=isPutt(lie,disc,field,shotMode),power=strength(powerMs,putt,passMs)
  check(power!==undefined)
  if(putt)check(releaseMs===undefined)
  else check(Number.isFinite(releaseMs)&&releaseMs>Math.max(powerMs,passMs)&&releaseMs<=endMs)
  const error=putt?0:clamp((position(releaseMs,passMs)-tealCenter)/12,-1,1)
  return {...simulate(lie,wind,{disc,style,angle,loft,aim,power,error,shotMode},undefined,field,draw),input}
}

export const examples=[
  {disc:'distance',style:'backhand',angle:0,aim:-2,powerMs:1032,releaseMs:centerMs},
  {disc:'mid',style:'backhand',angle:-18,aim:-.5,powerMs:1200,releaseMs:centerMs},
  {disc:'fairway',style:'forehand',angle:18,aim:7,powerMs:1176,releaseMs:centerMs}
]
