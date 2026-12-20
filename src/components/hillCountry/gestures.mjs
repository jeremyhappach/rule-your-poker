// Coordinates stay local to the course. The HUD and control hit targets never scale.
export function pinchView(start,from,to,w,h){
  const scale=Math.max(1,Math.min(4,start.scale*to.distance/from.distance))
  const ratio=scale/start.scale
  const bound=(x,size)=>Math.max(size*(1-scale),Math.min(0,x))
  return {scale,x:bound(to.x-(from.x-start.x)*ratio,w),y:bound(to.y-(from.y-start.y)*ratio,h)}
}

export function courseGestures(scene,canvas,{enabled,zoomed,toggle,angle,aim,detail,signal}){
  const points=new Map()
  let drag,pinch,tap,frame,view
  const reset=()=>{
    points.clear()
    drag=pinch=tap=null
    cancelAnimationFrame(frame)
    view={scale:1,x:0,y:0}
    detail?.(1)
    canvas.style.transform=''
  }
  reset()
  const pair=()=>{
    const [a,b]=points.values()
    const rect=scene.getBoundingClientRect()
    return {x:(a.x+b.x)/2-rect.left,y:(a.y+b.y)/2-rect.top,
      distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  const on=(event,handler)=>scene.addEventListener(event,handler,{signal,passive:false})
  // WebKit also dispatches native gesture events in standalone mode.
  for(const event of ['gesturestart','gesturechange','gestureend'])on(event,e=>{
    if(e.cancelable)e.preventDefault()
  })
  on('pointerdown',e=>{
    if(!enabled()||e.target.closest('button')||e.button!==0||points.size>=2)return
    const p={x:e.clientX,y:e.clientY}
    points.set(e.pointerId,p)
    scene.setPointerCapture(e.pointerId)
    if(points.size===1)drag={...p,angle:angle(),at:e.timeStamp}
    else{
      if(drag?.moved&&zoomed())aim(drag.angle)
      tap=drag=null
      if(zoomed())pinch={from:pair(),view}
    }
  })
  on('pointermove',e=>{
    if(!points.has(e.pointerId)||!enabled())return
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(pinch){
      view=pinchView(pinch.view,pinch.from,pair(),scene.clientWidth,scene.clientHeight)
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>{
        canvas.style.transform='translate3d('+view.x+'px,'+view.y+'px,0) scale('+view.scale+')'
        detail?.(Math.round(view.scale*2)/2)
      })
    }else if(drag){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7)drag.moved=true
      if(drag.moved)aim(drag.angle+42*(e.clientX-drag.x)/(view.scale*scene.clientWidth))
    }
  })
  function release(e){
    if(!points.delete(e.pointerId))return
    const single=drag
    drag=pinch=null
    // The final finger after a pinch cannot become a tap or an aiming drag.
    if(e.type!=='pointerup'||!single||single.moved||!enabled()||e.timeStamp-single.at>350){
      tap=null
      return
    }
    const x=e.clientX,y=e.clientY
    if(tap&&e.timeStamp-tap.at<360&&Math.hypot(x-tap.x,y-tap.y)<36){
      tap=null
      toggle()
    }else tap={x,y,at:e.timeStamp}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(event,release)
  signal.addEventListener('abort',reset,{once:true})
  return reset
}
