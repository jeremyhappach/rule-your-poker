import {dist,bearing,inside,putter} from '../../lib/hillCountry/rules.mjs'

import {landingMark,target,greenGrid,greenHeight,puttGuide,closeApproach,approachGrid} from './contours.mjs'
import {trackShot,mix,ease} from './tracking.mjs'
import {landscape} from './landscape.mjs'
import {golfer,putterHead} from './swing.mjs'

const tau=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const rad=a=>a*Math.PI/180
const center=(h,b)=>bearing(b.p,h.pin)
const ellipse=(g,x,y,rx,ry,color)=>{
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);g.fillStyle=color;g.fill()
}
function path(g,x,y,u,v,weight,color,dash=[]){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineCap='round'
  g.lineWidth=weight;g.strokeStyle=color;g.setLineDash(dash);g.stroke();g.setLineDash([])
}
function guide(g,x,y,u,v,r){
  g.save()
  g.shadowColor='#4d330c';g.shadowBlur=3
  path(g,x,y,u,v,r,'#fff7ad',[.1,3.1*r])
  g.restore()
}
function layer(canvas){
  const d=Math.min(devicePixelRatio||1,2)
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
  const base=document.createElement('canvas')
  canvas.width=base.width=Math.round(w*d);canvas.height=base.height=Math.round(h*d)
  // Rasterize the many tiny turf/sand marks on the static source. Queuing
  // thousands of GPU fills here can block the first return pass on mobile.
  const g=base.getContext('2d',{willReadFrequently:true}),c=canvas.getContext('2d')
  for(const ctx of [g,c])ctx.scale(d,d)
  return {g,c,w,H:h,reset:()=>c.drawImage(base,0,0,w,h)}
}
// A pin and ball in one view frustum. Depth increases continuously even when the
// player changes putters. A minimum apparent cup width keeps long putts readable.
export function greenLens(w,H,feet){
  const side=Math.min(w,H),depth=feet/(feet+17)
  const ballY=H*.835,reach=H*(.108+.583*Math.pow(depth,.78))
  const ballR=side*(.023+.068/(1+feet/3))
  const cupR=Math.max(5,side*(.008+.134/(1+feet/3.8)))
  const cupY=ballY-reach
  return {ballY,ballR,cupY,cupR,reach}
}
function putting(canvas,h,b,atlas,scene){
  const {g,c,w,H,reset}=layer(canvas)
  const distance=dist(b.p,h.pin),feet=distance*3
  const {ballY,ballR,cupR,reach}=greenLens(w,H,feet)
  const x=w/2,az=rad(center(h,b)),co=Math.cos(az),si=Math.sin(az)
  const basis=p=>[(p[0]-b.p[0])*co-(p[1]-b.p[1])*si,(p[0]-b.p[0])*si+(p[1]-b.p[1])*co]
  const depth=feet/(feet+14)
  const project=p=>{
    const [dx,dy]=basis(p)
    const f=dy/Math.max(distance,.001),z=Math.max(.3,1+f*depth)
    const rise=greenHeight(h,b.p,p)/Math.max(distance,.001)
    return [x+dx*reach*1.7/(Math.max(distance,.001)*z),ballY-reach*(f*(1+depth)+rise*2.4)/z]
  }
  const [,cupY]=project(h.pin)
  // Read the original green as an atlas: distant scenery, green surface,
  // ball and pin are separate drawing passes, independent of the old HUD.
  const sky=Math.min(cupY*.68,H*(.32-.24*depth))
  // Beyond the cup, perspective must converge on turf below the horizon.
  // Translating the camera alone also translates the sky under the ball.
  const beyond=Math.max(1,cupY-sky-ballR)
  const position=p=>{
    const [u,v]=project(p)
    return [u,v<cupY?cupY-beyond*Math.tanh((cupY-v)/beyond):v]
  }
  const sx=Math.min(928,Math.max(325,355*w/sky))
  const skyTop=clamp(514-sky*sx/w,158,239)
  if(scene?.putting&&(h.frontNine||h.surveyed))scene.putting(g,w,h.surveyed?sky+H*.16:sky+1,h,b)
  else if(scene)scene.sky(g,w,sky+1)
  else g.drawImage(atlas,468-sx/2,skyTop,sx,514-skyTop,0,0,w,sky+1)
  const ground=H-sky
  // The old artwork includes arrows pointing uphill on some breaks. Draw a
  // clean putting surface below the skyline so only real slope cues remain.
  const fade=g.createLinearGradient(0,sky,0,H)
  if(h.surveyed){
    fade.addColorStop(0,'#bcd77600');fade.addColorStop(.16,'#afcc6b')
    fade.addColorStop(.58,'#92b452');fade.addColorStop(1,'#578437')
  }else{
    fade.addColorStop(0,'#b1a235');fade.addColorStop(.34,'#899527')
    fade.addColorStop(.72,'#77851a');fade.addColorStop(1,'#465913')
  }
  g.fillStyle=fade;g.fillRect(0,sky,w,ground)
  const light=g.createRadialGradient(w*.66,sky+ground*.47,0,w*.56,sky+ground*.46,Math.max(w,ground)*.69)
  light.addColorStop(0,'#ffe87746');light.addColorStop(.55,'#a8a31e13');light.addColorStop(1,'#182a0d80')
  if(!h.surveyed){g.fillStyle=light;g.fillRect(0,sky,w,ground)}
  g.save();g.beginPath();g.rect(0,sky,w,ground);g.clip()
  let seed=1318
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const color of ['#fff3b22f','#2739043a','#bfb32a50']){
    g.fillStyle=color
    for(let i=0;i<16000;i++){
      const d=rand(),s=.33+rand()*(.42+d)
      g.fillRect(w*rand(),sky+d*ground,s,s*.63)
    }
  }
  g.restore()
  // Bake only the still mesh into the planning plate. Playback uses the
  // unchanged artwork and the same terrain projection for the rolling ball.
  const green=new Path2D()
  h.green.forEach((p,i)=>i?green.lineTo(...position(p)):green.moveTo(...position(p)))
  green.closePath()
  const clip=ctx=>{
    ctx.beginPath();ctx.rect(0,sky,w,ground);ctx.clip();ctx.clip(green)
    ctx.beginPath();ctx.rect(0,sky,w,ground)
    ctx.moveTo(x+cupR*1.25,cupY);ctx.ellipse(x,cupY,cupR*1.25,cupR*.55,0,0,tau)
    ctx.moveTo(x+ballR*1.1,ballY);ctx.arc(x,ballY,ballR*1.1,0,tau)
    ctx.clip('evenodd')
  }
  const rows=clamp(Math.round(reach/25),4,16)
  const step=distance/rows
  const across=clamp(Math.ceil(w*rows/reach*.7),4,23)
  const overlay=document.createElement('canvas')
  overlay.width=canvas.width;overlay.height=canvas.height
  const lines=overlay.getContext('2d')
  lines.setTransform(g.getTransform())
  const dots=greenGrid(lines,h,b,position,{step,across,behind:Math.ceil(rows*.24),ahead:Math.ceil(rows*1.22),clip})
  const stem=clamp(cupR*.105,1.6,5)
  ellipse(g,x,cupY,cupR*1.28,cupR*.51,'#ffe07b5c')
  ellipse(g,x,cupY,cupR*1.05,cupR*.42,'#fff4b0')
  ellipse(g,x,cupY,cupR,cupR*.36,'#152012')
  const top=h.surveyed?cupY-cupR*2*7/0.354:sky-1
  path(g,x,top,x,cupY,stem+1.6,'#543b21')
  path(g,x,top,x,cupY,stem,'#f8ebcf')
  if(h.surveyed&&top>0){
    const size=(cupY-top)*.19
    g.fillStyle='#c83d26';g.beginPath();g.moveTo(x,top);g.lineTo(x+size,top+size*.29);g.lineTo(x,top+size*.59);g.fill()
  }
  let exitDistance,patch
  function ball(u,v,r){
    ellipse(c,u-r*.55,v+r*.68,1.45*r,.39*r,'#17220fc4')
    c.save();c.beginPath();c.arc(u,v,r,0,tau);c.clip()
    if(scene)scene.ball(c,u,v,r)
    else c.drawImage(atlas,423,1020,95,95,u-r,v-r,2*r,2*r)
    c.restore()
  }
  return {
    aim(k,a){
      reset()
      const [u,v]=position(target(h,b,k,a))
      c.drawImage(overlay,0,0,w,H)
      ellipse(c,x,cupY,cupR,cupR*.36,'#152012')
      ball(x,ballY,ballR)
      return puttGuide(c,[x,ballY],[u,v],{
        ballR,cup:[x,cupY,cupR,cupR*.36],flow:dots?time=>dots(time,c):undefined
      })
    },
    frame(e,t){
      const {p,close,drop}=trackShot(e,t)
      const [u,v]=position(p)
      // Ease into the course's ground view before crossing the fringe.
      // The preview and confirmed shot share the same trace coordinates.
      if(exitDistance===undefined){
        const exit=e.trace.find(([,x,y])=>!inside(h.green,[x,y]))
        exitDistance=exit?dist(b.p,exit.slice(1,3)):Infinity
      }
      const follow=e.holed?0:ease(2*dist(b.p,p)/Math.max(.001,exitDistance)-1)
      const zoom=1+close*(.85+.58*depth)
      const px=clamp(mix(u,x,close),w*.13,w*.87)
      const py=clamp(mix(v,H*.57,close),H*.16,H*.85)
      c.save()
      c.fillStyle='#738222';c.fillRect(0,0,w,H)
      c.translate(px,py);c.scale(zoom,zoom);c.translate(-u,-v)
      reset()
      if(!e.whiff&&e.contactMs&&t<e.contactMs+390){
        c.save();c.globalAlpha=clamp((e.contactMs+390-t)/170,0,1)
        putterHead(c,x,ballY,ballR,e,t);c.restore()
      }
      c.restore()
      if(follow>0){
        patch??=landingPlate(h,h.pin,center(h,b),w,H,0,scene?.map)
        c.save();c.globalAlpha=follow
        patch.draw(c,p,px,py,zoom)
        c.restore()
      }
      const r=ballR*clamp(1-(ballY-v)/reach*.58,.28,1)*zoom
      if(drop<1){
        const radius=r*(1-drop)
        ellipse(c,px,py+drop*r,radius+1,radius+1,'#152820')
        ball(px,py+drop*r,radius)
      }
    }
  }
}

