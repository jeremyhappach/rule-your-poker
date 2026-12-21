// Original, data-driven artwork for unranked surveyed holes. All geometry is in
// the card's yard frame. The aerial is never sampled as a gameplay texture.
import {bearing,dist,elevation,grade} from '../../../src/lib/hillCountry/rules.mjs'

const tau=2*Math.PI
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function canvas(w,h){
  const a=document.createElement('canvas')
  a.width=w
  a.height=h
  return a
}
function ellipse(g,x,y,w,h,color,angle=0){
  g.beginPath()
  g.ellipse(x,y,w,h,angle,0,tau)
  g.fillStyle=color
  g.fill()
}
function line(g,a,b,width,color){
  g.beginPath()
  g.moveTo(...a)
  g.lineTo(...b)
  g.strokeStyle=color
  g.lineWidth=width
  g.stroke()
}
function polygon(points){
  const p=new Path2D()
  points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
  p.closePath()
  return p
}
function fade(g,x,y,r,color){
  const a=g.createRadialGradient(x,y,0,x,y,r)
  a.addColorStop(0,color)
  a.addColorStop(1,'#293a1000')
  return a
}

// A single world-space painting for overhead, landing, and player perspectives.
function turf(h){
  const {x:left,y:bottom,width,height}=h.terrain.survey
  const density=7
  const surface=canvas(width*density,height*density)
  const g=surface.getContext('2d',{willReadFrequently:true})
  g.setTransform(density,0,0,density,-left*density,-bottom*density)
  const rand=random(471),top=bottom+height,right=left+width
  g.lineJoin='round'
  g.fillStyle='#73913d'
  g.fillRect(left,bottom,width,height)
  for(let j=0;j<620;j++){
    const x=left+width*rand(),y=bottom+height*rand(),r=3+rand()*23
    ellipse(g,x,y,r,r,fade(g,x,y,r,j%3?'#1f542451':'#fbd55466'))
  }
  function mow(a,base,edge,pitch,angle){
    const p=polygon(a)
    g.strokeStyle=edge
    g.lineWidth=pitch*.36
    g.stroke(p)
    g.fillStyle=base
    g.fill(p)
    g.save()
    g.clip(p)
    g.rotate(angle)
    for(let y=-200;y<500;y+=pitch*2){
      g.fillStyle='#fbffb124'
      g.fillRect(-500,y,1000,pitch)
      g.fillStyle='#214a240b'
      g.fillRect(-500,y+pitch,1000,pitch)
    }
    g.rotate(Math.PI/2)
    for(let y=-430;y<430;y+=pitch*2){
      g.fillStyle='#d7f9ac12'
      g.fillRect(-500,y,1000,pitch)
    }
    g.restore()
  }
  mow(h.fairway,'#85ae47','#598033',8,.36)
  mow(h.scene.deck,'#97b957','#517539',3,.13)
  mow(h.green,'#b3cc5d','#729841',3.5,-.42)
  for(const a of h.sand){
    const p=polygon(a)
    g.lineWidth=1.38
    g.strokeStyle='#4b702f'
    g.stroke(p)
    g.lineWidth=.67
    g.strokeStyle='#99733b'
    g.stroke(p)
    g.fillStyle='#ffe3a5'
    g.fill(p)
    g.save()
    g.clip(p)
    g.translate(.25,-.52)
    g.lineWidth=.88
    g.strokeStyle='#bb8b54'
    g.stroke(p)
    g.restore()
  }
  for(const [x,y,r] of h.scene.crowns){
    ellipse(g,x+r*.48,y+r*.54,r*1.2,r*.82,'#17342158',.7)
    ellipse(g,x+r*.21,y+r*.14,r*.92,r*.86,'#162b2154')
  }
  // Shade the survey in its own coordinate system, including the cross-slope.
  const light=new Float32Array(width*height)
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const [sx,sy]=grade(h,[left+i,bottom+j])
    light[j*width+i]=clamp(sx*2.5+sy*1.35,-30,29)
  }
  const img=g.getImageData(0,0,surface.width,surface.height),px=img.data
  for(let j=0;j<surface.height;j++){
    const y=j/density,v=Math.min(height-2,Math.floor(y)),b=Math.min(1,y-v)
    for(let i=0;i<surface.width;i++){
      const x=i/density,u=Math.min(width-2,Math.floor(x)),a=Math.min(1,x-u)
      const t=v*width+u,o=(j*surface.width+i)*4
      const shade=(1-b)*((1-a)*light[t]+a*light[t+1])+b*((1-a)*light[t+width]+a*light[t+width+1])
      const s=shade+13*(rand()+rand()-1)+3*Math.sin(x*2.7+y*.6)+2*Math.sin(x*.5-y*.9)
      px[o]+=s
      px[o+1]+=s*.88
      px[o+2]+=s*.36
    }
  }
  g.putImageData(img,0,0)
  // Feather the terrain survey into unmarked grass outside the playing area.
  const grass=canvas(600,600),brush=grass.getContext('2d')
  brush.fillStyle='#738e36'
  brush.fillRect(0,0,600,600)
  for(let i=0;i<170;i++){
    const x=rand()*600,y=rand()*600,r=8+rand()*110
    for(const u of [x,x<300?x+600:x-600])for(const v of [y,y<300?y+600:y-600]){
      ellipse(brush,u,v,r,r,fade(brush,u,v,r,i%3?'#30582555':'#ffd76955'))
    }
  }
  const tile=brush.getImageData(0,0,600,600)
  for(let i=0;i<tile.data.length;i+=4){
    const a=(rand()-.5)*24
    for(let j=0;j<3;j++)tile.data[i+j]+=a
  }
  brush.putImageData(tile,0,0)
  g.resetTransform()
  g.globalCompositeOperation='destination-in'
  for(const [x,y] of [[surface.width,0],[0,surface.height]]){
    const v=g.createLinearGradient(0,0,x,y),edge=72/(x+y)
    v.addColorStop(0,'transparent');v.addColorStop(edge,'black')
    v.addColorStop(1-edge,'black');v.addColorStop(1,'transparent')
    g.fillStyle=v
    g.fillRect(0,0,surface.width,surface.height)
  }
  return {surface,left,bottom,width,height,px,density,grass,ambient:tile.data}
}

