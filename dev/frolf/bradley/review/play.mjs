import {classicField,vegetationHit,passageResult} from './classic.mjs'
import {renderer} from './classic-scene.mjs'
import {bag,bearing,dist,feet} from '../../../../src/lib/frolf/course.mjs'
import {simulate,isPutt,aimPower} from '../../../../src/lib/frolf/flight.mjs'

const $=id=>document.getElementById(id)
async function read(url){
  const response=await fetch(url)
  if(!response.ok)throw Error('Missing '+url+'. See the local survey build instructions.')
  return response.json()
}
async function picture(url){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}
function aerial(image,field,shot,guide){
  const c=$('photo'),ctx=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight
  c.width=w*2;c.height=h*2
  ctx.scale(2,2)
  const scale=Math.min(h/(field.pin[1]+33),w/83)
  const screen=([x,y])=>[w/2+x*scale,h/2+(field.pin[1]/2-y)*scale]
  const origin=screen(field.local([0,0])),u=screen(field.local([4096,0])),v=screen(field.local([0,4096]))
  ctx.save()
  ctx.transform((u[0]-origin[0])/4096,(u[1]-origin[1])/4096,
    (v[0]-origin[0])/4096,(v[1]-origin[1])/4096,...origin)
  ctx.drawImage(image,0,0,4096,4096);ctx.restore()
  const circle=(p,r,color,edge='#112d26')=>{
    ctx.beginPath();ctx.arc(...screen(p),r,0,Math.PI*2)
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.stroke()
  }
  const line=(points,col,width,dash=[])=>{
    ctx.beginPath()
    for(const pt of points)ctx.lineTo(...screen(pt))
    ctx.setLineDash(dash);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([])
  }
  for(const t of field.inventory)circle(t.collider,Math.max(2.8,t.collider[2]*scale),t.support==='crown'?'#e5ff9a':'#74f3db')
  line([field.tee,field.pin],'#ffffffaa',2,[4,5])
  const labels=[[field.tee,'Tee'],[field.pin,'Basket'],[field.bush.center,'Bush']]
  if(field.passage){
    const {walls,x,y,front,back}=field.passage
    for(const [l,r] of walls){
      const axis=[[(l+r)/2,front],[(l+r)/2,back]]
      line(axis,'#112d26',5)
      line(axis,'#ff955d',Math.max(2,(r-l)*scale))
    }
    labels.push([[x,y],'Passage'])
  }
  for(const pt of field.bush.columns)circle(pt,pt[2]*scale,'#ffb944','#ffb944')
  if(guide)line(shot.trace.map(row=>row.slice(1,3)),'#e7feff',2.5)
  circle(field.pin,6,'#ffc633')
  circle(field.tee,6,'#fff')
  circle(shot.before,4.5,'#219ceb')
  ctx.font='bold 12px system-ui'
  for(const [point,label] of labels){
    const [x,y]=screen(point),left=label==='Bush'?x-63:x+(label==='Passage'?25:12),top=label==='Basket'?y-20:y-6
    ctx.fillStyle='#0c3029ed';ctx.fillRect(left,top-5,ctx.measureText(label).width+13,21)
    ctx.fillStyle='#fff';ctx.fillText(label,left+6,top+10)
  }
}