// Sprite coordinates in the approved 941 × 1672 portrait painting.
const addressMask='M408 816Q419 787 446 807L448 822Q459 831 443 832L427 853L434 874L423 907L423 965L429 980L425 990L405 980L391 947L385 954L397 1011L402 1038L381 1096L402 1104L402 1113L379 1116L411 1132L411 1142L347 1145L350 1115L335 1111L344 1030L326 950L334 920L362 863L378 841L402 833Z'
function foreground(g,tee,x,y,s,b,w,H,animated){
  let seed=77
  const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const sand=b.ground==='sand',rough=b.ground==='rough'
  const grad=g.createLinearGradient(0,H*.68,0,H)
  grad.addColorStop(0,sand?'#d7ac69':rough?'#667426':'#acb944')
  grad.addColorStop(.5,sand?'#f3d89a':rough?'#556921':'#93982e')
  grad.addColorStop(1,sand?'#b38244':rough?'#283f13':'#605e15')
  g.save()
  g.beginPath();g.moveTo(0,H*.735);g.bezierCurveTo(w*.24,H*.665,w*.55,H*.747,w,H*.69)
  g.lineWidth=sand?6:2;g.strokeStyle=sand?'#9a6e39':'#838625';g.stroke()
  g.lineTo(w,H);g.lineTo(0,H);g.fillStyle=grad;g.fill();g.clip()
  if(!sand){
    g.globalAlpha=.72
    g.drawImage(tee,158,974,158,133,0,H*.68,w,H*.32)
    g.globalAlpha=1
  }
  for(let j=0;j<14500;j++){
    const u=rnd()*w,v=H*(.68+rnd()*.32)
    g.fillStyle=j%2?'#ffed9a33':'#30190638'
    g.fillRect(u,v,.4+1.1*rnd(),sand?.5:1)
  }
  if(rough)for(let j=0;j<1800;j++){
    const u=rnd()*w,v=H*(.71+rnd()*.32)
    path(g,u,v,u+rnd()*6-3,v-rnd()*12,.85,j%2?'#c3c95888':'#2a421494')
  }
  g.restore()
  g.save();g.translate(x,y);g.scale(s,s);g.translate(-523,-1102)
  ellipse(g,278,1129,141,9,'#15200680')
  if(sand)ellipse(g,520,1105,35,8,'#86552471')
  if(animated){g.restore();return}
  path(g,421,982,510,1105,4,'#142124')
  path(g,428,990,506,1099,1.6,'#e6dabc')
  g.save();g.clip(new Path2D(addressMask));g.drawImage(tee,0,0);g.restore()
  ellipse(g,515,1106,13,6,'#172127')
  ellipse(g,527,1099,6,6,'#fffceb')
  g.restore()
}

