// Millimetres from the bull. The scoring and drawing paths share the wire radii.
export const sectors = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5]
export const rings = [6.35,15.9,99.4,107.4,162,170]
export const targets = [20,19,18,17,16,15,25]
export const releaseAt = ms => 1-Math.abs(1-(ms/1300)%2)

export function hitAt(x,y) {
  const r = Math.hypot(x,y)
  const [bull,outer,trebleIn,trebleOut,doubleIn,doubleOut] = rings
  if (r>doubleOut) return {number:0,multiplier:0,points:0,label:'Miss'}
  if (r<=bull) return {number:25,multiplier:2,points:50,label:'Bull'}
  if (r<=outer) return {number:25,multiplier:1,points:25,label:'25'}
  const index = Math.floor(Math.atan2(x,-y)*10/Math.PI+20.5)%20
  const number = sectors[index]
  const multiplier = r>=doubleIn ? 2 : r>=trebleIn && r<=trebleOut ? 3 : 1
  return {number,multiplier,points:number*multiplier,label:['','','D','T'][multiplier]+number}
}

export function land(input) {
  const {x,y,releaseMs} = input
  if (Object.keys(input).length !== 3 || ![x,y,releaseMs].every(Number.isSafeInteger)
    || Math.hypot(x,y)>189 || releaseMs<0) throw Error('Invalid throw')
  // Early drifts high and left. Late drifts low and right. A centred release
  // lands exactly at the sight. No client-provided score, segment or offset.
  const offset = 2*releaseAt(releaseMs)-1
  const drift = offset*(10+Math.abs(offset)*40)
  const px = Math.round((x+drift*.62)*100)/100
  const py = Math.round((y+drift*.79)*100)/100
  return {x:px,y:py,hit:hitAt(px,py)}
}
