import {classic,lower,lower910,ledgestone,timber,main} from '../../lib/frolf/rounds.mjs'
import {discConfig} from '../../lib/frolf/identity.mjs'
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
// Fixed, upright strokes keep the score legible even where the browser
// substitutes a script font. Longer scores use the full numeric text.
const numbers=[
  'M7 2C0 2 0 20 7 20S14 2 7 2Z','M3 6L8 2V20M4 20H12',
  'M2 6C3 0 12 1 12 7C12 11 5 15 2 20H12','M2 4C10 -1 16 6 7 10C16 11 12 25 2 18',
  'M9 2L1 14H13M10 3V20','M12 2H3L2 10C14 5 15 24 2 19',
  'M11 2C1 3 -2 21 7 20C14 20 14 8 6 10L2 12','M2 3H12Q6 12 5 20',
  'M7 10C0 7 2 2 7 2S14 7 7 10C-1 14 1 20 7 20S15 14 7 10Z','M12 9C10 15 0 13 2 6C4 -1 13 1 12 9Q11 17 4 20'
]
export const pencilPath=value=>numbers[value]
function mark(cell,value,kind,write){
  const score=node(cell,'b',value,kind)
  if(!pencilPath(value))return
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const path=document.createElementNS(svg.namespaceURI,'path')
  svg.setAttribute('aria-hidden','true')
  svg.setAttribute('viewBox','0 0 14 22')
  path.setAttribute('pathLength','1')
  path.setAttribute('d',pencilPath(value))
  svg.append(path)
  score.append(svg)
  if(write)score.classList.add('pencil')
}
export function paper(parent,{scores=[],config,totals,index,score,done}){
  const box=node(parent,'section',undefined,'paper')
  const isLower=config.course===lower.key||config.course===lower910.key
  const title=isLower?lower.title:config.course===classic.key?classic.title:config.course===main.key?'Bradley Park · Main':'Bradley Park Lower · Ledgestone ’25'
  node(box,'h3',title)
  const all=config.holes
  const length=isLower?Math.round(sum(all,'feet')):all.reduce((s,h)=>s+Math.round(h.feet),0)
  node(box,'p',all.length+' holes · '+length.toLocaleString('en-US')+' ft · Par '+sum(all,'par'))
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
        if(key!=='score')cell.textContent=Math.round(hole[key])
        else if(k<scores.length)mark(cell,scores[k],scores[k]<hole.par?'bird':'',k===scores.length-1)
        else if(k===index&&!done&&score)mark(cell,score,'partial',true)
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
function sunset(parent){
  const art=node(parent,'div',undefined,'park-illustration')
  art.setAttribute('aria-hidden','true')
  art.innerHTML=`<svg viewBox="0 0 180 104" preserveAspectRatio="xMidYMid slice">
    <path fill="#ed9467" d="M0 0h180v104H0z"/><circle fill="#fff0b8" cx="112" cy="40" r="26"/>
    <path fill="#b96961" d="M0 41Q63 28 92 48T180 33V104H0Z"/>
    <path fill="#623f55" d="M0 56Q32 44 78 60T180 42V104H0Z"/>
    <path fill="#d59652" d="M0 62Q92 84 180 56V104H0Z"/>
    <path fill="#32394c" d="M0 84L38 74Q126 76 180 61V104H0ZM34 0L6 71H62ZM60 20L40 76H82ZM159 2L134 71H180Z"/>
    <path d="M78 43Q108 13 146 21" fill="none" stroke="#fff2be" stroke-width="2" stroke-dasharray="5 4"/>
    <ellipse cx="138" cy="21" rx="13" ry="3" fill="#ffec96"/>
  </svg>`
}

const catalog=[
  {name:'Bradley Park Lower',detail:'18 holes · Par 54',description:'Peoria, IL · Circa 1998 · 6,390 ft',art:illustration,config:discConfig,layout:lower910},
  {name:'McNaughten',detail:'Coming Soon',art:sunset}
]
// Render the same compact chooser in Arcade's shadow root and both match editors.
export function coursePicker(parent,initial,onChange,arcade=false){
  const box=node(parent,'div',undefined,'frolf-select')
  node(box,'style',`
    .frolf-select{display:grid;gap:8px;width:100%;min-width:0;color:#fff9e8;text-align:left}
    .frolf-select .fo-list{display:grid;gap:7px}
    .frolf-select .fo-list .fo-title{font:800 18px/1.5 system-ui}
    .frolf-select .fo-list button.fo-course[type=button]{display:grid;grid-template-columns:28% minmax(0,1fr) auto;align-items:center;gap:9px;overflow:hidden;padding:0 10px 0 0;margin:0;border-radius:12px;border:1px solid #487568;background:#153f36;color:#fff9e8;text-align:left;min-height:60px;width:100%;line-height:1.2}
    .frolf-select .fo-course:disabled{cursor:default;opacity:.8}
    .frolf-select .park-illustration{align-self:stretch;position:relative}
    .frolf-select .park-illustration svg{position:absolute;inset:0;width:100%;height:100%;stroke:none}
    .frolf-select .fo-course b{font-size:14px;display:block}
    .frolf-select .fo-course small{display:block;margin:3px 0 0;font:600 12px/1.2 system-ui;color:#cce6da}
    .frolf-select .fo-course strong{font-size:12px;color:#d5f760}
    .frolf-select .fo-heading{font:700 13px/1.4 system-ui;color:#deefdc}
    .frolf-select .fo-row{display:flex;gap:5px}
    .frolf-select .fo-row button.fo-option{margin:0;display:flex;flex:1;justify-content:center;align-items:center;padding:0 4px;min-height:41px;color:#fff9e8;background:#183d36;border-radius:9px;font:700 14px system-ui;border:1px solid #477264}
    .frolf-select .fo-row button.fo-option[aria-pressed=true]{background:#d5f760;color:#17332d}
  `)
  const list=node(box,'div',undefined,'fo-list')
  let choice=initial?catalog.find(c=>c.config?.().course===initial.course):null
  let config=initial
  let difficulty=initial?.difficulty??'medium'
  function paint(){
    list.replaceChildren()
    if(!choice)node(list,'div','Choose a course','fo-title')
    for(const entry of catalog){
      if(choice&&entry!==choice)continue
      const btn=node(list,'button',undefined,'fo-course')
      btn.type='button'
      entry.art(btn)
      const copy=node(btn,'div')
      node(copy,'b',entry.name)
      node(copy,'small',entry.detail)
      btn.disabled=!entry.config
      if(btn.disabled)continue
      node(btn,'strong',choice?'Change':'Play ›')
      btn.onclick=()=>{
        choice=choice?null:entry
        config=choice?entry.config(arcade?18:9,'front',difficulty):null
        paint()
        onChange(config)
      }
    }
    if(choice)node(list,'div',choice.description,'fo-heading')
    function options(title,key,values){
      node(list,'div',title,'fo-heading')
      const row=node(list,'div',undefined,'fo-row')
      row.setAttribute('role','group')
      row.setAttribute('aria-label',title)
      for(const [value,label] of values){
        const btn=node(row,'button',label,'fo-option')
        btn.type='button'
        btn.setAttribute('aria-pressed',String((key==='difficulty'?difficulty:config[key])===value))
        btn.onclick=()=>{
          if(key==='difficulty')difficulty=value
          if(config)config={...config,[key]:value}
          paint()
          onChange(config,difficulty)
        }
      }
    }
    if(arcade||choice)options('Difficulty','difficulty',[['easy','Easy'],['medium','Medium'],['hard','Hard']])
    if(!choice)return
    options('Holes','rounds',[...(arcade?[[1,'1']]:[]),...lengths.map(n=>[n,n])])
    if(config.rounds===1){
      const select=node(list,'select')
      select.setAttribute('aria-label','Practice hole')
      for(const h of choice.layout.holes)select.add(new Option('Hole '+h.number,h.number))
      select.value=config.number??1
      select.onchange=()=>{config={...config,number:+select.value};onChange(config)}
    }else options('Start on','side',[['front','Front'],['back','Back']])
  }
  paint()
}
export function courses(parent,card,start){
  const picker=node(parent,'div')
  const play=node(parent,'button','Play','primary')
  play.hidden=true
  let difficulty='medium'
  coursePicker(picker,null,(config,level)=>{
    difficulty=level??config?.difficulty??difficulty
    play.hidden=!config
    if(!config)return
    const entry=catalog.find(c=>c.config?.().course===config.course)
    play.textContent='Play '+entry.name
    play.onclick=()=>start({course:entry.layout.key,difficulty,rounds:config.rounds,
      side:config.rounds===1?'front':config.side,number:config.rounds===1?(config.number??1):undefined,wind:0})
  },true)
  const practice=node(parent,'button','Timber Hollow')
  node(practice,'span','Practice · 285 ft')
  practice.onclick=()=>start({course:timber.key,difficulty,rounds:1,wind:0})
  if(card.shots.length||card.index)node(parent,'p','Starting a course replaces your current practice card.')
  const reference=node(parent,'details')
  node(reference,'summary','Main layout · Scorecard only')
  paper(reference,{config:main})
  node(reference,'p','Main uses different baskets. Positions are pending verification.')
  node(parent,'small','1998 reconstruction from player memory and 2022 USGS 3DEP. Estimated tees, baskets, trees and par. Roads, paths and streams © OpenStreetMap contributors, ODbL 1.0.')
}
