import * as bowling from '../bowling/play.mjs'
import * as darts from '../darts/play.mjs'
import bowlStyle from '../bowling/play.css?inline'
import dartStyle from '../darts/play.css?inline'
import sharedStyle from './controls.css?inline'
import {meter} from './meter.mjs'
import {timing,drawLocks} from './precision.mjs'
import {throwURL} from '../../lib/arcade/throwMedia.mjs'

// The Arcade route owns the header, navigation and authenticated transport.
// Only the game-specific controls, scorecard and scene occupy the board slot.
const markup = `<main>
  <section id="score" aria-label="Score"></section>
  <section id="stage"><canvas id="scene"></canvas><div id="banner" hidden></div></section>
  <section id="tray" data-canonical-felt-interaction-layer>
    <div id="feedback" role="status"></div>
    <div id="controls">
      <div id="aim"></div>
      <div id="timing" hidden><strong id="meterLabel"></strong><div id="track"><i></i></div><div id="legend"></div></div>
    </div>
    <button id="action" class="primary" disabled>Connecting…</button>
  </section>
</main>`

export function mountThrows(node,{game,request,runId,userId,platformAudio,exit,setFormat,setVersion,fast,match=null}){
  const surface=game==='bowling' ? bowling : darts
  const root=node.shadowRoot??node.attachShadow({mode:'open'})
  const style=sharedStyle.replaceAll(':root',':host')+(game==='bowling'?bowlStyle:dartStyle)
  root.innerHTML='<style>'+style+'main{grid-template-rows:auto minmax(0,1fr) auto}</style>'+markup
  const el=id=>root.getElementById(id)
  const canvas=el('scene'),action=el('action')
  const gauge=meter(el('track'),el('meterLabel'))
  const controller=new AbortController()
  const {signal}=controller
  let state,film,frame,clip,step=0,input,loading=true,retry=false
  let steps=surface.steps,painted=0,axes=false
  let refreshPending=false,reviewedSeq=null
  const canAim=()=>!!state && !state.waiting && !state.replay && !state.paused && !loading && !retry && !film && !step && !state.result
  const label=t=>el('feedback').textContent=t
  const button=(t,disabled=false)=>{
    action.textContent=t
    action.disabled=disabled
    el('tray').classList.toggle('locking',axes && step>0 && !disabled)
  }

  fetch(throwURL(game),{signal}).then(r=>r.arrayBuffer()).then(bytes=>{
    if(signal.aborted)return
    return new OfflineAudioContext(1,1,44100).decodeAudioData(bytes)
  }).then(value=>{clip=value}).catch(()=>{})
  function impact(shot){
    if(!clip || document.hidden || !surface.effect(shot) || !node.isConnected)return
    const buffer=clip
    platformAudio.request({userId,id:game+':'+runId+':'+shot.key,expiresAt:performance.now()+350,
      cue:{durationMs:buffer.duration*1000,schedule(context,destination,track){
        const source=track(context.createBufferSource())
        source.buffer=buffer
        source.connect(destination)
        source.start()
        return true
      }}})
  }
  function draw(){
    if(!state||signal.aborted)return
    const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(3,window.devicePixelRatio)
    if(!w||!h)return
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale)
      canvas.height=Math.round(h*scale)
    }
    const ctx=canvas.getContext('2d')
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.save()
    const reviewed=state.replay&&reviewedSeq===state.seq
    surface.draw(ctx,w,h,reviewed?{...state,open:state.replay,waiting:true}:state,film)
    ctx.restore()
    if(axes && step){
      ctx.save()
      drawLocks(ctx,w,h,input,step,painted,state.timing)
      ctx.restore()
    }
  }
  function resetMeter(){
    gauge.stop()
    step=0
    el('timing').hidden=true
    el('aim').hidden=false
  }
  function ready(){
    resetMeter()
    cancelAnimationFrame(frame)
    film=null
    loading=false
    retry=false
    el('banner').hidden=true
    if(refreshPending){refreshPending=false;void send({op:'state'});return}
    if(state.status==='abandoned')return exit(state.variant,false)
    surface.score(state)
    surface.reset(state)
    if(match){
      const locked=!!(state.paused||state.result||state.waiting||state.replay)
      el('controls').inert=locked
      el('aim').hidden=locked
      el('variant').disabled=true
      if(state.paused){label('Game paused');button('Paused',true);draw();return}
      if(state.result||state.waiting){
        label(state.result?(state.result+(state.reason==='timeout_forfeit'?' · Forfeit':'')):'Waiting for opponent')
        button(match.async?'Back to match':state.result?'Game over':'Opponent’s turn',!match.async)
        draw()
        match.presented(state)
        return
      }
      if(state.replay){
        if(reviewedSeq!==state.seq)return play(state.replay[0],state.replay)
        label('Opponent’s visit · Clear the board to throw')
        button('OK')
        surface.score({...state,open:state.replay})
        draw()
        return
      }
    }
    el('controls').inert=!!state.result
    if(axes && state.meter && !state.result){
      if(document.hidden){button('Connecting…',true);return}
      input={...state.meter.sight}
      return startStep(state.heightLock?2:1)
    }
    if(axes && state.heightLock && !state.result){
      if(document.hidden){button('Connecting…',true);return}
      input={...state.heightLock}
      return startStep(2)
    }
    label(state.result?surface.summary(state):surface.hint(state))
    button(state.result?'View results':surface.button)
    draw()
  }
  function play(shot,events=null,index=0){
    resetMeter()
    if(match)el('aim').hidden=true
    film={shot,events:events??[shot],index,t:0,rival:!!events,canSkip:!events && game==='bowling'}
    loading=false
    if(events){
      button('Opponent’s throw',true)
      label('Opponent · '+surface.delivering(shot))
    }else{
      if(film.canSkip)button('Skip')
      else button('',true)
      label(surface.delivering(shot))
    }
    const start=performance.now(),speed=fast()?3:1
    let hit=false
    function tick(){
      film.t=(performance.now()-start)*speed
      if(!hit && film.t>=surface.contact(shot)){
        hit=true
        impact(shot)
        surface.score(events?{...state,open:events.slice(0,index+1)}:state)
        el('banner').textContent=surface.feedback(shot)
        el('banner').hidden=false
        label(surface.detail(shot))
      }
      draw()
      if(film.t<surface.duration(shot))frame=requestAnimationFrame(tick)
      else if(events&&index+1<events.length)play(events[index+1],events,index+1)
      else {
        if(events)reviewedSeq=state.seq
        ready()
      }
    }
    tick()
  }
  async function send(cmd){
    loading=true
    el('controls').inert=true
    button(cmd.op==='state'?'Connecting…':'Saving…',true)
    try{
      const saved=await request(cmd)
      if(signal.aborted)return
      if(saved.id!==runId || (state && (saved.seq<state.seq || saved.version!==state.version)))throw Error('Review your saved game.')
      const newMiss=saved.delivery?.timedOut && saved.delivery.seq===saved.seq && (!state||saved.seq>state.seq)
      state=saved
      match?.snapshot(saved)
      steps=timing(state.version,surface.steps)
      axes=game==='darts' && steps.length===2
      el('tray').classList.toggle('precision-lane',game==='bowling' && steps!==surface.steps)
      setFormat(saved.variant)
      setVersion(saved.version)
      if(!document.hidden && (newMiss || (saved.delivery?.key===cmd.requestId && cmd.op==='throw')))play(saved.delivery)
      else ready()
    }catch(e){
      if(signal.aborted)return
      resetMeter()
      retry=true
      loading=false
      label(e.message)
      button('Reload saved game')
    }
  }
  function press(t){
    if(loading || signal.aborted)return
    if(retry)return send({op:'state'})
    if(state?.paused || (film && !film.canSkip))return
    if(film)return ready()
    if(match&&(state.result||state.waiting)){if(match.async)exit();return}
    if(state.replay){
      if(reviewedSeq===state.seq)void send({op:'review',seq:state.seq,requestId:crypto.randomUUID()})
      return
    }
    if(state.result)return exit(state.variant,true)
    if(!step){
      input=surface.aim()
      if(state.timing)return send({op:'arm',seq:state.seq,input,requestId:crypto.randomUUID()})
    }
    else {
      painted=gauge.lock(t)
      if(painted===null)return
      input[steps[step-1].field]=painted
      if(axes && step===1){
        // Only enter horizontal aim once this exact dart is saved.
        return send({op:'height',seq:state.seq,input,requestId:crypto.randomUUID()})
      }
    }
    if(!steps[step]){
      draw()
      return send({op:'throw',seq:state.seq,input,requestId:crypto.randomUUID()})
    }
    startStep(step+1)
  }
  function expire(){
    // Read through the same locked owner as reconnect and offline recovery.
    // The browser cannot submit a miss or decide whether a late tap scored.
    if(signal.aborted)return
    resetMeter()
    void send({op:'state'})
  }
  function startStep(index){
    step=index
    const next=steps[step-1]
    el('timing').hidden=axes
    el('aim').hidden=true
    label(next.prompt??'')
    el('legend').textContent=next.legend??''
    button(next.button)
    const clock=state.meter
    gauge.start(next,ms=>{painted=ms;draw()},clock && {...clock,expire,closed(){
      loading=true
      button('Checking throw…',true)
      el('controls').inert=true
      step=0
    }})
    if(!axes)draw()
  }
  surface.mount({el,draw,label,canAim,choose:()=>{if(!match&&canAim())exit(state.variant,false)}})
  action.onpointerdown=e=>{if(e.isPrimary && e.button===0)press(e.timeStamp)}
  action.onclick=e=>{if(!e.detail && !e.pointerType)press(performance.now())}
  el('timing').onpointerdown=e=>{if(step && e.isPrimary && e.button===0)press(e.timeStamp)}
  canvas.addEventListener('pointerdown',e=>{
    if(axes && step && e.isPrimary && e.button===0)press(e.timeStamp)
  },{signal})
  const observer=new ResizeObserver(draw)
  observer.observe(canvas)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && !loading && (step||film)){
      if(match){cancelAnimationFrame(frame);film=null;resetMeter()}
      else if(axes && step)resetMeter()
      else ready()
    }
    if(!document.hidden && !loading && !film && !step)void send({op:'state'})
  },{signal})
  window.addEventListener('pageshow',event=>{
    if(event.persisted && axes && !loading && !film)void send({op:'state'})
  },{signal})
  match?.subscribe(()=>{
    if(signal.aborted||document.hidden)return
    if(loading||film){refreshPending=true;return}
    if(state?.meter)resetMeter()
    void send({op:'state'})
  })
  void send({op:'state'})
  return ()=>{
    controller.abort()
    cancelAnimationFrame(frame)
    observer.disconnect()
    gauge.stop()
    root.replaceChildren()
  }
}
