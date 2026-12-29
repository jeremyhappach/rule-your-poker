import {puttDots} from './puttDots.mjs'
import {dist,bearing,move,elevation,grade,rollGrade,graduated,putter,clubs,surface,inside} from '../../lib/hillCountry/rules.mjs'

// Bisect the fairway at the club's listed carry. Only the shape of the
// fairway matters here. Wind, grade, hazards and the pin don't steer a drive.
export function initialAim(h,b,k){
  const pin=bearing(b.p,h.pin)
  if(b.ground!=='tee'||h.par===3)return pin
  const fairways=[h.fairway,...(h.fairwayIslands??[])]
  const carry=clubs[k][1]
  // Some forward tees face a gap or the end of the fairway at full range.
  // Use the center of the last stretch for direction, keeping full yardage.
  const end=Math.max(...h.fairway.map(p=>dist(b.p,p)))
  for(const radius of [carry,Math.min(carry,end)*.95]){
    const edges=[]
    for(const poly of fairways){
      for(let i=0;i<poly.length;i++){
        const [x,y]=poly[i],next=poly[(i+1)%poly.length]
        const dx=next[0]-x,dy=next[1]-y,rx=x-b.p[0],ry=y-b.p[1]
        // Intersect this edge with the circle centered on the tee.
        const length=dx*dx+dy*dy
        const dot=rx*dx+ry*dy
        const disc=radius*radius*length-(rx*dy-ry*dx)**2
        if(!length||disc<0)continue
        for(const root of [-Math.sqrt(disc),Math.sqrt(disc)]){
          const t=(root-dot)/length
          if(t>=0&&t<1)edges.push(bearing(b.p,[x+t*dx,y+t*dy]))
        }
      }
    }
    if(edges.length>=2)return (Math.min(...edges)+Math.max(...edges))/2
  }
  return pin
}

// A neutral yardage reference. Only the putting guide stops at the cup.
export function target(h,b,k,a){
  const yards=clubs[k][1]/(putter(k)?3:1)
  return move(b.p,a,b.ground==='green'?Math.min(yards,dist(b.p,h.pin)):yards)
}

// Draw in screen space so distance and perspective never shrink the guide
// to the size of the dots. Keep the actual aim endpoint.
export function puttGuide(c,[x,y],[u,v],{pixel=1,ballR,cup,flow}){
  const mask=new Path2D()
  mask.rect(0,0,c.canvas.width,c.canvas.height)
  mask.moveTo(x+ballR,y)
  mask.arc(x,y,ballR,0,Math.PI*2)
  if(cup){
    const [cx,cy,rx,ry]=cup
    mask.moveTo(cx+rx,cy)
    mask.ellipse(cx,cy,rx,ry,0,0,Math.PI*2)
  }
  function paint(){
    c.save()
    c.clip(mask,'evenodd')
    c.lineCap='round'
    c.beginPath()
    c.moveTo(u,v);c.lineTo(x,y)
    c.strokeStyle='#082139';c.lineWidth=6.8*pixel;c.stroke()
    c.setLineDash([10*pixel,7*pixel])
    c.strokeStyle='#fff449';c.lineWidth=3.6*pixel;c.stroke()
    c.restore()
  }
  paint()
  // The static aim image is also used without motion. When animating the
  // contour layer, restore the guide above it on every frame.
  if(flow)return time=>{
    c.save();c.clip(mask,'evenodd');flow(time);c.restore()
    paint()
  }
}

// Percent grade comes directly from the same height field used for roll.
// Colour, line weight and the speed of downhill markers encode the same bands.
export const slopeBand=g=>g<.35?0:g<1.6?1:g<3.2?2:3
const tones=['#daeed8','#71fbd4','#ffda6a','#ff9165']
const shade=['#102e2518','#0e583c30','#a363123d','#ad382451']

export function landingMark(c,x,y,r,aspect){
  c.save()
  c.beginPath();c.ellipse(x,y,r,r*aspect,0,0,2*Math.PI)
  c.fillStyle='#ffe99a30';c.fill()
  c.strokeStyle='#17342399';c.lineWidth=r*.18;c.stroke()
  c.strokeStyle='#fff3b8';c.lineWidth=r*.09;c.stroke()
  c.beginPath();c.arc(x,y,r*.145,0,2*Math.PI)
  c.fillStyle='#fff5ca';c.fill()
  c.restore()
}

