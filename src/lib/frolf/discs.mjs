import {bag} from './course.mjs'
import {check} from '../hillCountry/rules.mjs'

export const DISC_FLIGHT='bag/1'
export const difficulties=['easy','medium','hard']
export const starterBag=['xclone','cheetah','roc','putter']
// Simulation coefficients, not manufacturer flight numbers. Launch is yards/s,
// right and left are target bank angles, scale shifts the transition speed.
function mold(id,name,color,description,demand,driver,launch,glide,right,left,scale=1){
  return {id,name,color,description,demand,driver,launch,glide,right,left,scale}
}
export const discs=[
  mold('cheetah','Cheetah','#67e8b2','Mostly straight with a gentle left finish.','Novice',true,30,4,5,8),
  mold('gazelle','Gazelle','#ffc46e','Holds straight longer, then fades firmly left.','Intermediate',true,30,4,0,12),
  mold('xclone','X-Clone','#ff9985','Long drive with a strong left hook.','Expert',true,36,4.7,0,27),
  mold('helix','Lightning #1 Helix','#cbadff','Swings wide right, then bends back left in an S.','Expert',true,34,5,26,23),
  mold('roadrunner','Roadrunner','#7bd9ff','Long right turn with little fade back.','Intermediate',true,34,5,20,5,.91),
  mold('roc','Roc','#fcd877','Holds the line with a dependable left finish.','Novice',false,25,4,0,15),
  mold('stingray','Stingray','#f59dc6','Glides well to the right and stays there.','Intermediate',false,25,5,15,5,.9),
  mold('panther','Panther','#92df82','Gentle right turn for controlled approaches.','Novice',false,26,4,10,6,.94),
  {...bag.find(d=>d.id==='putter'),demand:'Novice',description:'Short, straight throw with a soft finish.'}
]
export const modern=field=>field?.discFlight===DISC_FLIGHT
export const discFor=(field,id)=>(modern(field)?discs:bag).find(d=>d.id===id)
export function validBag(ids){
  return Array.isArray(ids)&&ids.length===4&&ids[0]!==ids[1]&&ids[3]==='putter'&&
    [0,1,2].every(i=>discs.some(d=>d.id===ids[i]&&d.driver===(i<2)))
}
export function profile(difficulty){
  check(difficulties.includes(difficulty),'Invalid difficulty')
  return {discFlight:DISC_FLIGHT,difficulty}
}
