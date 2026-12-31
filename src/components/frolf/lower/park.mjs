import {linksAssetURL} from '../../../lib/hillCountry/assets.mjs'
import {dot,sub} from '../mesh.mjs'
import {isGroup,listener,nearPass,projectGroup} from './park-groups.mjs'
import {actorsMesh,Draw,furniture,passplan} from './park-people.mjs'
import {sceneActors,sceneFurniture} from './park-scenes.mjs'
import {bubblePass} from './park-bubbles.mjs'

const cycle=16

// Share the game's audio context and mute switch. The 16 second loops
// track the same clock as the poses, even after the camera leaves a group.
function soundscape(groups,audio,signal,refresh){
  let ctx,master
  const buffers=new Map()
  const start=performance.now()
  const clock=()=>ctx?.state==='running'?ctx.currentTime:(performance.now()-start)/1000
  function stop(g){
    if(!g.audio)return
    g.audio.source.stop()
    g.audio.source.disconnect()
    g.audio.gain.disconnect()
    g.audio.pan.disconnect()
    g.audio=null
  }
  const silence=()=>groups.forEach(stop)
  audio?.ambient(signal,(current,output)=>{
    if(ctx!==current){
      silence()
      ctx=current
      master=output
      if(ctx)for(const ring of new Set(groups.map(g=>g.ring))){
        if(buffers.has(ring))continue
        fetch(linksAssetURL(ring?'lowerRing':'lowerDrums'),{signal})
          .then(r=>{
            if(!r.ok)throw Error('Missing park audio')
            return r.arrayBuffer()
          })
          .then(bytes=>current.decodeAudioData(bytes))
          .then(buffer=>{
            if(signal.aborted||ctx!==current)return
            buffers.set(ring,buffer)
            refresh()
          }).catch(()=>{/* A missing loop cannot block play. */})
      }
    }
    if(ctx?.state!=='running')silence()
    else refresh()
  })
  signal.addEventListener('abort',silence,{once:true})
  function mix(g,time,volume,position){
    const buffer=buffers.get(g.ring)
    if(document.hidden||!buffer||!volume||ctx?.state!=='running')return stop(g)
    if(!g.audio){
      const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
      source.loop=true
      source.buffer=buffer
      gain.gain.value=0
      pan.pan.value=position
      source.connect(gain).connect(pan).connect(master)
      source.start(0,time)
      g.audio={source,gain,pan}
    }
    if(g.audio.volume!==volume)g.audio.gain.gain.setTargetAtTime(volume,ctx.currentTime,.055)
    if(g.audio.position!==position)g.audio.pan.pan.setTargetAtTime(position,ctx.currentTime,.045)
    g.audio.volume=volume
    g.audio.position=position
  }
  return {clock,mix,silence}
}

function visible(cam,target,range){
  if(range>47)return false
  const delta=sub(target,cam.eye),depth=dot(delta,cam.forward)
  if(depth< -4)return false
  const span=cam.ortho||Math.max(0,depth)
  return Math.abs(dot(delta,cam.right))<span/cam.lens[0]+4&&
    Math.abs(dot(delta,cam.topAxis))<span/cam.lens[1]+4
}

export function mountGroups(canvas,field,audio,signal){
  const groups=field.features.filter(isGroup).map(f=>projectGroup(f,field))
    .filter(({target:[x,y]})=>Math.abs(x)<110&&y>-85&&y<field.pin[1]+100)
  for(const [i,group] of groups.entries()){
    if(group.ring)group.passes=passplan(group.actors,field.height)
    group.phase=(i*5.71)%cycle
  }
  if(!groups.length)return
  const audible=groups.filter(g=>!g.ensemble)
  const sound=audible.length?soundscape(audible,audio,signal,()=>render(false)):null
  const body=new Draw()
  let soap
  let last,draw,frame,shot,ms=0,lost=false
  function flight(next,time){
    ms=time
    if(shot===next)return
    shot=next
    for(const g of audible)g.contacts=shot?g.actors.map(a=>nearPass(a,shot.trace,g.ring)):null
  }
  // The game paints on demand while aiming or inspecting a paused flight.
  // Reuse that frame's camera, disc and player without re-running the shot.
  function render(changed){
    if(!last||lost||signal.aborted||document.hidden)return
    const {cam,player,disc}=last
    const now=sound?.clock()??performance.now()/1000
    let visibleGroups=0,dirty=changed
    const scenes=groups.map(g=>({g,...listener(cam,g.target)}))
    const level=Math.max(1,Math.hypot(...scenes.map(s=>s.g.ensemble?0:s.gain))/1.52)
    for(const {g,range,gain,pan} of scenes){
      const t=g.ensemble?now+g.phase:(now+g.phase)%cycle
      if(!g.ensemble)sound.mix(g,t,gain/level,pan)
      if(cam.ortho||!visible(cam,g.target,range)){
        g.mesh=null
        continue
      }
      visibleGroups++
      const far=range>13,rate=range>28?4:far?10:24
      if(!g.mesh||g.far!==far||now<g.updated||now-g.updated>=1/rate||Math.abs(g.ms-ms)>75){
        g.static??=g.ensemble?sceneFurniture(g,field.height):furniture(g,field.height)
        g.mesh??=new Draw()
        if(g.ensemble)sceneActors(g.mesh,g,t,field.height,far)
        else actorsMesh(g.mesh,g,t,field.height,ms,far)
        g.updated=now;g.far=far;g.ms=ms
        dirty=true
      }
    }
    if(dirty){
      if(visibleGroups){
        body.start()
        body.append(player.data)
        for(const g of groups)if(g.mesh){
          body.append(g.static)
          body.append(g.mesh.data)
        }
      }
      draw(cam,visibleGroups?body:player,disc)
      if(visibleGroups&&!cam.ortho){
        const bubbles=groups.flatMap(g=>g.mesh&&g.bubbles||[])
        if(bubbles.length){
          soap??=bubblePass(canvas)
          soap.draw(cam,bubbles)
        }
      }
    }
    if(visibleGroups&&!frame)frame=requestAnimationFrame(tick)
  }
  function tick(){frame=null;render(false)}
  function bind(display){
    soap?.dispose()
    soap=null
    draw=display
    lost=false
    return (cam,player,disc)=>{
      last={cam,player,disc}
      render(true)
    }
  }
  function suspend(){
    cancelAnimationFrame(frame);frame=null
    sound?.silence()
  }
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():render(true),{signal})
  canvas.addEventListener('webglcontextlost',()=>{lost=true;soap=null;suspend()},{signal})
  signal.addEventListener('abort',()=>{suspend();soap?.dispose()},{once:true})
  return {flight,bind}
}