// Use the map's course projection for the mask, including the visible tree
// crowns. Clip moving arrows and the still relief to exactly the same area.
function surfaceMask(h,p,screen,scale,w,height){
  const ground=surface(h,p)
  if(ground==='out'||ground==='water')return
  const masks=[]
  function mask(poly,invert=false){
    const path=new Path2D()
    if(invert)path.rect(0,0,w,height)
    poly.forEach((point,i)=>i?path.lineTo(...screen(point)):path.moveTo(...screen(point)))
    path.closePath()
    masks.push(path)
  }
  mask(h.bounds)
  if(ground==='green')mask(h.green)
  if(ground==='fairway')mask(h.fairway)
  if(ground==='rough'){
    const patch=h.rough.find(poly=>inside(poly,p))
    if(patch)mask(patch)
    else mask(h.fairway,true)
  }
  if(ground==='fairway')for(const patch of h.rough)mask(patch,true)
  if(ground==='sand')mask(h.sand.find(poly=>inside(poly,p)))
  else for(const sand of h.sand)mask(sand,true)
  if(ground!=='green'&&ground!=='sand')mask(h.green,true)
  for(const lake of h.water)mask(lake,true)
  for(const [x,y,r] of h.trees){
    const path=new Path2D()
    path.rect(0,0,w,height)
    const [u,v]=screen([x,y])
    path.moveTo(u+r*1.42*scale,v);path.arc(u,v,r*1.42*scale,0,Math.PI*2)
    masks.push(path)
  }
  return c=>{for(const path of masks)c.clip(path,'evenodd')}
}

