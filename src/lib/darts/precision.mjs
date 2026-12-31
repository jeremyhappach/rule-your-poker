import {hitAt} from './board.mjs'
import {record} from './rules.mjs'
export {id,variants,start,record,winner} from './rules.mjs'

export const version='darts/2'
// Millimetres in the same coordinate system as the board. The sight chooses
// the approach side so edge targets always have a full lead-in. The dart
// lands exactly at the intersection. No correction toward the sight.
export const extent=196
function axis(ms,pass,aim){
  const fraction=1-Math.abs(1-(ms/pass)%2)
  const sign=aim < 0 ? -1 : 1
  return Math.round(sign*(2*fraction-1)*extent*100)/100
}
export const heightAt=(ms,y)=>axis(ms,1040,y)
export const lineAt=(ms,x)=>axis(ms,940,x)
// The sight chooses both sweep directions. Persist it at the first lock.
export function lockHeight(input){
  const {x,y,verticalMs}=input??{}
  if (![x,y,verticalMs].every(Number.isSafeInteger) || Object.keys(input).length!==3
    || Math.hypot(x,y)>189 || verticalMs<0) throw Error('Invalid throw')
  return {x,y,verticalMs}
}

// The final request echoes the lock for exact receipt retries. Only horizontal
// timing is new. Derive the actual throw from the saved sight and height.
export function lockedInput(lock,input){
  if(!lock || !input || Object.keys(input).length!==4 || input.x!==lock.x ||
    input.y!==lock.y || input.verticalMs!==lock.verticalMs) throw Error('arcade:stale_action')
  return {...lock,horizontalMs:input.horizontalMs}
}

export function land(input){
  const {horizontalMs,...sight}=input
  const {x,y,verticalMs}=lockHeight(sight)
  if (!Number.isSafeInteger(horizontalMs) || horizontalMs<0) throw Error('Invalid throw')
  const px=lineAt(horizontalMs,x),py=heightAt(verticalMs,y)
  return {x:px,y:py,hit:hitAt(px,py)}
}
export function deliver(variant,card,rival,input){
  return record(variant,card,rival,land(input))
}
