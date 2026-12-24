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
export function land(input){
  const {x,y,verticalMs,horizontalMs}=input
  if (Object.keys(input).length!==4 || ![x,y,verticalMs,horizontalMs].every(Number.isSafeInteger)
    || Math.hypot(x,y)>189 || Math.min(verticalMs,horizontalMs)<0) throw Error('Invalid throw')
  const px=lineAt(horizontalMs,x),py=heightAt(verticalMs,y)
  return {x:px,y:py,hit:hitAt(px,py)}
}
export function deliver(variant,card,rival,input){
  return record(variant,card,rival,land(input))
}
