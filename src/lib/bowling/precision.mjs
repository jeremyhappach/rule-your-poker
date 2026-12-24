import {rollLane} from './lane.mjs'
import {resolveRoll} from './rules.mjs'
export {id,variants,start,record,winner,score,split} from './rules.mjs'

export const version='bowling/2'
const sweep=(ms,span)=>1-Math.abs(1-ms/span%2)
export const powerAt=ms=>sweep(ms,910)
export const hookAt=ms=>1-sweep(ms,1030)

// The ball grips farther down the lane. More speed leaves less time to turn.
export function path(start,aim,hook,power,z){
  const t=z/720, bend=Math.max(0,(t-.44)/.56)
  return start+(aim-start)*t+hook*(32-12*power)*bend*bend
}
const lane=Object.freeze({
  powerAt,hookAt,path,
  speed:power=>148+158*power,
  drag:3.2,sweep:2.12,tip:43,ballImpulse:1.46,pinImpulse:1.6,
})
export const simulate=(pins,input)=>rollLane(pins,input,lane)
export const deliver=(_,card,rival,input)=>resolveRoll(card,input,simulate)