export function contours(c,h,b,k,angle,center,screen,{pixel,scale,zoom}){
  const putt=putter(k),length=dist(b.p,center)
  const clip=surfaceMask(h,putt?b.p:center,screen,scale,c.canvas.width,c.canvas.height)
  if(!clip)return
  if(putt){
    const span=Math.max(1.1,dist(b.p,h.pin))
    const rows=Math.max(4,Math.min(26,Math.round(span*scale*zoom/(24*pixel))))
    const step=span/rows
    const rise=greenHeight(h,b.p,h.pin),distance2=Math.max(.000001,dist(b.p,h.pin)**2)
    const at=p=>{
      const [x,y]=screen(p)
      const along=((p[0]-b.p[0])*(h.pin[0]-b.p[0])+(p[1]-b.p[1])*(h.pin[1]-b.p[1]))/distance2
      return [x,y-(greenHeight(h,b.p,p)-rise*along)*scale]
    }
    return greenGrid(c,h,b,at,{step,intervals:rows,across:Math.ceil(rows*.58),behind:Math.ceil(rows*.24),ahead:Math.ceil(rows*1.2),pixel:pixel/zoom,clip})
  }
  const reach=Math.max(4,Math.min(16,length*.067))
  const width=reach
  const half=Math.max(3,Math.min(18,Math.round(reach*scale*zoom/(18*pixel))))
  const step=reach/half
  pixel/=zoom
  const rad=angle*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad)
  const origin=center
  const rotation=(angle-bearing(b.p,h.pin))*Math.PI/180
  const off=(x,y)=>[origin[0]+x*co+y*si,origin[1]-x*si+y*co]
  const base=elevation(h,origin)
  const relief=scale*.95
  function projectPoint(p){
    const [u,v]=screen(p)
    return [u,v-(elevation(h,p)-base)*relief]
  }
  const dot=(i,j)=>projectPoint(off(step*(i-half),step*(j-half)))
  const count=2*half
  const data=Array.from({length:count+1},(_,j)=>Array.from({length:count+1},(_,i)=>dot(i,j)))
  const lines=tones.map(()=>new Path2D()),markers=[]
  function localize(){
    c.save()
    clip(c)
    c.beginPath()
    c.ellipse(...screen(origin),width*scale,reach*scale,rotation,0,2*Math.PI)
    c.clip()
  }
  localize()
  c.lineJoin='round';c.lineCap='round'
  function line(path,a,b){path.moveTo(...a);path.lineTo(...b)}
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
    const quad=[data[j][i],data[j][i+1],data[j+1][i+1],data[j+1][i]]
    const dx=(i+.5-half)*step,dy=(j+.5-half)*step
    const p=off(dx,dy),[gx,gy]=grade(h,p),slope=Math.hypot(gx,gy),level=slopeBand(slope)
    const grid=lines[level]
    line(grid,quad[0],quad[1]);line(grid,quad[0],quad[3])
    if(j===count-1)line(grid,quad[3],quad[2])
    if(i===count-1)line(grid,quad[1],quad[2])
    c.beginPath()
    quad.forEach(([u,v],j)=>j?c.lineTo(u,v):c.moveTo(u,v))
    c.closePath();c.fillStyle=shade[level];c.fill()
    const spread=Math.max(step*.6,length*Math.sin(clubs[k][2]*Math.PI/360))
    const strength=Math.exp(-1.25*((dx/spread)**2+(dy/Math.max(step,length*.026))**2))
    c.fillStyle='rgba(255,215,84,'+strength*.46+')';c.fill()
    if(!level||i%2!==1||j%2!==1)continue
    const at=t=>projectPoint([p[0]-gx*step*t/slope,p[1]-gy*step*t/slope])
    const a=at(-.54),b2=at(.54)
    const vx=b2[0]-a[0],vy=b2[1]-a[1],len=Math.hypot(vx,vy)
    const r=Math.min((2.25+level*.55)*pixel,dist(quad[0],quad[1])*.22,len*.39)
    if(r<pixel||len<2*pixel)continue
    markers.push({a,vx,vy,x:r*vx/len,y:r*vy/len,level,phase:(i+j)%4*.25})
  }
  for(const [i,path] of lines.entries()){
    c.lineWidth=(1.85+.25*i)*pixel;c.strokeStyle='#071f24b3';c.stroke(path)
    c.lineWidth=(.66+.17*i)*pixel;c.strokeStyle=tones[i]+(i?'d9':'99');c.stroke(path)
  }
  c.restore()
  if(!markers.length)return
  return time=>{
    localize();c.lineCap='round';c.lineJoin='round'
    for(const {a,vx,vy,x,y,level,phase} of markers){
      const f=(time*[0,.00046,.00078,.00125][level]+phase)%1
      const u=a[0]+f*vx,v=a[1]+f*vy
      c.globalAlpha=Math.min(1,.55+Math.min(f,1-f)*4)
      c.beginPath();c.moveTo(u-x-y,v-y+x);c.lineTo(u+x,v+y);c.lineTo(u-x+y,v-y-x)
      c.lineWidth=3.6*pixel;c.strokeStyle='#0a2026';c.stroke()
      c.lineWidth=1.85*pixel;c.strokeStyle=tones[level];c.stroke()
    }
    c.restore()
  }
}

// Aim and wind are clockwise from course north. The arrow shows where the
// wind carries a shot, with straight ahead at 12 o'clock.
export function windRead([x,y],aim){
  const mph=Math.round(Math.hypot(x,y))
  return {mph,angle:mph?(bearing([0,0],[x,y])-aim+720)%360:0}
}

// Pair the pin's rise with its yardage, independent of the full-club
// landing marker. A partial wedge can have its marker well past the green.
export function pinElevation(h,p){
  const feet=3*(elevation(h,h.pin)-elevation(h,p))
  const amount=Math.abs(feet)
  if(amount<.05)return 'Level'
  const value=amount<1?Number(amount.toFixed(1)):Math.round(amount)
  return feet>0?'↑ '+value+' ft uphill':'↓ '+value+' ft downhill'
}

// Older cards used a constant putting grade, independent of the approach profile.
export function greenHeight(h,from,p){
  return graduated(h)?elevation(h,p)-elevation(h,from):
    ((p[0]-from[0])*h.slope[0]+(p[1]-from[1])*h.slope[1])/100
}

