import {ledgestone,timber,main} from '../../lib/frolf/rounds.mjs'
import {lengths} from '../../lib/hillCountry/rounds.mjs'
const signed=n=>n>0?'+'+n:n===0?'E':String(n)
const sum=(holes,key)=>holes.reduce((s,h)=>s+h[key],0)
const node=(parent,tag,text,cls)=>{
  const item=document.createElement(tag)
  if(text!==undefined)item.textContent=text
  if(cls)item.className=cls
  parent.append(item)
  return item
}
export function paper(parent,{scores=[],config,totals,index,score,done}){
  const box=node(parent,'section',undefined,'paper')
  const title=config.course===main.key?'Bradley Park · Main':'Bradley Park · Ledgestone ’25'
  node(box,'h3',title)
  const all=config.holes
  node(box,'p',all.length+' holes · '+sum(all,'feet').toLocaleString('en-US')+' ft · Par '+sum(all,'par'))
  for(let start=0;start<all.length;start+=9){
    const holes=all.slice(start,start+9)
    const grid=node(box,'table')
    const rows=[['Hole','number'],['Feet','feet'],['Par','par'],['You','score']]
    for(const [label,key] of rows){
      if(key==='score'&&!totals)continue
      const row=grid.insertRow()
      node(row,'th',label).scope='row'
      for(const [i,hole] of holes.entries()){
        const k=start+i,cell=row.insertCell()
        if(k===index)cell.className='today'
        if(key!=='score')cell.textContent=hole[key]
        else if(k<scores.length)node(cell,'b',scores[k],scores[k]<hole.par?'bird':'')
        else if(k===index&&!done&&score)node(cell,'b',score,'partial')
      }
    }
  }
  if(totals){
    const count=totals.strokes+(!done?score:0)
    node(box,'strong',count+' strokes · '+signed(totals.relative)+' through '+scores.length)
  }
  return box
}
function illustration(parent){
  const art=node(parent,'div',undefined,'park-illustration')
  art.setAttribute('aria-hidden','true')
  art.innerHTML=`<svg viewBox="0 0 360 104" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#7dc3cd"/><stop offset="1" stop-color="#ffe5a6"/></linearGradient>
      <g id="oak"><path d="M-3 0L-2 -26L-12 -41L0 -31L10 -46L2 -23L4 0Z" fill="#493c26"/>
        <path d="M-1 -29Q-15 -22 -20 -36Q-28 -45 -16 -49Q-13 -61 -2 -58Q9 -65 14 -53Q28 -51 19 -41Q17 -28 -1 -29" fill="currentColor"/></g>
    </defs>
    <path fill="url(#sky)" d="M0 0h360v104H0z"/><circle fill="#fff3b5" cx="220" cy="29" r="18"/>
    <path fill="#5b9471" d="M0 49Q60 7 138 45T355 22L365 108H0Z"/>
    <path fill="#a2bd5a" d="M0 77Q85 48 205 54T360 33V110H0Z"/>
    <path fill="#6b9d54" d="M0 41Q59 54 129 69T360 62V108H0Z"/>
    <path fill="#79c2c5" d="M160 57Q246 64 180 76T271 106H158Q114 85 174 73T160 57"/>
    <g color="#306754"><use href="#oak" transform="translate(65 62) scale(.9)"/><use href="#oak" transform="translate(321 63) scale(.86)"/></g>
    <g color="#204e3e"><use href="#oak" transform="translate(17 82) scale(1.58)"/><use href="#oak" transform="translate(289 73) scale(1.27)"/></g>
    <path d="M0 73Q70 78 165 106H0ZM232 108Q286 88 360 67V110Z" fill="#244e39"/>
    <g transform="translate(108 21)" stroke="#284432" stroke-width="2.5"><path d="M0 0V66"/><path d="M-17 6L-7 33H7L17 6M-9 6L-4 33H4L9 6" stroke-width="1.6"/><path d="M-20 30H20L16 41H-16Z" fill="#ffab25"/><path d="M-20 0H20V8H-20Z" fill="#ffcf4c"/></g>
  </svg>`
}
export function courses(parent,card,start){
  const park=node(parent,'article',undefined,'park-card')
  illustration(park)
  node(park,'h3','Bradley Park')
  node(park,'p','Peoria, IL · Ledgestone 2025 · Par 55 · 5,402 ft')
  const row=node(park,'div',undefined,'round-options')
  function select(name,list){
    const label=node(row,'label',name)
    const input=node(label,'select')
    for(const [v,title] of list)input.add(new Option(title,v))
    return input
  }
  const rounds=select('Round',[...lengths.map(n=>[n,n+' holes']),[1,'Single hole']])
  rounds.value='18'
  const side=select('Start',[[0,'Front · 1'],[1,'Back · 10']])
  const number=select('Practice',ledgestone.holes.map(h=>[h.number,'Hole '+h.number]))
  rounds.onchange=()=>{
    side.parentNode.hidden=rounds.value==='1'
    number.parentNode.hidden=rounds.value!=='1'
  }
  rounds.onchange()
  node(park,'button','Play Bradley Park','primary').onclick=()=>start({
    course:ledgestone.key,rounds:+rounds.value,side:rounds.value!=='1'&&side.value==='1'?'back':'front',
    number:rounds.value==='1'?+number.value:undefined,wind:0})
  const practice=node(parent,'button','Timber Hollow')
  node(practice,'span','Practice · 285 ft')
  practice.onclick=()=>start({course:timber.key,rounds:1,wind:0})
  if(card.shots.length||card.index)node(parent,'p','Starting a course replaces your current practice card.')
  const reference=node(parent,'details')
  node(reference,'summary','Main layout · Scorecard only')
  paper(reference,{config:main})
  node(reference,'p','Main uses different baskets. Positions are pending verification.')
  node(parent,'small','Terrain from USGS 3DEP. Roads and paths © OpenStreetMap contributors, ODbL. Positions are map estimates.')
}
