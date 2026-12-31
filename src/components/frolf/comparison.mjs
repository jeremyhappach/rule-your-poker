import {comparison,scenes} from './range.mjs'
import {detail,paintRange} from './rangeView.mjs'
import {sample} from './view.mjs'
import {tiltDiscs} from '../../lib/frolf/discs.mjs'
import {windOptions,clamp} from '../../lib/frolf/course.mjs'

const styles=`
:host{display:block;container-type:inline-size;color:#edf7f3;font:14px/1.35 system-ui,sans-serif}
*{box-sizing:border-box}
header,.transport,.readout,nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header{margin:0 0 14px;align-items:end}
label{display:grid;gap:5px;color:#b4d2c8;font-weight:600;font-size:12px;flex:1;min-width:130px}
label:first-child{flex:1.45}
button,select{font:inherit;border:1px solid #44685e;color:#f4fffd;background:#193d35;border-radius:9px;padding:8px;min-height:38px;cursor:pointer}
select{width:100%;min-width:0;font-size:14px}
button:focus-visible,select:focus-visible{outline:2px solid #edffbf}
button:hover{background:#285549}
input{accent-color:#ceff70;min-width:0;width:100%;cursor:pointer;margin:0}
#power{height:38px}
.plot{position:relative;overflow:hidden;border:1px solid #315b53;border-radius:14px}
#range{width:100%;height:clamp(246px,42cqw,420px);display:block;touch-action:none;cursor:grab}
nav{position:absolute;left:10px;top:10px;gap:5px}
nav button{font-size:12px;min-height:29px;padding:5px 10px;background:#0b2228c9}
nav button[aria-pressed=true]{color:#dbff9b;border-color:#c0ec73}
.transport{margin:12px 0;flex-wrap:nowrap}
.transport input{flex:1}
#play{background:#cefa77;color:#132c22;font-weight:750;min-width:76px}
#speed{width:72px;font-size:13px}
output{font-variant-numeric:tabular-nums;font-size:13px;white-space:nowrap}
#lines{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:7px}
#lines button{color:var(--c);font-weight:700;display:grid;gap:3px;text-align:left;padding:10px;background:#13312e}
#lines button[aria-pressed=true]{border-color:var(--c);background:color-mix(in srgb,var(--c) 10%,#13312e)}
#lines span{font-size:12px;font-weight:500;color:#d6e5e1}
.readout{margin-top:12px;background:#0b2326;border-radius:12px;padding:6px 14px;flex-wrap:nowrap}
#disc{width:88px;height:88px;flex:none}
strong{display:block;font-size:16px;letter-spacing:-.25px}
p{font-size:13px;color:#b8d2cc;margin:5px 0}
@container(max-width:580px){header{display:grid;grid-template-columns:1fr 1fr;gap:7px}label{min-width:0}#lines{grid-template-columns:1fr 1fr}#lines button{padding:7px}#range{height:clamp(164px,55cqw,246px)}#disc{width:66px;height:66px}.readout{padding:6px}.transport{gap:5px}#play{min-width:61px}strong{font-size:14px}#speed{width:63px}select{font-size:13px;padding:5px}p{font-size:12px}}
`
const notes={
  fairway:'Compare the same release power on open, level grass. Select a line to inspect the disc.',
  tree:'The 45 ft crown spans the fairway. Watch the Tomahawk rise above it while lower drives hit the tree.',
  turn:'Watch the flight from above. The disc turns upside down, reverses its lateral drift and flattens.',
  skip:'The Tomahawk uses an earlier turn and a lower launch. Watch for a skip before the slide.',
  uphill:'A rising fairway catches the edge sooner and takes speed out of the roll.',
  downhill:'The ground falls away. Gravity keeps the roller moving after touchdown.',
  side:'The fairway rises to the right. Watch the rolling line bend downhill to the left.',
  stability:'Understable Roadrunner stands up sooner. Overstable X-Clone holds its cut longer.',
  rough:'More rolling resistance shortens the run. Compare with flat grass.',
  trunk:'A trunk crosses the stock Roller line.',rock:'A low boulder deflects an edge hit.',
  bush:'This shrub is low enough for a drive to clear and tall enough to block a roller.'
}
const ft=x=>Math.round(3*x)+' ft'

