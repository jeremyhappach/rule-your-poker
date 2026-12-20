import {dist,bearing,elevation,grade,project,putter,clubs,potential,surface,inside} from '../../lib/hillCountry/rules.mjs'

export function target(h,b,k,a){
  if(!putter(k))return project(h,b,k,a)
  return project(h,b,k,a,Math.min(clubs[k][1],dist(b.p,h.pin)*3))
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
  const reach=putt?Math.max(.18,length*.57):Math.max(4,Math.min(16,length*.067))
  const width=putt?reach*.46:reach
  const half=Math.max(3,Math.min(18,Math.round(reach*scale*zoom/(18*pixel))))
  const step=reach/half
  pixel/=zoom
  const rad=angle*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad)
  const origin=putt?[(center[0]+b.p[0])/2,(center[1]+b.p[1])/2]:center
  const rotation=(angle-bearing(b.p,h.pin))*Math.PI/180
  const off=(x,y)=>[origin[0]+x*co+y*si,origin[1]-x*si+y*co]
  const base=elevation(h,origin)
  // For putts, the projected line from the ball to the cup already includes
  // the net rise. Show the residual relief without detaching either endpoint.
  const start=elevation(h,b.p),end=elevation(h,center)
  const relief=scale*.95
  function projectPoint(p){
    const [u,v]=screen(p)
    const along=((p[0]-b.p[0])*si+(p[1]-b.p[1])*co)/Math.max(length,.001)
    const reference=putt?start+(end-start)*along:base
    return [u,v-(elevation(h,p)-reference)*relief]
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
    if(!putt){
      const spread=Math.max(step*.6,length*Math.sin(clubs[k][2]*Math.PI/360))
      const loss=length*(1-(b.range?.[0]??potential(b))/potential(b))
      const strength=Math.exp(-1.25*((dx/spread)**2+((dy+loss*.28)/Math.max(step,length*.026+loss*.45))**2))
      c.fillStyle='rgba(255,215,84,'+strength*.46+')';c.fill()
    }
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
