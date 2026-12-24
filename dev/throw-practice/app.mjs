import {meter} from './meter.mjs'
const id = document.documentElement.dataset.game
const game = await import('/src/components/'+id+'/play.mjs')
const el = name => document.getElementById(name)
const sheet = el('sheet'), action = el('action'), canvas = el('scene')
const gauge = meter(el('track'), el('meterLabel'))
const key = 'ptown.'+id
const modes = {solo:'Solo practice',sealed:'Async · Sealed',live:'Live · Alternating'}
const url = new URL(location.href)
const guest = url.hash.slice(1).split('.')
if (guest.length === 2) {
  sessionStorage[key] = JSON.stringify({id:guest[0],grant:guest[1]})
  history.replaceState(null, '', url.pathname)
}
let auth = JSON.parse(sessionStorage[key] || localStorage[key] || 'null')
let state, variant, stage = 0, pending = {}, waiting, animation, film, busy = false
const fast = () => localStorage[key+'.fast'] === 'on'
const audible = () => localStorage[key+'.sound'] !== 'off'
const label = message => el('feedback').textContent = message
const sound = new Map()
let audio

function wake() {
  if (!audible() || document.hidden) return
  try {
    if (!audio || audio.state === 'closed') {
      audio = new (window.AudioContext || window.webkitAudioContext)()
      const active = audio
      for (const name of game.effects) {
        fetch('/src/assets/audio/'+name+'.wav').then(r=>r.arrayBuffer())
          .then(data=>active.decodeAudioData(data)).then(buffer=>{
            if (audio === active) sound.set(name, buffer)
          }).catch(()=>{})
      }
    }
    if (audio.state !== 'running') void audio.resume().catch(()=>{})
  } catch { /* Silent play is still available. */ }
}
function quiet() {
  if (audio) void audio.close().catch(()=>{})
  audio = undefined
  sound.clear()
}
function impact(name) {
  if (!audible() || document.hidden || audio?.state !== 'running' || !sound.has(name)) return
  const source = audio.createBufferSource()
  source.buffer = sound.get(name)
  source.connect(audio.destination)
  source.start()
}
document.addEventListener('pointerdown', wake, {passive:true})
window.addEventListener('pagehide',quiet)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    quiet()
    if (stage) ready()
  }
})

function toggles() {
  el('fast').setAttribute('aria-pressed',fast())
  el('sound').setAttribute('aria-pressed',audible())
}
el('fast').onclick = () => {
  localStorage[key+'.fast'] = fast() ? 'off' : 'on'
  toggles()
}
el('sound').onclick = () => {
  localStorage[key+'.sound'] = audible() ? 'off' : 'on'
  audible() ? wake() : quiet()
  toggles()
}
toggles()
el('title').textContent = document.title = game.title

async function request(cmd, signal) {
  const response = await fetch('/practice', {
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify(cmd),signal,
  })
  if (!response.ok) throw Error('Play changed')
  return response.json()
}
function draw() {
  if (!state) return
  const w = canvas.clientWidth, h = canvas.clientHeight
  const scale = Math.min(3, window.devicePixelRatio)
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width = Math.round(w*scale)
    canvas.height = Math.round(h*scale)
  }
  if (!w || !h) return
  const ctx = canvas.getContext('2d')
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.save()
  game.draw(ctx,w,h,state,film)
  ctx.restore()
}
new ResizeObserver(draw).observe(canvas)
const canAim = () => state && !busy && !film && !stage && !state.result && !state.waiting
game.mount({el,draw,canAim,label,choose:openMenu})

function banner(text) {
  el('banner').textContent = text
  el('banner').hidden = !text
}
function idle() {
  gauge.stop()
  stage = 0
  pending = {}
  el('timing').hidden = true
  el('aim').hidden = false
}
function finishFilm() {
  cancelAnimationFrame(animation)
  if (film?.rival) localStorage[key+'.seen.'+auth.id+'.'+auth.grant.slice(-8)] = film.endKey
  film = null
  el('skip').hidden = true
  banner('')
}
function header() {
  el('mode').textContent = modes[state.mode]+' · '+state.variant
  game.score(state)
}
function ready() {
  idle()
  finishFilm()
  busy = false
  header()
  game.reset(state)
  action.disabled = false
  el('controls').inert = !!(state.result || state.waiting)
  if (state.result) {
    label(game.summary(state))
    banner(state.result)
    action.textContent = 'Play again'
  } else if (state.waiting) {
    label(state.sealed ? 'Turn sealed · Waiting for opponent' : 'Opponent’s turn')
    action.textContent = 'Game menu'
  } else {
    label(game.hint(state))
    action.textContent = game.button
  }
  draw()
  if (state.waiting) watch()
}
function showError() {
  idle()
  finishFilm()
  busy = false
  label('Couldn’t refresh play. Reconnect to continue.')
  action.textContent = 'Reconnect'
  action.disabled = false
  action.dataset.reconnect = 'true'
}
function watch() {
  waiting?.abort()
  waiting = new AbortController()
  const {signal} = waiting
  request({...auth, op:'watch'},signal).then(next=>{
    if (signal.aborted) return
    state = next
    if (sheet.open) sheet.close()
    reveal()
  }).catch(()=>{if (!signal.aborted) showError()})
}
function reveal() {
  const last = state.review?.at(-1)
  if (last && localStorage[key+'.seen.'+auth.id+'.'+auth.grant.slice(-8)] !== last.key) {
    return animate(state.review,true)
  }
  ready()
}