// One local patch of the actual course, aligned with the player's bearing.
function landingPlate(h,origin,face,w,H,carry,paint=landscape){
  const az=rad(face),co=Math.cos(az),si=Math.sin(az),scale=Math.min(w,H)/43
  const plate=document.createElement('canvas')
  // Include the last airborne stretch in the same texture as the rollout.
  // Using the flight bearing keeps the ball over the actual landing patch
  // even when the line of play is far from the flag.
  plate.width=2*w;plate.height=Math.ceil(2*H+carry*.46*scale*.62)
  const g=plate.getContext('2d')
  g.translate(w,H)
  g.transform(scale*co,-scale*.62*si,-scale*si,-scale*.62*co,0,0)
  g.translate(-origin[0],-origin[1])
  const project=([x,y])=>{
    const a=x-origin[0],b=y-origin[1]
    return [(a*co-b*si)*scale,-(a*si+b*co)*scale*.62]
  }
  paint(g,h)
  const [x,y]=project(h.pin)
  function draw(ctx,p,u,v,zoom){
    const [dx,dy]=project(p)
    ctx.save();ctx.translate(u,v);ctx.scale(zoom,zoom);ctx.translate(-dx,-dy)
    ctx.drawImage(plate,-w,-H)
    const r=Math.max(5,scale*.12)
    ellipse(ctx,x,y,r+1,r*.56+1,'#fff5cf')
    ellipse(ctx,x,y,r,r*.56,'#102919')
    path(ctx,x,y-2,x,y-4*scale,2,'#fffaed')
    ctx.beginPath();ctx.moveTo(x,y-4*scale);ctx.lineTo(x+1.35*scale,y-3.6*scale);ctx.lineTo(x,y-3.2*scale)
    ctx.fillStyle='#d32522';ctx.fill()
    ctx.restore()
  }
  return {draw,project}
}

