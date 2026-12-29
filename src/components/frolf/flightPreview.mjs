import {discs,profile} from '../../lib/frolf/discs.mjs'
import {simulate} from '../../lib/frolf/flight.mjs'

// Use exactly the same release, contact, skip and ground solver as the game.
// A level test field keeps different molds comparable on one fixed scale.
const range={...profile('medium'),pin:[0,300],trees:[],height:()=>0,slope:()=>[0,0],
  bounds:[[-400,-400],[400,-400],[400,400],[-400,400]],rough:()=>false}
const paths=new Map()
export function fullFlight(disc){
  if(!paths.has(disc)){
    const shot=simulate([0,0],[0,0],{disc,style:'backhand',angle:0,aim:0,power:1},[],range)
    const land=shot.trace.findIndex(frame=>frame[0]===shot.events[0].ms)
    const carry=Math.round(3*Math.hypot(...shot.events[0].p))
    paths.set(disc,{...shot,land,carry,total:Math.round(3*shot.travel)})
  }
  return paths.get(disc)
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
function chart(parent,list,side=false,mini=false){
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
    const shot=fullFlight(d.id),{trace,land}=shot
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

export function thumbnail(d){
  const icon=document.createElement('div')
  icon.className='disc-path'
  chart(icon,[d],false,true)
  return icon
}

// Show a complete path on every row before selection. Inspecting or
// comparing a disc never edits the player's bag.
export function builder(sheet,ids,status,difficulty,confirm,edit){
  sheet.replaceChildren()
  const draft=[...ids]
  let focus=discs.find(d=>d.id===ids[0]),side=false,compare='',animation,replace
  const layout=node(sheet,'div',null,'bag-layout')
  const detail=node(layout,'div',null,'bag-detail')
  const list=node(layout,'div',null,'bag-list')
  const bottom=node(sheet,'div',null,'bag-bottom')
  const summary=node(bottom,'div')
  const accept=node(bottom,'button','Use bag','primary')
  accept.onclick=()=>confirm(draft)
  function draw(){
    cancelAnimationFrame(animation)
    detail.replaceChildren()
    detail.dataset.side=String(side)
    const header=node(detail,'div',null,'bag-head')
    node(header,'b',focus.name).style.color=focus.color
    node(header,'small',focus.demand)
    const graph=node(detail,'div',null,'bag-graph')
    const second=discs.find(d=>d.id===compare&&d!==focus)
    const move=chart(graph,second?[second,focus]:[focus],side)
    const rail=node(detail,'div',null,'bag-rail')
    const {carry,total}=fullFlight(focus.id)
    node(rail,'strong',carry+' ft carry · '+total+' ft total')
    node(rail,'div',focus.description)
    const menu=node(rail,'select')
    menu.setAttribute('aria-label','Compare flight with')
    menu.add(new Option('Compare with…',''))
    for(const d of discs)if(d!==focus)menu.add(new Option(d.name,d.id))
    menu.value=second?.id??''
    if(second)menu.style.color=second.color
    menu.onchange=()=>{compare=menu.value;draw()}
    const controls=node(rail,'div',null,'bag-tabs')
    node(controls,'button',side?'Overhead':'Side view').onclick=()=>{side=!side;draw()}
    node(controls,'button','Replay').onclick=()=>{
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
    node(rail,'small','Flat backhand · Calm · Full power')
    node(rail,'small',side?'Height ×5 · ○ Landing':'Sideways ×2 · ○ Landing')
  }
  function paint(){
    const offset=list.scrollTop
    list.replaceChildren()
    for(const d of discs){
      if(d.id==='cheetah')node(list,'h3','Drivers · Choose two')
      if(d.id==='roc')node(list,'h3','Approaches · Choose one')
      if(d.id==='putter')node(list,'h3','Putter · Included')
      const row=node(list,'div',null,'bag-row')
      row.dataset.focus=String(d===focus)
      const inspect=node(row,'button',null,'bag-inspect')
      inspect.setAttribute('aria-label','Preview '+d.name+' · '+d.demand)
      inspect.append(thumbnail(d))
      const text=node(inspect,'div')
      node(text,'b',d.name).style.color=d.color
      node(text,'small',d.demand,'demand')
      node(text,'div',d.description)
      inspect.onclick=()=>{
        if(compare===d.id)compare=focus.id
        focus=d;replace=null;draw();paint()
      }
      const has=draft.includes(d.id)
      const choose=node(row,'button',has?'✓':'+','bag-add')
      choose.setAttribute('aria-pressed',String(has))
      choose.setAttribute('aria-label',(has?'In bag · ':'Add ')+d.name)
      choose.disabled=has
      choose.onclick=()=>{
        edit()
        focus=d
        if(d.driver)replace=d
        else{draft[2]=d.id;replace=null}
        draw();paint()
      }
      if(replace===d){
        const buttons=node(list,'div',null,'bag-tabs')
        for(let i=0;i<2;i++){
          const label=discs.find(m=>m.id===draft[i]).name
          node(buttons,'button','Replace '+label).onclick=()=>{draft[i]=d.id;replace=null;paint()}
        }
        buttons.dataset.replace=d.id
      }
    }
    list.scrollTop=offset
    list.querySelector('[data-replace]')?.scrollIntoView({block:'nearest'})
    summary.replaceChildren()
    node(summary,'b',draft.map(id=>discs.find(d=>d.id===id).name).join(' · '))
    node(summary,'small',difficulty[0].toUpperCase()+difficulty.slice(1)+(status?' · '+status:''))
    accept.disabled=!!replace
  }
  draw()
  paint()
}
