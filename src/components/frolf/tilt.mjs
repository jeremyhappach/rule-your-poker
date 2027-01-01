import {discStamp} from './discStamp.mjs'
import {contactHint} from './projection.mjs'
import {clamp,feet} from '../../lib/frolf/course.mjs'
import {releaseBank,specialty,shotPitch} from '../../lib/frolf/discs.mjs'
import {minLoft,highLoft} from '../../lib/frolf/flight.mjs'

// This editor owns a draft only. Preview never starts a meter or writes a throw.
export function tiltEditor($,signal,{project,paint,finish,button,save}){
  const el=$('tilt'),pad=$('pad'),plastic=$('plastic')
  const mini=$('miniature'),selector=$('angleChoice')
  let field,disc,angle,loft,style,aim,shot,frame,drag=null
  const active=()=>!el.hidden
  const bankName=()=>angle<0?'hyzer':angle>0?'anhyzer':'flat'

  function fitSavedDisc(){
    const w=selector.clientWidth,h=selector.clientHeight
    if(!w||!h)return
    const exposure=+pad.style.getPropertyValue('--exposure')||.55
    const scale=Math.min((w-20)/180,(h-13)/(180*exposure+12),.62)
    mini.style.setProperty('--scale',scale)
  }
  const observer=new ResizeObserver(fitSavedDisc)
  observer.observe(selector)
  signal.addEventListener('abort',()=>{
    observer.disconnect()
    cancelAnimationFrame(frame)
  },{once:true})

  function face(d){
    if(plastic.dataset.id===d.id)return
    plastic.dataset.id=d.id
    plastic.style.setProperty('--mold',d.color)
    plastic.replaceChildren()
    for(let i=12;i>0;i--){
      const rim=document.createElement('div');rim.className='lip'
      rim.style.transform='translateZ(-'+i+'px) scale('+(i<4?1:1-(i-3)*.006)+')'
      rim.style.filter='brightness('+(i===1?1.13:i>10?.63:.88-i*.015)+')'
      plastic.append(rim)
    }
    const sole=document.createElement('div')
    sole.className='sole'
    sole.innerHTML='<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46.5" stroke="currentColor" stroke-width=".55" opacity=".22"/><circle cx="50" cy="50" r="45.7" stroke="white" stroke-width=".4" opacity=".5"/><circle cx="50" cy="50" r="36" stroke="currentColor" stroke-width=".5" opacity=".13"/><path id="molded" d="M19 50a31 31 0 0 1 62 0" stroke="none"/><text text-anchor="middle"><textPath href="#molded" startOffset="50%">P-TOWN · '+d.name.toUpperCase()+'</textPath></text></svg>'
    plastic.append(sole,discStamp(d))
  }
  function display(options){
    ({field,disc,angle,loft,style,aim}=options)
    mini.append(plastic)
    face(disc)
    pose()
  }
  function pose(){
    const bank=releaseBank(style,angle)
    const special=specialty(style),over=style==='tomahawk'
    $('heading').textContent=special?(over?'Tomahawk':'Roller'):'Tilt disc'
    $('tip').textContent=special
      ?(over?'Bank ':'Edge ')+bank+'° · Launch '+shotPitch(style,loft)+'° · Drag to adjust'
      :'Drag the disc to tilt it. Tap the arrows to fine-tune.'
    for(const [id,label] of [['hyzer',special?(over?'Later':'Cut'):'Hyzer'],['anhyzer',special?(over?'Earlier':'Upright'):'Anhyzer']]){
      $(id).lastChild.textContent=label
      $(id).setAttribute('aria-label','Tilt toward '+label.toLowerCase())
    }
    pad.classList.toggle('flip',style==='forehand')
    const pitch=61-(special?shotPitch(style,loft):loft),rad=Math.PI/180
    const exposure=Math.hypot(Math.sin(bank*rad),Math.cos(bank*rad)*Math.cos(pitch*rad))
    pad.style.setProperty('--exposure',Math.max(.35,exposure))
    const rotation=special?'rotateX('+pitch+'deg) rotateY('+bank+'deg)':'rotateZ('+bank+'deg) rotateX('+pitch+'deg)'
    plastic.style.transform='translateY('+(-4+clamp((-loft-32)/58,0,1)*5)+'px) '+rotation
    const hint=[special?bank+' degrees':bankName(),loft<0?'low':loft>0?'high':'level'].join(', ')
    selector.setAttribute('aria-label',disc.name+' · '+hint+'. Edit saved disc tilt')
    fitSavedDisc()
    for(const [id,on] of Object.entries({higher:loft>0,lower:loft<0,hyzer:angle<0,anhyzer:angle>0}))$(id).classList.toggle('live',on)
  }
  let edit=0
  button('defaultTilt',async()=>{
    const version=++edit
    const action=$('defaultTilt')
    action.textContent='Saving default…'
    const message=await save({disc:disc.id,angle,loft})
    if(edit===version)action.textContent=message
  })
  let playing=false
  function stop(){
    playing=false
    cancelAnimationFrame(frame)
    $('previewLabel').textContent='Preview'
  }
  function update(){
    stop()
    pose()
    edit++
    $('defaultTilt').textContent='Make default for '+disc.name
    shot=project({angle,loft})
    const theta=aim*Math.PI/180
    const dx=shot.after[0]-shot.before[0],dy=shot.after[1]-shot.before[1]
    const offset=Math.round(3*(dx*Math.cos(theta)-dy*Math.sin(theta)))
    const peak=Math.round(3*Math.max(...shot.trace.map(([,x,y,z])=>z-field.height(x,y))))
    const first=contactHint(shot,field)
    const obstructed=shot.events.some(e=>['tree','rock','wall','edge','roof'].includes(e.kind))||shot.penalty
    const end=shot.holed?'In the basket':offset?'Finishes '+Math.abs(offset)+' ft '+(offset<0?'left':'right'):'Finishes on line'
    $('flightText').textContent=shot.optimal?shot.optimal+(obstructed?' · '+first:''):(loft<0?first+' · '+feet(shot.travel)+' ft total'
      :'Peaks '+peak+' ft above ground · '+(obstructed?first:end))
    frame=requestAnimationFrame(()=>paint(shot,0,true))
  }
  function open(){
    $('dock').hidden=true
    el.hidden=false
    selector.setAttribute('aria-expanded','true')
    $('tilted').append(plastic)
    update()
    pad.focus({preventScroll:true})
  }
  function close(){
    stop()
    drag=null
    el.hidden=true
    $('dock').hidden=false
    mini.append(plastic)
    selector.setAttribute('aria-expanded','false')
  }
  function exit(lock){
    close()
    finish(lock?{angle,loft}:null)
    selector.focus({preventScroll:true})
  }

  // Keep the original sensitivity at level. Use more travel per degree near zero.
  const toAxis=n=>n<0?(1-Math.sqrt(1-8*n/30))/4:n/30
  const fromAxis=t=>t<0?30*t*(1-2*t):30*t
  function change(a,l){
    angle=clamp(Math.round(a),-18,18)||0;loft=clamp(Math.round(l),minLoft(field),highLoft)||0
    update()
  }
  const directions={hyzer:[-1,0],anhyzer:[1,0],higher:[0,1],lower:[0,-1]}
  const adjust=id=>{const [a,l]=directions[id];change(angle+a,loft+l)}
  for(const k in directions)button(k,()=>adjust(k))
  pad.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('button')||!active())return
    pad.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,a:angle,l:toAxis(loft),id:e.pointerId}
  }
  pad.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const dx=(e.clientX-drag.x)*18/(pad.clientWidth*.36),dy=(drag.y-e.clientY)/(pad.clientHeight*.46)
    const a=drag.a+(style==='forehand'?-dx:dx),l=fromAxis(clamp(drag.l+dy,-1,1))
    if(a>18||a< -18){drag.x=e.clientX;drag.a=clamp(a,-18,18)}
    if(Math.abs(drag.l+dy)>1){drag.y=e.clientY;drag.l=Math.sign(drag.l+dy)}
    change(Math.abs(a)<.85?0:a,Math.abs(l)<.85?0:l)
  }
  pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{
    if(drag?.id===e.pointerId)drag=null
  }
  button('resetTilt',()=>change(0,0))
  button('confirm',()=>exit(true))
  button('cancel',()=>exit(false))
  button('preview',()=>{
    if(playing)return update()
    playing=true
    cancelAnimationFrame(frame)
    $('previewLabel').textContent='Stop'
    const start=performance.now()
    function tick(now){
      const elapsed=Math.max(0,now-start)
      if(elapsed>=shot.ms)return update()
      paint(shot,elapsed,false)
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  })
  el.onkeydown=e=>{
    if(e.key==='Escape')return exit(false)
    const right=style!=='forehand'
    const key={ArrowLeft:right?'hyzer':'anhyzer',ArrowRight:right?'anhyzer':'hyzer',ArrowUp:'higher',ArrowDown:'lower'}[e.key]
    if(key){e.preventDefault();adjust(key)}
  }
  return {display,open,close,active}
}
