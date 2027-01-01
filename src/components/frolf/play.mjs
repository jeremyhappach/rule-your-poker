import {playableLie} from '../../lib/frolf/lie.mjs'
import {courses,paper} from './scorecard.mjs'
import {fieldFor,withRoundRules} from '../../lib/frolf/field.mjs'
import {ADJUSTABLE_LOFT,BRADLEY,FIXED_PUTT,FULL_PUTT_FEET} from '../../lib/frolf/identity.mjs'
import {classic,lower,lower910} from '../../lib/frolf/rounds.mjs'
import {tiltDefaults} from './tiltDefaults.mjs'
import {committedThrows,shaped,discFor,modern,starterBag,tiltable,throwStyles,specialty,fourThrows,shotModes} from '../../lib/frolf/discs.mjs'
import {preferences} from './bags.mjs'
import {discStamp} from './discStamp.mjs'
import {mountComparison} from './comparison.mjs'
import {tiltEditor} from './tilt.mjs'
import {builder,thumbnail,referenceFeet} from './flightPreview.mjs'
import {bag as originalBag,dist,bearing,feet,clamp,windOptions,tee,version} from '../../lib/frolf/course.mjs'
import {isPutt,inPuttRange,simulate,lowLoft,highLoft} from '../../lib/frolf/flight.mjs'
import {contactHint,forecast} from './projection.mjs'
import {examples,resolveThrow,timingFor,position,strength} from '../../lib/frolf/throws.mjs'
import {courseGestures} from '../hillCountry/gestures.mjs'
import {meterFrame,sampleShotClock} from '../hillCountry/tracking.mjs'
import {windRead} from '../hillCountry/contours.mjs'
import {scoreName} from '../hillCountry/impact.mjs'
import {createView,flightRoute,sample} from './view.mjs'
import {sound} from './sound.mjs'

