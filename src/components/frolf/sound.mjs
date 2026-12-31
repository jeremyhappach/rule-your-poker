import {scoreClip} from '../hillCountry/impact.mjs'
import {par as defaultPar,seed} from '../../lib/frolf/course.mjs'

// Only the foreground film can emit sound. No
// replay of prior receipts on refresh, reconnect or return from the sheet.
export function sound(button,signal,root){
  let ctx,master,enabled=localStorage.frolfSound!=='off'
  let away=false,primed=false,waiting=false,clock
  const clips=new Map()
  const listeners=new Set()
  function running(){
    return enabled&&!away&&!document.hidden&&ctx?.state==='running'
  }
  function indicate(){
    const on=running()
    button.setAttribute('aria-pressed',String(on))
    button.title=on?'Mute sound':enabled?'Tap to start sound':'Unmute sound'
  }
  function notify(){
    indicate()
    for(const callback of listeners)callback(ctx,master)
  }
  function ambient(lifetime,callback){
    listeners.add(callback)
    lifetime.addEventListener('abort',()=>listeners.delete(callback),{once:true})
    if(ctx)queueMicrotask(()=>{if(!lifetime.aborted)callback(ctx,master)})
  }
  function release(){
    const old=ctx
    ctx=undefined
    clock=undefined
    primed=waiting=false
    master?.disconnect()
    master=undefined
    if(old)old.onstatechange=null
    notify()
    if(old&&old.state!=='closed'){
      try{void old.close().catch(()=>{})}catch{/* Already released by the device. */}
    }
  }
  function leave(){
    away=true
    release()
  }
  function foreground(){
    if(document.hidden||!away)return
    away=false
    unlock()
  }
  signal.addEventListener('abort',release,{once:true})
  window.addEventListener('pagehide',leave,{signal})
  window.addEventListener('pageshow',foreground,{signal})
  document.addEventListener('visibilitychange',()=>document.hidden?leave():foreground(),{signal})

  function unlock(gesture=false,start=false){
    if(!enabled||signal.aborted||document.hidden||away)return
    try{
      // Like the platform audio manager, check progress on input only. A new
      // tap can replace a stuck resume without racing the rest of this tap.
      if(ctx){
        const stalled=gesture&&clock&&ctx.currentTime===clock.time&&performance.now()-clock.at>=1000
        if(ctx.state==='closed'||ctx.state==='interrupted'||stalled||
           (start&&waiting&&ctx.state!=='running'))release()
      }
      if(!ctx){
        const current=new (window.AudioContext||window.webkitAudioContext)()
        ctx=current
        master=ctx.createGain()
        master.connect(ctx.destination)
        current.onstatechange=()=>{
          if(current!==ctx)return
          if(current.state==='running')waiting=false
          notify()
        }
        notify()
        for(const name of ['birdie','par','bogey','double-bogey']){
          if(clips.has(name))continue
          fetch('/ptown-links/'+name+'.flac',{signal}).then(r=>r.arrayBuffer()).then(buf=>current.decodeAudioData(buf))
            .then(clip=>{if(ctx===current)clips.set(name,clip)}).catch(()=>{})
        }
      }
      if(ctx.state!=='running'){
        if(gesture)waiting=true
        void ctx.resume().catch(()=>{})
      }
      // Prime the output synchronously on a trusted tap. Retry on release
      // when the touch began before the browser allowed audio to run.
      if(gesture&&(!primed||ctx.state!=='running')){
        const prime=ctx.createBufferSource()
        prime.buffer=ctx.createBuffer(1,1,ctx.sampleRate)
        prime.connect(master)
        prime.onended=()=>prime.disconnect()
        prime.start()
        primed=true
      }
      if(gesture&&running()&&clock?.time!==ctx.currentTime)clock={time:ctx.currentTime,at:performance.now()}
      indicate()
    }catch{indicate()}
  }
  function gesture(event){
    if(!event.isTrusted||document.hidden||event.composedPath().includes(button))return
    away=false
    unlock(true,event.type==='pointerdown'||event.type==='keydown')
  }
  // Capture before the meter consumes the touch. The toolbar may be
  // outside the game shadow root. Its speaker owns its own activation.
  for(const type of ['pointerdown','pointerup','touchend','click','keydown']){
    const options={capture:true,passive:true,signal}
    root.addEventListener(type,gesture,options)
    if(button.getRootNode()!==root)button.parentElement?.addEventListener(type,gesture,options)
  }
  button.onclick=()=>{
    enabled=!running()
    localStorage.frolfSound=enabled?'on':'off'
    if(enabled){
      away=false
      if(ctx)release()
      unlock(true)
    }else release()
  }
  indicate()
  function play(kind,score,par=defaultPar){
    if(!running())return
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
