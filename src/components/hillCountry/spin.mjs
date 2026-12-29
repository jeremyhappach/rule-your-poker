// The selection belongs to a single address. Capture a copy before starting
// the meter so preview, reservation and any delivery retries stay identical.
export function spinControl(q,syncToolbar){
  const button=q('Spin'),sheet=q('SpinSheet'),pad=q('SpinPad')
  let side=0,top=0
  function set(x,y){
    const length=Math.hypot(x,y)
    side=length<.06?0:x/Math.max(1,length)
    top=length<.06?0:y/Math.max(1,length)
    const description=[top>0?'Topspin':top<0?'Backspin':'',side>0?'Right':side<0?'Left':'']
      .filter(Boolean).join(' · ')
    const label=description?description+' '+Math.round(100*Math.hypot(side,top))+'%':'Neutral'
    q('SpinRead').textContent=label
    button.setAttribute('aria-label','Spin, '+label)
    for(const el of [button,pad]){
      el.style.setProperty('--dot-x',50+side*42+'%')
      el.style.setProperty('--dot-y',50-top*42+'%')
    }
  }
  function open(value){
    sheet.hidden=!value
    q('Game').inert=value
    button.setAttribute('aria-expanded',String(value))
    syncToolbar()
    const focus=value?pad:button
    focus.focus({preventScroll:true})
  }
  function drag(e){
    const {left,top,width,height}=pad.getBoundingClientRect()
    set(((e.clientX-left)/width-.5)/.42,(.5-(e.clientY-top)/height)/.42)
  }
  pad.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    pad.setPointerCapture(e.pointerId)
    drag(e)
  }
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))drag(e)}
  pad.onkeydown=e=>{
    const d={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowDown:[0,-.1],ArrowUp:[0,.1]}[e.key]
    if(d){e.preventDefault();set(side+d[0],top+d[1])}
  }
  sheet.onkeydown=e=>{if(e.key==='Escape')open(false)}
  sheet.onclick=e=>{if(e.target===sheet)open(false)}
  button.onclick=()=>open(true)
  q('SpinDone').onclick=()=>open(false)
  q('SpinCenter').onclick=()=>set(0,0)
  return {
    reset(){set(0,0)},
    close(){if(!sheet.hidden)open(false)},
    selection:()=>button.hidden||!side&&!top?{}:{spin:[side,top]}
  }
}
