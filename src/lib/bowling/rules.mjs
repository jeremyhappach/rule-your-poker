import {simulate, rack} from './lane.mjs'

export const id = 'bowling'
export const version = 'bowling/1'
export const variants = ['Ten-pin']
export const start = () => ({frames:[], frame:1, pins:rack, complete:false, total:0})

// A missing pin between standing pins, or directly ahead of two standing
// pins, counts only with the head pin down. Include diagonals such as 3–10.
export function split(pins) {
  if (pins.includes(1)) return false
  const gaps = [
    [2,7,4],[2,9,5],[3,8,5],[3,10,6],[4,6,5],
    [7,9,8],[8,10,9],[7,10,8],[7,10,9],
    [2,3,1],[4,5,2],[5,6,3],[7,8,4],[8,9,5],[9,10,6],
  ]
  if (gaps.some(([a,b,gap])=>pins.includes(a) && pins.includes(b) && !pins.includes(gap))) return true
  // Offset leaves such as 2–10 and 4–10 can also have disconnected groups.
  const connected = new Set(pins.slice(0,1))
  const neighbors = [[2,4],[2,5],[3,5],[3,6],[4,7],[4,8],[5,8],[5,9],[6,9],[6,10],
    [2,3],[4,5],[5,6],[7,8],[8,9],[9,10]]
  for (const p of connected) {
    for (const pair of neighbors) {
      if (pair.includes(p) && pair.every(n=>pins.includes(n))) pair.forEach(n=>connected.add(n))
    }
  }
  return connected.size < pins.length
}

export function score(frames) {
  const counts = frames.flatMap(frame=>frame.rolls.map(r=>r.count))
  let offset = 0, total = 0
  for (const [i,frame] of frames.entries()) {
    const length = i < 9 && frame.rolls.some(r=>r.mark === 'X' || r.mark === '/') ? 3 : frame.rolls.length
    if (!frame.end || offset+length > counts.length) break
    total += counts.slice(offset,offset+length).reduce((s,n)=>s+n,0)
    frame.total = total
    offset += frame.rolls.length
  }
  return total
}

export function record(card, left) {
  if (card.complete || new Set(left).size !== left.length || left.some(n=>!card.pins.includes(n))) {
    throw Error('Illegal pin leave')
  }
  const frames = structuredClone(card.frames)
  const number = card.frame
  const frame = frames[number-1] ??= {rolls:[], end:false, total:null}
  const roll = frame.rolls.length+1
  const count = card.pins.length-left.length
  const fresh = roll === 1 || (number === 10 && frame.rolls.at(-1).mark === 'X') ||
    (number === 10 && roll === 3 && frame.rolls[1].mark === '/')
  const strike = fresh && count === 10
  const spare = !fresh && !left.length
  const mark = strike ? 'X' : spare ? '/' : count ? String(count) : '–'
  const leave = fresh && split(left)
  frame.rolls.push({count,mark,split:leave})
  frame.end = number < 10 ? strike || roll === 2 :
    roll === 3 || (roll === 2 && frame.rolls[0].mark !== 'X' && !spare)
  const complete = number === 10 && frame.end
  const next = {
    frame:frame.end && !complete ? number+1 : number, frames, complete, total:score(frames),
    pins:complete ? left : frame.end || !left.length ? rack : left,
  }
  return {card:next, end:frame.end, shot:{number,roll,count,mark,split:leave,before:card.pins,left}}
}

export function deliver(_, card, rival, input) {
  return resolveRoll(card,input,simulate)
}

export function resolveRoll(card,input,simulateRoll) {
  if (card.complete) throw Error('Game complete')
  const trace = simulateRoll(card.pins,input)
  const result = record(card,trace.left)
  return {...result,shot:{...result.shot,...trace}}
}
export function winner(_, cards) {
  if (cards.some(c=>!c.complete)) return null
  if (cards.length === 1) return 0
  return cards[0].total === cards[1].total ? 'tie' : Number(cards[1].total > cards[0].total)
}
