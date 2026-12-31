import {order} from '../hillCountry/rounds.mjs'
import {check} from '../hillCountry/rules.mjs'
import {courseId,version} from './course.mjs'
import {LOWER_855,LOWER_910,isHistoricBradley} from './identity.mjs'

// A printed foot value belongs to exactly one selection. Never derive one
// layout's coordinates by scaling a different layout's fairways.
function card(key,title,feet,classicPar=false){
  const holes=feet.map((feet,i)=>Object.freeze({number:i+1,feet,par:!classicPar&&i===6?4:3}))
  return Object.freeze({key,title,holes:Object.freeze(holes)})
}
export const timber=card(courseId,'Timber Hollow',[285])
export const main=card('bradley-main/2026-11','Bradley Park · Main',
  [253,197,328,223,225,173,558,243,365,235,190,292,319,265,250,344,407,317])
export const ledgestone=card('bradley-ledgestone/2025','Bradley Park · Ledgestone 2025',
  [274,192,338,288,211,215,555,199,365,288,232,291,301,349,253,351,389,311])
export const classic=card('bradley-1998/1','Bradley Park · 1998',
  [202.344,353.067,206.578,161.638,320.539,207.387,237.418,157.781,144.776,243.074,289.429,312.518,228.428,227.576,221.886,256.448,326.739,385.125],true)
export const lower=card('bradley-lower/855','Bradley Park Lower · 1998',
  [443.4714177719813,479.1287248909323,234.45788466092554,282.9729589827466,522.8471350964137,354.85818883846514,548.2548707443065,429.3622880807246,182.47707734446675,441.67597150778096,373.8266324258807,375.95976400752244,330.7767219653928,287.8549488294852,203.9624335736245,363.17196764818146,334.54603733251804,370.1636129756265],true)
export const lower910=card('bradley-lower/910',lower.title,
  [443.4714177719813,479.1287248909323,234.45788466092554,282.9729589827466,522.8471350964137,269.89844929341757,548.2548707443065,429.3622880807246,182.47707734446675,441.67597150778096,288.9949388200118,375.95976400752244,330.7767219653928,287.8549488294852,203.9624335736245,363.17196764818146,334.54603733251804,370.1636129756265],true)
export const lowerLayout=woods=>woods===LOWER_910?lower910:woods===LOWER_855?lower:null
export const bradleyLayout=woods=>lowerLayout(woods)??(isHistoricBradley(woods)?classic:ledgestone)
export function selection(layout,rounds,side,number){
  check(layout===timber||layout===ledgestone||layout===classic||layout===lower||layout===lower910||layout===main)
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