export function mountComparison(host,version){
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>${styles}</style>
<header>
<label>Scenario<select id="scene"></select></label>
<label>Disc<select id="mold"></select></label>
<label>Wind<select id="wind"></select></label>
<label><span>Power · <output id="percent">100%</output></span><input type="range" id="power" value="100" min="1" max="100"></label>
</header>
<div class="plot"><canvas id="range" aria-label="Throw paths in three dimensions. Drag to orbit."></canvas>
<nav><button>Orbit</button><button>Top</button><button>Side</button></nav></div>
<div class="transport"><button id="play">Play</button><input aria-label="Time" type="range" min="0" step="1" id="time" value="0">
<output id="clock"></output><select id="speed" aria-label="Speed"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div>
<div id="lines"></div>
<div class="readout"><canvas id="disc" aria-label="Magnified disc orientation"></canvas><div><strong></strong><p id="numbers"></p><p id="note"></p></div></div>`
  const $=id=>root.getElementById(id)
  const scene=$('scene'),mold=$('mold'),wind=$('wind'),power=$('power'),time=$('time')
  for(const [id,name] of Object.entries(scenes))scene.add(new Option(name,id))
  for(const d of tiltDiscs)mold.add(new Option(d.name,d.id))
  for(const [id,label] of [[1,'Calm'],[0,'Course'],[2,'From right'],[3,'Headwind'],[4,'Tailwind']])wind.add(new Option(label,id))
  let data,current=2,yaw=24,elevation=35,elapsed=0,playing=false,last,raf,drag
  const plot=$('range'),buttons=Array.from(root.querySelectorAll('nav button'))
  function draw(){
    const s=data.shots[current]
    paintRange(plot,data,scene.value,elapsed,s,yaw,elevation)
    const at=elapsed+s.contactMs
    detail($('disc'),s,at)
    const [x,y,z,bank]=sample(s.trace,at)
    const hit=s.events.findLast(e=>e.ms<=at)
    const kind=hit?.kind==='tree'&&scene.value==='bush'?'bush':hit?.kind
    const phase=at>=s.trace.at(-1)[0]?'Rest':kind?({roll:'On edge',fall:'Falling flat',tree:'Tree hit',bush:'Bush hit',rock:'Rock hit',slide:'Sliding',skip:'Skip'}[kind]??kind)
      :bank>140&&bank<220?'Inverted':s.style==='tomahawk'&&bank>=220?'Turning back':'In flight'
    root.querySelector('strong').textContent=s.label+' · '+phase
    $('numbers').textContent=ft(Math.hypot(x,y))+' from tee · '+ft(z-data.field.height(x,y))+' high · '+Math.round(bank)+'° bank'
    $('clock').textContent=(elapsed/1000).toFixed(2)+' s'
    time.value=elapsed
    $('play').textContent=playing?'Pause':elapsed>=+time.max?'Replay':'Play'
    Array.from($('lines').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)))
  }
  function tick(now){
    elapsed=Math.min(+time.max,elapsed+(now-(last??now))*Number($('speed').value))
    last=now
    if(elapsed>=+time.max)playing=false
    draw()
    if(playing)raf=requestAnimationFrame(tick)
  }
  function play(on){
    cancelAnimationFrame(raf)
    playing=on;last=null
    if(playing&&elapsed>=+time.max)elapsed=0
    if(playing)raf=requestAnimationFrame(tick)
    draw()
  }
  function view(i){
    ;[yaw,elevation]=[[24,35],[0,90],[0,0]][i]
    buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)))
    draw()
  }
  buttons.forEach((b,i)=>b.onclick=()=>view(i))
  plot.onpointerdown=e=>{
    plot.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,yaw,elevation}
  }
  plot.onpointermove=e=>{
    if(!drag)return
    yaw=drag.yaw+(e.clientX-drag.x)*.45
    elevation=clamp(drag.elevation+(e.clientY-drag.y)*.4,0,90)
    draw()
  }
  plot.onlostpointercapture=()=>{drag=null}
  function reset(preset){
    const id=scene.value
    if(preset){
      mold.value='cheetah';power.value=100;wind.value='1'
      current=id==='stability'?0:['fairway','turn','tree','skip'].includes(id)?2:3
    }
    $('percent').textContent=power.value+'%'
    mold.disabled=id==='stability'
    data=comparison(id,mold.value,power.value/100,windOptions[wind.value],version)
    $('lines').replaceChildren()
    for(const [i,s] of data.shots.entries()){
      const b=document.createElement('button'),span=document.createElement('span')
      b.textContent=s.label
      span.textContent=s.optimal??ft(s.travel)+' total · '+ft(Math.max(...s.trace.map(([,x,y,z])=>z-data.field.height(x,y))))+' peak'
      b.append(span);b.style.setProperty('--c',s.color)
      b.onclick=()=>{current=i;draw()}
      $('lines').append(b)
    }
    $('note').textContent=power.value==='100'&&wind.value==='1'&&mold.value==='cheetah'?notes[id]:'Use the timeline to inspect the adjusted flight. Select a scenario to restore its example.'
    time.max=Math.max(...data.shots.map(s=>s.trace.at(-1)[0]-s.contactMs))
    elapsed=0
    if(preset)view(id==='turn'||id==='side'||id==='stability'?1:id==='tree'||id==='skip'?2:0)
    play(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  }
  scene.onchange=()=>reset(true)
  wind.onchange=mold.onchange=power.oninput=()=>reset(false)
  time.oninput=()=>{elapsed=+time.value;play(false)}
  $('play').onclick=()=>play(!playing)
  reset(true)
  const resize=new ResizeObserver(draw)
  resize.observe(plot)
  return ()=>{cancelAnimationFrame(raf);resize.disconnect()}
}
