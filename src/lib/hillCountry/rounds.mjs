import {BRADLEY} from '../frolf/identity.mjs'
export const MOUNT='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'
export const tees=['Black','White','Gold','Red']
export const lengths=[3,6,9,18]
export function order({rounds,side}){
  if(!lengths.includes(rounds)||!['front','back'].includes(side))throw Error('Invalid round')
  return Array.from({length:rounds},(_,i)=>(i+(side==='back'?9:0))%18+1)
}
// Replays and receipts stay keyed by ordinal. Only the display label wraps.
export function holeNumber(config,ordinal){
  return config?.course===MOUNT||config?.course===BRADLEY?order(config)[Math.min(config.rounds,ordinal)-1]??ordinal:ordinal
}
export function configuration(tee=1,rounds=9,side='front'){
  order({rounds,side})
  if(!Number.isInteger(tee)||!tees[tee])throw Error('Invalid tee')
  return {version:'ptown-golf/1',course:MOUNT,tee,pin:0,rounds,side}
}
export function roundCard(course,tee,number,settings){
  const {rounds,side}=settings
  const item=course.holes[number-1]
  if(!order(settings).includes(number)||course.hash!==MOUNT||!item?.tees[tee])throw Error('Unknown round')
  return {...item,course:course.name,courseId:course.id,hash:course.hash,theme:course.theme,
    version:course.version,rules:course.rules,accuracy:'return/2',surveyed:true,round:{rounds,side},
    tee:item.tees[tee],pin:item.pins[0],wind:course.wind,meterMs:course.meterMs,scorecard:course.sources.scorecard.holes}
}
export function totals(h,prior=[],score=0){
  const sequence=h.round?order(h.round):h.scorecard.map(c=>c.number)
  const start=sequence.indexOf(h.number)-prior.length
  const completed=sequence.slice(start,start+prior.length)
  const strokes=prior.reduce((a,b)=>a+b,0)
  const par=completed.reduce((a,n)=>a+h.scorecard[n-1].par,0)
  return {sequence,strokes:strokes+score,delta:strokes-par,completed}
}
