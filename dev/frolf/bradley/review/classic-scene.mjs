import {add,mesh,display} from '../../../../src/components/frolf/mesh.mjs'
import {camera,sample} from '../../../../src/components/frolf/view.mjs'
import {discMesh} from '../../../../src/components/frolf/player.mjs'
import {drawBasket,basketPoint} from '../../../../src/components/frolf/woods.mjs'
import {classicMesh,followPassage} from '../../../../src/components/frolf/historic.mjs'
import {bag,unit,clamp} from '../../../../src/lib/frolf/course.mjs'
export {classicMesh}

export function renderer(canvas,overlay,field){
  const render=display(canvas,classicMesh(field)),target=basketPoint(field)
  const ctx=overlay.getContext('2d')
  return (shot,ms,view,planning,guide)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const scale=Math.min(2,devicePixelRatio||1)
    for(const c of [canvas,overlay]){
      if(c.width!==Math.round(w*scale))c.width=Math.round(w*scale)
      if(c.height!==Math.round(h*scale))c.height=Math.round(h*scale)
    }
    const scout=view==='basket'?{stop:'basket',yaw:-shot.aim-38,zoom:1.18}:null
    const close=view==='passage'&&field.passage
    const cam=close?camera({...shot,before:[close.x,close.front-9],aim:0,loft:0,putting:false},0,w,h,false,null,field)
      :camera(shot,ms,w,h,false,scout,field)
    if(close){
      cam.eye[1]+=4.15;cam.eye[2]+=.95
    }else if(!scout){
      // Move from a standing viewpoint into the game's chase camera.
      const shift=(shot.putting?3.15:4.15)*clamp(1-(ms-shot.contactMs)/600,0,1)
      const [x,y]=unit(shot.aim)
      cam.eye[0]+=x*shift;cam.eye[1]+=y*shift
    }
    const body=mesh(),chains=shot.events.find(e=>e.kind==='chains')
    drawBasket(body,chains?ms-chains.ms:-1,target)
    const color=bag.find(d=>d.id===shot.disc).color
    const [x,y,z,bank]=sample(shot.trace,ms),pos=[x,y,z]
    if(field.passage&&view==='play'&&ms>shot.contactMs)followPassage(cam,field.passage,shot,pos,field)
    if(!planning&&ms>=shot.contactMs)discMesh(body,pos,bank,shot.aim,color,ms)
    render(cam,body,pos)
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h)
    if(planning&&guide||!planning){
      const trace=planning?shot.trace:shot.trace.filter(row=>row[0]<=ms&&row[0]>ms-600)
      ctx.beginPath()
      for(const [,x,y,z] of trace){
        const pt=cam.project([x,y,z])
        if(pt)ctx.lineTo(pt[0],pt[1])
      }
      ctx.setLineDash(planning?[8,6]:[])
      ctx.strokeStyle='#102b2b9c';ctx.lineWidth=4;ctx.stroke()
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])
    }
    if(!planning||!guide||scout||close)return
    // The pin is below the skyline here. Its tag would cover the opening.
    if(field.passage&&shot.before[1]<field.passage.front)return
    const p=cam.project(add(target,[0,0,1.8]))
    if(!p||p[0]<0||p[0]>w)return
    const xx=clamp(p[0],48,w-48),yy=clamp(p[1]-58,20,h-22)
    ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(xx,yy)
    ctx.strokeStyle='#ffdf68';ctx.lineWidth=2;ctx.stroke()
    ctx.fillStyle='#153e36';ctx.beginPath();ctx.roundRect(xx-39,yy-13,78,26,13);ctx.fill()
    ctx.fillStyle='#ffe083';ctx.textAlign='center';ctx.font='bold 13px system-ui'
    ctx.fillText(Math.round(3*Math.hypot(shot.before[0],field.pin[1]-shot.before[1]))+' ft',xx,yy+5)
  }
}
