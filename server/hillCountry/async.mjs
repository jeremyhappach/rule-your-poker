import {BRADLEY} from '../../src/lib/frolf/identity.mjs'
import {apply,card,recover} from './game.mjs'
import {freeze,courseByHash,reference,resolveHole} from './import.mjs'
import {isGolfRound,order} from '../../src/lib/hillCountry/rounds.mjs'

// Only one player's board enters the shared shot engine. Pairing, submission,
// opponent visibility and money remain with the sealed-round coordinator.
function snapshot(h,c,expires) {
  return {h,card:c,score:c.score,expires,phase:c.done?'stage_complete':'play',deadline:c.attempt?.due??null}
}
export function linksStep(board,config,id,user,intent,now,expiry,round=1,openedAt=0,bag) {
  if(intent.type==='start'){
    const course=courseByHash(config.course)
    const multi=isGolfRound(config.course)||config.course===BRADLEY
    const number=multi?order(config)[round-1]:round
    if(board||!course||config.version!==course.rules||!Number.isInteger(round)||round<1||!number||number>course.holes.length||
      !multi&&(config.rounds??1)!==course.holes.length)throw Error('delayed:invalid_course')
    const h=freeze(course,config.tee,config.pin,number-1,config)
    const first=card(h)
    if(bag&&config.course===BRADLEY)first.bag=bag
    return snapshot(h,first,expiry)
  }
  if(!board||!['begin','finish','stroke'].includes(intent.type))throw Error('delayed:invalid_action')
  const {h,card:c,expires}=board
  if(h.round&&(config.course!==h.hash||order(config)[round-1]!==h.number))throw Error('delayed:invalid_course')
  const state={id,h,mode:'async',created:openedAt,users:[user],cards:[c],phase:'play',expires,receipts:{}}
  const {type,...args}=intent
  // Never let client input select a different reducer operation or child.
  try{apply(state,user,{...args,id,op:type},now)}
  catch{throw Error('delayed:invalid_shot')}
  if(type==='begin'&&h.rules==='ptown-golf/1'){
    // Async has separate bounded requests for start, finish and recovery.
    // Allow delivery across those waits without moving the meter cutoff,
    // extending the hole, or changing an already issued reservation.
    const a=c.attempt
    a.due=Math.max(a.due,Math.min(expires,now+3*10000))
  }
  const next=snapshot(h,c,expires)
  if(c.attempt){
    // Persist the private deadline result. A committed Frolf power tap
    // resolves even with zero browsers. Unconfirmed starts remain unplayed.
    const missed=structuredClone(state)
    recover(missed,c.attempt.due)
    next.timeout=snapshot(h,missed.cards[0],expires)
  }
  return next
}

// Keep only the pinned reference in the database and in previous attempts.
export function compactBoard(board,tee){
  if(board.h.round){
    board.h=reference(board.h,tee)
    if(board.timeout)board.timeout.h=board.h
  }
  return board
}
export const hydrateBoard=board=>board?.h?.round?{...board,h:resolveHole(board.h)}:board
