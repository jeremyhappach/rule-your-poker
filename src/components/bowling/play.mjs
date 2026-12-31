import {lane,camera} from './view.mjs'
import {powerAt,hookAt} from '../../lib/bowling/lane.mjs'

export const title = 'P-Town Roll'
export {variants} from '../../lib/bowling/rules.mjs'
export const button = 'Start roll'
export const steps = [
  {title:'Power',prompt:'Lock near the right edge for more speed',button:'Lock power',legend:'Soft     ·     Medium     ·     Full',field:'powerMs',position:powerAt,target:93},
  {title:'Hook',prompt:'Release in the center for a straight roll',button:'Release ball',legend:'Left hook     ·     Straight     ·     Right hook',field:'hookMs',position:hookAt,target:50},
]
export const effects = ['bowling-impact']
export const effect = shot=>shot.count ? 'bowling-impact' : null
export const help = `<p>Slide the ball or use Start to set your line. Aim on the lane or use the second slider. The dotted line shows a straight roll.</p>
<p>Tap Start roll, lock power near the right edge and release in the center for a straight shot. To curve, release left or right of center. Try the gap beside the head pin.</p>
<p>Ten frames. A strike adds your next two rolls, a spare adds one. Scores wait for those rolls. In frame ten, earn two extra balls for a strike or one for a spare. A circled count means a split.</p>
<p>Async seals a whole frame until both finish. Live alternates frames. Final scores can tie.</p>`
export const duration = shot=>shot.frames.length*20
export const contact = shot=>shot.contact
export const delivering = shot=>'Frame '+shot.number+'  ·  '+Math.round(shot.power*100)+'% power  ·  '+
  (Math.abs(shot.hook)<.04 ? 'Straight' : Math.round(Math.abs(shot.hook)*100)+'% '+(shot.hook<0?'left':'right'))
export const feedback = shot=>shot.mark==='X' ? 'STRIKE!' : shot.mark==='/' ? 'SPARE!' :
  shot.gutter ? 'Gutter ball' : shot.split ? 'Split · '+shot.left.join('–') :
  shot.count+' pin'+(shot.count===1?'':'s')
export const detail = shot=>shot.left.length ? 'Standing · '+shot.left.join(' ') : 'All ten down'
export const summary = state=>(state.card.total===300 ? 'Perfect game!' : 'Final score')+'  ·  '+state.card.total+
  (state.rival?'  –  '+state.rival.total:'')

let ui, start=6, target=2,extended=false
export const aim = ()=>({start,aim:target})
export const draw = (ctx,w,h,state,film)=>lane(ctx,w,h,state,film,aim())
const describe = v=>!v ? 'Center' : (v<0?'L ':'R ')+Math.abs(v)
function setLine(field,value) {
  const slider=ui.el(field)
  slider.value=String(Math.round(value))
  const v=Number(slider.value)
  if (field==='start') start=v
  else target=v
  ui.el(field+'Minus').disabled=v===Number(slider.min)
  ui.el(field+'Plus').disabled=v===Number(slider.max)
  ui.el(field+'Value').textContent=describe(v)
  ui.draw()
}
let currentRun
export function reset(state) {
  extended=state.version==='bowling/2'||state.version==='bowling/3'
  const end=state.result || state.waiting
  ui.el('aim').hidden=!!end
  ui.el('results').hidden=!end
  if (end) {
    const rolls=state.card.frames.flatMap(f=>f.rolls)
    const marks=sign=>rolls.filter(r=>r.mark===sign).length
    const rows=[[marks('X'),'Strikes'],[marks('/'),'Spares'],[rolls.length,'Rolls']]
    ui.el('results').innerHTML=rows.map(([value,name])=>'<div><b>'+value+'</b>'+name+'</div>').join('')
  }
  if (currentRun !== state.id) {
    currentRun=state.id
    setLine('start',6)
    setLine('line',2)
  }
}
export function mount(api) {
  currentRun=undefined
  ui=api
  const {el,canAim} = ui
  el('controls').insertAdjacentHTML('beforeend','<div id="results" hidden></div>')
  for (const [id,text,limit,value] of [['start','Start',16,start],['line','Aim',22,target]]) {
    const row=document.createElement('div')
    row.className='line-adjust'
    row.innerHTML=`<label for="${id}">${text}</label>
      <button type="button" id="${id}Minus" aria-label="Decrease ${text}">−</button>
      <input type="range" id="${id}" step="1" min="-${limit}" max="${limit}" value="${value}">
      <button type="button" id="${id}Plus" aria-label="Increase ${text}">+</button>
      <output id="${id}Value" for="${id}">${describe(value)}</output>`
    el('aim').append(row)
    for (const [suffix,step] of [['Minus',-1],['Plus',1]]) {
      el(id+suffix).onclick=()=>{if(canAim()) setLine(id,Number(el(id).value)+step)}
    }
    el(id).oninput=e=>{if (canAim()) setLine(id, Number(e.target.value))}
  }
  const scene=el('scene')
  scene.setAttribute('aria-label','Lane · Drag the ball to position or tap above it to aim')
  let field
  function drag(e) {
    if (!canAim() || !e.isPrimary) return
    const {width,height,left,top}=scene.getBoundingClientRect()
    field ??= (e.clientY-top)/height>.68 ? 'start' : 'line'
    const {unit,perspective}=camera(width,height,0,extended)
    const lateral=(e.clientX-left-width/2)/unit
    const fraction=extended ? 660/720 : 1
    const atMarker=lateral*(1+perspective*fraction)
    setLine(field,field==='start'?lateral:start+(atMarker-start)/fraction)
  }
  scene.onpointerdown=e=>{field=null;scene.setPointerCapture(e.pointerId);drag(e)}
  scene.onpointermove=e=>{if (scene.hasPointerCapture(e.pointerId)) drag(e)}
}
export function hint(state) {
  if (state.card.pins.length<10) return (state.open.at(-1)?.split ? 'Split' : 'Standing')+' · '+state.card.pins.join(' ')
  const recent=state.last?.at(-1)
  return recent ? feedback(recent)+'  ·  Set your next line' : 'Adjust your line, then lock power and hook'
}
export function score(state) {
  const {card,rival} = state
  const rack=card.pins
  const frame=card.frame
  const roll=card.frames[frame-1]?.rolls.length ?? 0
  const map=Array.from({length:10},(_,i)=>'<i class="'+(rack.includes(10-i)?'up':'')+'"></i>')
  const triangle=[map.slice(0,4),map.slice(4,7),map.slice(7,9),map.slice(9)]
    .map(row=>'<div>'+row.reverse().join('')+'</div>').join('')
  const cells=Array.from({length:10},(_,i)=>{
    const f=card.frames[i]
    const marks=f?.rolls.map(r=>'<span class="'+(r.split?'split':'')+'">'+r.mark+'</span>').join('') ?? ''
    return '<div class="'+(i+1===frame?'current':'')+'"><small>'+(i+1)+'</small><div>'+marks+'</div><strong>'+(f?.total ?? '')+'</strong></div>'
  }).join('')
  ui.el('score').innerHTML='<div class="line"><div>Frame '+frame+'<small>'+(card.complete ? 'Final' : 'Ball '+(roll+1))+'</small></div>'+
    '<div class="total">'+card.total+'<small>'+(rival?'Rival '+rival.total:'Score')+'</small></div>'+
    '<div class="pins" aria-label="Standing pins '+rack.join(' ')+'">'+triangle+'</div></div>'+
    '<div class="card">'+cells+'</div>'
}
