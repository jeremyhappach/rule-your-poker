import {meterFrame} from '../hillCountry/tracking.mjs'

// Sample the painted frame at pointer-down, as in P-Town Links.
export function meter(track, label) {
  const needle = track.querySelector('i')
  let animation, origin, frames, sample, recovery
  function stop() {
    cancelAnimationFrame(animation)
    clearTimeout(recovery)
    sample = null
  }
  function start({title = '', position, target},paint,window) {
    stop()
    label.textContent = title
    if(position)track.style.setProperty('--target', target+'%')
    origin = performance.now()-(window?.elapsed??0)
    frames = []
    function closeMeter(){
      stop()
      // The input window has ended. A delivery in transit may still win.
      // Read once at the server's recovery boundary, including on reconnect.
      window.closed()
      const due=origin+(window.closeMs??window.duration)
      recovery=setTimeout(window.expire,Math.max(0,Math.ceil(due-performance.now())))
    }
    function tick() {
      const elapsed=performance.now()-origin
      if(window && (window.pending || elapsed>=window.duration))return closeMeter()
      const t = window ? Math.floor(elapsed) : Math.round(elapsed)
      frames.push(t)
      if (frames.length > 90) frames.shift()
      if(position)needle.style.left = position(t)*100+'%'
      else paint(t)
      animation = requestAnimationFrame(tick)
    }
    sample = timestamp => {
      const elapsed=timestamp-origin
      if(window && elapsed>=window.duration){
        closeMeter()
        return null
      }
      return meterFrame(frames,elapsed)??frames[0]
    }
    tick()
  }
  function lock(timestamp) {
    const ms = sample(timestamp)
    if(ms!==null)stop()
    return ms
  }
  return {start, lock, stop}
}
