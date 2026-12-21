import {surveyScene,teeBearing} from './scene.mjs'
import {playerCamera} from '/src/components/hillCountry/camera.mjs'
import {bearing,dist,elevation,recommend,rest,surface} from '/src/lib/hillCountry/rules.mjs'

const get=id=>document.getElementById(id)
const tees=['Black','White','Gold','Red']
let tee=Number(new URLSearchParams(location.search).get('tee')??1)
if(!tees[tee])tee=1
const pack=await (await fetch('/course.json')).json()
const back=location.pathname==='/back'
const offset=back?9:0
pack.holes=pack.holes.slice(offset,offset+9)
const card=pack.sources.scorecard.holes.slice(offset,offset+9)
document.title='Mount Hawley · '+(back?'Back nine':'Front nine')
get('side').textContent='Peoria, Illinois   /   '+(back?'Back nine   /   Par 35':'Front nine   /   Par 36')
get('switch').href=back?'/front':'/back'
get('switch').textContent=back?'Front nine':'Back nine'
const sum=a=>a.reduce((acc,v)=>acc+v,0)
const rows=tees.map((name,i)=>card.map(row=>row.yards[name.toLowerCase()]))
for(const [i,name] of tees.entries())get('tee').add(new Option(name+' · '+sum(rows[i]).toLocaleString('en-US')+' yd',i))
get('tee').value=tee
const add=(tag,parent,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;parent.append(el);return el}
for(const [title,values,total] of [['Hole',card.map(c=>c.number),back?'IN':'OUT'],...tees.map((t,i)=>[t,rows[i],sum(rows[i])]),
  ['Par',card.map(c=>c.par),sum(card.map(c=>c.par))],['Men’s HCP',card.map(c=>c.handicap.men),''],['Women’s HCP',card.map(c=>c.handicap.women),'']]){
  const tr=add('tr',get('card'));add('th',tr,title)
  for(const n of [...values,total])add('td',tr,n)
}
// Only the contact sheet uses a lower texture resolution. Play keeps 5 px/yd.
const scene=await surveyScene(undefined,undefined,3)
const photos=await Promise.all(['/NAIP-2019.png','/NAIP-front.png'].map(async src=>{
  const img=new Image();img.src=src;await img.decode();return img
}))
const cards=pack.holes.map(h=>{
  const article=add('article',get('overview'))
  const top=add('div',article);top.className='top'
  add('strong',top,'Hole '+h.number)
  const info=add('span',top);info.className='num'
  const play=add('a',top,'Play ↗')
  const body=add('div',article);body.className='pair'
  const [photo,game]=['NAIP 2019','Player'].map(title=>{
    const fig=add('figure',body)
    const c=add('canvas',fig);add('span',fig,title);c.setAttribute('aria-label','Hole '+h.number+' '+title)
    return c
  })
  const text=add('div',article);text.className='bar'
  return {article,info,play,photo,game,text}
})
let mode='tee',serial=0
function plan(canvas,h,photo){
  const w=canvas.width=476,H=canvas.height=700
  const g=canvas.getContext('2d'),route=h.scene.route
  const dy=route.at(-1)[1],scale=H*.76/dy
  const shift=(Math.min(...route.map(p=>p[0]))+Math.max(...route.map(p=>p[0])))/2
  g.setTransform(scale,0,0,-scale,w/2-shift*scale,H*.876)
  if(photo){
    const [r,f,o]=h.scene.toPixel
    g.save()
    const inverse=new DOMMatrix([...r,...f,...o]).inverse()
    g.transform(inverse.a,inverse.b,inverse.c,inverse.d,inverse.e,inverse.f)
    if(h.number===1)g.drawImage(photos[0],0,0)
    else g.drawImage(photos[1],-400,-400)
    g.restore()
  }else scene.map(g,h)
  const dot=([u,v],color)=>{
    g.beginPath();g.arc(u,v,10/scale,0,Math.PI*2)
    g.fillStyle=color;g.fill();g.lineWidth=4/scale;g.strokeStyle='#12392a';g.stroke()
  }
  const p=h.tee.at
  if(photo&&get('guide').checked){
    const az=teeBearing(h)*Math.PI/180
    const d=Math.min(85,h.tee.yards*.32)
    const q=[p[0]+d*Math.sin(az),p[1]+d*Math.cos(az)]
    g.save();g.strokeStyle='#ffda63';g.lineWidth=5/scale;g.shadowColor='#062413';g.shadowBlur=4
    g.beginPath();g.moveTo(...q);for(const pt of route.slice(1))g.lineTo(...pt)
    g.setLineDash([12/scale,9/scale]);g.stroke();g.setLineDash([])
    g.beginPath();g.moveTo(...p);g.lineTo(...q);g.lineWidth=8/scale;g.stroke()
    g.translate(...q);g.rotate(-az);g.beginPath()
    g.moveTo(0,0);g.lineTo(-15/scale,-31/scale);g.lineTo(15/scale,-31/scale)
    g.fillStyle='#ffda63';g.fill();g.restore()
  }
  if(!photo||get('guide').checked){dot(p,'white');dot(h.pin,'#ffda63')}
}
function approach(h){
  const [x,y]=h.pin
  for(const length of [75,60,45,32,22])for(let i=0;i<=65;i++)for(const dir of [-1,1]){
    const p=[x+i*dir,y-length]
    if(surface(h,p)==='fairway')return rest(h,p,()=>0)
  }
  return rest(h,h.fairway[0],()=>0)
}
async function paint(){
  const gen=++serial
  document.body.removeAttribute('data-ready')
  get('start').href='/play?hole='+(offset+1)+'&tee='+tee+'&rounds=9&side='+(back?'back':'front')
  Array.from(get('card').rows).forEach((row,i)=>row.className=i===tee+1?'on':'')
  for(const [i,hole] of pack.holes.entries()){
    if(gen!==serial)return
    const h={...hole,surveyed:true,round:{rounds:9,side:back?'back':'front'},tee:hole.tees[tee],pin:hole.pins[0],hash:pack.hash,wind:pack.wind}
    const {info,play,photo,game,text}=cards[i]
    info.textContent='Par '+h.par+' · '+h.tee.yards+' yd'
    play.href='/play?hole='+h.number+'&tee='+tee+'&side='+(back?'back':'front')
    plan(photo,h,true)
    game.nextElementSibling.textContent=mode==='tee'?'Tee view':mode==='map'?'Overhead':'Approach'
    if(mode==='map')plan(game,h,false)
    else{
      const b=mode==='tee'?rest(h,h.tee.at,()=>0,true):approach(h)
      playerCamera(game,h,b,{},false,scene).aim(recommend(h,b),bearing(b.p,mode==='tee'&&h.scene.dogleg?h.scene.route[1]:h.pin))
    }
    const rise=3*(elevation(h,h.pin)-elevation(h,h.tee.at))
    text.replaceChildren()
    add('span',text,h.scene.compass.toFixed(1)+'° · '+Math.abs(rise).toFixed(1)+' ft '+(rise<0?'down':'up'))
    add('span',text,'HCP '+card[i].handicap.men+' / '+card[i].handicap.women)
    await new Promise(requestAnimationFrame)
  }
  get('notice').textContent=''
  document.body.dataset.ready=mode
}
get('guide').onchange=()=>pack.holes.forEach((h,i)=>plan(cards[i].photo,{...h,tee:h.tees[tee],pin:h.pins[0]},true))
get('tee').onchange=()=>{tee=Number(get('tee').value);paint()}
for(const btn of document.querySelectorAll('[data-view]'))btn.onclick=()=>{
  mode=btn.dataset.view
  for(const el of document.querySelectorAll('[data-view]'))el.setAttribute('aria-pressed',String(el===btn))
  paint()
}
await paint()
