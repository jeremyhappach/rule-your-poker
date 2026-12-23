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

// The surveyed camera can reveal terrain outside the original frame. Use
// one continuous coordinate system on both sides of 1x. Keep a portion of
// the original shot in reach even after repeated drags at either limit.
export const minSurveyZoom=.2,maxSurveyZoom=5
export function surveyView(start,from,to,w,h){
  const scale=Math.max(minSurveyZoom,Math.min(maxSurveyZoom,start.scale*to.distance/from.distance))
  const ratio=scale/start.scale
  const offset=(axis,size)=>Math.max(size*(.18-scale),Math.min(size*.82,to[axis]-(from[axis]-start[axis])*ratio))
  return {scale,x:offset('x',w),y:offset('y',h)}
}

export function courseGestures(scene,canvas,{enabled,zoomed,toggle,angle,aim,club,detail,signal,survey,pan,canvasZoom=false,canChangeClub=survey}){
  const points=new Map()
  let drag,pinch,tap,frame,view,native,exitLanding=false
  const reset=()=>{
    points.clear()
    drag=pinch=tap=native=null
    exitLanding=false
    cancelAnimationFrame(frame)
    view={scale:1,x:0,y:0}
    detail?.(view,true)
    canvas.style.transform=''
  }
  reset()
  // Restore the pre-gesture heading when a tentative swipe becomes a
  // pinch, including WebKit's single-pointer gesture fallback.
  function cancelSwipe(){
    if(drag?.moved&&!drag.pan&&(!club||!canChangeClub()||drag.axis==='aim'))aim(drag.angle)
    drag=tap=null
  }
  function update(next){
    view=next
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>{
      canvas.style.transform=survey()||view.scale<=1?'':'translate3d('+view.x+'px,'+view.y+'px,0) scale('+view.scale+')'
      detail(view,false)
    })
  }
  function step(factor){
    if(!enabled()||(!canvasZoom&&!survey()))return
    const w=scene.clientWidth,h=scene.clientHeight,at={x:w/2,y:h/2,distance:1}
    const transform=survey()?surveyView:pinchView
    update(transform(view,at,{...at,distance:factor},w,h))
  }
  const pair=()=>{
    const [a,b]=points.values()
    const rect=scene.getBoundingClientRect()
    return {x:(a.x+b.x)/2-rect.left,y:(a.y+b.y)/2-rect.top,
      distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  const on=(event,handler)=>scene.addEventListener(event,handler,{signal,passive:false})
  // Some WebKit builds supply gesture scale without a second pointer.
  // A real pointer pair always wins so its movement isn't applied twice.
  for(const event of ['gesturestart','gesturechange','gestureend'])on(event,e=>{
    if(e.cancelable)e.preventDefault()
    if(event==='gestureend'||!enabled()||(!canvasZoom&&!survey())||pinch){native=null;return}
    if(event==='gesturestart'){
      native={scale:1}
      if(club&&canChangeClub())cancelSwipe()
      else drag=tap=null
    }else if(native&&e.scale>0){
      step(e.scale/native.scale)
      native.scale=e.scale
    }
  })
  on('pointerdown',e=>{
    if(!enabled()||e.target.closest('button')||e.button!==0||points.size>=2)return
    const p={x:e.clientX,y:e.clientY}
    points.set(e.pointerId,p)
    scene.setPointerCapture(e.pointerId)
    if(points.size===1&&!native)drag={...p,angle:angle(),at:e.timeStamp,pan:pan()}
    else if(points.size===1)return
    else{
      cancelSwipe()
      native=null
      pinch={from:pair(),view,baseDistance:view.scale===1?pair().distance:0}
    }
  })
  on('pointermove',e=>{
    if(!points.has(e.pointerId)||!enabled())return
    const previous=points.get(e.pointerId)
    const point={x:e.clientX,y:e.clientY}
    points.set(e.pointerId,point)
    if(pinch){
      const current=pair()
      // Rebase at both limits. Reversing direction must work immediately,
      // even after the fingers continue spreading at maximum magnification.
      const world=survey()
      const transform=world?surveyView:pinchView
      view=transform(pinch.view,pinch.from,current,scene.clientWidth,scene.clientHeight)
      if(!world&&view.scale<=1.015&&current.distance<pinch.from.distance)view={scale:1,x:0,y:0}
      if(!world&&view.scale===1){
        pinch.baseDistance=Math.max(pinch.baseDistance,current.distance)
        exitLanding=zoomed()&&current.distance<pinch.baseDistance*.83
      }else{
        pinch.baseDistance=0
        exitLanding=false
      }
      pinch.view=view
      pinch.from=current
      update(view)
    }else if(drag){
      const start=drag.moved?previous:drag
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7)drag.moved=true
      if(!drag.moved)return
      if(drag.pan){
        update(surveyView(view,{...start,distance:1},{...point,distance:1},scene.clientWidth,scene.clientHeight))
      }else{
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y
        if(club&&canChangeClub()&&!drag.axis){
          if(Math.abs(dx)>Math.abs(dy)*1.2)drag.axis='aim'
          else if(Math.abs(dy)>Math.abs(dx)*1.2)drag.axis='club'
          else return
        }
        if(drag.axis!=='club')aim(drag.angle+42*dx/(view.scale*scene.clientWidth))
      }
    }
  })
  function release(e){
    if(!points.delete(e.pointerId))return
    if(pinch&&survey()&&points.size===1){
      // A finger left on the screen may continue panning. It must never
      // count as an aiming swipe or one half of a double tap.
      drag=pan()&&e.type==='pointerup'?{...points.values().next().value,moved:true,pan:true}:null
      pinch=tap=null
      return
    }
    if(club&&canChangeClub()&&e.type!=='pointerup')cancelSwipe()
    const single=drag
    drag=pinch=null
    if(single?.axis==='club'){
      // Commit once, on lift. A second contact or cancellation cannot
      // change the bag, even when the first finger moved a long way.
      tap=null
      const dy=e.clientY-single.y
      if(enabled()&&e.type==='pointerup'&&Math.abs(dy)>=28)club(dy<0?1:-1)
      return
    }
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
  return {reset,step,restore(saved){
    reset()
    view=saved
    detail(view,true)
  }}
}
