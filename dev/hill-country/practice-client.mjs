import {mountGolf} from './client.mjs'
import {guestSound} from './preview-audio.mjs'
document.body.id='hillview'
const panel=document.getElementById('panel')
const params=new URLSearchParams(location.hash.slice(1))
let key=sessionStorage.getItem('golfLab')
async function send(body,path='/practice'){
  const res=await fetch(path,{method:'POST',headers:{Authorization:key||'','Content-Type':'application/json'},body:JSON.stringify(body)})
  const data=await res.json()
  if(!res.ok)throw Object.assign(Error('Reopen the private preview.'),{status:res.status})
  return data
}
if(params.has('gate')&&!key){
  key=(await send({op:'enter',gate:params.get('gate')},'/enter')).secret
  sessionStorage.setItem('golfLab',key)
}
history.replaceState(null,'','/smoke')
document.getElementById('hvPlan').hidden=true
const back=document.getElementById('hvBack')
back.style.visibility='hidden'
panel.hidden=false
panel.innerHTML='<div class="photo"><img alt="" src="/tee.png"><div class="eyebrow">HILL COUNTRY · PRACTICE</div><div class="headline">Choose a shot</div></div><h2>Player camera</h2><div class="choices"></div><h2>Terrain</h2><div class="choices"></div><h2>Putting distance</h2><div class="choices"></div><p>Each shot starts a fresh practice card. Tap ‹ to change shots. The 100 and 200 ft putts use an extended practice green.</p>'
const spot=params.get('shot')
if(key&&!localStorage.golfSecret)localStorage.golfSecret=key
if(key){
  const go=document.createElement('button')
  go.textContent='Arcade  ·  Live  ·  Async  →'
  go.className='gold'
  go.onclick=()=>location.assign('/')
  panel.append(go)
}
const labels={sloped:'Sloped fairway',flat:'Flat fairway',tiered:'Two-tier green',downhill:'Downhill putt',good:'Good sand',settled:'Settled sand'}
const choices=[['tee','fairway','rough','sand','pitch','good','settled'],['flat','sloped','tiered','downhill'],['1','3','10','30','100','200']]
function launch(shot){
  document.getElementById('hvPlan').hidden=false
  back.style.visibility='visible'
  back.setAttribute('aria-label','Choose a shot')
  back.addEventListener('click',e=>{e.stopImmediatePropagation();location.reload()},{capture:true})
  let state
  const request=async cmd=>{
    if(cmd.op==='lobby'){
      if(state){location.reload();throw Error('Return to practice')}
      state=await send({op:'practice',spot:shot})
      return {games:[state],now:state.now}
    }
    return send(cmd)
  }
  mountGolf(document,{request,sound:guestSound,storage:sessionStorage,images:{tee:'/tee.png',green:'/green.png',wide:'/wide.png'}})
}
if(!key)panel.textContent='Use your private practice link.'
else if(choices.flat().includes(spot))launch(spot)
else choices.forEach((list,i)=>{
  const row=panel.querySelectorAll('.choices')[i]
  row.style.cssText='display:grid;gap:10px;grid-template-columns:repeat(3,1fr)'
  for(const value of list){
    const btn=document.createElement('button')
    btn.className='small-act'
    btn.textContent=labels[value]??(i===2?value+' ft':value[0].toUpperCase()+value.slice(1))
    btn.onclick=()=>launch(value)
    row.append(btn)
  }
})
