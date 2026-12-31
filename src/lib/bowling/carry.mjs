import {rollLane} from './lane.mjs'
import {hookAt,powerAt} from './precision.mjs'
import {resolveRoll} from './rules.mjs'
export const version='bowling/3'

// Each delivery samples grip and pin response once. The trace and score
// both come from those collisions, including any leaves and spare attempts.
export function simulate(pins,input,draw){
  const signed=()=>draw()*2-1
  const grip=signed(),breakpoint=.44+.023*signed()
  const deck=signed()
  return rollLane(pins,input,{
    powerAt,hookAt,
    path(start,aim,hook,power,z){
      const t=z/720,bend=Math.max(0,(t-breakpoint)/(1-breakpoint))
      const turn=hook*(32-12*power)*(1+.09*grip)
      return start+(aim-start)*t+turn*bend*bend
    },
    speed:p=>145+151*p-9*Math.abs(2*hookAt(input.hookMs)-1),
    drag:3.5+.26*deck,ballImpulse:1.43,pinImpulse:1.52,
    pin:()=>({tip:48+5*signed(),elasticity:1+.06*signed(),sweep:1.88+.25*signed()}),
  })
}
export const deliver=(card,input,draw)=>resolveRoll(card,input,(pins,shot)=>simulate(pins,shot,draw))
