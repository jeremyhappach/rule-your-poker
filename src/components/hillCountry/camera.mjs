import {dist,bearing,project} from '../../lib/hillCountry/rules.mjs'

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
  const g=base.getContext('2d'),c=canvas.getContext('2d')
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
function putting(canvas,h,b,atlas){
  const {g,c,w,H,reset}=layer(canvas)
  const distance=dist(b.p,h.pin),feet=distance*3
  const {ballY,ballR,cupY,cupR,reach}=greenLens(w,H,feet)
  const x=w/2,az=rad(center(h,b)),co=Math.cos(az),si=Math.sin(az)
  const basis=p=>[(p[0]-b.p[0])*co-(p[1]-b.p[1])*si,(p[0]-b.p[0])*si+(p[1]-b.p[1])*co]
  const depth=feet/(feet+14)
  const position=([dx,dy])=>{
    const f=dy/Math.max(distance,.001),z=Math.max(.3,1+f*depth)
    return [x+dx*reach*1.7/(Math.max(distance,.001)*z),ballY-reach*f*(1+depth)/z]
  }
  // Read the original green as an atlas: distant scenery, green surface,
  // ball and pin are separate drawing passes, independent of the old HUD.
  const sky=Math.min(cupY*.68,H*(.32-.24*depth))
  const sx=Math.min(928,Math.max(325,355*w/sky))
  const skyTop=clamp(514-sky*sx/w,158,239)
  g.drawImage(atlas,468-sx/2,skyTop,sx,514-skyTop,0,0,w,sky+1)
  const ground=H-sky
  g.drawImage(atlas,0,514,941,693,0,sky,w,ground)
  // Tile clean side turf under the dynamic ball and target. The source plate
  // has a baked guide in the centre, which must never remain when aim changes.
  const patch=(x1,x2,y1,y2,source)=>g.drawImage(atlas,source,y1,x2-x1,y2-y1,x1*w/941,sky+(y1-514)*ground/693,(x2-x1)*w/941,(y2-y1)*ground/693)
  patch(395,468,514,613,321)
  patch(468,540,514,613,541)
  patch(453,487,610,1022,425)
  patch(264,546,1014,1135,548)
  const fade=g.createLinearGradient(0,sky,0,H)
  fade.addColorStop(0,'#597c1c25');fade.addColorStop(.45,'#73831911');fade.addColorStop(1,'#23320946')
  g.fillStyle=fade;g.fillRect(0,sky,w,ground)
  const stem=clamp(cupR*.105,1.6,5)
  ellipse(g,x,cupY,cupR*1.28,cupR*.51,'#ffe07b5c')
  ellipse(g,x,cupY,cupR*1.05,cupR*.42,'#fff4b0')
  ellipse(g,x,cupY,cupR,cupR*.36,'#152012')
  path(g,x,sky-1,x,cupY,stem+1.6,'#543b21')
  path(g,x,sky-1,x,cupY,stem,'#f8ebcf')
  function ball(u,v,r){
    ellipse(c,u-r*.55,v+r*.68,1.45*r,.39*r,'#17220fc4')
    c.save();c.beginPath();c.arc(u,v,r,0,tau);c.clip()
    c.drawImage(atlas,423,1020,95,95,u-r,v-r,2*r,2*r)
    c.restore()
  }
  return {
    aim(k,a){
      reset()
      const theta=rad(a-center(h,b))
      const [u,v]=position([distance*Math.sin(theta),distance*Math.cos(theta)])
      guide(c,x,ballY,u,v,clamp(ballR*.17,2,4))
      ball(x,ballY,ballR)
      return [u,v]
    },
    frame(e,t){
      reset()
      const trace=e.trace,last=trace.at(-1)
      if(t>=last[0]&&e.holed)return
      const i=trace.findIndex(q=>q[0]>t)
      const p=i>0?trace[i-1]:last,q=i>0?trace[i]:last
      const f=(t-p[0])/(q[0]-p[0]||1)
      const [u,v]=position(basis([p[1]+(q[1]-p[1])*f,p[2]+(q[2]-p[2])*f]))
      ball(u,v,ballR*clamp(1-(ballY-v)/reach*.58,.28,1))
    }
  }
}

// Sprite coordinates in the approved 941 × 1672 portrait painting.
const golfer='M408 816Q419 787 446 807L448 822Q459 831 443 832L427 853L434 874L423 907L423 965L429 980L425 990L405 980L391 947L385 954L397 1011L402 1038L381 1096L402 1104L402 1113L379 1116L411 1132L411 1142L347 1145L350 1115L335 1111L344 1030L326 950L334 920L362 863L378 841L402 833Z'
function foreground(g,tee,x,y,s,b,w,H){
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
  path(g,421,982,510,1105,4,'#142124')
  path(g,428,990,506,1099,1.6,'#e6dabc')
  g.save();g.clip(new Path2D(golfer));g.drawImage(tee,0,0);g.restore()
  ellipse(g,515,1106,13,6,'#172127')
  ellipse(g,527,1099,6,6,'#fffceb')
  g.restore()
}

export function playerCamera(canvas,h,b,assets){
  if(b.ground==='green')return putting(canvas,h,b,assets.green)
  const {g,c,w,H,reset}=layer(canvas)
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
  if(!tee)foreground(g,assets.tee,x,y,Math.min(H/1020,w/790),b,w,H)
  const face=center(h,b),pinY=Y(pin[1])
  function screen(p){
    const theta=rad(bearing(b.p,p)-face)
    const ratio=dist(b.p,p)/Math.max(1,remain)
    const forward=Math.max(0,Math.cos(theta)*ratio)
    const v=forward>1?pinY-H*.058*(1-1/forward):y-(y-pinY)*Math.pow(forward,.60)
    const u=clamp(x+(X(pin[0])-x)*clamp(ratio,0,1)+Math.sin(theta)*w*1.35*clamp(ratio*4,0,1),w*.09,w*.91)
    return [u,v]
  }
  return {aim(k,a){
    reset()
    const [u,v]=screen(project(h,b,k,a))
    const rx=clamp((y-v)*.21,w*.055,w*.155),ry=Math.max(5,rx*.21)
    guide(c,x,y-6,u,v,clamp(H/184,2,3.4))
    c.save();c.shadowColor='#ffb129';c.shadowBlur=7
    ellipse(c,u,v,rx,ry,'#ffdf654a');c.lineWidth=1.7;c.strokeStyle='#fff0ae';c.stroke();c.restore()
    return [u,v]
  },frame(e,t){
    reset()
    const trail=[]
    let previous=e.trace[0],u=x,v=y,z=0
    for(const pt of e.trace){
      const f=Math.min(1,(t-previous[0])/(pt[0]-previous[0]||1))
      const pos=pt.map((n,i)=>previous[i]+(n-previous[i])*f)
      if(dist(b.p,pos.slice(1))>.001)[u,v]=screen(pos.slice(1))
      z=Math.min(H*.23,pos[3]*H*.008)
      trail.push([u,v-z])
      if(pt[0]>t)break
      previous=pt
    }
    if(e.whiff||e.holed&&t>=e.trace.at(-1)[0])return
    c.beginPath();trail.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b))
    c.lineWidth=2;c.strokeStyle='#fff6bd9c';c.stroke()
    ellipse(c,u,v,5,2.5,'#17211295')
    ellipse(c,u,v-z,4.5,4.5,'#fff');c.lineWidth=1;c.strokeStyle='#30472d';c.stroke()
  }}
}
