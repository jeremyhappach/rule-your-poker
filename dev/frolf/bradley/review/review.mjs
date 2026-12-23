import {atlas,geo} from './map.mjs'
import {fieldFor,withRoundRules} from '/src/lib/frolf/field.mjs'
import {PARK_WOODS,FIXED_PUTT} from '/src/lib/frolf/identity.mjs'
import {simulate} from '/src/lib/frolf/flight.mjs'
import {createView} from '/src/components/frolf/view.mjs'

const $=id=>document.getElementById(id)
const picture=async path=>{
  const image=new Image()
  image.src=path
  await image.decode()
  return image
}
const read=async url=>(await fetch(url)).json()
const [survey,course,historic,recent]=await Promise.all([
  read('/survey.json'),read('/course.json'),picture('/1997.jpg'),picture('/aerial.jpg')
])
const storage='bradley-review/1998/1'
let marks={},chosen=null
try{marks=JSON.parse(localStorage.getItem(storage))||{}}catch{}
const undo=[]
const map=atlas(survey,{'1997':historic,'2024':recent},(key,p)=>{
  undo.push(marks)
  marks={...marks,[key]:p}
  choose(null)
})
function choose(key){
  chosen=key
  for(const btn of document.querySelectorAll('#markers button'))btn.setAttribute('aria-pressed',btn.dataset.key===key)
  map.update(marks,chosen)
  const notes=[]
  if(key)notes.push('Tap to place '+document.querySelector('[data-key="'+key+'"]').textContent+'.')
  else for(const n of [1,2]){
    const a=marks['t'+n],b=marks['b'+n]
    const ref=survey.holes[n-1]
    if(a&&b){
      const length=map.distance(a,b),delta=Math.round(length-ref.length)
      notes.push('Old '+n+' · '+Math.round(length)+' ft ('+(delta>0?'+':'')+delta+' ft vs modern '+n+').')
    }
    if(a||b){
      const offsets=[]
      if(a)offsets.push('tee '+Math.round(map.distance(a,ref.tee))+' ft')
      if(b)offsets.push('pin '+Math.round(map.distance(b,ref.pin))+' ft')
      notes.push('From modern '+n+' · '+offsets.join(', ')+'.')
    }
  }
  if(marks.bush&&marks.b2)notes.push('Bush to basket · '+Math.round(map.distance(marks.bush,marks.b2))+' ft.')
  $('undo').disabled=!undo.length
  $('save').disabled=!Object.keys(marks).length
  try{localStorage.setItem(storage,JSON.stringify(marks))}catch{notes.push('Browser storage unavailable. Save a copy before closing.')}
  $('hint').textContent=notes.join(' ')
}
for(const btn of document.querySelectorAll('#markers button'))btn.onclick=()=>choose(chosen===btn.dataset.key?null:btn.dataset.key)
$('sketch').ontoggle=()=>{if(!$('sketch').open)choose(null)}
$('undo').onclick=()=>{marks=undo.pop()||{};choose(null)}
$('save').onclick=()=>{
  const features=Object.entries(marks).map(([id,p])=>({
    type:'Feature',properties:{id,source:'Player recollection, circa 1998. Unverified.'},
    geometry:{type:'Point',coordinates:geo(survey.box,p)}
  }))
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify({type:'FeatureCollection',features},null,2)],{type:'application/geo+json'}))
  link.download='bradley-1998-recollection.geojson';link.click()
  requestAnimationFrame(()=>URL.revokeObjectURL(link.href))
}
choose(null)
function segment(id,callback){
  const buttons=$(id).querySelectorAll('button')
  for(const b of buttons)b.onclick=()=>{
    for(const other of buttons)other.setAttribute('aria-pressed',other===b)
    callback(b.dataset.mode)
  }
}
let hole=2,field,shot,paint,controller,raf,overhead=false,generation=0
segment('year',mode=>map.setMode(mode))
segment('view',mode=>{overhead=mode==='map';preview()})
function preview(){
  cancelAnimationFrame(raf)
  if(!field)return
  const aim=Number($('aim').value),power=Number($('power').value)
  $('throw').textContent='Throw'
  $('degrees').textContent=aim+'°';$('strength').textContent=power+'%'
  shot=simulate(field.tee,[0,0],{aim,disc:'mid',style:'backhand',angle:0,power:power/100},undefined,field)
  const tree=shot.events.some(e=>e.kind==='tree')
  $('shot').textContent='Midrange · Backhand · Calm · '+Math.round(shot.travel*3)+' ft'+
    (tree?' · Tree contact':'')+(shot.hazard?' · '+shot.hazard+' OB':'')
  paint?.(shot,0,overhead,true)
}
$('aim').oninput=$('power').oninput=preview
$('throw').onclick=()=>{
  if($('throw').textContent!=='Throw'){preview();return}
  $('throw').textContent='Reset'
  const start=performance.now()
  function tick(now){
    const ms=Math.min(shot.ms,now-start)
    paint(shot,ms,overhead,false)
    if(ms<shot.ms)raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
}
const signed=n=>(n>0?'+':'')+n.toFixed(1)+' ft'
function profile(){
  if(!field)return
  const canvas=$('profile'),g=canvas.getContext('2d'),ref=survey.holes[hole-1]
  const w=canvas.clientWidth,h=canvas.clientHeight
  canvas.width=w*2;canvas.height=h*2;g.scale(2,2)
  const game=ref.profile.map((_,i)=>3*field.height(0,field.pin[1]*i/100))
  const low=Math.floor(Math.min(...game,...ref.profile))-1,high=Math.ceil(Math.max(...game,...ref.profile))+1
  const x=i=>40+i/100*(w-65),y=z=>10+(high-z)/(high-low)*(h-36)
  g.font='11px system-ui';g.fillStyle='#52645c'
  for(const z of [low,Math.round((low+high)/2),high]){
    g.fillText(z+' ft',0,y(z)+4)
    g.fillStyle='#d8e0d1';g.fillRect(x(0),y(z),w-65,1);g.fillStyle='#52645c'
  }
  for(const i of [0,25,50,75,100]){
    g.textAlign='center';g.fillText(i===0?'Tee':i===100?'Pin':Math.round(i*ref.length/100)+' ft',x(i),h-5)
  }
  for(const [values,color,pattern] of [[ref.profile,'#147465',[]],[game,'#e69032',[6,4]]]){
    g.beginPath();g.strokeStyle=color;g.lineWidth=2.5;g.setLineDash(pattern)
    values.forEach((z,i)=>g.lineTo(x(i),y(z)));g.stroke()
  }
  $('rise').textContent=signed(ref.rise)+' net'
  $('gap').textContent='Largest gap '+Math.max(...game.map((z,i)=>Math.abs(z-ref.profile[i]))).toFixed(1)+' ft'
  $('profileTitle').textContent='Modern hole '+hole+' · tee to basket'
}
new ResizeObserver(profile).observe($('profile'))
const option=$('hole')
for(const h of course)option.add(new Option('Hole '+h.number,h.number))
option.onchange=()=>select(Number(option.value))
$('prev').onclick=()=>select((hole+16)%18+1)
$('next').onclick=()=>select(hole%18+1)
$('observation').textContent='In Holes 1–3, the gold line (2) heads northeast. The pink line (3) comes back south to the road. The old route is unconfirmed.'
async function select(n,kind='hole'){
  const id=++generation
  const guide=await picture('/guide-'+String(n+1).padStart(2,'0')+'.jpg')
  if(id!==generation)return
  cancelAnimationFrame(raf)
  controller?.abort()
  controller=new AbortController()
  hole=n;option.value=String(n)
  const data=course[n-1],ref=survey.holes[n-1]
  field=withRoundRules(fieldFor(data),{woods:PARK_WOODS,putt:FIXED_PUTT})
  map.select(n,field,guide,kind)
  $('title').textContent='Hole '+n+' · Par '+data.par
  $('aim').value=0;$('power').value=82
  $('stats').replaceChildren()
  for(const [value,label] of [[data.feet+' ft','Printed length'],[Math.round(ref.bearing)+'°','Pin bearing'],[field.trees.length,'Game trees']]){
    const box=document.createElement('div'),num=document.createElement('b')
    num.textContent=value;box.append(num,label);$('stats').append(box)
  }
  const pad=survey.pilot
  $('pilot').textContent=n===2?
    'The 2024 pad faces about '+pad.padBearing+'°. Its front is '+pad.shift+' ft from the game tee. That leaves '+pad.length.toFixed(1)+' ft to the estimated pin, '+(data.feet-pad.length).toFixed(1)+' ft short of the card. The historical pin is unknown.':
    'Tee and basket are modern estimates. The game uses the printed distance. Independent verification is pending.'
  profile()
  // Each hole gets fresh buffers and its own abortable renderer.
  const canvas=$('game'),fresh=canvas.cloneNode(false)
  canvas.replaceWith(fresh)
  paint=null;$('error').hidden=true
  try{
    paint=createView(fresh,$('hud'),field,controller.signal)
    $('throw').disabled=false
  }catch(e){
    $('throw').disabled=true
    $('error').textContent=e.message+' The aerial and ground profile remain available.'
    $('error').hidden=false
  }
  preview()
}
await select(2,'group')