// Crown positions are traced groups. Radius controls only the painted silhouette.
// No species or measured height is implied, and there is no collision tree here.
function crown(seed){
  const tile=canvas(240,220),g=tile.getContext('2d'),rand=random(seed*3491+6)
  const colors=['#173924','#20492d','#2f6033','#4c792e','#739438','#98b23a','#c9cd59','#e4da7b']
  const tufts=Array.from({length:65},()=>{
    const t=rand()*tau,r=Math.sqrt(rand())
    return [120+77*r*Math.cos(t),110+63*r*Math.sin(t),17+rand()*22]
  }).sort(([x,y],[u,v])=>u+v-x-y)
  for(const [x,y,r] of tufts){
    const tone=(227-x-y)/67+1.25
    ellipse(g,x,y,r,r*.94,colors[clamp(Math.floor(tone),0,3)])
    for(let j=0;j<170;j++){
      const theta=rand()*tau,d=Math.sqrt(rand()),u=d*Math.cos(theta),v=d*Math.sin(theta)
      const color=colors[clamp(Math.round(tone+rand()*1.7-1.9*u-1.5*v),0,7)]
      const size=.5+rand()*3.2
      ellipse(g,x+u*r,y+v*r,size,size*.66,color,theta)
    }
  }
  return tile
}

function ball(g,x,y,r){
  const light=g.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r)
  light.addColorStop(0,'#fff')
  light.addColorStop(.62,'#fbfcf2')
  light.addColorStop(1,'#b2c5d3')
  ellipse(g,x,y,r,r,light)
  if(r>9)for(let j=0;j<74;j++){
    const t=2.4*j,d=r*.92*Math.sqrt(j/74)
    ellipse(g,x+d*Math.cos(t),y+d*Math.sin(t),r*.07,r*.046,'#70839b44',t)
  }
}

