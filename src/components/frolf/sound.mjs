import {scoreClip} from '../hillCountry/impact.mjs'
import {par as defaultPar,seed} from '../../lib/frolf/course.mjs'

// Only the foreground film can emit sound. No
// replay of prior receipts on refresh, reconnect or return from the sheet.
export function sound(button,signal){
  let ctx,master,enabled=localStorage.frolfSound!=='off'
  const clips=new Map()
  const listeners=new Set()
  const notify=()=>{for(const callback of listeners)callback(ctx,master)}
  function ambient(lifetime,callback){
    listeners.add(callback)
    lifetime.addEventListener('abort',()=>listeners.delete(callback),{once:true})
    if(ctx)queueMicrotask(()=>{if(!lifetime.aborted)callback(ctx,master)})
  }
  const indicate=()=>button.setAttribute('aria-pressed',String(enabled))
  function release(){
    const old=ctx
    ctx=undefined
    master?.disconnect()
    master=undefined
    if(old)old.onstatechange=null
    notify()
    if(old&&old.state!=='closed'){
      try{void old.close().catch(()=>{})}catch{/* Already released by the device. */}
    }
  }
  signal.addEventListener('abort',release,{once:true})
  window.addEventListener('pagehide',release,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release()},{signal})
  function unlock(){
    if(!enabled||signal.aborted||document.hidden)return
    try{
      if(ctx?.state==='closed'||ctx?.state==='interrupted')release()
      if(!ctx){
        const current=new (window.AudioContext||window.webkitAudioContext)()
        ctx=current
        master=ctx.createGain()
        master.connect(ctx.destination)
        current.onstatechange=notify
        notify()
        for(const name of ['birdie','par','bogey','double-bogey']){
          if(clips.has(name))continue
          fetch('/ptown-links/'+name+'.flac',{signal}).then(r=>r.arrayBuffer()).then(buf=>current.decodeAudioData(buf))
            .then(clip=>{if(ctx===current)clips.set(name,clip)}).catch(()=>{})
        }
      }
      if(ctx.state!=='running')void ctx.resume().catch(()=>{})
    }catch{}
  }
  button.onclick=()=>{
    enabled=!enabled
    localStorage.frolfSound=enabled?'on':'off'
    indicate()
    if(enabled)unlock()
    else release()
  }
  indicate()
  function play(kind,score,par=defaultPar){
    if(!enabled||document.hidden||ctx?.state!=='running')return
    const t=ctx.currentTime
    function note(hz,after,duration,gain,ratio=1){
      const source=ctx.createOscillator(),level=ctx.createGain(),start=t+after
      source.frequency.setValueAtTime(hz,start)
      source.frequency.exponentialRampToValueAtTime(hz*ratio,start+duration)
      level.gain.setValueAtTime(.0001,start)
      level.gain.exponentialRampToValueAtTime(gain,start+.006)
      level.gain.exponentialRampToValueAtTime(.0001,start+duration)
      source.connect(level).connect(master)
      source.start(start);source.stop(start+duration)
    }
    if(kind==='release'||kind==='slide'){
      const length=kind==='slide'?.24:.18
      const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*length),ctx.sampleRate)
      const data=buf.getChannelData(0),rng=seed(49)
      for(let i=0;i<data.length;i++)data[i]=(rng()-.5)*.84*Math.sin(Math.PI*i/data.length)**2
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
      source.buffer=buf
      filter.type='bandpass'
      filter.frequency.setValueAtTime(kind==='slide'?720:4300,t)
      filter.frequency.exponentialRampToValueAtTime(310,t+length)
      source.connect(filter).connect(master);source.start(t)
      if(kind==='release')note(550,.014,.085,.15,.35)
    }
    if(kind==='tree'||kind==='skip')note(kind==='tree'?203:390,0,.22,.24,.44)
    if(kind==='metal')note(1440,0,.4,.14,.98)
    if(kind==='chains'){
      const rng=seed(53)
      for(let i=0;i<31;i++){
        const hz=1330+rng()*3500,offset=rng()**1.6*.36
        note(hz,offset,.13+rng()*.31,.047)
        note(hz*.48,offset,.18,.026)
      }
    }
    if(kind==='caught'){
      for(const [i,hz] of [659,988,1318].entries())note(hz,i*.082,.36,.14)
      const clip=clips.get(scoreClip(score,par))
      if(clip){
        const source=ctx.createBufferSource(),gain=ctx.createGain()
        source.buffer=clip;gain.gain.value=.63
        source.connect(gain).connect(master);source.start(t+.48)
      }
    }
  }
  return {unlock,play,ambient}
}
