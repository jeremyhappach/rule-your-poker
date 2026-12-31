import test from 'node:test'
import assert from 'node:assert/strict'
import {sound} from '../../src/components/frolf/sound.mjs'

// Model an output that rejects touch-down and only starts on a completed
// touch. Never grant a gesture to a timer, network response or replay.
function fixture(t){
  const game=new AbortController(),root=new EventTarget(),toolbar=new EventTarget()
  const contexts=[],graphs=[],storage={}
  let event
  const button={parentElement:toolbar,getRootNode:()=>document,
    setAttribute(key,value){if(key==='aria-pressed')this.pressed=value==='true'}}
  class Context {
    state='suspended'
    currentTime=0
    sampleRate=44100
    primes=0
    constructor(){contexts.push(this)}
    createGain(){return {connect(){},disconnect(){}}}
    createBuffer(){return {}}
    createBufferSource(){return {connect(){},start:()=>this.primes++}}
    async resume(){
      if(event!=='touchend'&&event!=='click')throw Error('gesture required')
      this.state='running'
      this.onstatechange?.()
    }
    async close(){this.state='closed'}
  }
  const globals={window:Object.assign(new EventTarget(),{AudioContext:Context}),
    document:Object.assign(new EventTarget(),{hidden:false}),localStorage:storage,
    fetch:()=>Promise.reject(Error('No score clips'))}
  t.after(()=>game.abort())
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]})
  }
  const audio=sound(button,game.signal,root)
  audio.ambient(game.signal,ctx=>graphs.push(ctx))
  function dispatch(type,target=root){
    event=type
    const tap=new Event(type)
    Object.defineProperty(tap,'isTrusted',{value:true})
    if(target===button){
      tap.composedPath=()=>[button,toolbar]
      toolbar.dispatchEvent(tap)
      if(type==='click')button.onclick()
    }else target.dispatchEvent(tap)
    event=undefined
  }
  return {audio,contexts,button,dispatch,game,storage,graphs}
}

test('a completed tap recovers a rejected touch-down without an extra throw or speaker toggle',t=>{
  const {audio,button,contexts,dispatch,graphs}=fixture(t)
  dispatch('pointerdown')
  audio.unlock()
  assert.equal(button.pressed,false)
  dispatch('pointerup')
  dispatch('touchend')
  assert.equal(button.pressed,true)
  assert.equal(contexts.length,1)
  assert.equal(graphs.at(-1),contexts[0])
  assert.ok(contexts[0].primes>0)
  const count=contexts[0].primes
  dispatch('click')
  assert.equal(contexts[0].primes,count)
})

test('the external speaker starts a blocked context, preserves mute through return and restarts once',t=>{
  const {button,contexts,dispatch,storage}=fixture(t)
  dispatch('pointerdown')
  const press=()=>{for(const type of ['pointerdown','touchend','click'])dispatch(type,button)}
  press()
  assert.equal(button.pressed,true)
  assert.equal(contexts[0].state,'closed')
  press()
  assert.equal(storage.frolfSound,'off')
  window.dispatchEvent(new Event('pagehide'))
  window.dispatchEvent(new Event('pageshow'))
  dispatch('touchend')
  assert.equal(button.pressed,false)
  assert.equal(contexts.length,2)
  press()
  assert.equal(button.pressed,true)
  assert.equal(storage.frolfSound,'on')
  assert.equal(contexts.length,3)
})

test('background, interruption and exit retire the graph and ignore old callbacks',t=>{
  const {game,button,contexts,dispatch,graphs}=fixture(t)
  dispatch('touchend')
  const old=contexts[0].onstatechange
  document.hidden=true
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(contexts[0].state,'closed')
  assert.equal(button.pressed,false)
  assert.equal(graphs.at(-1),undefined)
  dispatch('touchend')
  assert.equal(contexts.length,1)
  document.hidden=false
  document.dispatchEvent(new Event('visibilitychange'))
  window.dispatchEvent(new Event('pageshow'))
  dispatch('touchend')
  old()
  assert.equal(graphs.at(-1),contexts[1])
  assert.equal(button.pressed,true)
  contexts[1].state='interrupted'
  contexts[1].onstatechange()
  assert.equal(button.pressed,false)
  dispatch('touchend')
  assert.equal(contexts[1].state,'closed')
  assert.equal(graphs.at(-1),contexts[2])
  game.abort()
  dispatch('touchend')
  assert.equal(contexts.length,3)
  assert.equal(contexts[2].state,'closed')
})
