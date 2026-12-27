import {meterFrame} from '/src/components/hillCountry/tracking.mjs'

// Sample the painted frame at pointer-down, as in P-Town Links.
export function meter(track, label) {
  const needle = track.querySelector('i')
  let animation, origin, frames, sample
  function stop() {
    cancelAnimationFrame(animation)
    sample = null
  }
  function start({title = '', position, target},paint) {
    stop()
    label.textContent = title
    if(position)track.style.setProperty('--target', target+'%')
    origin = performance.now()
    frames = []
    function tick() {
      const t = Math.round(performance.now()-origin)
      frames.push(t)
      if (frames.length > 90) frames.shift()
      if(position)needle.style.left = position(t)*100+'%'
      else paint(t)
      animation = requestAnimationFrame(tick)
    }
    tick()
    sample = timestamp => meterFrame(frames, timestamp-origin) ?? frames[0]
  }
  function lock(timestamp) {
    const ms = sample(timestamp)
    stop()
    return ms
  }
  return {start, lock, stop}
}
