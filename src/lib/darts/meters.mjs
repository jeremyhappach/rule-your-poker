import {extent,lockHeight,lockedInput} from './precision.mjs'
import {record} from './rules.mjs'
import {hitAt} from './board.mjs'

export const version='darts/3'

// A stage starts at the same edge regardless of target. Pass durations are
// frozen in the database. Neither a device preference nor aim sets the speed.
export function coordinate(ms,pass,vertical){
  const fraction=1-Math.abs(1-Math.max(0,Math.min(ms/pass,2)))
  return Math.round((vertical?-1:1)*(2*fraction-1)*extent*100)/100
}

export function arm(input){
  if(!input || Object.keys(input).length!==2 || !Object.hasOwn(input,'x') || !Object.hasOwn(input,'y'))throw Error('Invalid throw')
  const {x,y}=lockHeight({...input,verticalMs:0})
  return {x,y}
}

export function deliver(rules,card,rival,lock,input){
  const {verticalMs,horizontalMs}=lockedInput(lock,input)
  if(!Number.isSafeInteger(horizontalMs)||horizontalMs<0||horizontalMs>=2*rules.aimMs||
     !Number.isSafeInteger(verticalMs)||verticalMs<0||verticalMs>=2*rules.heightMs)throw Error('Invalid throw')
  const x=coordinate(horizontalMs,rules.aimMs,false)
  const y=coordinate(verticalMs,rules.heightMs,true)
  return record(rules.variant,card,rival,{x,y,hit:hitAt(x,y)})
}

// Return elapsed server time, never a new animation origin on refresh.
export function projection(rules,state,now,deadline){
  if(rules?.version!==version)return {}
  const {meter}=state
  const shift=meter?.cutoff==null?0:deadline-meter.cutoff
  return {timing:{heightMs:rules.heightMs,aimMs:rules.aimMs},
    meter:meter && {sight:meter.sight,duration:meter.duration,elapsed:Math.max(0,now-meter.at-shift),
      closeMs:meter.closeMs??meter.duration,pending:!!meter.pending}}
}

// A worker or a racing read may have already posted the missed dart.
export function lastMiss(state,revision){
  const shot=state.open?.at(-1)??state.last?.at(-1)
  return shot?.timedOut && shot.seq===revision ? shot : undefined
}
