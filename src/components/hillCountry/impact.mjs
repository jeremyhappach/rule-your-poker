import {putter} from '../../lib/hillCountry/rules.mjs'

const wav=['ball-in-cup','announcer','duff']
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

// The voice track contains separate synthesized calls. Offsets are sample
// boundaries at 16 kHz, independent of the playback device's sample rate.
const calls={
  'Hole in one':[0,12331],Eagle:[12331,7462],Birdie:[19793,7121],Par:[26914,7121],
  Bogey:[34035,6964],'Double bogey':[40999,10720],'Triple bogey':[51719,11612],
  'Quadruple bogey':[63331,14861],Albatross:[78192,12137]
}
function sequence(group,names,call){
  const parts=[]
  let duration=0
  for(const name of names){
    const buffer=clips.get(name)
    if(!buffer)continue
    const phrase=name==='announcer'?calls[call]:null
    if(name==='announcer'&&!phrase)continue
    const offset=phrase?phrase[0]/16000:0
    const length=phrase?phrase[1]/16000:buffer.duration
    parts.push({buffer,at:duration,offset,length})
    duration+=length
  }
  if(!parts.length)return
  return {
    durationMs:Math.ceil(duration*1000)+60,
    policy:{group:'links-'+group,priority:call?60:42,intervalMs:0},
    schedule(ctx,destination,track){
      const start=ctx.currentTime
      for(const {buffer,at,offset,length} of parts){
        const src=track(ctx.createBufferSource())
        src.buffer=buffer
        src.connect(destination)
        src.start(start+at,offset,length)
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
// Neither changing panels nor a missing browser speech callback can cut it short.
export function holeOut(sound,id,e,par,signal){
  const name=scoreName(e.score,par),music=scoreClip(e.score,par)
  playSequence(sound,id+':cup',signal,music,['ball-in-cup','announcer',music],name)
}
function playSequence(sound,id,signal,group,parts,call){
  if(!sound.enabled())return
  const play=()=>{
    if(signal.aborted||document.hidden||!sound.enabled())return
    const cue=sequence(group,parts,call)
    if(!cue)return
    if(sound.result)sound.result(id,cue)
    else sound.present(id,cue)
  }
  if(parts.every(p=>clips.has(p)))play()
  else Promise.resolve(preloadSounds()).then(play)
}
