import {putter} from '../../lib/hillCountry/rules.mjs'

const wav=['ball-in-cup','duff']
const names=[...wav,'birdie','par','bogey','double-bogey','impact-putt','impact-clean','impact-duff']
const clips=new Map()
let loading
// Load once for the route. A failed clip can retry on the next gesture
// without discarding other clips or holding up the playback clock.
export function preloadSounds(){
  if(loading)return loading
  const missing=names.filter(name=>!clips.has(name))
  if(!missing.length)return
  loading=(async()=>{
    const Decoder=window.OfflineAudioContext??window.webkitOfflineAudioContext
    const decoder=new Decoder(1,1,44100)
    await Promise.allSettled(missing.map(async name=>{
      const ext=wav.includes(name)?'.wav':'.flac'
      const response=await fetch('/ptown-links/'+name+ext)
      if(!response.ok)throw Error('Missing Links audio')
      clips.set(name,await decoder.decodeAudioData(await response.arrayBuffer()))
    }))
  })().catch(()=>{}).finally(()=>{loading=undefined})
  return loading
}

function sequence(group,names){
  const parts=[]
  let duration=0
  for(const name of names){
    const buffer=clips.get(name)
    if(!buffer)continue
    parts.push({buffer,at:duration})
    duration+=buffer.duration
  }
  if(!parts.length)return
  return {
    durationMs:Math.ceil(duration*1000)+60,
    policy:{group:'links-'+group,priority:names[0]==='ball-in-cup'?60:42,intervalMs:0},
    schedule(ctx,destination,track){
      const start=ctx.currentTime
      for(const {buffer,at} of parts){
        const src=track(ctx.createBufferSource())
        src.buffer=buffer
        src.connect(destination)
        src.start(start+at,0,buffer.duration)
      }
      return true
    }
  }
}
export function playImpact(sound,id,e,signal){
  if(e.duff||e.whiff)return playSequence(sound,id,signal,'impact-duff',['impact-duff','duff'])
  const name=putter(e.club)?'impact-putt':'impact-clean'
  sound.present(id,sequence(name,[name]))
}

export function scoreName(score,par){
  if(score===1)return 'Hole in one'
  const delta=score-par
  return ({'-3':'Albatross','-2':'Eagle','-1':'Birdie',0:'Par',1:'Bogey',2:'Double bogey',3:'Triple bogey',4:'Quadruple bogey'})[delta]
    ??Math.abs(delta)+(delta<0?' under par':' over par')
}
export function scoreClip(score,par){
  return score<par?'birdie':score===par?'par':score===par+1?'bogey':'double-bogey'
}

// Schedule every part on one running graph and one deduplicated event.
export function holeOut(sound,id,e,par,signal){
  const music=scoreClip(e.score,par)
  playSequence(sound,id+':cup',signal,music,['ball-in-cup',music])
}
function playSequence(sound,id,signal,group,parts){
  if(!sound.enabled())return
  const play=()=>{
    if(signal.aborted||document.hidden||!sound.enabled())return
    const cue=sequence(group,parts)
    if(!cue)return
    if(sound.result)sound.result(id,cue)
    else sound.present(id,cue)
  }
  if(parts.every(p=>clips.has(p)))play()
  else Promise.resolve(preloadSounds()).then(play)
}
