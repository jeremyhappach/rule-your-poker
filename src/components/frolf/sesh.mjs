import {createSmoke} from './seshSmoke.mjs'
import {linksAssetURL} from '../../lib/hillCountry/assets.mjs'

async function image(name){
  const img=new Image()
  img.src=linksAssetURL(name)
  await img.decode()
  return img
}

async function assets(signal){
  const drift=fetch(linksAssetURL('seshDrift'),{signal}).then(async response=>{
    if(!response.ok)throw Error('Clearing unavailable')
    const buffer=await response.arrayBuffer()
    return Float32Array.from(new Uint8Array(buffer),n=>n/140)
  })
  return Promise.all([image('seshWide'),image('seshTall'),image('seshTitle'),drift])
}

// Keep the drawing isolated from gameplay. Neither clock nor pointer events
// are shared with the throw meter or the course camera.
function painter(canvas,[wide,phone,title,initial]){
  const c=canvas.getContext('2d',{alpha:false})
  const {min,max,hypot,round,PI,sin,cos,exp}=Math
  const clamp=x=>min(1,max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),ramp=(t,a,b)=>smooth((t-a)/(b-a))
  const smoke=createSmoke(c,initial,ramp)
  const font='"Segoe UI",system-ui,-apple-system,sans-serif'
  let W,H,dpr,geo,portrait,canopy,fade,bench
  function disk(size,rgb,falloff){
   const cell=document.createElement('canvas');cell.width=cell.height=size
   const k=cell.getContext('2d'),d=size/2,gr=k.createRadialGradient(d,d,0,d,d,d)
   for(let i=0;i<17;i++)gr.addColorStop(i/16,'rgba('+rgb+','+max(0,exp(-falloff*(i/16)**2)-exp(-falloff))+')')
   k.fillStyle=gr;k.fillRect(0,0,size,size)
   return cell
  }
  const dust=disk(64,'255,205,94',5)
  let seed=29113
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const motes=Array.from({length:108},()=>[rand(),rand(),rand(),rand(),rand()*PI*2])
  function shade(top,bottom,stops){
   const g=c.createLinearGradient(0,top,0,bottom)
   for(const [p,col] of stops)g.addColorStop(p,col)
   return g
  }
  function cover(img,horizon=.5,pos=.5){
   const scale=max(W/img.width,H/img.height),w=scale*img.width,h=scale*img.height
   return {x:(W-w)*.5, y:min(0,max(H-h,H*pos-h*horizon)),w,h}
  }
  function layout(){
   const b=canvas.getBoundingClientRect()
   W=b.width;H=b.height
   if(!W||!H)return
   dpr=min(devicePixelRatio||1,2.6,2450/max(W,H))
   canvas.width=round(W*dpr);canvas.height=round(H*dpr)
   c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
   portrait=W/H<.82
   const pic=portrait?phone:wide
   geo=cover(pic,portrait?.543:.489,portrait?.538:.486-.076*ramp(W/H,1.77,2.61))
   bench={x:W/2-geo.w*(portrait?.004:.006),y:geo.y+geo.h*(portrait?.543:.488),w:geo.w*(portrait?.535:.281)}
   canopy=shade(0,H,[[0,'rgba(0,18,16,.44)'],[.31,'rgba(0,15,15,.02)'],[.61,'rgba(0,13,12,0)'],[.79,'rgba(4,18,14,.09)'],[1,'rgba(0,13,9,.67)']])
   fade=c.createRadialGradient(W*.5,H*.49,H*.16,W*.5,H*.49,hypot(W,H)*.57)
   fade.addColorStop(0,'rgba(0,14,14,0)');fade.addColorStop(1,'rgba(0,14,14,.33)')
  }
  function spread(str,mid,y,s,spacing,ink,weight=700){
   c.fillStyle=ink;c.font=weight+' '+s+'px '+font
   c.textAlign='left';c.textBaseline='middle'
   const advances=[...str].map(ch=>c.measureText(ch).width+spacing)
   let x=mid-.5*(advances.reduce((a,b)=>a+b,0)-spacing)
   for(let i=0;i<str.length;i++){c.fillText(str[i],x,y);x+=advances[i]}
   return x-spacing-mid
  }
  function courseLabel(y,size){
   c.save()
   c.shadowColor='rgba(5,19,15,.85)';c.shadowBlur=size*.37*dpr;c.shadowOffsetY=size*.09*dpr
   const gap=spread('BRADLEY PARK CLASSIC',W*.5,y,size,size*.218,'#ffda88',750)
   {
    c.translate(W/2,y);c.fillStyle='#ffce68'
    for(let side of [1,-1]){
     c.save();c.scale(side,1)
     const x=gap+size*1.03
     c.beginPath();c.moveTo(x-size*.23,0);c.lineTo(x,-size*.22);c.lineTo(x+size*.23,0);c.lineTo(x,size*.22);c.fill()
     c.beginPath();c.moveTo(x+size*.55,-size*.065);c.lineTo(x+size*3.45,0);c.lineTo(x+size*.55,size*.065);c.fill()
     c.restore()
    }
   }
   c.restore()
  }
  function gleam(t){
   const {x,y,w}=bench
   c.save()
   c.globalCompositeOperation='screen'
   for(let i=0;i<3;i++){
    const dx=portrait?-.58:-1.27
    c.save()
    c.translate(x+w*(dx+.144*i),y-w*(portrait?.76:1.08))
    c.rotate(.79+.085*i)
    c.globalAlpha=.057+.023*sin(t*.55+i*.6)
    c.drawImage(dust,-.83*w,-.178*w,3.38*w,.356*w)
    c.restore()
   }
   for(const [a,b,d,e,p] of motes){
    const z=.28+.79*d, life=(t*(.024+e*.033)+a)%1,wind=(t*(.006+z*.01)+b)%1
    const X=x+w*(3.2*(wind-.5)+.009*sin(p+t*z)), Y=y+w*(.5-1.34*life+.017*cos(t*z+p))
    const r=max(.48,(.0011+.0026*z)*w)
    const focus=exp(-((X-x+.45*w)**2+(Y-y+.14*w)**2)*1.22/(w*w))
    const br=(.26+.26*sin(p+t*(.42+e))) *(.35+.65*focus)*sin(PI*life)*sin(PI*wind)
    c.globalAlpha=br*.57
    c.drawImage(dust,X-r*5,Y-r*5,r*10,r*10)
    c.globalAlpha=min(1,br*1.8)
    c.beginPath();c.arc(X,Y,r,0,PI*2);c.fillStyle='#ffeb9b';c.fill()
   }
   c.restore()
  }
  function heading(t){
   const w=min(W*(portrait?.9:.804),H*(portrait?.90:.837)), h=w*title.height/title.width
   const f=min(max(10.6,w*.0268),W*.030,H*.026)
   const y=H*(portrait?.218:.22),top=y-h*.5
   const alpha=ramp(t,.23,1.18)
   c.save()
   c.globalAlpha=ramp(t,.01,.93)
   courseLabel(max(H*.055,top-f*.95)+f*(1-alpha)*.58,f)
   c.globalAlpha=alpha
   const width=w*(1-.034*(1-alpha))
   c.translate(W/2,y+(1-alpha)*h*.12)
   c.shadowColor='rgba(0,19,15,.54)';c.shadowBlur=w*.027*dpr;c.shadowOffsetY=w*.009*dpr
   c.drawImage(title,-width/2,-h/2,width,h)
   c.restore()
  }
  return {layout,draw(t){
    if(!geo)return
    c.drawImage(portrait?phone:wide,geo.x,geo.y,geo.w,geo.h)
    smoke(t,bench)
    gleam(t)
    c.fillStyle=canopy;c.fillRect(0,0,W,H)
    c.fillStyle=fade;c.fillRect(0,0,W,H)
    heading(t)
  }}
}

