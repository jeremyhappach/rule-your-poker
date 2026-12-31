import {targets,releaseAt,hitAt} from '../../lib/darts/board.mjs'
import {drawBoard,scaleFor,colors} from './view.mjs'

export const title = 'Bullseye'
export {variants} from '../../lib/darts/rules.mjs'
export const button = 'Start throw'
export const effects = ['darts-impact']
export const effect = ()=>'darts-impact'
export const steps = [{
  field:'releaseMs', title:'Release accuracy', position:releaseAt, target:50,
  prompt:'Tap at the center of the teal band', legend:'High left     ·     On target     ·     Low right', button:'Release dart',
}]
export const help = `<p>Tap or drag on the board. The arrows move your sight 1 mm at a time. Start the throw, then release at center. Early is high left, late is low right.</p>
<p>In 501 and 301, reach zero on a double or the inner bull. Going below zero, leaving one or finishing on a single or triple loses the entire visit.</p>
<p>In Cricket, mark 20 through 15 and bull three times each. Extra hits score until both sides close that number. Finish all seven with at least as many points. Solo practice ends when all seven close.</p>
<p>Each visit lasts up to three darts. Async uses the previous paired score for both visits. Simultaneous checkouts tie. Live alternates visits.</p>`
export const duration = ()=>1130
export const contact = ()=>340
export const delivering = shot=>'Dart '+shot.dart+' of 3'
function tally(shot) {
  if (shot.cricket) {
    if (shot.change) return '+'+shot.change+' pts'
    if (shot.marks) return '+'+shot.marks+(shot.marks===1?' mark':' marks')
    return 'No score'
  }
  return shot.hit.multiplier>1 ? String(shot.hit.points) : ''
}
export const feedback = shot=>shot.bust ? 'Bust' : shot.finish ? 'Finish!' :
  [shot.hit.label,tally(shot)].filter(Boolean).join('  ·  ')
export const detail = shot=>shot.bust ? 'Restored to '+shot.score :
  shot.hit.label+'  ·  '+shot.visitPoints+' this visit'
export const summary = state => state.card.darts+' darts  ·  '+state.card.score+(state.variant==='Cricket'?' points':' remaining')
export function hint(state) {
  const {score,thrown} = state.card
  if (state.last?.at(-1)?.bust && !thrown) return 'Bust · Visit restored to '+score
  if (state.variant==='Cricket') return ''
  if (score === 50) return 'Finish on the inner bull'
  if (score<=40 && score%2 === 0) return 'Finish on double '+score/2
  if (score<=41) return 'Set up a double · Leave an even score'
  return 'Tap the board to aim · Finish on a double'
}

let ui, sight = {x:0,y:-103}
export const aim = ()=>({...sight})
export const draw = (ctx,w,h,state,film)=>drawBoard(ctx,w,h,state,film,sight)
function move(x,y) {
  const r=Math.max(1, Math.hypot(x,y)/188)
  sight = {x:Math.round(x/r),y:Math.round(y/r)}
  const hit=hitAt(sight.x,sight.y)
  ui.el('target').textContent = hit.label
  ui.draw()
}
let currentRun
export function reset(state) {
  const end=state.result || state.waiting
  ui.el('aim').hidden=!!end
  ui.el('results').hidden=!end
  if (end) {
    const {card,variant}=state
    const stat=variant==='Cricket' ? [card.marks.filter(m=>m===3).length+' / 7','Closed'] :
      [card.darts ? (3*(Number(variant)-card.score)/card.darts).toFixed(1) : '–','3-dart avg']
    const rows=[[card.visit-1,'Visits'],[card.darts,'Darts'],stat]
    ui.el('results').innerHTML=rows.map(([value,name])=>'<div><b>'+value+'</b>'+name+'</div>').join('')
  }
  if (state.heightLock) move(state.heightLock.x,state.heightLock.y)
  else if (currentRun !== state.id) move(0,-103)
  currentRun=state.id
}
export function mount(api) {
  currentRun=undefined
  ui=api
  const {el,canAim} = ui
  el('controls').insertAdjacentHTML('beforeend','<div id="results" hidden></div>')
  el('aim').innerHTML = '<div>Aim <strong id="target"></strong></div>'
  for (const [name,icon,dx,dy] of [['Left','←',-1,0],['Up','↑',0,-1],['Down','↓',0,1],['Right','→',1,0]]) {
    const node=document.createElement('button')
    node.setAttribute('aria-label','Aim '+name.toLowerCase())
    node.textContent=icon
    node.onclick=()=>{if (canAim()) move(sight.x+dx,sight.y+dy)}
    el('aim').append(node)
  }
  const board=el('scene')
  board.setAttribute('aria-label','Dartboard · Tap to aim or use the four arrow buttons')
  function point(e) {
    if (!canAim() || !e.isPrimary) return
    const rect=board.getBoundingClientRect()
    const s=scaleFor(rect.width,rect.height)
    move((e.clientX-rect.left-rect.width/2)/s,(e.clientY-rect.top-rect.height/2)/s)
  }
  board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);point(e)}
  board.onpointermove=e=>{if (board.hasPointerCapture(e.pointerId)) point(e)}
}

export function score(state) {
  const {card,variant,rival} = state
  const cricket=variant==='Cricket'
  const visit=state.open.length ? state.open : state.last ?? []
  const previous=!state.open.length && visit.length && !state.result && !state.waiting
  const marks = c=>c.marks.map(m=>'<b>'+['·','╱','×','⊗'][m]+'</b>').join('')
  const row = cricket ? '<div class="marks"><small>Marks</small>'+targets.map(n=>'<em>'+(n===25?'Bull':n)+'</em>').join('')+
    '<small data-player="me"></small>'+marks(card)+(rival ? '<small data-player="other"></small>'+marks(rival) : '')+'</div>' : ''
  const slots = colors.map((color,i)=>{
    const dart=visit[i]
    const value=dart && (dart.bust ? 'Bust' : cricket ?
      (dart.change ? '+'+dart.change : dart.marks ? ['','╱','×','⊗'][dart.marks] : '') : tally(dart))
    return '<span><i style="background:'+color+'"></i>'+(dart ? [dart.hit.label,value].filter(Boolean).join(' · ') : '–')+'</span>'
  }).join('')
  const visitNumber = state.replay?.[0]?.visit ?? ((state.result || state.waiting) && visit.length ? visit[0].visit : card.visit)
  const visitLabel = 'Visit '+Math.max(1,visitNumber)
  const points = (side,value)=>'<div><small data-player="'+side+'"></small><strong>'+value+'</strong></div>'
  const readout = cricket && rival ?
    '<div class="readout cricket-match">'+points('me',card.score)+
    '<button id="variant" disabled>Cricket<small>'+visitLabel+'</small></button>'+points('other',rival.score)+'</div>' :
    '<div class="readout"><button id="variant">'+variant+' ▾</button>'+
    '<div><strong>'+card.score+'</strong><small>'+(cricket?'points':'left')+'</small></div>'+
    '<aside>'+visitLabel+'<br>'+(rival ? '<span data-player="other"></span> '+rival.score : 'Dart '+(state.result?visit.length:card.thrown+1)+'/3')+'</aside></div>'
  const score=ui.el('score')
  score.innerHTML=readout+row+'<div class="slots">'+(previous ? '<small>Last</small>' : '')+slots+'</div>'
  for(const label of score.querySelectorAll('[data-player]')){
    const name=label.dataset.player==='me' ? state.playerName || 'You' : state.opponentName || 'Opponent'
    label.textContent=name
    label.title=name
  }
  ui.el('variant').onclick=()=>ui.choose()
}
