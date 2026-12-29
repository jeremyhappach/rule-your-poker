import {MOUNT,PEORIA,COYOTE,OLMOS,peoriaArea,isGolfRound,configuration,lengths,order,golfTees} from '../../lib/hillCountry/rounds.mjs'

import {linksAssetURL} from '../../lib/hillCountry/assets.mjs'

const [donovan,madison,kellogg,weaver]=peoriaArea
// Original field illustrations. See the local course notes for
// historical scorecards and the landmarks behind each small landscape.
const courses=[
  ['Mt. Hawley','Pond carry',71,'5489ae','ffda95','39693c'],
  ['Donovan','Historic 2014',71,'d68063','ffe2ae','95743b'],
  ['Madison','Level parkland',69,'58aab4','ffebaf','558538'],
  ['Peoria CC','River bluffs',72,'65749c','ffc997','2e6454'],
  ['Coyote Creek','Stone bridges',72,'427c88','f9d79e','497337'],
  ['Kellogg','Bentgrass & sand',72,'3399cb','ffeeda','578526'],
  ['WeaverRidge','Wooded ravines',72,'866297','ffbc7a','3d5442'],
  ['Olmos Basin','San Antonio, TX',72,'3d98b1','ffe1a1','617841']
]
const motifs=[
 '<path fill="#438998" d="M0 62Q68 34 126 48T240 45V90H0Z"/><path fill="#235772" d="M0 63Q26 53 102 62T236 49V90H0Z"/><path fill="#bfdca3" d="M0 63L83 59L54 62L109 64L0 67Z"/><path fill="#739636" d="M0 61Q54 91 116 74T240 61V90H0Z"/>',
 '<path fill="#f7d697" d="M44 31H94V56H44ZM63 18H86V50H63Z"/><path fill="#77362e" d="M36 36L49 22H91L103 36H88L75 24L60 36ZM57 30L74 13L92 30Z"/><path stroke="#523827" stroke-width="5" d="M54 41V49M73 34V42M85 41V51"/><path fill="#cfb56a" d="M58 54Q132 60 121 90H95Q125 65 58 54"/>',
 '<path fill="#bed86e" d="M0 56L189 47L217 52L0 68ZM0 76L240 55V63L0 90Z"/><path fill="#87b542" d="M0 68L240 49V54L0 76Z"/>',
 '<path fill="#93b1bb" d="M0 35Q57 25 91 36T240 32L240 62H0Z"/><path fill="#f9e7bc" d="M0 42L102 36L68 41L136 39L0 46Z"/><path fill="#427048" d="M0 48Q30 75 73 58T154 45L240 39V90H0Z"/><path fill="#75a54b" d="M240 44L240 90H50Q86 60 240 44Z"/>',
 '<path fill="#498c96" d="M0 49Q121 53 151 90H29Q65 66 0 49Z"/><path fill="#153b3b" d="M34 45Q79 31 127 48V72H113C109 42 61 42 51 66H33Z"/><path fill="#c59868" d="M31 43Q82 26 129 46V67H116C107 40 61 41 49 64H31Z"/><path fill="none" stroke="#fae0b0" stroke-width="3" d="M30 43Q80 26 130 46M49 63Q82 21 116 67"/>',
 '<path fill="#b1ce56" d="M0 89Q75 41 200 47L240 72L160 90Z"/><path fill="#fff0be" stroke="#a18e4a" stroke-width="2" d="M85 57C38 49 16 77 61 75S85 61 111 66Q119 60 85 57M151 79Q127 65 169 65T218 74Q214 88 195 76T151 79Z"/>',
 '<path fill="#293d40" d="M0 34L50 41L120 71L175 44L240 35V90H0Z"/><path fill="#486342" d="M0 39L83 52L133 90H0ZM137 90L197 41L240 49V90Z"/><path fill="#a4b951" d="M0 51Q99 65 77 90H0ZM240 41Q166 54 167 68T240 78Z"/>',
 '<path fill="#87984e" d="M0 60L173 46L223 55L240 90H0Z"/><path fill="#cfb780" d="M0 65Q65 49 142 62T240 58V78Q165 80 107 65T0 89Z"/><path fill="#376e71" d="M0 70Q59 50 134 64T240 62V74Q165 79 105 63Q56 56 0 84Z"/><path stroke="#a7c8b0" d="M40 66l32-2M130 68l25 3M180 72l37-4"/><path stroke="#573c2c" stroke-width="3" d="M99 62l17-12 17 14M109 58l11 5 6-10"/><path stroke="#6f4631" stroke-width="4" d="M97 63l38 3"/><path fill="#374e2a" d="M0 54Q39 61 26 69L0 81ZM240 62l-37 10 37 6Z"/>'
]
function illustration(i){
 const [,,,sky,low,hill]=courses[i],sun=[99,151,70,116,142,116,119,104][i]
 const tree=(x,y,h,tint)=>`<g transform="translate(${x} ${y}) scale(${h/50})"><path stroke="#503b28" stroke-width="3" d="M0 0L-1 -27"/><path fill="${tint}" d="M-3-13C-17-9-25-23-17-30Q-18-41-8-42C-2-52 11-51 13-39Q25-35 19-27C28-12 12-9-3-13"/><path fill="#f1d263" opacity=".45" d="M-17-30Q-16-40-9-40Q-1-55 10-43L1-43L-2-36L-9-35Z"/></g>`
 const backdrop=Array.from({length:26},(_,j)=>tree(j*10,45+4*Math.sin(j*.7),8+(j*19+i*7)%18,'#'+hill)).join('')
 const flag=[142,166,158,199,177,122,202,162][i]
 return `<svg aria-hidden="true" viewBox="0 0 240 90" preserveAspectRatio="xMidYMid slice">
 <defs><linearGradient id="sky${i}" x2="0" y2="1"><stop stop-color="#${sky}"/><stop offset=".5" stop-color="#${low}"/></linearGradient></defs>
 <path fill="url(#sky${i})" d="M0 0H240V90H0Z"/><circle cx="${sun}" cy="26" r="13" fill="#fff1b0"/>
 <path fill="#fffbec" opacity=".65" d="M-10 21Q9 16 19 18Q28 7 44 16Q53 11 74 22ZM142 11Q159 4 171 9Q181 2 191 10Z"/>
 <path fill="#${hill}" opacity=".56" d="M0 38Q48 24 112 37T240 21V88H0Z"/>${backdrop}
 <path fill="#${hill}" d="M0 42Q76 34 120 45T240 39V90H0Z"/>
 <path fill="#93af49" d="M0 54Q85 40 163 46T240 42V90H0Z"/>${motifs[i]}
 <ellipse cx="${flag}" cy="48" rx="27" ry="4.2" fill="#d0da6f"/><path stroke="#fffbe6" stroke-width="1.6" d="M${flag} 48v-27"/><path fill="#e64625" d="M${flag} 20l16 5-16 5Z"/>
 ${i===6?Array.from({length:10},(_,j)=>tree(63+10*j,68+19*Math.sin(j*.31),24+j%3*6,'#193334')).join(''):''}
 ${tree([22,11,24,23,218,9,9,32][i],73,[58,60,76,65,69,44,75,62][i],['#224d33','#984524','#255633','#254439','#1d4735','#386024','#21372a','#334e27'][i])}
 ${tree([223,224,204,53,19,224,235,224][i],61,[44,37,28,54,41,54,30,49][i],'#274837')}
 <path fill="#142f2d" opacity=".7" d="M0 70L12 77L9 69L25 82Q37 74 72 88L240 82V90H0Z"/></svg>`
}
const css=`
.links-courses{box-sizing:border-box;display:grid;gap:6px;width:100%;min-width:0;grid-column:1/-1;line-height:1.15;text-align:left;color:#fff7dc;font-family:system-ui,sans-serif}
.links-courses *{box-sizing:border-box}
.links-courses .links-heading{font:700 10px/1.4 system-ui;letter-spacing:.17em;text-transform:uppercase;color:#edcd86;margin:3px 0}
.links-courses .links-card{display:grid!important;grid-template-columns:minmax(62px,32%) 1fr auto;gap:9px;width:100%;align-items:center;min-height:0!important;height:54px!important;border:1px solid #57737069;border-radius:9px;overflow:hidden;background:#103039;padding:0 9px 0 0!important;text-align:left;box-shadow:none;opacity:1!important;color:#e1ede7;cursor:default}
.links-courses .links-card:enabled{background:#12443c;border-color:#e2c276;color:#fff5d4;cursor:pointer}
.links-courses .links-card svg{width:100%;height:100%;display:block;min-width:0}
.links-courses .links-card b{display:block;white-space:nowrap;font:600 clamp(14px,4cqi,17px)/1.15 Georgia,serif;letter-spacing:-.025em;text-transform:none}
.links-courses .links-card small,.links-courses .links-summary{font:500 10px/1.5 system-ui;color:#c4d5ce;display:block;text-align:left;letter-spacing:0;text-transform:none;margin:2px 0 0}
.links-courses .links-card em{font:700 9px/1.1 system-ui;letter-spacing:.07em;text-transform:uppercase;color:#b5c9c8;text-align:right;max-width:53px}
.links-courses .links-card:enabled em{color:#ffdc86;font-size:12px}
.links-courses .links-options{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px}
.links-courses .links-options button{display:block;width:100%;border-radius:7px;background:#163844;color:#f5f2df;border:1px solid #446268;padding:0;min-height:42px;font:600 14px system-ui;box-shadow:none;cursor:pointer}
.links-courses .links-options button[aria-pressed=true]{background:#f5d084;color:#142d32;border-color:#ffe6a7}
.links-courses .links-credit{font:500 11px/1.55 system-ui;color:#c4d5ce;text-align:center;padding-block:5px}
.links-courses .links-credit a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.links-courses .links-summary{font-size:13px;line-height:1.4;text-align:center}
`
export function coursePicker(container,initial,onChange){
 container.classList.add('links-courses')
 const make=(tag,cls,value,parent=container)=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=value
  if(tag==='button')el.type='button'
  parent.append(el);return el
 }
 let config=isGolfRound(initial?.course)?initial:null
 function paint(){
  container.replaceChildren()
  make('style','',css)
  make('div','links-heading',config?'Round settings':'Choose a course')
  for(const [i,[title,desc,par]] of courses.entries()){
   const hash=[MOUNT,donovan.hash,madison.hash,PEORIA,COYOTE,kellogg.hash,weaver.hash,OLMOS][i]
   if(config&&config.course!==hash)continue
   const btn=make('button','links-card','')
   btn.innerHTML=illustration(i)
   const copy=make('span','','',btn)
   make('b','',title,copy)
   make('small','',hash===OLMOS?'San Antonio · Par 72 · Blue':hash===donovan.hash?desc+' · Par '+par:'18 holes · Par '+par,copy)
   make('em','',config?'Change':'Play ›',btn)
   btn.onclick=()=>{config=config?null:configuration(golfTees(hash).length===1?0:1,9,'front',hash);paint();onChange(config)}
  }
  if(!config){
   const credit=make('small','links-credit','')
   const link=(title,url)=>{
    const a=make('a','',title,credit)
    a.href=url;a.target='_blank';a.rel='noopener noreferrer'
    return a
   }
   link('© OpenStreetMap contributors','https://www.openstreetmap.org/copyright')
   credit.append(' · ')
   link('ODbL 1.0','https://opendatacommons.org/licenses/odbl/1-0/')
   credit.append(' · ')
   link('Coyote Creek map data',import.meta.env?.DEV?'/src/lib/hillCountry/coyote-geometry.json':'/api/arcade?linksAsset=coyote-geometry-'+COYOTE).download='coyote-geometry.json'
   credit.append(' · ')
   link('Peoria map data',import.meta.env?.DEV?'/src/lib/hillCountry/peoria-geometry.json':'/api/arcade?linksAsset=peoria-geometry-'+PEORIA).download='peoria-geometry.json'
   credit.append(' · ')
   link('Map data','/ptown-links/mount-hawley-geometry.json').download='mount-hawley-geometry.json'
   for(const {id,title} of [madison,kellogg,weaver]){
    credit.append(' · ')
    link(title+' map data',linksAssetURL(id)).download=id+'-v1.json'
   }
   return
  }
  const options=(label,field,values,labels=values)=>{
   make('div','links-heading',label)
   const group=make('div','links-options','')
   group.setAttribute('role','group');group.setAttribute('aria-label',label)
   values.forEach((v,i)=>{
    const btn=make('button','',labels[i],group)
    btn.setAttribute('aria-pressed',String(config[field]===v))
    btn.onclick=()=>{
     config={...config,[field]:v}
     for(const el of group.children)el.setAttribute('aria-pressed',String(el===btn))
     summary();onChange(config)
    }
   })
  }
  options('Holes','rounds',lengths)
  options('Start on','side',['front','back'],['Front','Back'])
  const tees=golfTees(config.course)
  options('Tees','tee',tees.map((_,i)=>i),tees)
  const line=make('div','links-summary','')
  function summary(){
    const ns=order(config)
    line.textContent=(config.rounds===18&&config.side==='back'?'Holes 10–18, then 1–9':'Holes '+ns[0]+'–'+ns.at(-1))+' · '+tees[config.tee]+' tees'
  }
  summary()
 }
 paint()
}
