// Original, data-driven artwork for surveyed holes. All geometry is in
// the card's yard frame. The aerial is never sampled as a gameplay texture.
import {bearing,dist,elevation} from '../../../src/lib/hillCountry/rules.mjs'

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

// Never substitute the context grid for an in-bounds game elevation. Blend
// across the outer survey margin and continue onto the same DEM beyond it.
const contexts=new WeakMap()
export function ground(h,[x,y]){
  const grid=h.terrain.survey
  const edge=Math.min(x-grid.x,y-grid.y,grid.x+grid.width-1-x,grid.y+grid.height-1-y)
  if(edge>=3)return elevation(h,[x,y])
  const context=h.scene.surroundings
  let samples=contexts.get(context)
  if(!samples){
    samples=new DataView(Uint8Array.from(atob(context.yards256),c=>c.charCodeAt(0)).buffer)
    contexts.set(context,samples)
  }
  const {width,height,step}=context
  const a=clamp((x-context.x)/step,0,width-1),b=clamp((y-context.y)/step,0,height-1)
  const i=Math.min(width-2,Math.floor(a)),j=Math.min(height-2,Math.floor(b))
  const sample=(u,v)=>samples.getInt16((u+v*width)*2,true)/256
  const row=v=>sample(i,v)*(1-a+i)+sample(i+1,v)*(a-i)
  const z=row(j)*(1-b+j)+row(j+1)*(b-j)
  if(edge<=1)return z
  return z+(elevation(h,[x,y])-z)*(edge-1)/2
}

// The direction is shared by the actual camera and its aerial annotation.
export function teeBearing(h){
  return bearing(h.scene.route[0],h.scene.route[1])
}
export function aerialPixel(h,[x,y]){
  const [right,forward,origin]=h.scene.toPixel
  return origin.map((v,i)=>v+x*right[i]+y*forward[i])
}

