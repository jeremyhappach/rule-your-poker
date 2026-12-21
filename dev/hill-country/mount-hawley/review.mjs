import {aerialPixel,surveyScene,teeBearing} from './scene.mjs'
import {playerCamera} from '/src/components/hillCountry/camera.mjs'
import {bearing,dist,elevation,recommend,strike} from '/src/lib/hillCountry/rules.mjs'

const get=id=>document.getElementById(id)
const scene=await surveyScene()
const tees=get('tees')
let current,serial=0
get('toggle').onchange=e=>get('overlay').style.display=e.target.checked?'':'none'
get('trace').onchange=e=>get('traces').style.display=e.target.checked?'':'none'

function aerial(h){
  const {routePixels,compass,crowns,road,paths}=h.scene
  const pixel=p=>aerialPixel(h,p)
  const points=path=>path.map(pixel).join(' ')
  const theta=teeBearing(h)*Math.PI/180
  const [x,y]=h.tee.at
  const a=pixel([x,y]),b=pixel([x+92*Math.sin(theta),y+92*Math.cos(theta)])
  const turn=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
  get('direction').textContent='Camera · '+compass.toFixed(1)+'°'
  get('start').setAttribute('transform','translate('+a+')')
  get('sight').setAttribute('d','M'+a+'L'+b)
  get('tip').setAttribute('transform','translate('+b+') rotate('+turn+')')
  get('line').setAttribute('points',[b,...routePixels.slice(1)].join(' '))
  get('end').setAttribute('transform','translate('+routePixels.at(-1)+')')
  get('road').setAttribute('points',points(road))
  function svg(name,attrs){
    const el=document.createElementNS('http://www.w3.org/2000/svg',name)
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
    return el
  }
  get('paths').replaceChildren(...paths.map(p=>svg('polyline',{points:points(p)})))
  const scale=dist(pixel([0,0]),pixel([1,0]))
  get('canopies').replaceChildren(...crowns.map(([u,v,r])=>{
    const [cx,cy]=pixel([u,v])
    return svg('circle',{cx,cy,r:r*scale})
  }))
}

function plan(h){
  const map=get('map'),d=Math.min(2,devicePixelRatio)
  const w=map.width=Math.round(map.clientWidth*d),H=map.height=Math.round(map.clientHeight*d)
  const g=map.getContext('2d')
  // Rotate the yard frame for comparison. Positive player-right is up.
  const scale=w/407
  g.setTransform(0,-scale,-scale,0,w*.901,H*.43)
  scene.map(g,h)
  g.resetTransform()
  const marker=([x,y],color)=>{
    g.beginPath()
    g.arc(w*.901-y*scale,H*.43-x*scale,4.3*d,0,Math.PI*2)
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
  aerial(h)
  const drop=3*(elevation(h,h.tee.at)-elevation(h,h.scene.route[1]))
  get('drop').textContent=drop.toFixed(1)+' ft down to the bend'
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
