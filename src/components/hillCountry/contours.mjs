import {dist,elevation,grade,project,putter,clubs,potential} from '../../lib/hillCountry/rules.mjs'

export function target(h,b,k,a){
  if(!putter(k))return project(h,b,k,a)
  return project(h,b,k,a,Math.min(clubs[k][1],dist(b.p,h.pin)*3))
}

// Percent grade comes directly from the same height field used for roll.
// Colour, line weight and the speed of downhill markers encode the same bands.
export const slopeBand=g=>g<.35?0:g<1.6?1:g<3.2?2:3
const tones=['#daeed8','#71fbd4','#ffda6a','#ff9165']
const shade=['#102e2518','#0e583c30','#a363123d','#ad382451']

export function contours(c,h,b,k,angle,center,screen,{pixel=1,overview=false,perspective=false,scale=1}={}){
  const putt=putter(k),length=dist(b.p,center)
  const reach=putt?Math.max(.08,length*.66):Math.max(6,Math.min(26,length*.12))
  const width=overview?Math.max(reach,20):reach
  const half=overview?3:putt?6:5,step=width/half
  const rad=angle*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad)
  const origin=putt?[(center[0]+b.p[0])/2,(center[1]+b.p[1])/2]:center
  const off=(x,y)=>[origin[0]+x*co+y*si,origin[1]-x*si+y*co]
  const base=elevation(h,origin)
  // For putts, the projected line from the ball to the cup already includes
  // the net rise. Show the residual relief without detaching either endpoint.
  const start=elevation(h,b.p),end=elevation(h,center)
  const relief=scale*(perspective?(putt?4:2.15):.95)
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
  c.save()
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
    if(!level||overview||i%2!==1||j%2!==1)continue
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
  if(!putt){
    const [x,y]=screen(center),r=pixel*(overview?3:4.5)
    c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath()
    c.fillStyle='#fff3a8';c.fill();c.lineWidth=pixel;c.strokeStyle='#69440c';c.stroke()
  }
  c.restore()
  if(!markers.length)return
  return time=>{
    c.save();c.lineCap='round';c.lineJoin='round'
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