// The player camera compresses depth for a portrait sightline. The same
// projection is used for each ground sample, the flag, aim and saved trace.
export function lens(h,b,w,H){
  const tee=b.ground==='tee'
  const face=tee?bearing(h.scene.route[0],h.scene.route[1]):bearing(b.p,h.pin)
  const az=face*Math.PI/180,co=Math.cos(az),si=Math.sin(az)
  const remain=Math.max(6,dist(b.p,h.pin)),z0=elevation(h,b.p)
  const near=clamp(remain*.14,5,10),sweep=remain*.41+6
  const widthFactor=Math.min(1.12,Math.max(.64,w/H))
  const aperture=widthFactor*(.48+16/(remain+16))
  const x=w*.55,y=H*.865
  const groundScale=H*.55*(remain+sweep)/remain
  const heightScale=H*1.6/(remain+45)
  const span=d=>Math.max(near*.6,near+aperture*d)
  const ordinate=d=>d>remain?H*(.315-.105*(d-remain)/(d-remain+remain*.54)):
    y-groundScale*d/Math.max(sweep*.61,sweep+d)
  const middle=d=>x-w*.05*clamp(d/remain,0,1)
  const relative=([u,v])=>[(u-b.p[0])*co-(v-b.p[1])*si,(u-b.p[0])*si+(v-b.p[1])*co]
  const screen=p=>{
    const [across,d]=relative(p)
    return [middle(d)+w*across/span(d),ordinate(d)-(elevation(h,p)-z0)*heightScale]
  }
  return {x,y,relative,screen,ordinate,span,middle,co,si,z0,heightScale,remain,sweep}
}