export function playerCamera(canvas,h,b,assets,animated=false,scene){
  if(b.ground==='green')return putting(canvas,h,b,assets.green,scene)
  const {g,c,w,H,reset}=layer(canvas)
  if(scene){
    const {x,y,size,screen}=scene.view(g,w,H,h,b)
    const dots=!animated&&closeApproach(h,b)?approachGrid(g,h,screen):null
    return shotView({c,w,H,reset,h,b,animated,x,y,size,screen,scene,dots})
  }
  const wide=w/H>1.12,tee=b.ground==='tee',src=wide?assets.wide:assets.tee
  const remain=dist(b.p,h.pin),close=clamp(1-remain/300,0,1)
  // Keep the original tee composition. Further down the fairway the camera moves
  // toward the green while the player stays at the same contact point.
  const full=wide?1672:941,top=wide?100:188,end=wide?805:1208
  const pin=wide?[1101,245]:[538,455]
  const start=wide?[845,716]:[524,1101]
  const height=tee?end-top:wide?281-16*close:457-24*close
  const width=Math.min(full,height*w/H)
  const middle=tee?full/2:clamp(pin[0],width/2,full-width/2)
  const left=middle-width/2
  const first=tee?top:wide?111:210
  const X=t=>(t-left)*w/width,Y=t=>(t-first)*H/height
  g.drawImage(src,left,first,width,height,0,0,w,H)
  // Exclude the painted guide from the terrain pass. Draw the current aim once,
  // using the frozen wind, club, bearing and multiplier below.
  if(tee){
    const [a,t,bottom,sw]=wide?[767,328,387,276]:[346,547,605,248]
    // A narrow uninterrupted fairway strip immediately below the landing
    // graphic supplies the ground between the two rows of the course atlas.
    for(let row=t-6;row<bottom+6;row++){
      const alpha=clamp(Math.min(row-t+6,bottom+6-row)/7,0,1)
      const sy=bottom+Math.round((bottom+6-row)*.41)
      g.globalAlpha=alpha
      const split=wide?897:476
      g.drawImage(src,a,sy,split-a-9,2,X(a),Y(row),X(split)-X(a)+.5,H/height+1)
      g.drawImage(src,split+9,sy,a+sw-split-9,2,X(split),Y(row),X(a+sw)-X(split),H/height+1)
    }
    g.globalAlpha=1
    for(let y=bottom;y<(wide?710:1092);y+=3){
      const x=wide?900-56*(y-385)/327:475+46*(y-602)/497
      g.drawImage(src,x-15,y,10,4,X(x-5),Y(y),10*w/width,4*H/height)
    }
  }
  const x=tee?X(start[0]):w*.56,y=tee?Y(start[1]):H*.892
  const size=tee?H/height*(wide?.71:1):Math.min(H/1020,w/790)
  if(!tee)foreground(g,assets.tee,x,y,size,b,w,H,animated)
  if(tee&&animated){
    // Clear the painted address pose and static ball only in the motion plate.
    // Reuse adjacent turf at the same depth so the tee horizon stays fixed.
    const turf=(a,b,t,bottom,source)=>{
      // Feather the edges in source space to avoid visible rectangular seams.
      const sw=b-a,sh=bottom-t,pad=14
      const tile=document.createElement('canvas')
      tile.width=sw+2*pad;tile.height=sh+2*pad
      const paint=tile.getContext('2d')
      paint.drawImage(src,source,t-pad,sw+2*pad,sh+2*pad,0,0,tile.width,tile.height)
      paint.globalCompositeOperation='destination-in'
      for(const [dx,dy] of [[tile.width,0],[0,tile.height]]){
        const v=paint.createLinearGradient(0,0,dx,dy),edge=pad/(dx+dy)
        v.addColorStop(0,'transparent');v.addColorStop(edge,'black')
        v.addColorStop(1-edge,'black');v.addColorStop(1,'transparent')
        paint.fillStyle=v;paint.fillRect(0,0,tile.width,tile.height)
      }
      g.drawImage(tile,X(a-pad),Y(t-pad),X(b+pad)-X(a-pad),Y(bottom+pad)-Y(t-pad))
    }
    if(wide){
      turf(680,798,486,753,935);turf(744,862,612,733,961)
    }else{
      turf(371,462,789,883,560);turf(317,453,844,1158,541);turf(399,544,964,1120,555)
    }
  }
  const face=center(h,b),pinY=Y(pin[1])
  function screen(p){
    const theta=rad(bearing(b.p,p)-face)
    const ratio=dist(b.p,p)/Math.max(1,remain)
    const forward=Math.max(0,Math.cos(theta)*ratio)
    const v=forward>1?pinY-H*.058*(1-1/forward):y-(y-pinY)*(Math.sqrt(forward+.04)-.2)/(Math.sqrt(1.04)-.2)
    const u=clamp(x+(X(pin[0])-x)*clamp(ratio,0,1)+Math.sin(theta)*w*1.35*clamp(ratio*4,0,1),w*.09,w*.91)
    return [u,v]
  }
  // Keep the aim guide behind the standing golfer.
  const turfMask=new Path2D()
  turfMask.rect(0,0,w,H)
  if(!tee){
    const pose=new DOMMatrix().translate(x,y).scale(size).translate(-523,-1102)
    turfMask.addPath(new Path2D(addressMask),pose)
  }
  return shotView({c,w,H,reset,h,b,animated,x,y,size,screen,turfMask})
}

