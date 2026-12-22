import {order} from '../hillCountry/rounds.mjs'
import {check} from '../hillCountry/rules.mjs'
import {courseId,version} from './course.mjs'

// A printed foot value belongs to exactly one selection. Never derive one
// layout's coordinates by scaling a different layout's fairways.
function card(key,title,feet){
  const holes=feet.map((feet,i)=>Object.freeze({number:i+1,feet,par:i===6?4:3}))
  return Object.freeze({key,title,holes:Object.freeze(holes)})
}
export const timber=card(courseId,'Timber Hollow',[285])
export const main=card('bradley-main/2026-11','Bradley Park · Main',
  [253,197,328,223,225,173,558,243,365,235,190,292,319,265,250,344,407,317])
export const ledgestone=card('bradley-ledgestone/2025','Bradley Park · Ledgestone 2025',
  [274,192,338,288,211,215,555,199,365,288,232,291,301,349,253,351,389,311])
export function selection(layout,rounds,side,number){
  check(layout===timber||layout===ledgestone||layout===main)
  check(side==='front'||side==='back')
  if(rounds===1)check(Number.isInteger(number)&&!!layout.holes[number-1])
  else check(layout!==timber&&number===undefined)
  const list=rounds===1?[number]:order({rounds,side})
  return Object.freeze({course:layout.key,version,rounds,side,holes:Object.freeze(list.map(n=>layout.holes[n-1]))})
}
export function total(config,scores){
  check(scores.length<=config.holes.length&&scores.every(x=>Number.isSafeInteger(x)&&x>0))
  const strokes=scores.reduce((sum,x)=>sum+x,0)
  const par=config.holes.slice(0,scores.length).reduce((sum,h)=>sum+h.par,0)
  return {strokes,par,relative:strokes-par,complete:config.holes.length===scores.length}
}
