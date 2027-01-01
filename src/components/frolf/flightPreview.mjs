import {catalog,profile,role,rollerFlight,TILT_FLIGHT} from '../../lib/frolf/discs.mjs'
import {simulate} from '../../lib/frolf/flight.mjs'
import {discStamp} from './discStamp.mjs'

// Use exactly the same release, contact, skip and ground solver as the game.
// A level test field keeps different molds comparable on one fixed scale.
const range={...profile('medium',TILT_FLIGHT),pin:[0,300],trees:[],height:()=>0,slope:()=>[0,0],
  bounds:[[-400,-400],[400,-400],[400,400],[-400,400]],rough:()=>false}
const paths=new Map()
function levelShot(disc,power,version,style='backhand'){
  const field={...range,discFlight:version}
  return simulate([0,0],[0,0],{disc,style,angle:0,aim:0,power},[],field,rollerFlight(field)?()=>.5:undefined)
}
// Cache only whole-percent readings for the moving meter. A locked
// fractional power is resolved exactly, never rounded before simulation.
const readings=new Map()
export function referenceFeet(disc,power,field=range,style='backhand'){
  if(power===1)return fullFlight(disc,field,style).total
  const key=field.discFlight+':'+disc+':'+style
  if(!(power>0))return 0
  const percent=Math.round(power*100)
  const distance=()=>Math.round(3*levelShot(disc,power,field.discFlight,style).travel)
  if(percent/100!==power)return distance()
  if(!readings.has(key))readings.set(key,[])
  return readings.get(key)[percent]??=distance()
}
export function fullFlight(disc,field=range,style='backhand'){
  const key=field.discFlight+':'+disc+':'+style
  if(!paths.has(key)){
    const shot=levelShot(disc,1,field.discFlight,style)
    const land=shot.trace.findIndex(frame=>frame[0]===shot.events[0].ms)
    const carry=Math.round(3*Math.hypot(...shot.events[0].p))
    paths.set(key,{...shot,land,carry,total:Math.round(3*shot.travel)})
  }
  return paths.get(key)
}
function node(parent,tag,text,cls){
  const el=document.createElement(tag)
  if(tag==='button')el.type='button'
  if(cls)el.className=cls
  if(text)el.textContent=text
  parent.append(el)
  return el
}
function svg(parent,tag,attrs){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
  parent.append(el)
  return el
}
function chart(parent,list,field,side=false,mini=false){
  const plot=svg(parent,'svg',{viewBox:side?'0 0 390 156':mini?'0 0 190 385':'0 0 246 385',
    role:'img','aria-label':(side?'Side':'Overhead')+' flight from release to rest'})
  const x0=mini?95:127
  const project=([,x,y,z])=>side?[13+y*3,141-(z-.018)*15]:[x0+x*6,370-y*3]
  const line=(x1,y1,x2,y2)=>svg(plot,'line',{x1,y1,x2,y2,stroke:'#679889','stroke-dasharray':'4 7','stroke-width':mini?3:1.7})
  if(side)line(13,141,373,141)
  else line(x0,10,x0,370)
  if(!mini)for(const n of [100,200,300]){
    if(side)line(13+n,10,13+n,141)
    else line(30,370-n,236,370-n)
    svg(plot,'text',{x:side?n+13:2,y:side?19:366-n,fill:'#b3d2c6',stroke:'none','font-size':18}).textContent=n
  }
  const tracks=[]
  for(const d of list){
    const shot=fullFlight(d.id,field),{trace,land}=shot
    const path=(part,ground)=>svg(plot,'polyline',{points:part.map(p=>project(p).join(',')).join(' '),
      fill:'none',stroke:d.color,'stroke-width':mini?9:5,'stroke-dasharray':ground?'2 7':'none'})
    const point=(p,r,fill)=>{
      const [cx,cy]=project(p)
      return svg(plot,'circle',{cx,cy,r,fill,stroke:d.color,'stroke-width':mini?5:3})
    }
    path(trace.slice(0,land+1),false)
    path(trace.slice(land),true)
    point(trace[0],mini?8:5,'#10382f')
    point(trace[land],mini?8:6,'#10382f')
    point(trace.at(-1),mini?8:5,d.color)
    if(!mini)tracks.push({trace,marker:point(trace[0],8,'#fff')})
  }
  return ms=>{
    for(const {trace,marker} of tracks){
      const frame=trace.find(p=>p[0]-trace[0][0]>=ms)??trace.at(-1)
      const [x,y]=project(frame)
      marker.setAttribute('cx',x)
      marker.setAttribute('cy',y)
    }
  }
}

export function thumbnail(d,field){
  const icon=document.createElement('div')
  icon.className='disc-path'
  chart(icon,[d],field,false,true)
  return icon
}

