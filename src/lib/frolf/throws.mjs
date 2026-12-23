import {check,meterPercent,tealCenter,swingDuration} from '../hillCountry/rules.mjs'
import {bag,clamp} from './course.mjs'
import {isPutt,simulate} from './flight.mjs'

// Reuse the Links outward and return passes. No club contact or ball rules.
// The two meter indices select only timing (two passes or a power-only putt).
const meter={meterMs:1200,putting:'power',shotModel:'contact/1',accuracy:'return/2'}
export const passMs=meter.meterMs
export const centerMs=Math.round(passMs*(2-tealCenter/100))
export const endMs=swingDuration(meter,0)
export const position=ms=>meterPercent(meter,0,passMs,ms)
export function strength(ms,putt){
  if(!Number.isFinite(ms)||ms<=0||ms>endMs)return
  if(ms>passMs&&(putt||position(ms)<50))return
  return position(ms)/100
}

export function resolveThrow(lie,wind,input,field){
  const {disc,style,angle,aim,powerMs,releaseMs,loft}=input
  check(bag.some(d=>d.id===disc)&&Object.keys(input).every(k=>
    ['disc','style','angle','aim','powerMs','releaseMs','loft'].includes(k)))
  const putt=isPutt(lie,disc,field),power=strength(powerMs,putt)
  check(power!==undefined)
  if(putt)check(releaseMs===undefined)
  else check(Number.isFinite(releaseMs)&&releaseMs>Math.max(powerMs,passMs)&&releaseMs<=endMs)
  const error=putt?0:clamp((position(releaseMs)-tealCenter)/12,-1,1)
  return {...simulate(lie,wind,{disc,style,angle,loft,aim,power,error},undefined,field),input}
}

export const examples=[
  {disc:'distance',style:'backhand',angle:0,aim:-2,powerMs:1032,releaseMs:centerMs},
  {disc:'mid',style:'backhand',angle:-18,aim:-.5,powerMs:1200,releaseMs:centerMs},
  {disc:'fairway',style:'forehand',angle:18,aim:7,powerMs:1176,releaseMs:centerMs}
]