export function puttRead(h,p){
  const d=Math.max(.001,dist(p,h.pin))
  const [dx,dy]=h.pin.map((v,i)=>(v-p[i])/d)
  const rise=greenHeight(h,p,h.pin),along=100*rise/d
  let lateral=0
  for(let i=0;i<16;i++){
    const t=d*(i+.5)/16
    const [gx,gy]=rollGrade(h,[p[0]+t*dx,p[1]+t*dy])
    lateral+=(gy*dx-gx*dy)/16
  }
  const side=lateral<-.05?'Left':lateral>.05?'Right':'Straight'
  const hill=along<-.05?'Downhill':along>.05?'Uphill':side==='Straight'?'Flat':'Level'
  return {hill,side,rise,along,lateral}
}

// In close approach views the landing marker can be far beyond the pin.
// Anchor the grid to the green itself, independent of the lie and club.
export function closeApproach(h,b){
  return !!h.round&&b.ground!=='green'&&dist(b.p,h.pin)<=30.001
}
// An independent overhead projection keeps the whole green readable even
// when the playing camera is facing away or the pin is behind a ridge.
export function greenPreview(canvas,h,b){
  const pixel=Math.min(2,devicePixelRatio||1)
  const w=canvas.width=Math.max(1,Math.round(canvas.clientWidth*pixel))
  const H=canvas.height=Math.max(1,Math.round(canvas.clientHeight*pixel))
  const c=canvas.getContext('2d')
  const rad=bearing(b.p,h.pin)*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad)
  const local=([x,y])=>[x*co-y*si,-x*si-y*co]
  const points=h.green.map(local)
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
  const scale=Math.min(w/(right-left),H/(bottom-top))*.87
  const screen=p=>{
    const [x,y]=local(p)
    return [w/2+(x-(right+left)/2)*scale,H/2+(y-(top+bottom)/2)*scale]
  }
  const outline=new Path2D()
  h.green.forEach((p,i)=>i?outline.lineTo(...screen(p)):outline.moveTo(...screen(p)))
  outline.closePath()
  c.lineJoin='round'
  c.strokeStyle='#224e32';c.lineWidth=12*pixel;c.stroke(outline)
  c.fillStyle='#458947';c.fill(outline)
  const flow=approachGrid(c,h,screen,pixel,b)
  c.strokeStyle='#d8ef9e';c.lineWidth=2*pixel;c.stroke(outline)
  const [x,y]=screen(h.pin)
  c.save();c.translate(x,y);c.scale(pixel,pixel)
  c.beginPath();c.arc(0,0,5,0,Math.PI*2)
  c.fillStyle='#10242a';c.fill();c.strokeStyle='#fff4cf';c.lineWidth=2;c.stroke()
  c.beginPath();c.moveTo(0,-2);c.lineTo(0,-24)
  c.lineWidth=4;c.strokeStyle='#143035';c.stroke()
  c.lineWidth=2;c.strokeStyle='#fff6d9';c.stroke()
  c.beginPath();c.moveTo(0,-24);c.lineTo(16,-19);c.lineTo(0,-14);c.closePath()
  c.fillStyle='#f04331';c.fill();c.lineWidth=1.5;c.stroke()
  c.restore()
  return flow
}
export function approachGrid(c,h,screen,pixel=1,ball){
  const outline=new Path2D()
  h.green.forEach((p,i)=>i?outline.lineTo(...screen(p)):outline.moveTo(...screen(p)))
  outline.closePath()
  const radius=Math.max(...h.green.map(p=>dist(p,h.pin)))
  const [x,y]=screen(h.pin)
  const scale=dist([x,y],screen([h.pin[0]+1,h.pin[1]]))
  const step=Math.max(radius/18,Math.min(radius/4,24*pixel/Math.max(1,scale)))
  const extent=Math.ceil(radius/step)
  const clip=ctx=>{
    ctx.clip(outline)
    ctx.beginPath()
    ctx.rect(0,0,ctx.canvas.width,ctx.canvas.height)
    ctx.moveTo(x+7*pixel,y)
    ctx.arc(x,y,7*pixel,0,Math.PI*2)
    ctx.clip('evenodd')
  }
  const read=ball?.ground==='green'?ball:null
  const intervals=read?Math.max(2,Math.min(16,Math.round(dist(screen(read.p),[x,y])/(25*pixel)))):0
  return greenGrid(c,h,{p:h.pin},screen,{step,across:extent,behind:extent,ahead:extent,pixel,clip,read,intervals})
}