function shotView({c,w,H,reset,h,b,animated,x,y,size,screen,turfMask,scene,dots}){
  let patch
  return {aim(k,a){
    reset()
    const p=target(h,b,k,a),[u,v]=screen(p)
    c.save()
    if(turfMask)c.clip(turfMask,'evenodd')
    let flow=dots?time=>dots(time,c):undefined
    if(putter(k))flow=puttGuide(c,[x,y-6],[u,v],{ballR:3,flow})
    else guide(c,x,y-6,u,v,clamp(H/184,2,3.4))
    landingMark(c,u,v,Math.min(w,H)*.042,.36)
    c.restore()
    function address(){
      golfer(c,x,y,size,{club:k,contactMs:675},0)
      scene.ball(c,x,y-3,Math.max(3.4,size*6))
    }
    if(scene){
      address()
      if(flow)return time=>{flow(time);address()}
    }
    return flow
  },frame(e,t){
    const dt=t-(e.contactMs??0)
    const {p,height,close,approach,drop,landing,flight,i}=trackShot(e,t)
    const [sx,sy]=screen(p)
    let u=mix(sx,w*.5,close),v=mix(sy,H*.61,close)
    const full=h.round&&!e.duff&&!e.hitTree&&!e.whiff&&!putter(e.club)
    const groundZoom=1+.58*approach+(full ? .76*ease((flight-.78)/.22) : 0)
    if(approach>0){
      patch??=landingPlate(h,landing,bearing(b.p,landing),w,H,dist(b.p,landing),scene?.map)
      if(full&&flight>=1){
        // Let the ball move across the turf after landing. Ease back into
        // tracking on long rolls, keeping the same projected ground point.
        const [dx,dy]=patch.project(p)
        u+=w*.29*Math.tanh(dx*groundZoom/(w*.29))
        v+=H*.31*Math.tanh(dy*groundZoom/(H*.31))
      }
    }
    const clearance=Math.max(1,Math.min(v-H*.09,H*(full ? .46 : .33)))
    const lift=clearance*Math.tanh(height*mix(H*.011,Math.min(w,H)/34,close)*(full?1.65:1)/clearance)
    // Keep one projected ball throughout the move from the tee to the landing patch.
    const zoom=1+close*1.8
    if(approach<1){
      c.save()
      c.translate(u,v);c.scale(zoom,zoom);c.translate(-sx,-sy)
      reset()
      if(animated)golfer(c,x,y,size,e,t)
      c.restore()
    }
    if(approach>0){
      c.save();c.globalAlpha=approach
      patch.draw(c,p,u,v,groundZoom);c.restore()
    }
    if((e.whiff&&!e.contactMs)||drop>=1)return
    // Draw the marker once, above both views. The trail fades into the
    // shadow at touchdown, leaving the bounce and roll unobstructed.
    const r=(4.5+close*2)*(1-drop),cy=v-lift+r*drop
    if(dt>0&&lift>1&&i>0){
      const q=e.trace[Math.max(0,i-3)]
      const [ax,ay]=screen(q.slice(1,3))
      const tx=u+clamp((ax-sx)*zoom,-w*.18,w*.18)
      const ty=cy+clamp((ay-sy)*zoom+(height-q[3])*H*.009+approach*H*.09,-H*.14,H*.16)
      const glow=c.createLinearGradient(tx,ty,u,cy)
      glow.addColorStop(0,'#fff9cd00');glow.addColorStop(1,'#fff9cdee')
      c.save();c.globalAlpha=clamp(lift/12,0,1);path(c,tx,ty,u,cy,r*.82,glow);c.restore()
    }
    ellipse(c,u,v,r*1.22,r*.53,'#10211dcc')
    ellipse(c,u,cy,r+1.5,r+1.5,'#122629')
    ellipse(c,u,cy,r,r,'#fff')
    c.lineWidth=1;c.strokeStyle='#fffadd';c.stroke()
  }}
}