const preferredHands=new Map()
const seenClearings=new Set()
export function mountFrolf(root,host){
const $=id=>root.getElementById(id)??host?.tools?.querySelector('#'+id)
const exit=host?.exit
const dialog=root.querySelector('dialog')
const registry=new AbortController()
const audio=sound($('audioBtn'),registry.signal,root)
const angleName=n=>n<0?'Hyzer':n>0?'Anhyzer':'Straight'
const label=d=>discFor(field,d).name
let bag=originalBag,bagIds=starterBag,offered=false,editing=false,bagStatus='',locked=false
const angles=tiltDefaults(host?.userId,host?.defaults)
let override=false
function chooseDisc(id){
  const changed=disc!==id
  disc=id
  if(!tiltable(field)||!changed)return
  resetTilt()
}
function resetTilt(){
  override=false
  const saved=tiltable(field)?angles.get(disc):null
  angle=saved?.angle??0
  loft=saved?.loft??0
}
const defaults=preferences(host?.userId,host?.defaults,(ids,status,failed)=>{
  if(registry.signal.aborted)return
  bagStatus=status
  const notice=$('bagNotice')
  notice.hidden=!failed&&status!=='Saving default…'&&status!=='Only in this session'
  notice.disabled=!failed
  notice.textContent=status
  notice.onclick=()=>defaults.save(ids)
  if(locked||meter||editing||tilt.active())return
  useBag(ids)
  if(dialog.open&&dialog.classList.contains('builder'))buildBag()
})
function useBag(ids){
  if(!tiltable(field)&&ids[3]!=='putter')ids=[...ids.slice(0,3),'putter']
  bagIds=ids
  bag=ids.map(id=>discFor(field,id))
  if(mode==='plan'){
    if(!ids.includes(disc))chooseDisc(suggest())
    plan()
  }
}
function suggest(){
  const distance=dist(card.lie,pin)
  if(distance<56)return bag[3].id
  return distance<83?bag[2].id:bag[1].id
}
function buildBag(){
  editing=false
  dialog.classList.add('builder')
  openSheet('Build your bag')
  builder($('sheet'),bagIds,bagStatus,field,ids=>{
    editing=false
    dialog.close()
    useBag(ids)
    chooseDisc(suggest())
    plan()
    void defaults.save(ids)
  },()=>{editing=true})
}
let stopComparison
dialog.addEventListener('close',()=>{
  if(stopComparison){
    stopComparison()
    stopComparison=null
    dialog.classList.remove('range')
  }
  editing=false
  dialog.classList.remove('builder')
})
const handName=s=>s[0].toUpperCase()+s.slice(1)
const requestKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const pct=p=>Math.round(p*100)+'%'
const wrap=a=>((a+540)%360)-180
const invite=location.hash.slice(1)
let field=fieldFor(),{pin,par}=field
const handKey='frolf-hand:'+(host?.userId??'practice')
let style=preferredHands.get(handKey)
try{
  const saved=localStorage.getItem(handKey)
  if(saved)style=saved
}catch{/* The in-memory choice survives remounts even if storage is blocked. */}
let card,render,mode='loading',disc,angle=0,aim,map=false,scale=1,meter,preview,raf
let previousView,scout,previewPower,visitedTee,loft=0
let shotMode,plannedLie
const putting=()=>isPutt(card.lie,disc,field,shotMode)
const canChooseMode=()=>shotModes(field)&&inPuttRange(card.lie,field)
const adjustable=()=>field.loft===ADJUSTABLE_LOFT&&(!putting()||shaped(field))
const selection=()=>({
  ...(shotModes(field)?{shotMode}:{}),
  disc,style:putting()&&specialty(style)?'backhand':style,
  angle:putting()&&specialty(style)&&!shaped(field)?0:angle,
  ...(adjustable()?{loft}:{})
})
const heading=()=>bearing(card.lie,pin)
const button=(id,fn)=>{$(id).onclick=fn}
for(const value of ['putt','approach'])button(value+'Mode',()=>{
  if(!canPlan()||!canChooseMode()||value===shotMode)return
  shotMode=value
  plan()
})
const tilt=tiltEditor($,registry.signal,{
  button:courseButton,save:angles.save,
  project:draft=>forecast(card.lie,card.wind,{...selection(),...draft,aim,power:putting()?1:previewPower},field),
  paint:(shot,t,guide)=>render(shot,t,map,guide),
  finish:draft=>{
    if(draft){override=true;angle=draft.angle;loft=draft.loft}
    plan()
  }
})
const canPlan=()=>mode==='plan'&&!dialog.open&&!tilt.active()
window.addEventListener('pagehide',event=>{
  if(!host&&!event.persisted)registry.abort()
},{signal:registry.signal})
const {reset:zoomReset,step:zoomStep}=courseGestures($('scene'),$('stage'),{
  enabled:canPlan,zoomed:()=>true,toggle:viewSwitch,angle:()=>aim,
  // Use Links' swipe detection while retaining Frolf's canvas camera.
  survey:()=>false,pan:()=>false,canvasZoom:true,
  canChangeClub:canPlan,club:direction=>{
    // The picker lists discs from fastest to slowest. Stop at either end.
    const next=bag[bag.findIndex(d=>d.id===disc)-direction]
    if(!next)return
    chooseDisc(next.id)
    plan()
  },
  aim:n=>{aim=wrap(n);plan()},detail:view=>{
    scale=view.scale;$('zoom').textContent=scale>1?'1×':'2×'
    $('zoom').setAttribute('aria-pressed',String(scale>1))
  },signal:registry.signal
})
function viewSwitch(){
  if(!canPlan())return
  zoomReset();map=!map;plan()
}
// A touch browser can suppress the click just after a swipe or pinch.
// Handle contact once, and keep click activation for keyboard and assistive input.
function courseButton(id,activate){
  $(id).onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return
    e.preventDefault()
    e.stopPropagation()
    activate()
  }
  button(id,e=>{if(e.detail===0)activate()})
}
courseButton('switch',viewSwitch)
courseButton('zoom',()=>{
  if(!canPlan())return
  if(scale>1){zoomReset();return}
  zoomStep(2)
})
for(const [id,delta] of [['left',-.5],['right',.5],['reset',0]]){
  courseButton(id,()=>{aim=delta?wrap(aim+delta):heading();plan()})
}
const loftName=value=>value===0?'Normal':(value>0?'+':'')+value+'°'
function showLoft(open){
  $('loftPanel').hidden=!open
  $('loftChoice').setAttribute('aria-expanded',String(open))
}
courseButton('loftChoice',()=>{
  if(!canPlan()||!adjustable())return
  showLoft($('loftPanel').hidden)
  plan()
})
// Keep the native range drag out of the course's swipe and pinch recognizer.
$('loftPanel').onpointerdown=e=>e.stopPropagation()
$('loft').min=lowLoft
$('loft').max=highLoft
$('loft').oninput=()=>{
  if(!canPlan()||!adjustable())return
  loft=$('loft').valueAsNumber
  plan()
}
button('buildBag',()=>{if(canPlan()&&!locked)buildBag()})
button('normalLoft',()=>{if(canPlan()){loft=0;plan()}})
function readDistance(yards){
  const value=feet(yards)+' ft to basket'
  if($('distance').textContent!==value)$('distance').textContent=value
}
function projection(power){
  return forecast(card.lie,card.wind,{...selection(),aim,power},field)
}
const rating=()=>tiltable(field)&&!putting()
function showRange(id,shot){
  $(id).style.visibility=''
  if(shot.optimal){
    $(id).textContent=shot.optimal
    $(id).setAttribute('aria-label',shot.optimal)
    return
  }
  const range=(putting()?FULL_PUTT_FEET:referenceFeet(disc,1,field,shot.style))+' ft'
  $(id).textContent=range
  $(id).setAttribute('aria-label','Full power distance '+range)
}
const projected=shot=>rating()?pct(shot.power):pct(shot.power)+' · '+feet(shot.travel)+' ft projected'
function showBank(icon,value){
  icon.querySelector('use').setAttribute('href',value?'#bankIcon':'#flightIcon')
  const bank=style==='backhand'?value:-value
  icon.style.transform=bank<0?'scaleX(-1)':''
}
function plan(){
  if(mode!=='plan'||tilt.active())return
  const putt=putting(),predicted=putt?1:previewPower
  preview=projection(predicted)
  readDistance(dist(card.lie,pin))
  const rise=Math.round(3*(field.height(...pin)-field.height(...card.lie)))
  $('rise').hidden=!rise
  $('rise').textContent=(rise>0?'↑ ':'↓ ')+Math.abs(rise)+' ft'
  $('rise').setAttribute('aria-label',Math.abs(rise)+' feet '+(rise>0?'uphill':'downhill'))
  $('loftChoice').hidden=tiltable(field)||!adjustable()
  if(!adjustable())showLoft(false)
  $('loftChoice').querySelector('b').textContent=loftName(loft)
  $('loft').value=loft
  $('loft').setAttribute('aria-valuetext',loftName(loft))
  $('buildBag').hidden=!modern(field)||locked
  const d=bag.find(b=>b.id===disc)
  $('discChoice').style.setProperty('--disc',d.color)
  if(modern(field)){
    const face=$('discChoice').querySelector('.puck,.disc-stamp')
    if(face.dataset.mold!==d.id)face.replaceWith(discStamp(d))
  }
  $('discChoice').querySelector('b').textContent=d.name.replace(' driver','').replace('Lightning #1 Helix','#1 Helix')
  $('flightChoice').querySelector('b').textContent=angleName(angle)
  showBank($('flightChoice').querySelector('svg'),angle)
  $('handChoice').querySelector('b').textContent=handName(style)
  $('handChoice').hidden=putt
  $('flightChoice').hidden=putt||tiltable(field)
  $('angleChoice').hidden=!tiltable(field)||putt&&!shaped(field)
  if(!$('angleChoice').hidden)tilt.display({disc:d,angle,loft,aim,style:selection().style,field})
  $('shotSettings').hidden=!rating()&&!shotModes(field)
  $('shotMode').hidden=!canChooseMode()
  $('puttMode').setAttribute('aria-pressed',String(putt))
  $('approachMode').setAttribute('aria-pressed',String(!putt))
  if(!$('shotSettings').hidden)showRange('fullRange',preview)
  $('sweet').hidden=putt
  $('goal').hidden=putt||predicted===1
  $('goal').style.left=pct(predicted)
  $('needle').style.left='0%'
  $('powerLock').hidden=true
  $('fill').style.width='0%'
  $('action').textContent=putt?'Start putt':'Start throw'
  const range=field.putt===FIXED_PUTT?FULL_PUTT_FEET:feet(preview.travel)
  if(putt&&!shotModes(field)){
    $('hint').textContent=feet(preview.travel)===range?'Tap once for power':contactHint(preview,field)+' · '+feet(preview.travel)+' ft projected'
    $('percent').textContent='100% · '+range+' ft'
  }else{
    $('hint').textContent=contactHint(preview,field)+(!preview.optimal&&!putt&&specialty(style)?' · '+feet(preview.travel)+' ft total':'')
    $('percent').textContent=putt?pct(predicted):projected(preview)
  }
  $('switch').setAttribute('aria-pressed',String(map))
  $('degrees').textContent=Number(wrap(aim-heading()).toFixed(1))+'°'
  refreshWind(card.wind,aim)
  cancelAnimationFrame(raf)
  raf=requestAnimationFrame(()=>render(preview,0,map,true))
}
// Explore only reads the current lie and projected trace. Keep the plan's
// aim, view, and pinch transform intact. Use a separate camera for scouting.
function paintScout(){
  const {route,stop,progress}=scout
  $('along').value=Math.round(progress*1000)
  for(const id of Object.keys(route.stops))$(id).setAttribute('aria-pressed',String(id===stop))
  const ms=route.time(progress)
  cancelAnimationFrame(raf)
  raf=requestAnimationFrame(()=>render(scout.shot,ms,false,true,scout))
}
function goTo(stop){
  scout.stop=stop
  scout.progress=scout.route.stops[stop]
  paintScout()
}
function setPreview(shot){
  const route=flightRoute(shot)
  scout.shot=shot
  scout.route=route
  const {hit}=route
  $('tree').hidden=!hit
  $('tree').textContent=hit?'Tree · '+feet(dist(shot.before,hit.p))+' ft':''
  $('scoutDisc').textContent=label(shot.disc)
  const showContact=shotModes(field)||rating()&&!fourThrows(field)
  $('scoutCarry').textContent=showContact?contactHint(shot,field):feet(shot.travel)+' ft projected'
  $('scoutRange').hidden=!rating()&&!shotModes(field)
  if(!$('scoutRange').hidden)showRange('scoutRange',shot)
  $('power').value=Math.max(1,Math.round(shot.power*100))
  $('powerValue').textContent=pct(shot.power)
  if(scout.stop==='tree'&&!hit)scout.stop=null
  if(scout.stop)goTo(scout.stop)
  else paintScout()
}
courseButton('explore',()=>{
  if(!canPlan())return
  setMode('explore')
  scout={progress:.42,yaw:-24,zoom:1,stop:preview.events.some(e=>e.kind==='tree')?'tree':null}
  setPreview(preview)
})
for(const id of ['lie','tree','landing','basket'])button(id,()=>goTo(id))
$('along').oninput=()=>{
  scout.progress=Number($('along').value)/1000
  scout.stop=null
  paintScout()
}
$('power').oninput=()=>setPreview(projection(Number($('power').value)/100))
function returnToThrow(){
  if(mode!=='explore')return
  if(!putting())previewPower=scout.shot.power
  cancelAnimationFrame(raf)
  pointers.clear()
  scout=null
  setMode('plan')
  plan()
}
courseButton('return',returnToThrow)
window.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return
  if(!dialog.open&&!$('loftPanel').hidden){showLoft(false);$('loftChoice').focus();plan()}
  returnToThrow()
},{signal:registry.signal})

