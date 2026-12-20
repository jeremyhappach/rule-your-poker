import {clubs,putter} from '../../lib/hillCountry/rules.mjs'

// A short, aperiodic impact transient with damped club-head resonances.
// The app's audio manager owns playback, interruption recovery and mute.
export function impactCue(e){
  const soft=putter(e.club),family=clubs[e.club][6],sand=e.before.ground==='sand'
  const turf=sand||e.duff||e.before.ground==='rough'
  const frequency=e.duff?245:soft?1220:family==='Wood'?2290:family==='Iron'?3260:2740
  const level=soft?.29:e.duff?.51:family==='Wedge'?.58:.79
  const durationMs=turf?220:soft?96:160
  return {durationMs,policy:{group:'golf-contact',priority:42,intervalMs:90},
    schedule(ctx,destination,track){
      const sr=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.ceil(sr*durationMs/1000),sr)
      const pcm=buffer.getChannelData(0)
      let low=0,prev=0,seed=(e.club+1)*26271
      for(let i=0;i<pcm.length;i++){
        const t=i/sr
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        const sample=(seed/2147483648-1)
        low+=.17*(sample-low)
        const crisp=(sample-prev)*Math.exp(-340*t)*.35
        prev=sample
        const ring=2*Math.PI*frequency*t
        const head=(.41*Math.sin(ring)+.18*Math.sin(1.73*ring))*Math.exp(-t*(soft?215:112))
        const body=.59*Math.sin((e.duff?710:2390)*t)*Math.exp(-t*(turf?60:148))
        const grit=turf?low*Math.exp(-t*(sand?19:34))*(e.duff||sand?1.42:.60):0
        pcm[i]=level*Math.tanh(((e.duff?.28:1)*(head+crisp)+body+grit)*1.35)*Math.min(1,i/8)
      }
      const src=track(ctx.createBufferSource());src.buffer=buffer
      src.connect(destination);src.start(ctx.currentTime);return true
    }
  }
}