// A single world-space painting for overhead, landing, and player perspectives.
function turf(h,density){
  const {x:left,y:bottom,width:cols,height:rows,step}=h.scene.surroundings
  const width=(cols-1)*step,height=(rows-1)*step
  const surface=canvas(width*density,height*density)
  const g=surface.getContext('2d',{willReadFrequently:true})
  g.setTransform(density,0,0,density,-left*density,-bottom*density)
  const rand=random(471)
  g.lineJoin='round'
  g.fillStyle=h.scene.roughTint??'#668b3f'
  g.fillRect(left,bottom,width,height)
  for(let j=0;j<2020;j++){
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
  function pavement(points,width,border,body,rim){
    const p=new Path2D()
    p.moveTo(...points[0])
    // Keep the traced centers fixed. Smooth only the joins of the pavement.
    for(let i=1;i<points.length;i++){
      const a=points[Math.max(0,i-2)],b=points[i-1],c=points[i],d=points[Math.min(points.length-1,i+1)]
      p.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,
        c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,...c)
    }
    g.lineCap='round'
    for(const [w,color] of [[width+1.1,'#27361d45'],[width+.5,border],[width,rim],[width-.4,body]]){
      g.strokeStyle=color
      g.lineWidth=w
      g.stroke(p)
    }
  }
  for(const road of h.scene.roads??[h.scene.road])pavement(road,7.1,'#73785f','#aeafa1','#c7c8ae')
  for(const path of h.scene.paths)pavement(path,2.45,'#6b6949','#bcad94','#e8d6b5')

  for(const track of h.scene.railways??[]){
    pavement(track,5,'#706c59','#918774','#ae9b84')
    const bed=new Path2D()
    track.forEach(([x,y],i)=>i?bed.lineTo(x,y):bed.moveTo(x,y))
    g.save()
    g.strokeStyle='#563f32';g.lineWidth=3.1;g.setLineDash([.32,.65]);g.stroke(bed)
    g.setLineDash([]);g.strokeStyle='#49433d';g.lineWidth=1.8;g.stroke(bed)
    g.strokeStyle='#897866';g.lineWidth=1.25;g.stroke(bed)
    g.restore()
  }
  mow(h.fairway,'#89b64f','#5c8a38',8,.36)
  for(const island of h.fairwayIslands??[])mow(island,'#89b64f','#5c8a38',8,.36)
  for(const deck of h.scene.decks??[h.scene.deck])mow(deck,'#9ec35e','#577e3c',3,.13)
  mow(h.green,'#b4d367','#759946',3.5,-.42)
  // Extend traced banks beyond the playable bounds to the edge of the view.
  for(const a of h.scene.waterways??h.water){
    const p=polygon(a)
    if(h.scene.hazardSurface==='wooded'){
      g.save()
      g.fillStyle='#375637'
      g.fill(p)
      g.setLineDash([2,1])
      g.lineWidth=.85
      g.strokeStyle='#dd563c'
      g.stroke(p)
      g.restore()
      continue
    }
    g.lineWidth=1.75
    g.strokeStyle='#4a6835'
    g.stroke(p)
    g.lineWidth=.65
    g.strokeStyle='#c2ad75'
    g.stroke(p)
    g.save()
    g.clip(p)
    const xs=a.map(v=>v[0]),ys=a.map(v=>v[1])
    const low=Math.min(...ys),high=Math.max(...ys),west=Math.min(...xs),span=Math.max(...xs)-west
    const lake=g.createLinearGradient(0,low,0,high)
    lake.addColorStop(0,'#20585b');lake.addColorStop(.48,'#407d84');lake.addColorStop(1,'#8db6ae')
    g.fillStyle=lake;g.fill(p)
    for(let i=0;i<1200;i++){
      const u=west+rand()*span,v=low+rand()*(high-low)
      line(g,[u,v],[u+rand()*2.8,v+.04],.15,i%3?'#d7fff530':'#043c4350')
    }
    g.restore()
  }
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
    // Shadow direction follows the supplied photograph.
    ellipse(g,x+r*.84,y-r*.92,r*1.6,r*.83,fade(g,x+r*.84,y-r*.92,1.8*r,'#142f2380'),-.77)
    for(let j=0;j<18;j++){
      const u=x+r*(.15+rand()*1.65),v=y-(u-x)+r*(rand()-.5)*1.18
      ellipse(g,u,v,r*(.32+rand()*.47),r*.41,'#112d222b',-.77)
    }
    ellipse(g,x,y,r*.42,r*.23,'#122c1b77',-.7)
  }
  // Shade the survey in its own coordinate system, including the cross-slope.
  const light=new Float32Array(width*height)
  const elevations=new Float32Array(width*height)
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    elevations[j*width+i]=ground(h,[left+i,bottom+j])
  }
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const t=j*width+i
    const sx=elevations[t+(i<width-1?1:0)]-elevations[t-(i>0?1:0)]
    const sy=elevations[t+(j<height-1?width:0)]-elevations[t-(j>0?width:0)]
    // A low light across the slope makes the right bank and valley readable.
    light[t]=clamp(sx*159-sy*84,-34,32)
  }
  const img=g.getImageData(0,0,surface.width,surface.height),px=img.data
  for(let j=0;j<surface.height;j++){
    const y=j/density,v=Math.min(height-2,Math.floor(y)),b=Math.min(1,y-v)
    for(let i=0;i<surface.width;i++){
      const x=i/density,u=Math.min(width-2,Math.floor(x)),a=Math.min(1,x-u)
      const t=v*width+u,o=(j*surface.width+i)*4
      const shade=(1-b)*((1-a)*light[t]+a*light[t+1])+b*((1-a)*light[t+width]+a*light[t+width+1])
      const s=shade+13*(rand()+rand()-1)+2*Math.sin(x*2.7+y*.6)+2*Math.sin(x*.5-y*.9)
      px[o]+=s
      px[o+1]+=s*.88
      px[o+2]+=s*.31
    }
  }
  g.putImageData(img,0,0)
  // Feather the terrain survey into unmarked grass outside the playing area.
  const grass=canvas(600,600),brush=grass.getContext('2d')
  brush.fillStyle=h.scene.roughTint??'#65883d'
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
  const face=tee?teeBearing(h):bearing(b.p,h.pin)
  const az=face*Math.PI/180,co=Math.cos(az),si=Math.sin(az)
  const remain=Math.max(6,dist(b.p,h.pin)),z0=elevation(h,b.p)
  const near=clamp(remain*.16,5,10),sweep=remain*.57+6
  const widthFactor=clamp(w/H/.68,.97,1.55)
  const approach=clamp((210-remain)/140,0,1)
  const x=w*.55,y=H*.865
  const groundScale=H*.515*(remain+sweep)/remain
  const heightScale=H*(4.6-1.34*approach)/(remain+128)
  const span=d=>widthFactor*Math.max(near*.6,near+d*(.36+(.21+.71*approach)/(1+Math.max(0,d)/100)))
  const far=remain+205
  // Preserve the playable foreground scale. Beyond the cup, perspective from
  // an elevated chase camera lets the green obscure the road on its far side.
  // Both height and baseline use the same ratio, including for tree roots.
  const horizon=.336-.062*approach
  const eye=6.4-2.8*approach
  const beyond=d=>clamp((d-remain-118)/(far-remain-118),0,1)**2
  const ordinate=d=>d>remain?
    (H*.35-heightScale*eye*(d-remain)/d)*(1-beyond(d))+H*horizon*beyond(d):
    y-groundScale*d/Math.max(sweep*.61,sweep+d)
  const lift=d=>heightScale*Math.min(1,remain/Math.max(1,d))*(1-beyond(d))
  const middle=d=>x-w*(.05-.06*approach)*clamp(d/remain,0,1)
  const relative=([u,v])=>[(u-b.p[0])*co-(v-b.p[1])*si,(u-b.p[0])*si+(v-b.p[1])*co]
  const screen=p=>{
    const [across,d]=relative(p)
    return [middle(d)+w*across/span(d),ordinate(d)-(ground(h,p)-z0)*lift(d)]
  }
  return {x,y,relative,screen,ordinate,span,middle,co,si,z0,lift,remain,sweep,far,horizon}
}