const pointers=new Map()
const scene=$('scene')
const separation=()=>{
  const [a,b]=pointers.values()
  return Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))
}
scene.addEventListener('pointerdown',e=>{
  if(!scout||e.button!==0||pointers.size===2)return
  scene.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
})
scene.addEventListener('pointermove',e=>{
  const last=pointers.get(e.pointerId)
  if(!scout||!last)return
  const gap=pointers.size===2?separation():0
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(gap)scout.zoom=clamp(scout.zoom*separation()/gap,.5,3.5)
  else{
    const dx=e.clientX-last.x,dy=e.clientY-last.y
    scout.yaw=wrap(scout.yaw-210*dx/scene.clientWidth)
    if(Math.abs(dy)>Math.abs(dx)*.35){
      scout.progress=clamp(scout.progress-dy/(scene.clientHeight*.72),0,1)
      scout.stop=null
    }
  }
  paintScout()
})
for(const name of ['pointercancel','pointerup','lostpointercapture']){
  scene.addEventListener(name,e=>pointers.delete(e.pointerId))
}
scene.addEventListener('wheel',e=>{
  if(!scout)return
  e.preventDefault()
  scout.zoom=clamp(scout.zoom*Math.exp(-e.deltaY*.002),.5,3.5)
  paintScout()
},{passive:false})

function refreshWind(wind,a){
  const read=windRead(wind,a)
  $('mph').textContent=read.mph
  $('arrow').style.transform='rotate('+read.angle+'deg)'
  $('arrow').style.visibility=read.mph?'visible':'hidden'
}
let landingTimer
function setMode(next){
  if(tilt.active())tilt.close()
  clearTimeout(landingTimer)
  if(mode==='tour')cancelAnimationFrame(raf)
  mode=next
  const planning=next==='plan'
  if(!planning)showLoft(false)
  if(!['plan','meter','explore'].includes(next))$('rise').hidden=true
  const exploring=next==='explore'
  for(const id of ['aim','tools','explore'])$(id).hidden=!planning
  $('scene').classList.toggle('scouting',exploring)
  $('scout').hidden=$('scoutHint').hidden=!exploring
  $('tour').hidden=next!=='tour'
  $('replays').disabled=!['result','plan'].includes(next)
  if(exit){
    exit.hidden=card?.v.phase!=='play'||card.totals.complete
    exit.disabled=exit.hidden||!['tour','plan','explore','result'].includes(next)
  }
  $('flight').hidden=true
  $('controls').classList.toggle('locked',next!=='plan')
  $('controls').hidden=!planning&&!['meter','saving','tour'].includes(next)
  $('action').disabled=next==='saving'||next==='tour'
  $('controls').setAttribute('aria-busy',String(next==='saving'))
  $('result').hidden=exploring||!$('controls').hidden
  for(const el of root.querySelectorAll('#controls button:not(.primary)'))el.disabled=!planning
}
function fresh(){
  zoomReset();map=false
  // Repeated reads of this throw preserve the choice. A new lie gets its own default.
  const key=[card.id,card.index,card.shots.length,...card.lie].join('/')
  if(shotModes(field)&&key!==plannedLie){
    plannedLie=key
    shotMode=canChooseMode()?'putt':'approach'
  }
  chooseDisc(suggest())
  resetTilt()
  aim=card.score===0?(field.teeAim??(card.data?heading():-3)):heading()
  showLoft(false)
  $('countLabel').textContent='Throw'
  $('count').textContent=card.score+1
  previewPower=1
  setMode('plan')
  plan()
}

// Both adapters have already saved 11 by the time the untouched 12th tee
// arrives. Hold only its presentation, before the normal flyover is claimed.
let checkedClearing=false
function bradleyClearing(){
  const {v,config,index}=card
  if(checkedClearing||visitedTee||!host||host.liveBoard||host.asyncBoard?.replayId||
     !['arcade','async'].includes(v.mode)||v.phase!=='play'||card.review||card.done||
     card.shots.length||card.attempt||v.h.hash!==BRADLEY||![classic.key,lower.key,lower910.key].includes(config.course)||
     v.h.number!==12||config.holes[index-1]?.number!==11||v.prior?.length!==index)return false
  checkedClearing=true
  const key=['frolf-sesh',host.userId,v.mode,card.id].join(':')
  if(seenClearings.has(key))return false
  try{if(localStorage.getItem(key))return false}catch{/* Storage may be disabled. */}
  const {signal}=registry
  setMode('interlude')
  function resume(){
    if(signal.aborted||leaving||mode!=='interlude')return
    if(dirty)void submit({op:'read'})
    else ready()
  }
  void import('./sesh.mjs').then(({showClearing})=>{
    if(signal.aborted||leaving)return
    showClearing(dialog,signal,resume)
    seenClearings.add(key)
    try{localStorage.setItem(key,'1')}catch{/* Keep the in-memory receipt. */}
  }).catch(resume)
  return true
}

// The preview is local to this viewer and tee. Mark it on entry so closing
// the app during the camera move also counts as having seen this hole.
function previewTee(){
  const v=card.v
  if(visitedTee||card.done||card.shots.length||card.attempt||card.review||
     v?.table?.settlement||v?.table?.finished||v&&v.phase!=='play')return false
  // Offer the bag before recording the first tee as seen. The dialog can
  // rebuild as preferences arrive, but only its first close starts the tour.
  if(card.index===0&&modern(field)&&!locked&&!offered&&!host?.liveBoard){
    offered=true
    fresh()
    dialog.addEventListener('close',()=>{
      if(!leaving&&canPlan())previewTee()
    },{once:true,signal:registry.signal})
    buildBag()
    return true
  }
  if(v?.other?.shots?.length||v?.events?.length)return false
  visitedTee=true
  const key=['frolf-tees',host?.userId,v?.mode??'practice'].join(':')
  const teeId=[card.id,field.course,card.index,field.number].join('/')
  try{
    const seen=JSON.parse(localStorage.getItem(key)??'[]')
    if(seen.includes(teeId))return false
    localStorage.setItem(key,JSON.stringify([...seen.slice(-63),teeId]))
  }catch{/* Saved throws and attempts still suppress replay without storage. */}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return false
  fresh()
  cancelAnimationFrame(raf)
  setMode('tour')
  const rise=Math.round(3*(field.height(...pin)-field.height(...field.tee)))
  $('elevation').textContent=field.passage&&!field.pergolas?'9.5 ft up to the passage · 9.4 ft down to the basket':(rise===0?'Level finish':Math.abs(rise)+' ft '+(rise>0?'uphill':'downhill'))
  const started=performance.now()
  function frame(now){
    if(mode!=='tour')return
    const progress=clamp((now-started)/4800,0,1)
    if(progress===1)return endTour()
    render(preview,0,false,true,null,{progress})
    raf=requestAnimationFrame(frame)
  }
  raf=requestAnimationFrame(frame)
  return true
}
function endTour(){
  if(mode!=='tour')return
  if(host)ready()
  else fresh()
}
button('skip',endTour)

