import {surveyScene} from './scene.mjs'
import {playerCamera} from '/src/components/hillCountry/camera.mjs'
import {bearing,dist,elevation,recommend,strike} from '/src/lib/hillCountry/rules.mjs'

const get=id=>document.getElementById(id)
const scene=await surveyScene()
const tees=get('tees')
let current,serial=0
get('toggle').onchange=e=>get('overlay').style.display=e.target.checked?'':'none'

function plan(h){
  const map=get('map'),d=Math.min(2,devicePixelRatio)
  const w=map.width=Math.round(map.clientWidth*d),H=map.height=Math.round(map.clientHeight*d)
  const g=map.getContext('2d')
  // Rotate the yard frame for comparison. Positive player-right is up.
  const scale=w/387
  g.setTransform(0,-scale,-scale,0,w*.914,H*.54)
  scene.map(g,h)
  g.resetTransform()
  const marker=([x,y],color)=>{
    g.beginPath()
    g.arc(w*.914-y*scale,H*.54-x*scale,4.3*d,0,Math.PI*2)
    g.fillStyle=color;g.fill()
    g.strokeStyle='#15381e';g.lineWidth=d*1.5;g.stroke()
  }
  marker(h.tee.at,'#fff')
  marker(h.pin,'#ffdb60')
}

function draw(){
  if(!current)return
  const {h,me}=current
  // A reproducible example lie for the art board only. Real gameplay calls
  // the signed Practice service and never imports this illustrative shot.
  const example=strike(h,me.ball,{aim:-2.55,club:0,powerTap:1020,accuracyTap:2256},()=>0).after
  for(const [id,ball] of [['tee',me.ball],['approach',example]]){
    const view=playerCamera(get(id),h,ball,{},false,scene)
    view.aim(recommend(h,ball),bearing(ball.p,h.pin))
  }
  plan(h)
  const {routePixels:route}=h.scene
  get('line').setAttribute('points',route.join(' '))
  get('start').setAttribute('transform','translate('+route[0]+')')
  get('end').setAttribute('transform','translate('+route.at(-1)+')')
  get('heading').textContent=h.tee.name+' · '+h.tee.yards+' yd'
  get('distance').textContent=Math.round(dist(example.p,h.pin))+' yd to pin'
  const feet=3*(elevation(h,h.pin)-elevation(h,example.p))
  get('rise').textContent='Approach · '+Math.abs(feet).toFixed(1)+' ft '+(feet<0?'downhill':'uphill')
  document.body.dataset.rendered=h.tee.name
}

async function select(){
  const n=++serial,tee=Number(tees.value)
  get('play').href='/play?tee='+tee
  const response=await fetch('/exercise',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:crypto.randomUUID(),key:crypto.randomUUID(),op:'preview',tee,pin:0})})
  if(!response.ok)throw Error('Preview unavailable')
  const next=await response.json()
  if(n===serial){current=next;draw()}
}
function load(){
  select().catch(()=>{get('notice').textContent='The local practice server did not load the hole. Refresh to retry.'})
}
tees.onchange=load
new ResizeObserver(draw).observe(document.querySelector('.deck'))
load()