function animate(events, rival = false) {
  idle()
  header()
  action.disabled = false
  action.textContent = 'Skip'
  el('skip').hidden = false
  el('skip').textContent = 'Skip'
  const complete = () => {
    finishFilm()
    rival ? ready() : reveal()
  }
  let index = 0
  function play() {
    const shot = events[index]
    const start = performance.now(), speed = fast() ? 3 : 1
    const duration = game.duration(shot)
    let hit = false
    film = {events, index, shot, rival, endKey:events.at(-1).key, t:0, complete}
    banner('')
    label((rival ? 'Opponent · ' : '')+game.delivering(shot))
    function tick() {
      film.t = (performance.now()-start)*speed
      if (!hit && film.t >= game.contact(shot)) {
        hit = true
        impact(game.effect(shot))
        const message = game.feedback(shot)
        banner(message)
        label((rival ? 'Opponent · ' : '')+game.detail(shot))
      }
      draw()
      if (film.t < duration) animation = requestAnimationFrame(tick)
      else if (++index < events.length) play()
      else if (rival && !fast()) {
        action.textContent = el('skip').textContent = 'OK'
      } else complete()
    }
    tick()
  }
  play()
}
el('skip').onclick = () => film?.complete()
async function deliver(input) {
  busy = true
  action.disabled = true
  action.textContent = 'Sending…'
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const receipt = Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
  try {
    state = await request({...auth,op:'throw',seq:state.seq,key:receipt,input})
    const shot = (state.open.length ? state.open : state.last).at(-1)
    if (shot.key === receipt) animate([shot])
    else reveal()
  } catch { showError() }
}
function press(time) {
  if (busy || sheet.open) return
  if (action.dataset.reconnect) return load()
  if (film) return film.complete()
  if (state.result || state.waiting) return openMenu()
  if (!stage) pending = game.aim()
  else pending[game.steps[stage-1].field] = gauge.lock(time)
  const step = game.steps[stage++]
  if (!step) return deliver(pending)
  el('timing').hidden = false
  el('aim').hidden = true
  label(step.prompt)
  el('legend').textContent = step.legend
  action.textContent = step.button
  gauge.start(step)
  draw()
}
action.onpointerdown = event => {
  if (event.isPrimary && event.button === 0 && !action.disabled) press(event.timeStamp)
}
action.onclick = event => { if (event.detail === 0 && !event.pointerType) press(performance.now()) }
el('timing').onpointerdown = e => {if (stage && e.isPrimary && e.button === 0) press(e.timeStamp)}

function openMenu(help = false) {
  if (busy) return
  if (film) film.complete()
  if (stage) ready()
  variant = state?.variant ?? game.variants[0]
  el('heading').textContent = help ? 'How to play' : game.title
  el('details').innerHTML = help ? game.help+'<p>Use » for Fast Mode. It speeds up playback only. Tap Skip to go straight to the result.</p>' : ''
  el('options').hidden = help
  el('replay').hidden = !state?.review
  el('invite').hidden = !auth?.invite || !!state?.result
  if (auth?.invite) el('guest').href = el('url').value = location.origin+'/#'+auth.id+'.'+auth.invite
  const choices = el('variants')
  choices.replaceChildren()
  if (game.variants.length > 1) {
    for (const option of game.variants) {
      const button = document.createElement('button')
      button.textContent = option
      button.setAttribute('aria-pressed',variant===option)
      button.onclick = () => {
        variant = option
        for (const b of choices.children) b.setAttribute('aria-pressed',b===button)
      }
      choices.append(button)
    }
  }
  sheet.showModal()
}
el('menu').onclick = () => openMenu()
el('help').onclick = () => openMenu(true)
el('resume').onclick = () => sheet.close()
el('url').onclick = () => el('url').select()
el('replay').onclick = () => {
  sheet.close()
  waiting?.abort()
  animate(state.review,true)
}
for (const mode of Object.keys(modes)) el(mode).onclick = () => load(mode)

async function load(mode) {
  busy = true
  waiting?.abort()
  sheet.close()
  delete action.dataset.reconnect
  action.disabled = true
  try {
    if (mode || !auth) {
      auth = await request({op:'new',mode:mode ?? 'solo',variant:variant ?? game.variants[0]})
      const storage = sessionStorage[key] ? sessionStorage : localStorage
      storage[key] = JSON.stringify(auth)
    }
    state = await request({...auth,op:'read'})
    busy = false
    reveal()
    if (mode && auth.invite) openMenu()
  } catch { showError() }
}
await load()