// Keep the meter outside the dialog. Choosing an option only updates the
// existing plan, never the live attempt or the saved card.
function pick(title,key,choices,current,select){
  if(!canPlan())return
  $('title').textContent=title
  dialog.classList.add('picker')
  const sheet=$('sheet')
  sheet.replaceChildren()
  for(const {value,name,icon,color,ratings,path} of choices){
    const option=document.createElement('button')
    option.dataset[key]=value
    option.setAttribute('aria-pressed',String(value===current))
    if(color)option.style.setProperty('--disc',color)
    option.append(icon)
    const text=document.createElement('b')
    text.textContent=name
    if(ratings){
      const detail=document.createElement('small')
      detail.textContent=ratings
      text.append(detail)
    }
    option.append(text)
    if(path)option.append(path)
    option.onclick=()=>{
      dialog.close()
      select(value)
      plan()
    }
    sheet.append(option)
  }
  if(key==='style'&&fourThrows(field)){
    const compare=document.createElement('button')
    compare.textContent='Compare flights'
    compare.className='watch'
    compare.onclick=()=>{
      dialog.classList.replace('picker','range')
      $('title').textContent='Compare flights'
      const host=document.createElement('section')
      sheet.replaceChildren(host)
      stopComparison=mountComparison(host,field.discFlight)
      $('close').focus()
    }
    sheet.append(compare)
  }
  dialog.showModal()
}
button('discChoice',()=>pick('Choose a disc','disc',bag.map(d=>({
  value:d.id,name:d.name,color:d.color,icon:d.demand?discStamp(d):$('discChoice').querySelector('.puck').cloneNode(true),
  path:d.demand?thumbnail(d,field):null,
  ratings:d.demand?(tiltable(field)?referenceFeet(d.id,1,field,selection().style)+' ft · ':'')+d.demand+' · '+d.description:'Speed '+d.speed+' · Glide '+d.glide+' · Turn '+d.turn+' · Fade '+d.fade
})),disc,chooseDisc))
courseButton('angleChoice',()=>{
  if(!canPlan()||!tiltable(field)||putting()&&!shaped(field))return
  cancelAnimationFrame(raf)
  tilt.open()
})
button('flightChoice',()=>pick('Choose a flight','angle',[-18,0,18].map(value=>{
  const icon=$('flightChoice').querySelector('svg').cloneNode(true)
  showBank(icon,value)
  return {value,name:angleName(value),icon}
}),angle,value=>{angle=value}))
button('handChoice',()=>pick('Choose a throw','style',throwStyles(field).map(value=>({
  value,name:handName(value),ratings:fourThrows(field)?{
    backhand:'Right turn, left fade',forehand:'Left turn, right fade',
    tomahawk:'Overhand climb and turnover',roller:'Land on edge and follow the slope'
  }[value]:null,icon:$('handChoice').querySelector('svg').cloneNode(true)
})),style,value=>{
  if(value!==style&&(specialty(value)||specialty(style)))angle=loft=0
  style=value
  preferredHands.set(handKey,value)
  try{localStorage.setItem(handKey,value)}catch{/* Storage can be disabled. */}
}))
dialog.addEventListener('click',e=>{
  if(e.target!==dialog||!dialog.classList.contains('picker'))return
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
})

