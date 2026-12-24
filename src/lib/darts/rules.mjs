import {land,targets} from './board.mjs'
export const id = 'darts'
export const version = 'darts/1'
export const variants = ['501','Cricket','301']

export function start(variant) {
  if (!variants.includes(variant)) throw Error('Unknown format')
  const score = variant === 'Cricket' ? 0 : Number(variant)
  return {score, opening:score, visit:1, thrown:0, marks:targets.map(()=>0), darts:0, closed:false}
}

export function record(variant,previous,rival,landing) {
  const card = structuredClone(previous)
  if (variant !== 'Cricket' && card.score === 0) throw Error('Leg complete')
  const {number,multiplier,points} = landing.hit
  const shot = {...landing,visit:card.visit,dart:++card.thrown,change:0,bust:false,finish:false}
  card.darts++
  if (variant === 'Cricket') {
    shot.cricket = true
    const index = targets.indexOf(number)
    if (index !== -1) {
      const marks = Math.min(3-card.marks[index],multiplier)
      card.marks[index] += marks
      shot.marks = marks
      if (rival?.marks[index] !== 3) {
        shot.change = (multiplier-marks)*number
        card.score += shot.change
      }
    }
    card.closed = card.marks.every(n=>n === 3)
    shot.finish = card.closed && card.score >= (rival?.score ?? 0)
  } else {
    const left = card.score-points
    shot.bust = left<0 || left===1 || (left===0 && multiplier!==2)
    card.score = shot.bust ? card.opening : left
    shot.change = previous.score-card.score
    shot.finish = card.score === 0
  }
  shot.score = card.score
  shot.visitPoints = Math.abs(card.score-card.opening)
  const end = shot.finish || shot.bust || card.thrown === 3
  if (end) {
    card.thrown = 0
    card.visit++
    card.opening = card.score
  }
  return {card,shot,end}
}

export function deliver(variant,card,rival,input) {
  return record(variant,card,rival,land(input))
}

export function winner(variant,cards) {
  const winners = cards.map((card,i)=>variant === 'Cricket' ?
    card.closed && card.score >= (cards[1-i]?.score ?? 0) : card.score === 0)
  if (winners.every(Boolean) && cards.length === 2) return 'tie'
  const side = winners.indexOf(true)
  return side < 0 ? null : side
}
