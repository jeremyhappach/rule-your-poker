import {randomUUID} from 'node:crypto'
import {discField} from '../../server/frolf/competition.mjs'
import {windOptions,bearing,dist} from '../../src/lib/frolf/course.mjs'
import {aimPower} from '../../src/lib/frolf/flight.mjs'
import {resolveThrow,centerMs} from '../../src/lib/frolf/throws.mjs'
import {FIXED_PUTT} from '../../src/lib/frolf/identity.mjs'

// Test player only. Try legal taps against the flight model for this lie.
export const puttTaps=(lie,field)=>field.putt===FIXED_PUTT
  ?Array.from({length:50},(_,i)=>(i+1)/50):[aimPower(lie,field)]

// Exercise the actual begin and finish commands, including a deliberately
// short opening from the second player. No injected lies or scores.
export function throwPair(h,c,short){
  const field=discField(h),lie=c.ball.p??c.ball
  const aim=bearing(lie,field.pin),range=dist(lie,field.pin)
  let best
  for(const offset of [0,-4,4,-9,9,16,-16,29,-29,50,-50]){
    for(const power of (range<=14?puttTaps(lie,field):short&&!c.shots.length?[.13]:[1,.85,.7,.55,.4,.28,.17])){
      const club={disc:range>83?'distance':range>50?'mid':'putter',angle:0,style:'backhand'}
      const input={...club,aim:aim+offset,powerMs:power*1200}
      if(range>14)input.releaseMs=centerMs
      const shot=resolveThrow(lie,windOptions[0],input,field)
      const cost=shot.remaining+(shot.penalty?60:0)
      if(!best||cost<best.cost)best={input,cost,shot,club}
      if(shot.holed)break
    }
    if(best.shot.holed)break
  }
  const {input,club}=best
  return [{type:'begin',club,aim:input.aim,seq:c.shots.length,key:randomUUID()},
    {type:'finish',key:randomUUID(),powerTap:input.powerMs,...range<=14?{}:{accuracyTap:input.releaseMs}}]
}
