// Coordinates stay local to the course. The HUD and control hit targets never scale.
export function pinchView(start,from,to,w,h,min=1){
  const scale=Math.max(min,Math.min(4,start.scale*to.distance/from.distance))
  // Below 1x the camera draws a wider area of the course. Scaling the
  // existing canvas down would only expose the page behind the scene.
  if(scale<=1)return {scale,x:0,y:0}
  const ratio=scale/Math.max(1,start.scale)
  const bound=(x,size)=>Math.max(size*(1-scale),Math.min(0,x))
  return {scale,x:bound(to.x-(from.x-start.x)*ratio,w),y:bound(to.y-(from.y-start.y)*ratio,h)}
}

export function courseGestures(scene,canvas,{enabled,zoomed,toggle,angle,aim,detail,signal,minimum=()=>1}){
  const points=new Map()
  let drag,pinch,tap,frame,view,exitLanding=false
  const reset=()=>{
    points.clear()
    drag=pinch=tap=null
    exitLanding=false
    cancelAnimationFrame(frame)
    view={scale:1,x:0,y:0}
    detail?.(1,true)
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
      if(drag?.moved)aim(drag.angle)
      tap=drag=null
      pinch={from:pair(),view,baseDistance:view.scale===1?pair().distance:0}
    }
  })
  on('pointermove',e=>{
    if(!points.has(e.pointerId)||!enabled())return
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(pinch){
      const current=pair()
      // Rebase at both limits. Reversing direction must work immediately,
      // even after the fingers continue spreading at maximum magnification.
      const min=minimum()
      view=pinchView(pinch.view,pinch.from,current,scene.clientWidth,scene.clientHeight,min)
      if(min===1&&view.scale<=1.015&&current.distance<pinch.from.distance)view={scale:1,x:0,y:0}
      if(min===1&&view.scale===1){
        pinch.baseDistance=Math.max(pinch.baseDistance,current.distance)
        exitLanding=zoomed()&&current.distance<pinch.baseDistance*.83
      }else{
        pinch.baseDistance=0
        exitLanding=false
      }
      pinch.view=view
      pinch.from=current
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>{
        canvas.style.transform=view.scale<=1?'':'translate3d('+view.x+'px,'+view.y+'px,0) scale('+view.scale+')'
        detail?.(view.scale)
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
    if(exitLanding&&!points.size){
      exitLanding=false
      if(e.type==='pointerup'&&zoomed())toggle()
      return
    }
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
