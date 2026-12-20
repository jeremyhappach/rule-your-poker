import {dist,elevation,grade,project,putter,clubs,potential} from '../../lib/hillCountry/rules.mjs'

export function target(h,b,k,a){
  if(!putter(k))return project(h,b,k,a)
  return project(h,b,k,a,Math.min(clubs[k][1],dist(b.p,h.pin)*3))
}

// A mesh in course yards, projected by the current camera. Isoheight lines
// interpolate edge crossings, so their spacing is a function of actual grade.
export function contours(c,h,b,k,angle,center,screen,{pixel=1,overview=false,perspective=false,scale=1}={}){
  const putt=putter(k),length=dist(b.p,center)
  const reach=putt?Math.max(.05,length*.64):Math.max(5,Math.min(25,length*.106))
  const width=overview?Math.max(reach,19):reach
  const half=overview?3:5, step=width/half
  const rad=angle*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad)
  const origin=putt?[(center[0]+b.p[0])/2,(center[1]+b.p[1])/2]:center
  const off=(x,y)=>[origin[0]+x*co+y*si,origin[1]-x*si+y*co]
  const z0=elevation(h,origin)
  const point=(x,y)=>{
    const p=off(x,y),z=elevation(h,p),[u,v]=screen(p)
    return [u,v-(z-z0)*scale*(perspective?2.6:.7),z]
  }
  // Do not let the grid cross the camera plane on putts.
  const row=j=>step*(j-half)
  const data=Array.from({length:half*2+1},(_,j)=>Array.from({length:half*2+1},(_,i)=>point(step*(i-half),row(j))))
  const segments=new Path2D(),iso=new Path2D(),arrows=new Path2D(),circles=new Path2D()
  const interval=step*.045
  c.save()
  const line=(a,b,path)=>{path.moveTo(a[0],a[1]);path.lineTo(b[0],b[1])}
  function contour(poly){
    const z=poly.map(t=>t[2]),high=Math.max(...z)
    const low=Math.min(...z)
    if(high-low<1e-7)return
    const increment=Math.max(interval,(high-low)/8)
    for(let height=Math.ceil(low/increment)*increment;height<high;height+=increment){
      let prev
      for(let j=0;j<4;j++){
        const p=poly[j],q=poly[(j+1)%4]
        if((p[2]>height)===(q[2]>height))continue
        const t=(height-p[2])/(q[2]-p[2])
        const at=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
        if(prev){line(prev,at,iso);prev=null}else prev=at
      }
    }
  }
  for(let j=0;j<2*half;j++)for(let i=0;i<2*half;i++){
    const quad=[data[j][i],data[j][i+1],data[j+1][i+1],data[j+1][i]]
    line(quad[0],quad[1],segments);line(quad[0],quad[3],segments)
    if(j===2*half-1)line(quad[3],quad[2],segments)
    if(i===2*half-1)line(quad[1],quad[2],segments)
    const dx=(i+.5-half)*step,dy=(row(j)+row(j+1))/2
    const p=off(dx,dy),[gx,gy]=grade(h,p),slope=Math.hypot(gx,gy)
    const shape=new Path2D()
    quad.forEach(([u,v],j)=>j?shape.lineTo(u,v):shape.moveTo(u,v));shape.closePath()
    c.fillStyle=slope>3.8?'#a9612050':slope>2?'#93802e28':'#0d4b3c2a'
    c.fill(shape)
    if(!putt){
      const spread=Math.max(step*.6,length*Math.sin(clubs[k][2]*Math.PI/360))
      const loss=length*(1-(b.range?.[0]??potential(b))/potential(b))
      const strength=Math.exp(-1.25*((dx/spread)**2+((dy+loss*.28)/Math.max(step,length*.026+loss*.45))**2))
      c.fillStyle='rgba(255,215,84,'+strength*.68+')';c.fill(shape)
    }
    contour(quad)
    if(i%3!==1||j%3!==1||slope<.22)continue
    const [x,y]=point(dx,dy),[u,v]=screen([p[0]-gx*step/slope,p[1]-gy*step/slope])
    const a=Math.atan2(v-y,u-x),l=(overview?2:putt?4.5:3.4)*pixel,ax=l*Math.cos(a),ay=l*Math.sin(a)
    const head=[x+ax,y+ay]
    line([x-ax,y-ay],head,arrows)
    line([x-ay*.72,y+ax*.72],head,arrows)
    line([x+ay*.72,y-ax*.72],head,arrows)
  }
  c.lineJoin='round';c.lineCap='round'
  function paint(path,color,width){c.strokeStyle=color;c.lineWidth=width*pixel;c.stroke(path)}
  paint(segments,'#102c3559',1.6);paint(segments,'#ffffd094',.75)
  paint(iso,'#69391b82',1.8);paint(iso,'#ffc16aef',1)
  paint(arrows,'#122a2dba',2.8);paint(arrows,'#ddffef',1.3)
  if(!putt){
    const [x,y]=screen(center),r=pixel*(overview?3:4.5)
    circles.moveTo(x,y-r);circles.lineTo(x+r,y);circles.lineTo(x,y+r);circles.lineTo(x-r,y);circles.closePath()
    c.fillStyle='#fff3a8';c.fill(circles);paint(circles,'#69440c',1)
  }
  c.restore()
}
