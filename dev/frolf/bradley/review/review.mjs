import {atlas,geo,landmarks,bendKey,sideOf,directionGap,walkTo,walkLength} from './map.mjs'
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
const memories=[
  'Throw away from the road.',
  'Climb through a tight tree corridor toward the road. Throw through or around a solid-sided passage with open ends near the crest, then downhill to a basket guarded by a huge bush.',
  'Cross the road after 2. The third is shorter and climbs uphill.',
  'Cross the road again. A short, straight shot finishes inside a ring of trees.',
  'Cross the road again. This longer hole bends left.',
  'A shorter uphill shot, with a giant tree guarding the basket.',
  'Throw uphill, then bend right near the basket. A steep walk up a large hill leads to the eighth tee.',
  'After the steep climb from 7, play with the road on the right. The basket sits in a large mulch bed.',
  'A very short, steep downhill throw through lots of trees.',
  'Possibly a straightforward hole starting close to the ninth basket. Cross the road on the way to 11.',
  'Possibly across the road from 10. Play in the opposite direction to 12, with tree canopy between the two fairways.',
  'Possibly the return alongside 11. After 12, cross the road for a distinctly long walk along it to 13. A bridge crossing is uncertain.',
  'A long walk down the road from 12 preceded this tee. A bridge crossing is uncertain. The creek may have been on the left for the next four holes.',
  'Continue in the same direction as 13, with the creek on the left.',
  'Continue along the creek, keeping it to the left as you throw.',
  'The fourth shot in the same direction, with the creek on the left. The route may have turned back after this basket.',
  'Turn back in the opposite direction from 16. The road may have been on the left.',
  'Continue in the same direction as 17, with the road on the left.'
]
const linkedHole=()=>Number(location.hash.match(/^#old([1-9]|1[0-8])$/)?.[1])||3
const initial=linkedHole()
let old=initial
for(const h of course)$('old').add(new Option('Old '+h.number,h.number))
function markerList(){
  const list=[['t'+old,'Tee'],['b'+old,'Basket']]
  list.push(...(landmarks[old]??[]))
  return list
}
function remember(n){
  old=n
  $('old').value=String(n)
  $('confidence').textContent=n>=10?'TENTATIVE MEMORY':'PLAYER MEMORY'
  $('memory').textContent=memories[n-1]||'The original route for this hole is still unknown.'
  const ref=survey.holes[n-1]
  $('observation').textContent='Modern '+n+' · '+Math.round(ref.length)+' ft · '+Math.abs(ref.rise).toFixed(1)+' ft '+(ref.rise>0?'uphill':'downhill')+'. Historical placement unverified.'
  if(n===10)$('observation').textContent+=' Modern 9 and 10 are about '+Math.round(map.distance(survey.holes[8].pin,ref.tee))+' ft apart, basket to tee.'
  if(n===11||n===12){
    const a=survey.holes[10],b=survey.holes[11]
    const gap=directionGap(a.tee,a.pin,b.tee,b.pin)
    $('observation').textContent+=' Modern 11 and 12 run '+Math.round(gap)+'° apart. Opposite is 180°.'
  }
  if(n===12||n===13){
    const gap=map.distance(survey.holes[11].pin,survey.holes[12].tee)
    $('observation').textContent+=' Modern 12 to 13 is '+Math.round(gap)+' ft in a straight line. Walking distance is unknown.'
  }
  if(n>=13){
    const az=Math.round(ref.bearing)%360
    $('observation').textContent+=' Modern bearing '+az+'°. The modern route turns south at 16, one hole earlier than recalled.'
  }
  $('markers').replaceChildren(...markerList().map(([id,label])=>{
    const button=document.createElement('button')
    button.textContent=label;button.dataset.key=id
    button.onclick=()=>choose(chosen===id?null:id)
    return button
  }))
  choose(null)
}
$('old').onchange=()=>remember(Number($('old').value))
$('clear').onclick=()=>{
  undo.push(marks)
  marks={...marks}
  for(const [id] of markerList())delete marks[id]
  choose(null)
}
function choose(key){
  chosen=key
  for(const btn of document.querySelectorAll('#markers button'))btn.setAttribute('aria-pressed',btn.dataset.key===key)
  map.update(marks,chosen)
  const notes=[]
  if(key)notes.push('Tap to place '+document.querySelector('[data-key="'+key+'"]').textContent+'.')
  else {
    const n=old
    const a=marks['t'+n],b=marks['b'+n]
    const ref=survey.holes[n-1]
    if(a&&b){
      const length=map.distance(a,b),delta=Math.round(length-ref.length)
      const start=map.height(a),end=map.height(b)
      notes.push('Old '+n+' · '+Math.round(length)+' ft direct ('+(delta>0?'+':'')+delta+' ft vs modern '+n+').')
      if(start!==null&&end!==null){
        const rise=end-start
        notes.push(Math.abs(rise)<.1?'2022 ground · level endpoints.':
          '2022 ground · '+Math.abs(rise).toFixed(1)+' ft '+(rise>0?'uphill.':'downhill.'))
      }
      const bend=marks[bendKey[n]]
      if(bend){
        const turn=sideOf(a,bend,b),last=map.distance(bend,b)
        notes.push(Math.round(map.distance(a,bend)+last)+' ft via the bend · '+(turn<0?'left turn':turn>0?'right turn':'straight')+' with '+Math.round(last)+' ft left.')
      }
      const edge=n===8?marks.road8:marks['side'+n]
      if(edge&&length>0){
        const side=sideOf(a,b,edge),feature=n>=13&&n<=16?'Creek':'Road'
        notes.push(feature+' marker '+(side===0?'on the line.':side>0?'on the right.':'on the left.'))
      }
      if(n>=14&&marks['t'+(n-1)]&&marks['b'+(n-1)]){
        const gap=directionGap(marks['t'+(n-1)],marks['b'+(n-1)],a,b)
        if(gap!==null)notes.push('Change from '+(n-1)+' · '+Math.round(gap)+'° ('+(n===17?'return leg':'same direction recalled')+').')
      }
    }
    if(a||b){
      const offsets=[]
      if(a)offsets.push('tee '+Math.round(map.distance(a,ref.tee))+' ft')
      if(b)offsets.push('pin '+Math.round(map.distance(b,ref.pin))+' ft')
      notes.push('From modern '+n+' · '+offsets.join(', ')+'.')
    }
  }
  if(!key&&(old===7||old===8)&&marks.b7&&marks.t8){
    const z7=map.height(marks.b7),z8=map.height(marks.t8)
    if(z7!==null&&z8!==null){
      const change=z8-z7
      notes.push('Walk 7 → 8 · '+Math.round(map.distance(marks.b7,marks.t8))+' ft straight across · '+
        (Math.abs(change)<.1?'level endpoints.':Math.abs(change).toFixed(1)+' ft net '+(change>0?'climb.':'drop.')))
    }
  }
  if(!key&&(old===9||old===10)&&marks.b9&&marks.t10)
    notes.push('9 basket to 10 tee · '+Math.round(map.distance(marks.b9,marks.t10))+' ft direct.')
  if(!key&&(old===10||old===11)&&marks.b10&&marks.cross11&&marks.t11)
    notes.push('Walk to 11 via the crossing · '+Math.round(walkLength(walkTo(11,marks),map.distance))+' ft.')
  if(!key&&(old===12||old===13)){
    const walk=walkTo(13,marks)
    if(walk.length){
      const direct=Math.round(map.distance(walk[0],walk.at(-1)))
      notes.push('Basket 12 to tee 13 · '+direct+' ft direct.')
      if(walk.length>2)notes.push('Marked walk via the road · '+Math.round(walkLength(walk,map.distance))+' ft. Bridge use unknown.')
      else notes.push('A road point under Old 12 adds a walking estimate. No bridge is assumed.')
    }
  }
  if(!key&&(old===11||old===12)&&marks.t11&&marks.b11&&marks.t12&&marks.b12){
    const gap=directionGap(marks.t11,marks.b11,marks.t12,marks.b12)
    if(gap!==null)notes.push('Marked throws on 11 and 12 · '+Math.round(gap)+'° apart.')
  }
  for(const [id,label] of landmarks[old]??[]){
    if(['bush','ring','tree','mulch8','woods9'].includes(id)&&marks[id]&&marks['b'+old])
      notes.push(label+' to basket · '+Math.round(map.distance(marks[id],marks['b'+old]))+' ft.')
  }
  $('clear').disabled=!markerList().some(([id])=>marks[id])
  $('undo').disabled=!undo.length
  $('save').disabled=!Object.keys(marks).length
  try{localStorage.setItem(storage,JSON.stringify(marks))}catch{notes.push('Browser storage unavailable. Save a copy before closing.')}
  $('hint').textContent=notes.join(' ')
}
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
async function openLinkedHole(){
  const n=linkedHole()
  remember(n)
  $('crossings').checked=n===12
  await select(n,n<=3?'group':n<=6?'six':n<=9?'nine':n<12?'lower':n===12?'walk':'finish')
  if(location.hash.startsWith('#old'))$('sketch').open=true
}
window.addEventListener('hashchange',openLinkedHole)
await openLinkedHole()