export function showClearing(sheet,signal,resume){
  const panel=document.createElement('dialog')
  panel.className='sesh'
  panel.setAttribute('aria-label','Bradley Park Classic · Time to Sesh')
  panel.innerHTML='<canvas aria-hidden="true"></canvas><button type="button" aria-description="Go to hole 12">Continue <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h20m-8-8 8 8-8 8"/></svg></button>'
  sheet.after(panel)
  const button=panel.querySelector('button')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const loading=new AbortController()
  let frame,observer,finished=false,exiting=false
  function dispose(){
    if(finished)return
    finished=true
    signal.removeEventListener('abort',dispose)
    loading.abort()
    cancelAnimationFrame(frame)
    observer?.disconnect()
    panel.close()
    panel.remove()
    if(!signal.aborted)resume()
  }
  signal.addEventListener('abort',dispose,{once:true})
  panel.oncancel=e=>e.preventDefault()
  panel.onclose=dispose
  button.onclick=()=>{
    if(exiting)return
    exiting=true
    button.disabled=true
    if(reduce)return dispose()
    panel.animate([{opacity:1},{opacity:0}],{duration:450,easing:'ease-in',fill:'forwards'})
      .finished.then(dispose,dispose)
  }
  panel.showModal()
  // Keep Continue usable even on a slow connection. The art is optional.
  if(!reduce){
    button.disabled=true
    const enter=button.animate([{opacity:0},{opacity:1}],{delay:1000,duration:540,fill:'backwards'})
    enter.onfinish=()=>{if(!finished){button.disabled=false;button.focus({preventScroll:true})}}
  }
  void assets(loading.signal).then(data=>{
    if(finished||exiting)return
    const canvas=panel.querySelector('canvas')
    const scene=painter(canvas,data)
    let elapsed=0,last
    const paint=()=>scene.draw(reduce?2:elapsed)
    const resize=()=>{scene.layout();paint()}
    observer=new ResizeObserver(resize)
    observer.observe(panel)
    resize()
    if(reduce)return
    canvas.animate([{opacity:0},{opacity:1}],{duration:590,easing:'ease-out'})
    function draw(now){
      if(finished)return
      if(last===undefined||now-last>=32){
        if(last!==undefined)elapsed+=Math.min(.12,(now-last)/1000)
        last=now
        paint()
      }
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
  }).catch(dispose)
}
