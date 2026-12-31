import {meterFrame} from '/src/components/hillCountry/tracking.mjs'

// Sample the painted frame at pointer-down, as in P-Town Links.
export function meter(track, label) {
  const needle = track.querySelector('i')
  let animation, origin, frames, sample
  function stop() {
    cancelAnimationFrame(animation)
    sample = null
  }
  function start({title = '', position, target},paint,window) {
    stop()
    label.textContent = title
    if(position)track.style.setProperty('--target', target+'%')
    origin = performance.now()-(window?.elapsed??0)
    frames = []
    function tick() {
      const elapsed=performance.now()-origin
      if(window && elapsed>=window.duration){
        stop()
        paint(window.duration)
        window.expire()
        return
      }
      const t = window ? Math.floor(elapsed) : Math.round(elapsed)
      frames.push(t)
      if (frames.length > 90) frames.shift()
      if(position)needle.style.left = position(t)*100+'%'
      else paint(t)
      animation = requestAnimationFrame(tick)
    }
    sample = timestamp => {
      const elapsed=timestamp-origin
      if(window && elapsed>=window.duration)return null
      return meterFrame(frames,elapsed)??frames[0]
    }
    tick()
  }
  function lock(timestamp) {
    const ms = sample(timestamp)
    stop()
    return ms
  }
  return {start, lock, stop}
}
