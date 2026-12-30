import {dist,putter,meterPercent,meterTime} from '../../lib/hillCountry/rules.mjs'

const clamp=v=>Math.min(1,Math.max(0,v))
export const ease=v=>clamp(v)**2*(3-2*clamp(v))
export const mix=(a,b,t)=>a+(b-a)*t

// A pointer event may wait behind a paint. Use the last frame that existed
// at pointer-down, never a later frame or a position between two paints.
export function meterFrame(frames,elapsed){
  return frames.findLast(t=>t<=elapsed)
}

// Power is submitted in outward-pass milliseconds. On the early return
// lock the visible strength, never a free 100% for tapping past the peak.
export function powerOffset(h,k,t){
  const T=meterTime(h,k)
  if(!Number.isFinite(t)||t<=0)return
  if(t<=T)return t
  if(putter(k))return
  const percent=meterPercent(h,k,T,t)
  if(percent>=50)return T*percent/100
}

// Only the local foreground presentation may hold a failed strike. The saved
// zero-travel timeout, shot duration and multiplayer replay offsets stay intact.
export function foregroundShot(e,fullFlight=false){
  // Stretch the local movie only. Never rewrite saved samples, contact,
  // turn eligibility, opponent playback or a checkpoint's time coordinate.
  if(fullFlight&&!e.whiff&&!e.duff&&!putter(e.club)&&e.contactMs){
    const start=e.contactMs
    const land=e.trace.find(q=>q[0]>start&&q[3]===0)?.[0]
    if(land>start){
      const end=e.trace.at(-1)[0]
      const rollEnd=e.penalty?Math.max(land,e.trace.at(-3)[0]):end
      const retime=t=>t+Math.round(.65*Math.max(0,Math.min(t,land)-start)+.75*Math.max(0,Math.min(t,rollEnd)-land))
      return {...e,ms:retime(e.ms),trace:e.trace.map(([t,...xyz])=>[retime(t),...xyz])}
    }
  }
  if(e.holed)return e
  if(e.whiff&&e.before.ground!=='green')return {...e,contactMs:610,ms:1860}
  if(e.duff)return {...e,ms:Math.max(e.ms,(e.contactMs??0)+1250)}
  return e
}

// Times are the saved trace clock, including the hold at address and the
// first ground contact. Never infer landing from the end of the roll.
export function trackShot(e,t){
  const trace=e.trace,contact=e.contactMs??0
  const next=trace.findIndex(p=>p[0]>t)
  const i=next<0?trace.length-1:Math.max(0,next-1)
  const a=trace[i],b=trace[next]??a
  const f=clamp((t-a[0])/(b[0]-a[0]||1))
  const p=[mix(a[1],b[1],f),mix(a[2],b[2],f)]
  const height=mix(a[3],b[3],f)
  const landing=trace.find(q=>q[0]>contact&&q[3]===0)??trace.at(-1)
  const flight=(t-contact)/Math.max(1,landing[0]-contact)
  const close=e.whiff?0:putter(e.club)
    ?ease((t-contact)/Math.max(1,Math.min(525,(trace.at(-1)[0]-contact)*.55)))
    :ease((flight-.3)/.62)
  const drop=e.holed?ease((t-trace.at(-1)[0])/175):0
  const approach=e.whiff||putter(e.club)?0:ease((flight-.54)/.38)
  return {p,height,close,approach,drop,landing:landing.slice(1,3),flight,i}
}

// A long first paint can span the complete shot. Sample each pending visual
// edge once, in order, on a foreground shot only. Never rewind a later entry.
export function sampleShotClock(e,previous,elapsed){
  if(previous<e.contactMs&&elapsed>=e.contactMs)return e.contactMs
  if(e.holed){
    const drop=e.trace.at(-1)[0]
    if(previous<drop&&elapsed>=drop)return drop
  }
  return elapsed
}

export function shotSummary(e,h){
  if(e.whiff||e.holed||putter(e.club)||!e.after)return null
  const format=(d,feet)=>feet?(3*d).toFixed(1)+' ft':Math.round(d)+' yd'
  return {
    travel:format(dist(e.before.p,e.after.p),false),
    remaining:format(dist(e.after.p,h.pin),e.after.ground==='green')
  }
}
