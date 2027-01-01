import {bag} from './course.mjs'
import {check} from '../hillCountry/rules.mjs'

export const DISC_FLIGHT='bag/1'
export const TILT_FLIGHT='bag/2'
export const FOUR_FLIGHT='bag/3'
export const SHAPED_FLIGHT='bag/4',SHAPED_FOUR='bag/5'
export const SHOT_MODES='bag/6'
export const ROLLER_FLIGHT='bag/7'
export const COMMITTED_FLIGHT='bag/8'
export const committedThrows=field=>field?.discFlight===COMMITTED_FLIGHT
export const rollerFlight=field=>committedThrows(field)||field?.discFlight===ROLLER_FLIGHT
export const shotModes=field=>rollerFlight(field)||field?.discFlight===SHOT_MODES
export const shaped=field=>shotModes(field)||field?.discFlight===SHAPED_FLIGHT||field?.discFlight===SHAPED_FOUR
export const fourThrows=field=>shotModes(field)||field?.discFlight===FOUR_FLIGHT||field?.discFlight===SHAPED_FOUR
const hands=['backhand','forehand']
const throws=[...hands,'tomahawk','roller']
export const throwStyles=(field,putting=false)=>fourThrows(field)&&!putting?throws:hands
export const specialty=style=>style==='tomahawk'||style==='roller'
export const releaseBank=(style,angle)=>style==='tomahawk'?82+angle:style==='roller'?68+angle:style==='forehand'?-angle:angle
export const shotPitch=(style,loft)=>Math.max(-82,Math.min(79,(style==='tomahawk'?39:4)+loft))
export const releaseHeight=style=>style==='tomahawk'?1.95:style==='roller'?1.08:1.34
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
export const tiltDiscs=[...discs.slice(0,-1),
  mold('anchor','Anchor','#72e1ee','Short and straight. Forgiving timing.','Novice',false,18,2.6,0,1),
  {...discs.at(-1),name:'Classic',demand:'Intermediate',description:'Medium range with a gentle left finish.'},
  mold('glide','Glide','#ffad74','Longest putter. Turns right and needs precise timing.','Expert',false,24,4,13,4,.95)
]
// High-speed left bank is independent of the late fade and release bank.
const shapedDiscs=tiltDiscs.map(d=>d.id==='xclone'?{...d,earlyLeft:7,left:24,
  description:'Banks left early and pulls out of an anhyzer.'}:d)
export const tiltable=field=>shaped(field)||field?.discFlight===TILT_FLIGHT||fourThrows(field)
export const modern=field=>field?.discFlight===DISC_FLIGHT||tiltable(field)
export const catalog=field=>shaped(field)?shapedDiscs:tiltable(field)?tiltDiscs:modern(field)?discs:bag
export const discFor=(field,id)=>catalog(field).find(d=>d.id===id)
export const isPutter=id=>['putter','anchor','glide'].includes(id)
export const role=d=>d.driver?'Driver':isPutter(d.id)?'Putter':'Approach'
export function validBag(ids,field){
  const list=field?catalog(field):tiltDiscs
  return Array.isArray(ids)&&ids.length===4&&ids[0]!==ids[1]&&
    ['Driver','Driver','Approach','Putter'].every((r,i)=>list.some(d=>d.id===ids[i]&&role(d)===r))
}
export function profile(difficulty,discFlight=DISC_FLIGHT){
  check(difficulties.includes(difficulty)&&modern({discFlight}),'Invalid flight profile')
  return {discFlight,difficulty}
}