// Inspecting or comparing a disc never edits the player's bag.
export function builder(sheet,ids,status,field,confirm,edit){
  const {difficulty}=field,discs=catalog(field)
  sheet.replaceChildren()
  const draft=[...ids]
  let focus=discs.find(d=>d.id===ids[0]),side=false,compare='',animation,replace=false
  const layout=node(sheet,'div',null,'bag-layout')
  const detail=node(layout,'div',null,'bag-detail')
  const list=node(layout,'div',null,'bag-list')
  const columns={}
  for(const name of ['Driver','Approach','Putter']){
    const column=node(list,'div',null,'bag-column')
    node(column,'strong',name)
    columns[name]=column
  }
  const tiles=discs.map(d=>{
    const tile=node(columns[role(d)],'button',null,'bag-inspect')
    tile.append(discStamp(d))
    node(tile,'b',d.name.replace('Lightning #1 ','#1 '))
    node(tile,'small',fullFlight(d.id,field).total+' ft · '+d.demand)
    if(role(d)==='Putter')node(tile,'small',({anchor:'Straight',putter:'Soft left finish',glide:'Turns right'})[d.id])
    const check=node(tile,'span','✓')
    check.setAttribute('aria-hidden','true')
    tile.onclick=()=>{
      if(compare===d.id)compare=focus.id
      focus=d
      replace=false
      draw()
    }
    return {tile,d,check}
  })
  const bottom=node(sheet,'div',null,'bag-bottom')
  const summary=node(bottom,'div')
  const accept=node(bottom,'button','Use bag','primary')
  accept.onclick=()=>confirm(draft)
  function draw(){
    cancelAnimationFrame(animation)
    detail.replaceChildren()
    detail.dataset.side=String(side)
    const head=node(detail,'div',null,'bag-head')
    head.append(discStamp(focus))
    const info=node(head,'div',null,'bag-info')
    node(info,'small',role(focus)+' · '+focus.demand)
    node(info,'b',focus.name)
    node(info,'div',focus.description)
    const {carry,total}=fullFlight(focus.id,field)
    node(info,'small',carry+' ft carry · '+total+' ft total')
    if(replace){
      const slots=node(info,'div',null,'bag-slots')
      for(let i=0;i<2;i++){
        const label=discs.find(m=>m.id===draft[i]).name
        node(slots,'button','Replace '+label).onclick=()=>{
          draft[i]=focus.id
          replace=false
          draw()
        }
      }
    }else{
      const has=draft.includes(focus.id)
      const choose=node(info,'button',has?'✓ In bag':'+ Add to bag','bag-add')
      choose.setAttribute('aria-label',(has?'In bag · ':'Add ')+focus.name)
      choose.disabled=has
      choose.onclick=()=>{
        edit()
        if(focus.driver)replace=true
        else draft[role(focus)==='Putter'?3:2]=focus.id
        draw()
      }
    }
    const graph=node(head,'div',null,'bag-graph')
    const second=discs.find(d=>d.id===compare&&d!==focus)
    const move=chart(graph,second?[second,focus]:[focus],field,side)
    const rail=node(detail,'div',null,'bag-rail')
    const menu=node(rail,'select')
    menu.setAttribute('aria-label','Compare flight with')
    menu.add(new Option('Compare with…',''))
    for(const d of discs)if(d!==focus)menu.add(new Option(d.name,d.id))
    menu.value=second?.id??''
    if(second)menu.style.color=second.color
    menu.onchange=()=>{compare=menu.value;draw()}
    node(rail,'button',side?'Overhead':'Side view').onclick=()=>{side=!side;draw()}
    node(rail,'button','Replay').onclick=()=>{
      cancelAnimationFrame(animation)
      const start=performance.now()
      function frame(t){
        if(!graph.isConnected||!sheet.closest('dialog')?.open)return
        const ms=(t-start)*2
        move(ms)
        if(ms<10000)animation=requestAnimationFrame(frame)
      }
      animation=requestAnimationFrame(frame)
    }
    node(detail,'small','Level · Calm · Backhand · 100% · '+(side?'Height ×5':'Sideways ×2')+' · ○ Landing')
    for(const {tile,d,check} of tiles){
      check.hidden=!draft.includes(d.id)
      tile.setAttribute('aria-pressed',String(d===focus))
      tile.setAttribute('aria-label','Preview '+d.name+' · '+d.demand+(check.hidden?'':' · In bag'))
    }
    summary.replaceChildren()
    node(summary,'b',draft.map(id=>discs.find(d=>d.id===id).name).join(' · '))
    node(summary,'small',difficulty[0].toUpperCase()+difficulty.slice(1)+(status?' · '+status:''))
    accept.disabled=replace
  }
  draw()
}
