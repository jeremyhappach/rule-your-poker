import {putter} from '../../lib/hillCountry/rules.mjs'

const names=['impact-putt','impact-clean','impact-duff','ball-in-cup','birdie','par','bogey','double-bogey']
const clips=new Map()
let loading

// Decode only on the Links route. The platform manager owns the single live
// playback context, user preference, visibility, interruption and deduplication.
export function preloadSounds(){
  if(loading)return loading
  loading=(async()=>{
    const Decoder=window.OfflineAudioContext??window.webkitOfflineAudioContext
    const decoder=new Decoder(1,1,44100)
    await Promise.all(names.map(async name=>{
      const response=await fetch('/ptown-links/'+name+(name==='ball-in-cup'?'.wav':'.flac'))
      if(!response.ok)throw Error('Missing Links audio')
      clips.set(name,await decoder.decodeAudioData(await response.arrayBuffer()))
    }))
  })().catch(()=>{loading=undefined})
  return loading
}

function clip(name,ended){
  const buffer=clips.get(name)
  if(!buffer)return
  return {
    durationMs:Math.ceil(buffer.duration*1000)+60,
    policy:{group:'links-'+name,priority:42,intervalMs:0},
    schedule(ctx,destination,track){
      const src=track(ctx.createBufferSource())
      src.buffer=buffer
      if(ended)src.onended=ended
      src.connect(destination)
      src.start(ctx.currentTime)
      return true
    }
  }
}

export function impactCue(e){
  return clip(putter(e.club)?'impact-putt':e.duff?'impact-duff':'impact-clean')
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

// Speech is generated from this card, never from a recorded sample outcome.
// No sound or speech callback can advance the hole or publish a result.
export function holeOut(sound,id,e,par,signal){
  const current=()=>!signal.aborted&&!document.hidden&&sound.enabled()
  const music=()=>{
    if(current())sound.present(id+':music',clip(scoreClip(e.score,par)))
  }
  const speak=()=>{
    if(!current())return
    const voice=window.speechSynthesis
    if(!voice||!window.SpeechSynthesisUtterance||voice.speaking)return music()
    const line=new SpeechSynthesisUtterance(scoreName(e.score,par))
    line.lang='en-US'
    const cancel=()=>{
      line.onend=line.onerror=null
      voice.cancel()
    }
    const finish=()=>{
      signal.removeEventListener('abort',cancel)
      music()
    }
    line.onend=line.onerror=finish
    signal.addEventListener('abort',cancel,{once:true})
    try{voice.speak(line)}catch{finish()}
  }
  sound.present(id+':cup',clip('ball-in-cup',speak))
}