// Keep the full relief mesh. Only off-green approach views need arrows
// across the entire green. Putting reads the line from ball to cup.
export function greenGrid(c,h,b,screen,{step,across,behind,ahead,pixel=1,clip,intervals,read=b.ground==='green'?b:null}){
  const rad=bearing(b.p,h.pin)*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad)
  const point=(i,j)=>[b.p[0]+step*(i*co+j*si),b.p[1]+step*(j*co-i*si)]
  const mesh=new Path2D(),markers=[],cells=[]
  const row=j=>Array.from({length:across*2+1},(_,i)=>screen(point(i-across,j)))
  let lower=row(-behind)
  for(let j=-behind;j<ahead;j++){
    const upper=row(j+1)
    for(let i=-across;i<across;i++){
      const k=i+across,a=lower[k],b2=lower[k+1],d=upper[k],e=upper[k+1]
      const p=point(i+.5,j+.5)
      const center=screen(p)
      if(center[0]<-64*pixel||center[0]>c.canvas.width+64*pixel||center[1]<-64*pixel||center[1]>c.canvas.height+64*pixel)continue
      const grade=rollGrade(h,p),m=Math.hypot(...grade)
      mesh.moveTo(...b2);mesh.lineTo(...a);mesh.lineTo(...d)
      if(j===ahead-1){mesh.lineTo(...e)}
      if(i===across-1){mesh.moveTo(...b2);mesh.lineTo(...e)}
      if(m<.05)continue
      // A light wash keeps the original turf visible under the lines.
      const color=greenHeight(h,h.pin,p)>0?'255,190,69':'52,205,202'
      cells.push({a,b2,d,e,color,alpha:Math.min(.10,m*.026)})
      // Space arrows in the projected view so the far side stays legible.
      if(read||m<.3||!inside(h.green,p)||markers.some(q=>dist(center,q.center)<52*pixel))continue
      const at=t=>screen(p.map((v,k)=>v-grade[k]*step*t/m))
      const start=at(-.42),end=at(.42),len=dist(start,end)
      if(len<.5*pixel)continue
      markers.push({center,dx:(end[0]-start[0])/len,dy:(end[1]-start[1])/len,m})
    }
    lower=upper
  }
  c.save();clip(c);c.lineJoin='round';c.lineCap='round'
  for(const {a,b2,d,e,color,alpha} of cells){
    c.beginPath();c.moveTo(...a);c.lineTo(...b2);c.lineTo(...e);c.lineTo(...d);c.closePath()
    c.fillStyle='rgba('+color+','+alpha+')';c.fill()
  }
  c.globalAlpha=.53
  c.lineWidth=1.5*pixel;c.strokeStyle='#0c321d62';c.stroke(mesh)
  c.lineWidth=.9*pixel;c.strokeStyle='#eeffddbc';c.stroke(mesh)
  if(markers.length){
    const arrows=new Path2D()
    for(const {center:[x,y],dx,dy,m} of markers){
      const half=(4.5+Math.min(6,m)*1.4)*pixel,head=Math.min(half*.8,5*pixel)
      const tipX=x+half*dx,tipY=y+half*dy
      arrows.moveTo(x-half*dx,y-half*dy);arrows.lineTo(tipX,tipY)
      arrows.moveTo(tipX-head*(dx+.72*dy),tipY-head*(dy-.72*dx))
      arrows.lineTo(tipX,tipY)
      arrows.lineTo(tipX-head*(dx-.72*dy),tipY-head*(dy+.72*dx))
    }
    c.globalAlpha=1
    c.lineWidth=3.6*pixel;c.strokeStyle='#173e2ec9';c.stroke(arrows)
    c.lineWidth=1.8*pixel;c.strokeStyle='#fffde1';c.stroke(arrows)
  }
  c.restore()
  if(read)return puttDots(c,h,read.p,screen,intervals,pixel,clip)
}