export async function surveyScene(){
  const image=new Image(),tree=new Image()
  image.src='/prairie-sky.png'
  tree.src='/canopy.png'
  await Promise.all([image.decode(),tree.decode()])
  let hash,paint
  const crowns=new Map()
  const leaves=i=>{
    if(!crowns.has(i))crowns.set(i,crown(i))
    return crowns.get(i)
  }
  function texture(h){
    if(hash!==h.hash){
      paint=turf(h)
      hash=h.hash
    }
    return paint
  }
  function sky(g,w,H){
    g.drawImage(image,0,0,w,H)
  }
  function map(g,h){
    const {surface,left,bottom,width,height,grass}=texture(h)
    const pattern=g.createPattern(grass,'repeat')
    pattern.setTransform(new DOMMatrix().scale(.27))
    g.fillStyle=pattern
    g.fillRect(-1000,-1000,2000,2000)
    g.drawImage(surface,left,bottom,width,height)
    h.scene.crowns.forEach(([x,y,r],i)=>g.drawImage(leaves(i),x-r,y-r,r*2,r*2))
    for(const t of h.tees){
      const color={Black:'#192531',White:'#fffce0',Gold:'#ffbf29',Red:'#dc4222'}[t.name]
      for(const side of [-1,1])ellipse(g,t.at[0]+3*side,t.at[1],.89,.89,color)
    }
  }
  function view(g,w,H,h,b){
    const camera=lens(h,b,w,H)
    const {x,y,relative,screen,ordinate,span,middle,co,si,z0,heightScale,remain,sweep}=camera
    const size=Math.min(H/1040,w/785)
    const rand=random(1031)
    const {surface,left,bottom,width,height,px,density,ambient}=texture(h)
    const W=g.canvas.width,V=g.canvas.height
    sky(g,w,H*.25)
    // Render back to front, projecting a strip of the surveyed terrain at
    // each depth. The far fade is open grass, with no invented skyline.
    const raster=g.createImageData(W,V),out=raster.data
    const last=Int32Array.from({length:W},(_,i)=>Math.round(V*(.225+.004*Math.sin(i/W*9)+.0015*Math.sin(i/W*27))))
    const far=remain*2.4+40
    const steps=Math.ceil(V*.96)
    const cols=Math.max(24,Math.ceil(w/5))
    const heights=new Float32Array(cols+1)
    for(let row=0;row<=steps;row++){
      const t=row/steps
      const d=(far+sweep)*Math.pow(sweep*.70/(far+sweep),t)-sweep
      const widthAt=span(d),center=middle(d)/w,base=ordinate(d)
      const originX=b.p[0]+d*si-center*widthAt*co
      const originY=b.p[1]+d*co+center*widthAt*si
      const u=widthAt*co,v=-widthAt*si
      const fade=clamp((d-remain)/(far-remain),0,1)
      for(let i=0;i<=cols;i++){
        const p=[originX+u*i/cols,originY+v*i/cols]
        const dy=(elevation(h,p)-z0)*heightScale
        heights[i]=(base-(1-fade)*dy)*V/H
      }
      const mist=fade*.53+clamp(d/1400,0,.16)
      for(let j=0;j<W;j++){
        const f=j/W,k=f*cols,a=k|0
        const end=clamp(Math.round(heights[a]+(k-a)*(heights[a+1]-heights[a])),0,V)
        const start=last[j]
        last[j]=end
        if(end<=start)continue
        const tx=originX+u*f-left,ty=originY+v*f-bottom
        const ix=clamp(Math.floor(tx*density),0,surface.width-1)
        const iy=clamp(Math.floor(ty*density),0,surface.height-1)
        const src=(iy*surface.width+ix)*4
        const mix=clamp(Math.min(tx,ty,width-tx,height-ty)*.095,0,1)
        const column=(Math.floor(tx*4)%600+600)%600
        const rowIndex=(Math.floor(ty*4)%600+600)%600
        const ambientIndex=4*(column+600*rowIndex)
        const grain=(rand()-.5)*10
        const light=1-.44*(f-.46)**2-.19*Math.max(0,1-d/12)
        const tone=((1-mist)*light)
        const r=(px[src]*mix+ambient[ambientIndex]*(1-mix))*tone+mist*230+grain
        const green=(px[src+1]*mix+ambient[ambientIndex+1]*(1-mix))*tone+mist*216+grain
        const blue=(px[src+2]*mix+ambient[ambientIndex+2]*(1-mix))*tone+mist*165+grain*.53
        for(let l=start;l<end;l++){
          const n=(l*W+j)*4
          const noise=(rand()-.5)*(12+24*Math.max(0,l/V-.56))
          out[n]=r+noise;out[n+1]=green+noise;out[n+2]=blue+noise*.4;out[n+3]=255
        }
      }
    }
    const ground=canvas(W,V)
    ground.getContext('2d').putImageData(raster,0,0)
    g.drawImage(ground,0,0,w,H)
    // Warm, low strips of distant open turf in the atmospheric haze.
    for(let layer=0;layer<3;layer++){
      const baseline=H*(.217+layer*.009)
      const wash=g.createLinearGradient(0,baseline-H*.006,0,baseline+H*.027)
      wash.addColorStop(0,['#69796386','#768348ad','#7d8c47bd'][layer])
      wash.addColorStop(1,'#e4d99e00')
      g.fillStyle=wash
      g.beginPath()
      for(let i=0;i<=w;i++){
        const u=i/w
        g.lineTo(i,baseline+H*(.006*Math.sin(6*u+layer*2)+.002*Math.cos(21*u+layer))+.6*rand())
      }
      g.lineTo(w,baseline+H*.03);g.lineTo(0,baseline+H*.03);g.fill()
    }
    // Painted grass tufts near the camera break up the survey grid.
    for(let j=0;j<23000;j++){
      const f=rand(),u=rand()*w,v=H*(1-f*.55),s=(.35+rand())*(1-.75*f)
      g.fillStyle=j%3===0?'#172d1870':'#ffec903d'
      g.fillRect(u,v,s,s*(.67+rand()))
    }
    const sorted=h.scene.crowns.map(([u,v,r],i)=>({p:[u,v],r,i,d:relative([u,v])[1]})).sort((a,b)=>b.d-a.d)
    for(const {p,r,i,d} of sorted){
      const [u,v]=screen(p),s=w*r/span(d)
      if(d<=0||u+s<0||u-s>w)continue
      const treeH=Math.min(s*2.1,H*.28)
      g.save()
      g.globalAlpha=clamp(1-d/750,.62,1)
      g.translate(u,v)
      if(i%3===0)g.scale(-1,1)
      g.drawImage(tree,-s*.94,-treeH*.97,s*2,treeH)
      g.restore()
    }
    const [fx,fy]=screen(h.pin)
    const pole=clamp(3.3*w/span(remain),H*.068,H*.25)
    ellipse(g,fx,fy,pole*.082,pole*.028,'#324719')
    line(g,[fx,fy],[fx,fy-pole],2.8,'#553725')
    line(g,[fx-.5,fy],[fx-.5,fy-pole],1.45,'#fffdec')
    g.fillStyle='#d93227'
    g.beginPath()
    g.moveTo(fx,fy-pole)
    g.quadraticCurveTo(fx+pole*.19,fy-pole*1.04,fx+pole*.45,fy-pole*.88)
    g.lineTo(fx,fy-pole*.76)
    g.fill()
    if(b.ground==='tee'){
      const color={Black:'#202430',White:'#fffde8',Gold:'#ffc32d',Red:'#cc341d'}[h.tee.name]
      for(const side of [-1,1]){
        const [u,v]=screen([h.tee.at[0]+3*side,h.tee.at[1]])
        ellipse(g,u+3,v+3,7,2,'#1b2d1366')
        ellipse(g,u,v,4.4,4.3,color)
        ellipse(g,u-1.4,v-1.7,1.9,1.4,'#ffffffa1')
      }
    }
    return {x,y,size,screen}
  }
  return {view,sky,map,ball,poster:image.src}
}