async function request(body){
  const response=await fetch('/practice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!response.ok)throw Error(response.status===403?'Open the private playtest link again.':'Card changed. Reload to see the latest throw.')
  const data=await response.json()
  if(data.rules!==version)throw Error('This card uses another rules version.')
  return data
}
function message(heading,copy){
  $('result').replaceChildren()
  const title=document.createElement('h2'),p=document.createElement('p')
  title.textContent=heading;p.textContent=copy
  $('result').append(title,p)
}
function resumeButton(label,action){
  const resume=document.createElement('button')
  resume.className='primary'
  resume.textContent=label
  resume.onclick=action
  $('result').append(resume)
}
let retryTimer,failures=0
function recovering(){
  setMode('recovering')
  message('Recovering throw…','')
}
function failure(err,cmd){
  meter=null
  cancelAnimationFrame(raf)
  setMode('failed')
  if(host&&!card?.review){
    if(host.request.pending?.()||card?.attempt)recovering()
    else message('Reconnecting…','')
    // Retry a failed delivery only. An online/pageshow event wakes it
    // immediately, and the journal always reads before another delivery.
    clearTimeout(retryTimer)
    retryTimer=setTimeout(wake,Math.min(30000,500*2**Math.min(failures++,6)))
    return
  }
  message('Couldn’t continue',err.message)
  const row=document.createElement('div')
  row.className='row'
  if(cmd?.op==='throw'){
    const retry=document.createElement('button')
    retry.textContent='Retry throw'
    retry.onclick=()=>submit(cmd)
    row.append(retry)
  }
  const reload=document.createElement('button')
  reload.textContent='Reload card';reload.onclick=()=>location.reload()
  row.append(reload);$('result').append(row)
}
let alarm,dirty=false,shownEvent,reviewIndex=0,offset=0,leaving=false
function wake(){
  if(registry.signal.aborted||leaving||card?.review)return
  if(['pending','meter','saving','film','loading','interlude'].includes(mode)){dirty=true;return}
  if(mode==='explore'||dialog.open){
    if(!host?.liveBoard){dirty=true;return}
    if(dialog.open)dialog.close()
    if(mode==='explore')returnToThrow()
  }
  submit({op:'sync'})
}
function schedule(v){
  clearTimeout(alarm)
  if(v.paused||card.review)return
  const last=v.events?.at(-1)
  const ending=last&&last.at+(last.mine?v.me:v.other).shots[last.seq-1].ms
  const due=[v.me.attempt?.due,v.me.ready,v.turnDue,v.notBefore,ending].filter(n=>n>v.now)
  if(due.length)alarm=setTimeout(wake,Math.min(...due)-v.now+50)
}
function waitForTurn(title,detail){
  fresh()
  setMode('waiting')
  message(title,detail)
}
let incomplete
function resetting(){
  setMode('waiting')
  message('No throw',incomplete.reason+' · Resetting meter…')
}
function ready(puttTimedOut=false){
  const v=card.v
  const retry=incomplete&&incomplete.id===card.id&&incomplete.index===card.index&&incomplete.seq===card.shots.length&&
    (!v.me.attempt||v.me.attempt.key===incomplete.key)
  if(!retry||!v.me.attempt)incomplete=null
  if(v.paused){
    const owner=host.liveBoard&&v.table.hostUserId===host.userId
    waitForTurn('Match paused',owner?'You paused the table.':'Waiting for the host to resume.')
    if(owner)resumeButton('Resume play',club)
    return
  }
  if(v.me.attempt){
    if(retry&&v.me.attempt.due>v.now)return resetting()
    recovering()
    return
  }
  if(bradleyClearing()||previewTee())return
  if(host.liveBoard){
    if(v.table.finished||v.table.settlement||v.phase==='complete'&&card.totals.complete){
      waitForTurn('Round complete',card.totals.strokes+' strokes')
      host.liveBoard.presented()
      return
    }
    if(card.done||!v.mine||v.notBefore>v.now){
      const status=card.done?(card.shots.at(-1)?.pickup?'Hole complete':'In the basket'):'Opponent’s turn'
      waitForTurn(status,(puttTimedOut?'Putt timed out · ':'')+'You '+card.score+' · Opponent '+v.other.score)
      if(card.done&&card.data)paper($('result'),card)
      return
    }
  }
  if(card.done){
    const shot=card.shots.at(-1)
    if(!shot?.whiff)return settled(shot)
    if(reviewHole(v))return
    return waitForTurn('Hole complete',card.score+' strokes')
  }
  if(v.me.ready>v.now)return waitForTurn(puttTimedOut?'Putt timed out':'Throw recorded',card.score+' strokes')
  if(retry){
    // The saved card released this attempt with no new shot. Keep the
    // selected disc, style, tilt and aim for another try at the same lie.
    setMode('plan')
    plan()
    $('hint').textContent='No stroke added · Try again'
    return
  }
  fresh()
  if(card.shots.at(-1)?.whiff)$('hint').textContent=puttTimedOut?'Putt timed out · +1 stroke':'Missed release · +1 stroke'
}
function reviewHole(v){
  if(leaving||!host?.asyncBoard?.afterHole||!v?.completedHole)return false
  leaving=true
  clearTimeout(alarm)
  host.asyncBoard.afterHole(v.completedHole)
  return true
}
async function acknowledge(skipped){
  if(leaving)return
  leaving=true
  cancelAnimationFrame(raf)
  try{await host.asyncBoard.request({id:card.id,op:'viewed',skipped})}
  catch(e){leaving=false;failure(e)}
}
function reviewNext(){
  const shots=card.v.other.shots
  while(reviewIndex<shots.length){
    const shot=shots[reviewIndex++]
    offset+=shot.ms
    if(shot.whiff||offset<=card.v.offset)continue
    play(shot,'review')
    return
  }
  void acknowledge(false)
}
function present(data,cmd){
  const old=card,v=data.v
  host?.liveBoard?.snapshot(v)
  if(old&&old.index!==data.index){
    leaving=true
    clearTimeout(alarm)
    if(host.liveBoard&&old.data){
      setMode('result')
      message('Hole '+field.number+' complete','')
      const slip=paper($('result'),{...old,score:data.scores[old.index],done:true,scores:data.scores,totals:data.totals})
      const turn=slip.animate([{opacity:1,offset:0},{opacity:1,offset:.94},{opacity:0}],{duration:1800})
      turn.finished.then(()=>{if(!registry.signal.aborted)host.remount()}).catch(()=>{})
    }else host.remount()
    return
  }
  card=data
  if(!render){
    field=withRoundRules(fieldFor(card.data),host?card.v.h.round:card.config)
    const choices=throwStyles(field)
    if(!choices.includes(style))style=card.shots.findLast(s=>choices.includes(s.style))?.style??'backhand'
    if(modern(field)){
      useBag(starterBag)
      if(tiltable(field)&&!card.review)void angles.load().then(()=>{
        if(!registry.signal.aborted&&mode==='plan'&&!override&&!tilt.active()){
          resetTilt()
          plan()
        }
      })
      if(!card.bag&&!card.config.chosen&&!card.review)void defaults.load()
    }
    pin=field.pin;par=field.par
    root.querySelector('.hole').textContent=String(field.number).padStart(2,'0')
    root.querySelector('.course small').textContent=(field.inventory?'Bradley Park ’98':card.data?'Bradley Park':'Timber Hollow')+' · Par '+par
    render=createView($('game'),$('guide'),field,registry.signal,audio)
  }
  if(!card.review&&!card.done)card.lie=playableLie(field,card.lie)
  if(modern(field)){
    const chosen=card.bag??card.config.chosen
    if(chosen){
      locked=true
      useBag(chosen)
    }
  }
  if(!host){
    if(cmd.op==='throw'&&card.shots.length===cmd.seq)play(card.shots.at(-1),'live')
    else if(card.done)settled(card.shots.at(-1))
    else if(!previewTee())fresh()
    return
  }
  if(card.review)return reviewNext()
  if(host.liveBoard){
    clearInterval(ticker)
    const label=root.querySelector('.course small')
    const target=performance.now()+v.turnDue-v.now
    const tick=()=>{label.textContent='Par '+par+' · '+(v.paused?'Paused':v.phase==='complete'?'Complete':(v.mine?'Your turn':'Opponent')+' · '+Math.max(0,Math.ceil((target-performance.now())/1000))+'s')}
    tick()
    if(!v.paused&&v.phase==='play')ticker=setInterval(tick,500)
    $('club').hidden=v.table.hostUserId!==host.userId||v.paused||!!v.me.attempt||!!v.table.finished
    $('club').textContent='Ⅱ'
    $('club').ariaLabel='Pause'
  }
  schedule(v)
  if(cmd.op==='begin'){
    if(!v.paused&&v.me.attempt?.key===cmd.body.key&&v.me.attempt.due>v.now)return cmd.body.key
    if(meter&&!v.paused&&v.mine&&!v.me.attempt&&v.me.shots.length===cmd.seq)return
    meter=null
    cancelAnimationFrame(raf)
  }
  const latest=v.events?.at(-1)
  const event=latest&&[latest.mine,latest.seq,latest.at].join('/')
  const unseen=event&&event!==shownEvent
  shownEvent=event
  if(v.paused)return ready()
  const expected=cmd.recovered
  if(card.shots.length===expected&&!card.shots.at(-1).whiff){
    // A local flight already covers the release hold. Its own ready alarm
    // must not cut short the landing or move past a hole-out scorecard.
    if(!host.liveBoard)clearTimeout(alarm)
    return play(card.shots.at(-1),'live')
  }
  if(unseen&&!latest.mine&&(old||v.now-latest.at<1000)){
    const shot=v.other.shots[latest.seq-1]
    if(shot&&!shot.whiff)return play(shot,'peer')
  }
  if(cmd.op==='sync'&&old&&old.v.revision===v.revision&&old.v.paused===v.paused&&
     ['plan','result','tour'].includes(mode)&&!old.attempt&&!card.attempt&&old.shots.length===card.shots.length)return
  // A saved miss has no disc. Only name a putt when this card confirms
  // the exact attempt, before fresh() can suggest a different disc.
  const puttTimedOut=old?.attempt&&old.attempt.key===card.lastAttempt&&
    card.shots.at(-1)?.whiff&&isPutt(old.lie,old.attempt.club.disc,field,old.attempt.club.shotMode)
  ready(puttTimedOut)
  if(cmd.op==='begin'&&mode==='plan'&&card.shots.length===cmd.seq)
    $('hint').textContent='Throw didn’t start · Try again'
}
async function submit(cmd){
  clearTimeout(retryTimer)
  const silent=cmd.op==='sync'
  if(host?.request.pending?.()&&cmd.op!=='throw')recovering()
  else if(!silent&&cmd.op!=='begin'&&cmd.op!=='throw'){
    setMode('pending')
    message('Loading card…','')
  }
  const ticket=++generation
  if(host)cmd.current=()=>!registry.signal.aborted&&ticket===generation
  dirty=false
  try{
    const data=await (host?host.request(cmd):request(cmd))
    if(registry.signal.aborted||ticket!==generation)return
    if(!host&&card&&(card.id!==data.id||card.index!==data.index)){location.reload();return}
    failures=0
    if(data.v?.phase==='submitted'&&reviewHole(data.v))return
    return present(data,cmd)
  }catch(err){
    if(registry.signal.aborted||ticket!==generation)return
    // The Live reservation is independent of the meter. A failed start
    // reply must not interrupt a player who is still choosing power.
    if(cmd.op==='begin'&&meter)return
    failure(err,cmd)
  }
}
let generation=0,ticker,rearming=false
function startMeter(){
  if(host?.request.pending?.())return void submit({op:'read'})
  if(host?.request.available&&!host.request.available()){
    $('hint').textContent='Allow device storage to protect your throw.'
    return
  }
  setMode('meter')
  meter={...timingFor(field,disc),start:performance.now(),putt:putting(),frames:[0]}
  // Only Live needs a reservation across the independent turn clock.
  // Freeze everything except timing at meter start.
  if(host)meter.plan={club:{...selection(),...(modern(field)?{bag:[...bagIds]}:{})},aim}
  if(host?.liveBoard){
    meter.command={op:'begin',seq:card.shots.length,input:meter.plan}
    meter.begin=submit(meter.command)
  }
  $('action').textContent=meter.putt?'Release putt':'Lock power'
  $('hint').textContent=meter.putt?'Tap to release at your chosen power':'Tap for power, then tap in teal'
  raf=requestAnimationFrame(meterFrameAt)
}
async function incompleteMeter(){
  const current=meter
  if(current.locked){
    return finishMeter({...selection(),aim,powerMs:current.powerMs,releaseMs:current.endMs})
  }
  meter=null
  const reason=current.powerMs?'Missed accuracy':'Missed power'
  if(!host?.liveBoard){
    // A last tap queued against the outgoing pass must not launch a new
    // meter before its Start button has painted.
    rearming=true
    requestAnimationFrame(()=>{rearming=false})
    setMode('plan')
    plan()
    $('hint').textContent=reason+' · Try again'
    return
  }
  // Never stage a finish. The begin receipt already schedules a read at
  // the server's reservation deadline, including a slow acknowledgment.
  setMode('saving')
  $('action').textContent='Resetting meter…'
  const key=await current.begin
  if(registry.signal.aborted||!current.command.current())return
  if(!key)return submit({op:'read'})
  incomplete={key,id:card.id,index:card.index,seq:current.command.seq,reason}
  resetting()
  if(dirty||current.interrupted)wake()
}
async function finishMeter(input){
  const current=meter
  meter=null
  cancelAnimationFrame(raf)
  setMode('saving')
  const cmd={op:'throw',attempt:current.command?.body?.key,id:card.id,key:requestKey(),index:card.index,seq:card.shots.length+1,input}
  if(host){
    cmd.plan=current.plan
    // Write synchronously in the release handler, before any network wait.
    if(!host.request.stage(cmd))return submit({op:'read'})
    $('action').textContent='Saving throw…'
  }
  return submit(cmd)
}
function meterFrameAt(now){
  if(!meter)return
  const elapsed=now-meter.start
  // A frame can skip over the exact end of the power pass. Paint and
  // accept the endpoint once before an unreleased putt resets.
  if(meter.putt?meter.frames.at(-1)===meter.passMs:elapsed>meter.endMs){
    void incompleteMeter()
    return
  }
  const t=meter.putt?Math.min(elapsed,meter.passMs):elapsed
  meter.frames.push(t)
  const percent=position(t,meter.passMs)
  $('needle').style.left=percent+'%'
  if(!meter.powerMs){
    $('fill').style.width=percent+'%'
    // Only advertise 100% when a release will select the full pass.
    $('percent').textContent=meter.putt?Math.floor(percent)+'%':pct(percent/100)
  }
  raf=requestAnimationFrame(meterFrameAt)
}
function tap(stamp){
  if(rearming)return
  if(canPlan()){
    audio.unlock()
    $('dock').style.setProperty('--locked',$('dock').getBoundingClientRect().height+'px')
    zoomReset();map=false
    cancelAnimationFrame(raf);render(preview,0,false,true)
    startMeter()
    return
  }
  if(!meter||mode!=='meter')return
  if(meter.putt&&(meter.interrupted||document.hidden))return
  const t=meterFrame(meter.frames,stamp-meter.start)
  if(!(t>0))return
  if(!meter.powerMs){
    const locked=strength(t,meter.putt,meter.passMs)
    if(!locked)return
    meter.powerMs=t
    $('percent').textContent=pct(locked)
    $('fill').style.width=pct(locked)
    if(!meter.putt){
      if(host&&committedThrows(field)){
        meter.locked=host.request.lock(meter.plan,t,meter.endMs,meter.command?{...meter.command,begin:meter.begin}:null)
        if(!meter.locked){
          meter=null
          cancelAnimationFrame(raf)
          return void submit({op:'read'})
        }
      }
      // Actual strength now supersedes the Explore setting.
      preview=projection(locked)
      $('fullRange').style.visibility='hidden'
      render({...preview,powerLocked:true},0,false,true)
      $('powerLock').style.left=100*locked+'%'
      $('powerLock').hidden=false
      $('action').textContent='Release'
      $('hint').textContent='Tap in teal'
      return
    }
  }else if(t<=meter.passMs||t<=meter.powerMs)return
  const input={...selection(),...(!host&&modern(field)?{bag:bagIds}:{}),aim,powerMs:meter.powerMs,...(meter.putt?{}:{releaseMs:t})}
  void finishMeter(input)
}
$('controls').addEventListener('pointerdown',e=>{
  if(e.button!==0||mode!=='meter'&&!e.target.closest('#meter,#action'))return
  e.preventDefault();tap(e.timeStamp)
})
$('action').onclick=e=>{if(e.detail===0)tap(performance.now())}

const eventName={rock:'Rock',fall:'Falling flat',wall:'Passage wall',roof:'Passage roof',road:'Road OB +1',creek:'Creek OB +1',path:'Path OB +1',tree:'Tree kick',metal:'Rim',chains:'Chains',caught:'In the basket',edge:'Practice boundary'}
// A compact overhead trace keeps the early turn and late fade visible
// even when the chase camera is directly in line with the flying disc.
function trackingPanel(shot){
  const panel=document.createElement('div')
  panel.className='telemetry'
  panel.innerHTML='<canvas width="720" height="120"></canvas><div class="ticks"><b></b><b></b></div>'
  $('result').append(panel)
  const c=panel.querySelector('canvas').getContext('2d')
  const [thrown,left]=panel.querySelectorAll('b')
  const a=bearing(shot.before,pin)*Math.PI/180
  function point(p){
    const x=p[0]-shot.before[0],y=p[1]-shot.before[1]
    return [y*Math.cos(a)+x*Math.sin(a),x*Math.cos(a)-y*Math.sin(a)]
  }
  const points=shot.trace.map(q=>point(q.slice(1)))
  const stop=dist(shot.before,pin)
  const length=Math.max(stop,...points.map(p=>p[0]),1)
  const min=Math.min(0,...points.map(p=>p[0]))
  const spread=Math.max((length-min)*.085,...points.map(p=>Math.abs(p[1])))
  const screen=([x,y])=>[24+672*(x-min)/(length-min),60+y*46/spread]
  const col=discFor(field,shot.disc).color
  const line=(path,color,width)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    for(const p of path)c.lineTo(...screen(p))
    c.stroke()
  }
  return ms=>{
    const p=ms>=shot.trace.at(-1)[0]?shot.after:sample(shot.trace,ms)
    c.clearRect(0,0,720,120)
    c.setLineDash([6,8]);line([[0,0],[stop,0]],'#8bb5a3',2);c.setLineDash([])
    const end=screen([stop,0])
    c.beginPath();c.arc(...end,11,0,Math.PI*2);c.strokeStyle='#ffcb46';c.lineWidth=4;c.stroke()
    const n=shot.trace.findIndex(q=>q[0]>ms)
    line([...points.slice(0,n<0?points.length:n),point(p)],col,5)
    c.beginPath();c.arc(...screen(point(p)),8,0,Math.PI*2);c.fillStyle=col;c.fill()
    thrown.textContent=feet(dist(p,shot.before))+' ft thrown'
    left.textContent=feet(dist(p,pin))+' ft left'
    readDistance(dist(p,pin))
  }
}
function play(shot,kind){
  if(shot.releaseFrom)shot={...shot,before:shot.releaseFrom}
  audio.unlock()
  if(mode==='plan')$('dock').style.setProperty('--locked',$('dock').getBoundingClientRect().height+'px')
  previousView={mode,map}
  zoomReset()
  setMode('film')
  cancelAnimationFrame(raf)
  const demo=kind==='demo'
  $('countLabel').textContent=demo?'Demo':kind==='live'?'Throw':'Replay'
  $('count').textContent=shot.seq??'–'
  refreshWind(shot.wind,shot.aim)
  const name=shot.putting?'Putt':tiltable(field)?label(shot.disc):label(shot.disc)+' · '+angleName(shot.angle)+(shot.loft?' · '+loftName(shot.loft):'')
  message(name,handName(shot.style)+' · '+pct(shot.power)+' power'+(shot.accuracyExpired?' · Missed accuracy':''))
  const ribbon=trackingPanel(shot)
  if(kind!=='live'&&kind!=='peer'){
    const stop=document.createElement('button')
    stop.textContent=kind==='review'?'Skip replay':'Back to card';stop.onclick=kind==='review'?()=>acknowledge(true):restore
    $('result').append(stop)
  }
  const cues=[{kind:'release',ms:shot.contactMs},...shot.events]
  let start,previous=-1,cursor=0
  const fromMap=kind!=='live'&&map
  function animate(now){
    if(start===undefined)start=now
    const ms=sampleShotClock(shot,previous,now-start)
    while(cursor<cues.length&&cues[cursor].ms<=ms){
      const cue=cues[cursor++]
      if(kind!=='demo'||cue.kind!=='caught')audio.play(cue.kind,shot.score??shot.seq,par)
    }
    const event=cues[cursor-1]?.kind
    const caption=cursor===1?'In flight':event==='roll'&&shot.style==='roller'?'Rolling':eventName[event]
    $('flight').hidden=!caption
    $('flight').textContent=caption??''
    render(shot,ms,fromMap,false)
    ribbon(ms)
    previous=ms
    if(ms<shot.ms)raf=requestAnimationFrame(animate)
    else if(kind==='review'){
      void host.asyncBoard.request({id:card.id,op:'checkpoint',offset}).catch(()=>{})
      reviewNext()
    }else if(kind==='peer')void submit({op:'read'})
    else if(kind==='live')settled(shot,true)
    else{
      $('flight').hidden=false
      $('flight').textContent=feet(shot.travel)+' ft thrown · '+feet(shot.remaining)+' ft left'
      const again=document.createElement('button')
      again.className='primary'
      again.textContent=fromMap?'Replay behind player':'Replay overhead'
      again.onclick=()=>{
        const old=previousView
        map=!fromMap;play(shot,kind);previousView=old
      }
      const row=document.createElement('div')
      row.className='row'
      row.append($('result').lastElementChild,again)
      $('result').append(row)
    }
  }
  raf=requestAnimationFrame(animate)
}
function restore(){
  if(dirty&&host){cancelAnimationFrame(raf);void submit({op:'read'});return}
  cancelAnimationFrame(raf)
  map=previousView.map
  if(previousView.mode==='result')settled(card.shots.at(-1))
  else{
    setMode('plan')
    $('countLabel').textContent='Throw';$('count').textContent=card.score+1
    plan()
  }
}
function settled(shot,landed=false){
  if(card.done&&reviewHole(card.v))return
  setMode('result')
  readDistance(shot.remaining)
  render(shot,shot.ms,false,false)
  refreshWind(shot.wind,shot.aim)
  $('countLabel').textContent='Strokes'
  $('count').textContent=card.score
  const contacts=shot.events.map(e=>eventName[e.kind]).filter(Boolean)
  if(shot.accuracyExpired)contacts.unshift('Missed accuracy · Throw counted')
  const title=card.done?scoreName(card.score,par):contacts.join(' · ')
  const stats=card.done?[[field.number,'Hole'],[par,'Par'],[card.score,'Strokes']]:
    [[feet(shot.travel)+' ft','Thrown'],[feet(shot.remaining)+' ft','Remaining']]
  const nextShot=host?.liveBoard||!card.done
  const hasCard=card.data&&(!host?.asyncBoard||host.scorecard)
  const next=nextShot?'Next shot':hasCard?'Scorecard':host?.asyncBoard?'Match home':host?'Courses':'Play again'
  $('result').innerHTML=(title?'<h2>'+title+'</h2>':'')+'<div class="score">'+stats.map(([v,k])=>'<div>'+v+'<small>'+k+'</small></div>').join('')+
    '</div><div class="row"><button id="watch">Replay</button><button class="primary" id="next">'+
    next+'</button></div>'
  if(card.done){
    const rest=document.createElement('p')
    rest.textContent=feet(shot.travel)+' ft '+(shot.putting?'putt':'throw')+' · 0 ft remaining'
    $('result').querySelector('.score').after(rest)
  }
  button('watch',()=>play(shot,'replay'))
  // The button and timer consume the same landing. Replays, reloads and
  // new snapshots must never trigger a second transition from this result.
  const control=$('next')
  function advance(){
    if(registry.signal.aborted||leaving||mode!=='result'||dialog.open||control!==$('next')||control.disabled)return
    clearTimeout(landingTimer)
    control.disabled=true
    if(host?.liveBoard)return submit({op:'read'})
    if(!card.done)return dirty&&host?submit({op:'read'}):fresh()
    control.disabled=false
    if(hasCard)return showCard()
    if(host?.asyncBoard)return host.asyncBoard.exit()
    if(host)return host.home()
    restart(windOptions.findIndex(w=>w.join()===card.wind.join()))
  }
  control.onclick=advance
  if(landed&&(nextShot||hasCard))landingTimer=setTimeout(()=>{
    if(dialog.open)dialog.addEventListener('close',advance,{once:true,signal:registry.signal})
    else advance()
  },3000)
}
function restart(wind){
  dialog.close()
  submit({op:'new',id:card.id,score:card.score,wind,difficulty:field.difficulty??'medium'})
}
function openSheet(title){
  dialog.classList.remove('picker')
  $('title').textContent=title
  $('sheet').replaceChildren()
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
function club(){
  if(host?.liveBoard){
    if(card&&!['meter','saving','pending','film'].includes(mode))void host.liveBoard.pause(card.v).then(wake).catch(failure)
    return
  }
  if(host){dialog.close();host.home();return}
  if(!['plan','result'].includes(mode))return
  openSheet('Courses')
  courses($('sheet'),card,args=>{
    dialog.close()
    submit({op:'new',id:card.id,index:card.index,score:card.score,...args})
  })
}
if($('club'))button('club',club)
if(exit)exit.onclick=async()=>{
  if(leaving||exit.disabled||exit.hidden||dialog.open)return
  try{
    await host.abandon(card.v.revision,()=>{
      // Only confirmation stops the preview, landing timer and pending reads.
      leaving=true
      generation++
      clearTimeout(alarm)
      cancelAnimationFrame(raf)
      setMode('pending')
      message('Abandoning round…','')
    })
  }catch(error){
    if(registry.signal.aborted)return
    leaving=false
    failure(error)
  }
}
function scorecard(){
  if(!host?.scorecard)return paper($('sheet'),card)
  const slot=document.createElement('div')
  $('sheet').append(slot)
  host.scorecard(slot)
}
function showCard(){
  openSheet(!host?.asyncBoard&&card.totals.complete?'Round complete':'Scorecard')
  scorecard()
  if(host?.asyncBoard){
    const home=document.createElement('button')
    home.className='primary'
    home.textContent='Match home'
    home.onclick=club
    $('sheet').append(home)
    return
  }
  if(card.totals.complete&&card.v?.board&&card.config.rounds>1){
    const list=document.createElement('section')
    const heading=document.createElement('h3')
    heading.textContent='Leaderboard · 30 days'
    list.append(heading)
    for(const entry of card.v.board.flatMap(g=>g.entries??[])){
      const line=document.createElement('p')
      line.textContent='#'+entry.place+' · '+entry.score+' strokes'+(entry.current?' · This round':entry.mine?' · You':'')
      list.append(line)
    }
    $('sheet').append(list)
  }
  const next=document.createElement('button')
  next.className='primary'
  next.textContent=card.totals.complete?'Choose course':'Next · Hole '+card.config.holes[card.index+1].number
  next.onclick=card.totals.complete?club:()=>{
    dialog.close()
    submit({op:'advance',id:card.id,index:card.index})
  }
  $('sheet').append(next)
}
function flights(){
  if(!['plan','result'].includes(mode))return
  dialog.classList.remove('picker')
  $('title').textContent='Flights'
  const sheet=$('sheet')
  sheet.replaceChildren()
  const add=(type,text)=>{
    const el=document.createElement(type)
    el.textContent=text;sheet.append(el);return el
  }
  function row(shot,demo){
    const b=add('button',shot.putting?'Putt':label(shot.disc)+' · '+(specialty(shot.style)?handName(shot.style):angleName(shot.angle)))
    const info=document.createElement('span')
    info.textContent=({forehand:'FH',backhand:'BH',tomahawk:'TH',roller:'RL'}[shot.style]??'')+' · '+feet(shot.travel)+' ft  ▶'
    b.append(info)
    b.onclick=()=>{dialog.close();play(shot,demo?'demo':'replay')}
  }
  if(!host?.liveBoard)add('button',host?.asyncBoard?'Match home':'Courses').onclick=club
  if(host?.asyncBoard)add('p','Match home saves your place. The 48-hour hole deadline still applies. Missing it costs one stake if your opponent finishes. If neither finishes, the game is a draw.')
  add('p','If you miss the Power or Accuracy tap, the meter resets with no stroke added. Putts need only Power.')
  if(host?.liveBoard)add('p','Leaving the table keeps your stake in play. The clock runs unless the host pauses. Each missed turn costs a stroke. Two in a row end your hole at eight strokes or more.')
  if(card.data)scorecard()
  else if(modern(field)){
    add('h3','Example flights')
    for(const d of bag)row(simulate(tee,card.wind,{disc:d.id,style:'backhand',angle:0,aim:0,power:1},undefined,field),true)
  }else {
  add('h3','Example flights')
  add('p','Watch either line through the trees. Examples leave your score untouched.')
  for(const input of examples)row(resolveThrow(tee,windOptions[0],input),true)
  }
  add('h3','Your card · Par '+par+' · '+card.score+' '+(card.score===1?'stroke':'strokes'))
  if(card.done)add('p',scoreName(card.score,par))
  if(!card.score)add('p','Each throw will appear here for replay.')
  for(const shot of card.shots)if(!shot.whiff)row(shot,false)
  add('h3','How to play')
  if(fourThrows(field))add('p','Tomahawk climbs over obstacles and turns upside down. Tilt right for earlier turnover. Roller lands on its edge. Tilt right to stand it up sooner. Short grass runs fast, rough slows the roll and a side slope bends it downhill.')
  if(shaped(field))add('p','On putts, tilt sideways to bank or up and down for a slope. Make default saves both angles for this disc. Lock tilt changes just this shot.')
  if(tiltable(field))add('p','Tap the tilted disc to shape your throw. Drag sideways for hyzer or anhyzer and up or down for height. Preview the path, then lock the tilt. Full power uses the chosen disc and throw with neutral tilt in calm air on open, level ground. Explore shows how the actual line meets trees and terrain.')
  else if(field.loft===ADJUSTABLE_LOFT)add('p','Tap Loft and drag up for a higher arc or down for a lower throw. Normal resets the angle. For a soft approach, raise loft and try less power in Explore.')
  if(committedThrows(field))add('p','Locking power commits your throw. Missing accuracy releases at the end of the meter, even if you exit.')
  add('p','Drag or tap the arrows to aim. Double-tap for an overhead view. Explore lets you follow the dotted line and try different powers. Tap to start, lock power, then release in teal.')
  add('p',shotModes(field)?'At 50 ft or closer, Putt starts selected. Tap once for power after starting. Switch to Approach for a full throw with the same disc.':'Inside 42 ft choose the putter, start the meter and tap once at your chosen power.')
  add('p','Right-handed throws. Hyzer banks toward the fade, anhyzer away. The wind arrow points where the air moves. Marked OB adds one stroke. Timber Hollow has no OB.')
  if(card.data||host){dialog.showModal();return}
  add('h3','Start a new card')
  const select=add('select','')
  select.setAttribute('aria-label','Wind for new card')
  for(const [i,name] of ['Light breeze','Calm','From the right','Headwind','Tailwind'].entries()){
    const option=new Option(name,i)
    option.selected=windOptions[i].join()===card.wind.join()
    select.add(option)
  }
  add('button','Restart at the tee').onclick=()=>restart(Number(select.value))
  dialog.showModal()
}
button('close',()=>dialog.close())
button('replays',flights)
if(host){
  if($('club'))$('club').hidden=!!host.liveBoard||!!host.asyncBoard
  host.subscribe(wake)
  window.addEventListener('online',wake,{signal:registry.signal})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(meter)meter.interrupted=true}
    else wake()
  },{signal:registry.signal})
  window.addEventListener('pageshow',event=>{if(event.persisted)wake()},{signal:registry.signal})
  dialog.addEventListener('close',()=>{host.scorecard?.(null);if(dirty&&mode!=='pending')wake()})
  $('return').addEventListener('click',()=>{if(dirty)wake()})
}
void submit({op:'read',invite,...(!host?{difficulty:'medium'}:{})})
return ()=>{
  if(exit){exit.onclick=null;exit.hidden=true;exit.disabled=true}
  if(host?.tools){
    $('audioBtn').onclick=null
    $('replays').onclick=null
    $('replays').disabled=true
  }
  leaving=true
  clearInterval(ticker)
  clearTimeout(landingTimer)
  clearTimeout(alarm)
  clearTimeout(retryTimer)
  cancelAnimationFrame(raf)
  stopComparison?.()
  registry.abort()
}
}