export async function surveyScene(skyImage='/prairie-sky.png',treeImage='/canopy.png',density=5){
  const image=new Image(),tree=new Image()
  image.src=skyImage
  tree.src=treeImage
  await Promise.all([image.decode(),tree.decode()])
  let hash,paint
  const crowns=new Map()
  const leaves=i=>{
    i=i%9
    if(!crowns.has(i))crowns.set(i,crown(i))
    return crowns.get(i)
  }
  function texture(h){
    const key=h.hash+':'+h.number
    if(hash!==key){
      paint=turf(h,density)
      hash=key
    }
    return paint
  }
  function sky(g,w,H){
    g.drawImage(image,0,0,w,H)
  }
  function map(g,h){
    const {surface,left,bottom,width,height,grass}=texture(h)
    const pattern=g.createPattern(grass,'repeat')
    // Cover the whole visible plate even at the widest survey zoom.
    g.save()
    pattern.setTransform(g.getTransform().scale(.27))
    g.resetTransform()
    g.fillStyle=pattern
    g.fillRect(0,0,g.canvas.width,g.canvas.height)
    g.restore()
    g.drawImage(surface,left,bottom,width,height)
    h.scene.crowns.forEach(([x,y,r],i)=>g.drawImage(leaves(i),x-r,y-r,r*2,r*2))
    for(const t of h.tees){
      if(t.name==='Black-Blue')continue // Combo reuses an existing set of markers.
      const color={Blue:'#3183ec',Chairman:'#da8850',Green:'#125c40',Black:'#192531',White:'#fffce0',Gold:'#ffbf29',Red:'#dc4222'}[t.name]
      for(const side of [-1,1])ellipse(g,t.at[0]+3*side,t.at[1],.89,.89,color)
    }
  }
  function view(g,w,H,h,b,panorama=false){
    const camera=lens(h,b,w,H)
    const {x,y,relative,screen,ordinate,span,middle,co,si,z0,lift,remain,sweep,far,horizon}=camera
    const size=Math.min(H/1040,w/785)*(1+.12*clamp((110-remain)/95,0,1))
    const rand=random(1031)
    const {surface,left,bottom,width,height,px,density,ambient}=texture(h)
    // Sample narrow pavement across at least two scanlines per CSS pixel.
    const W=g.canvas.width,V=Math.max(g.canvas.height,2*H)
    sky(g,w,H*(horizon+.018))
    // Render back to front, projecting a strip of the surveyed terrain at
    // each depth. The far fade is open grass, with no invented skyline.
    const raster=g.createImageData(W,V),out=raster.data
    const last=new Int32Array(W).fill(Math.round(V*horizon))
    const steps=Math.ceil(V*1.36)
    const cols=Math.max(36,Math.ceil(w/4))
    const heights=new Float32Array(cols+1)
    for(let row=0;row<=steps;row++){
      const t=row/steps
      const d=(far+sweep)*Math.pow(sweep*.70/(far+sweep),t)-sweep
      const widthAt=span(d),center=middle(d)/w,base=ordinate(d)
      const originX=b.p[0]+d*si-center*widthAt*co
      const originY=b.p[1]+d*co+center*widthAt*si
      const u=widthAt*co,v=-widthAt*si
      const fade=clamp((d-remain)/(far-remain),0,1)
      const liftAt=lift(d)
      for(let i=0;i<=cols;i++){
        const p=[originX+u*i/cols,originY+v*i/cols]
        const dy=(ground(h,p)-z0)*liftAt
        heights[i]=(base-dy)*V/H
      }
      const mist=fade**1.45*.69+clamp(d/1800,0,.17)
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
        const grain=(rand()-.5)*10*(1-mist)
        const light=1-.48*(f-.46)**2-.19*Math.max(0,1-d/12)
        const tone=((1-mist)*light)
        const r=(px[src]*mix+ambient[ambientIndex]*(1-mix))*tone+mist*211+grain
        const green=(px[src+1]*mix+ambient[ambientIndex+1]*(1-mix))*tone+mist*210+grain
        const blue=(px[src+2]*mix+ambient[ambientIndex+2]*(1-mix))*tone+mist*179+grain*.53
        for(let l=start;l<end;l++){
          const n=(l*W+j)*4
          const noise=(rand()-.5)*(12+24*Math.max(0,l/V-.56))*(1-mist)
          out[n]=r+noise;out[n+1]=green+noise;out[n+2]=blue+noise*.4;out[n+3]=255
        }
      }
    }
    const plate=canvas(W,V)
    plate.getContext('2d').putImageData(raster,0,0)
    g.drawImage(plate,0,0,w,H)
    const haze=g.createLinearGradient(0,H*(horizon-.014),0,H*(horizon+.02))
    haze.addColorStop(0,'#ffe6ae00')
    haze.addColorStop(.36,'#ffe2aba8')
    haze.addColorStop(1,'#f1e3c100')
    g.fillStyle=haze
    g.fillRect(0,H*(horizon-.014),w,H*.034)
    // Painted grass tufts near the camera break up the survey grid.
    for(let j=0;j<23000;j++){
      const f=rand(),u=rand()*w,v=H*(1-f*.55),s=(.35+rand())*(1-.75*f)
      g.fillStyle=j%3===0?'#172d1870':'#ffec903d'
      g.fillRect(u,v,s,s*(.67+rand()))
    }
    const sorted=h.scene.crowns.map(([u,v,r],i)=>({p:[u,v],r,i,d:relative([u,v])[1]})).sort((a,b)=>b.d-a.d)
    for(const {p,r,i,d} of sorted){
      const [u,v]=screen(p)
      // A nearby canopy can grow beyond the frame. Limit the entire tree
      // about its trunk instead of flattening just its vertical dimension.
      const aspect=2.18+((i*11)%7)*.09
      const s=Math.min(w*r/span(d),H*.54/aspect,w*.24)
      if(d<=0||d>=far||u+s<0||u-s>w)continue
      const treeH=s*aspect
      g.save()
      g.globalAlpha=clamp(1-d/2100-clamp((d-remain)/205,0,1)*.29,.55,1)
      g.translate(u,v)
      ellipse(g,0,0,s*.29,s*.038,'#25331f7d')
      ellipse(g,s*.12,0,s*.58,s*.065,'#28381e27')
      if(i%3===0)g.scale(-1,1)
      g.rotate((i%5-2)*.033)
      g.filter=['brightness(.86) saturate(1.1)','hue-rotate(8deg)','none',
        'brightness(.81) hue-rotate(12deg)','brightness(1.08)'][i%5]
      g.drawImage(tree,-s*.98,-treeH*.985,s*2,treeH)
      g.restore()
    }
    if(panorama)return
    const [fx,fy]=screen(h.pin)
    // Seven-foot pin relative to the golfer's six-foot standing height.
    // At distance retain a small readable silhouette without growing the cup.
    const pole=Math.max(Math.min(w,H)*.066,310*size*7/6/(1+remain/12))
    const stem=clamp(pole*.02,.85,2.3)
    ellipse(g,fx,fy,Math.max(1.7,pole*.029),Math.max(.8,pole*.012),'#324719')
    line(g,[fx,fy],[fx,fy-pole],stem+1,'#553725')
    line(g,[fx-.3,fy],[fx-.3,fy-pole],stem,'#fffdec')
    g.fillStyle='#d93227'
    g.beginPath()
    g.moveTo(fx,fy-pole)
    const cloth=Math.max(8,pole*.225)
    g.quadraticCurveTo(fx+cloth*.45,fy-pole-cloth*.08,fx+cloth,fy-pole+cloth*.29)
    g.lineTo(fx,fy-pole+cloth*.64)
    g.fill()
    if(b.ground==='tee'){
      const marker=h.tee.name==='Black-Blue'?h.tees.find(t=>t.yards===h.tee.yards):h.tee
      const color={Blue:'#3183ec',Chairman:'#da8850',Green:'#125c40',Black:'#202430',White:'#fffde8',Gold:'#ffc32d',Red:'#cc341d'}[marker.name]
      for(const side of [-1,1]){
        const [u,v]=screen([h.tee.at[0]+3*side,h.tee.at[1]])
        ellipse(g,u+3,v+3,7,2,'#1b2d1366')
        ellipse(g,u,v,4.4,4.3,color)
        ellipse(g,u-1.4,v-1.7,1.9,1.4,'#ffffffa1')
      }
    }
    return {x,y,size,screen}
  }
  function putting(g,w,skyHeight,h,b){
    const H=Math.max(1,Math.round(skyHeight/(h.surveyed?.65:.37)))
    const strip=canvas(Math.ceil(w),H)
    view(strip.getContext('2d'),w,H,h,b,true)
    g.drawImage(strip,0,0,w,skyHeight,0,0,w,skyHeight)
  }
  return {view,sky,map,ball,putting,poster:image.src,prepare:texture}
}