async function start(){
  const [layout,data,survey,historic,modern]=await Promise.all([
    read('/route-98.json'),read('/classic.json'),read('/survey.json'),picture('/1997.jpg'),picture('/aerial.jpg')
  ])
  const previous=new URLSearchParams(location.search).get('tee')==='previous'
  const field=classicField(layout,data,survey,previous)
  const paint=renderer($('world'),$('trace'),field)
  const shots=[]
  const last=()=>shots.at(-1),lie=()=>last()?.after??field.tee
  const signed=n=>(n>0?'+':'')+n+'°'
  let view='play',shot,animation=null,elapsed=0
  for(const disc of bag)$('disc').add(new Option(disc.name,disc.id))
  $('notice').hidden=true
  const finish=field.height(...field.pin)*3
  let grade=(-finish).toFixed(1)+' ft downhill'
  if(previous){
    $('crest').hidden=true
    $('compare').href='/classic.html'
    $('compare').textContent='Try lower tee'
    $('routeLabel').textContent='PREVIOUS TEE'
    $('feature').textContent='First reconstruction'
    $('featureNote').textContent='The original review starts higher and omits the passage. Compare the same basket and bush from the lower tee.'
  }else{
    const rise=field.height(0,field.passage.y)*3
    grade=rise.toFixed(1)+' ft up to crest · '+(rise-finish).toFixed(1)+' ft down to basket'
  }
  $('spec').textContent=field.feet.toFixed(1)+' ft  ·  '+Math.round(field.bearing)+'°  ·  '+grade
  function draw(){
    if(!shot)return
    const map=view==='1997'||view==='2024'
    $('photo').hidden=!map
    if(map)aerial(view==='1997'?historic:modern,field,shot,$('guide').checked)
    else paint(shot,elapsed,view,animation===null&&!last()?.holed,$('guide').checked)
  }
  function changeView(key){
    view=key
    for(const b of $('views').children)b.setAttribute('aria-pressed',b.dataset.view===key)
    const credit=key==='1997'?'1997 © Peoria County & Merrick':'2024 © Peoria County, Pictometry, TCRPC & Illinois'
    $('caption').textContent=key==='play'?'Standing view · Adjust aim to look left or right.':
      key==='passage'?'Looking through the opening toward the basket · Estimated passage 150 ft from the tee.':
      key==='basket'?'Approach from the fairway · Bush placement estimated.':
      'Basket at top · Blue lie · Lime canopy estimate · Teal lower returns · Gold bush · '+
      (previous?'':'Orange walls (estimated) · ')+credit
    draw()
  }
  function lock(busy){
    const done=last()?.holed
    $('setup').disabled=busy||!!done
    $('launch').disabled=busy
    $('launch').textContent=busy?'In flight…':done?'Play again':'Throw disc'
    $('undoShot').disabled=$('replay').disabled=busy||!shots.length
    $('restart').disabled=busy
    for(const b of $('views').children)b.disabled=busy
  }
  function result(s){
    const contacts=[...new Set([passageResult(field,s),...s.events.map(e=>vegetationHit(field,e))].filter(Boolean))]
    if(s.events.some(e=>e.kind==='edge'))contacts.push('Survey edge')
    return [s.holed?'Chains!':feet(s.travel)+' ft throw',...contacts].join(' · ')
  }
  function preview(){
    if(animation!==null||last()?.holed)return
    const disc=$('disc').value,aim=Number($('aim').value),power=Number($('power').value)
    const putt=isPutt(lie(),disc,field),loft=Number($('loft').value)
    $('loft').disabled=putt
    $('degrees').textContent=signed(aim)
    $('percent').textContent=power+'%'
    $('pitch').textContent=putt?'Putt':signed(loft)
    const settings={aim:bearing(lie(),field.pin)+aim,power:power/100,
      angle:Number($('angle').value),style:$('style').value,disc}
    if(!putt)settings.loft=loft
    shot=simulate(lie(),[0,0],settings,undefined,field)
    elapsed=0
    $('prediction').textContent=$('guide').checked?
      'Guide · '+result(shot)+(shot.holed?'':' · '+feet(shot.remaining)+' ft left'):
      'Guide off · '+(last()?result(last()):'Ready to throw')
    draw()
  }
  function resetLie(){
    lock(false)
    if(last()?.holed){
      shot=last();elapsed=shot.ms
      $('lie').textContent='IN THE BASKET'
      $('left').textContent=shots.length+' throw'+(shots.length===1?'':'s')
      $('prediction').textContent='Hole complete · Replay the finish or play again.'
      changeView('basket')
      return
    }
    const d=dist(lie(),field.pin)
    $('left').textContent=feet(d)+' ft to basket'
    $('lie').textContent=shots.length?'THROW '+(shots.length+1)+' · '+result(last()):'ON THE TEE'
    $('aim').min=shots.length?-180:-60
    $('aim').max=shots.length?180:60
    $('aim').value=0;$('style').value='backhand';$('angle').value=0
    $('disc').value=d<=14?'putter':d<75?'mid':'fairway'
    $('power').value=d<=14?Math.min(100,Math.max(1,Math.round(100*aimPower(lie(),field)))):Math.min(100,Math.round(Math.sqrt(d/100)*100))
    $('loft').value=shots.length?0:4
    if(field.passage&&!shots.length){
      $('disc').value='distance';$('aim').value=-1.5;$('loft').value=-1
    }
    preview()
  }
  function animate(replay){
    if(animation!==null)return
    if(!replay&&last()?.holed){restart();return}
    const current=shot
    if(replay)shot=last()
    changeView('play')
    $('land').scrollIntoView({block:'nearest'})
    lock(true)
    $('prediction').textContent=replay?'Replaying last throw':'Disc in flight'
    const start=performance.now()
    function tick(now){
      elapsed=Math.min(shot.ms,Math.max(0,now-start))
      draw()
      if(elapsed<shot.ms){animation=requestAnimationFrame(tick);return}
      animation=null
      if(!replay)shots.push(shot)
      else shot=current
      if(!replay||last()?.holed)resetLie()
      else{lock(false);preview()}
    }
    animation=requestAnimationFrame(tick)
  }
  function restart(){
    shots.length=0
    changeView('play')
    resetLie()
  }
  $('launch').onclick=()=>animate(false)
  $('replay').onclick=()=>animate(true)
  $('undoShot').onclick=()=>{shots.pop();changeView('play');resetLie()}
  $('restart').onclick=restart
  $('setup').oninput=preview
  $('guide').onchange=()=>last()?.holed?draw():preview()
  for(const b of $('views').children)b.onclick=()=>changeView(b.dataset.view)
  new ResizeObserver(draw).observe($('land'))
  changeView('play');resetLie()
}
start().catch(error=>{$('notice').hidden=false;$('notice').textContent=error.message;console.error(error)})
