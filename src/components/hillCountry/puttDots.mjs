import {bearing,dist,inside,rollGrade} from '../../lib/hillCountry/rules.mjs'

// The putting camera and green maps face the cup. Each row shares the slope
// on the ball-to-cup line, so unrelated shelves cannot pull nearby dots apart.
export function puttRows(h,from,screen,intervals){
  const az=bearing(from,h.pin)*Math.PI/180,co=Math.cos(az),si=Math.sin(az)
  const step=dist(from,h.pin)/intervals
  const rows=[]
  for(let j=1;j<intervals;j++){
    const p=[from[0]+j*step*si,from[1]+j*step*co]
    const [gx,gy]=rollGrade(h,p)
    // Match the preview's thousandth-of-a-percent resolution at the
    // threshold between a nearly straight putt and a sideways break.
    const side=Math.round((gy*si-gx*co)*1000)/1000
    const along=Math.round((-gx*si-gy*co)*1000)/1000
    const [x,y]=screen(p)
    const row={x,y,side,along,kind:'gap'}
    rows.push(row)
    if(!inside(h.green,p))continue
    if(Math.abs(side)<=.05&&Math.abs(along)<=.05)row.kind='flat'
    else if(Math.abs(side)<=.30&&Math.abs(along)>.05)row.kind='straight'
    else{
      row.kind='break'
      // The horizontal scale is constant within a row. Cache its projected
      // turf heights before animation, including the camera perspective.
      const at=i=>screen([p[0]+i*step*co,p[1]-i*step*si])
      row.width=at(1)[0]-x
      row.at=at
    }
  }
  return rows
}

const speed=grade=>27*Math.tanh(Math.abs(grade)/2.5)
const lanes=[-3,-1,1,3]

function dot(c,x,y,r,dx,dy,alpha,pixel){
  c.globalAlpha=alpha
  if(dx||dy){
    c.beginPath();c.moveTo(x-dx*r*2.5,y-dy*r*2.5);c.lineTo(x,y)
    c.strokeStyle='#eaffdaa8';c.lineWidth=r;c.stroke()
  }
  c.beginPath();c.arc(x,y,r,0,2*Math.PI)
  c.strokeStyle='#10392eee';c.lineWidth=2*pixel;c.stroke()
  c.fillStyle='#fffde1';c.fill()
}

function sideways(row,i,pixel){
  const {x,at,side}=row,dir=Math.sign(side)
  const extent=(150-i*4)*pixel,spacing=(64-i*1.25)*pixel
  const radius=(2.75-i*.06)*pixel,rate=speed(side)*pixel
  // A tap-in can project to less than a pixel on the whole-green view.
  const stride=Math.max(1,Math.ceil(extent/(20*row.width)))
  const width=row.width*stride,n=Math.ceil(extent/width)
  const heights=Array.from({length:2*n+1},(_,k)=>at((k-n)*stride)[1])
  return (c,t)=>{
    const shift=dir*((rate*t+spacing*(.36+.21*(i%2)))%spacing)
    for(let k=-4;k<=4;k++){
      const offset=k*spacing+shift,d=Math.abs(offset)
      if(d<8*pixel||d>=extent)continue
      const col=offset/width+n,j=Math.floor(col)
      const rise=heights[j+1]-heights[j]
      const alpha=Math.min(1,(extent-d)/(20*pixel),(d-8*pixel)/(10*pixel),Math.abs(side)/.65)
      dot(c,x+offset,heights[j]+(col-j)*rise,radius,dir,dir*rise/width,alpha,pixel)
    }
  }
}

// Carry the same dots across adjacent straight rows. Time spent in each
// interval depends on its own grade, with the dots always moving downhill.
function vertical(rows,first,last,pixel){
  const {x,along}=rows[first],dir=Math.sign(along)
  const gap=i=>rows.length===1?24*pixel:rows[Math.max(0,i-1)].y-rows[Math.max(1,i)].y
  const heights=[rows[first].y+.5*gap(first)],times=[0]
  for(let i=first;i<=last;i++){
    const top=rows[i].y-.5*gap(Math.min(i+1,rows.length-1))
    times.push(times.at(-1)+(heights.at(-1)-top)/(pixel*speed(rows[i].along)))
    heights.push(top)
  }
  const length=heights[0]-heights.at(-1),total=times.at(-1)
  const count=Math.max(1,Math.round(length/(30*pixel)))
  return (c,t)=>{
    for(const lane of lanes)for(let k=0;k<count;k++){
      const phase=(t/total+.12*lane+(k+.5)/count+1)%1
      const elapsed=(dir>0?phase:1-phase)*total
      let b=1
      while(b<times.length-1&&times[b]<elapsed)b++
      const f=(elapsed-times[b-1])/(times[b]-times[b-1])
      const y=heights[b-1]+f*(heights[b]-heights[b-1])
      const fade=Math.min(1,(heights[0]-y)/(6*pixel),(y-heights.at(-1))/(6*pixel))
      const radius=(2.75-Math.min(10,first+b-1)*.06)*pixel
      dot(c,x+lane*31*pixel,y,radius,0,-dir,fade,pixel)
    }
  }
}

export function puttDots(c,h,from,screen,intervals,pixel,clip){
  const rows=puttRows(h,from,screen,intervals),motion=[]
  c.save();clip(c)
  for(let i=0;i<rows.length;i++){
    const row=rows[i],depth=Math.min(i,10)
    if(row.kind==='flat'){
      for(const lane of lanes)dot(c,row.x+lane*(34-depth*.85)*pixel,row.y,(2.75-depth*.06)*pixel,0,0,1,pixel)
    }else if(row.kind==='break'&&row.width>0){
      motion.push(sideways(row,depth,pixel))
    }else if(row.kind==='straight'){
      const first=i
      while(rows[i+1]?.kind==='straight'&&rows[i+1].along*row.along>0)i++
      motion.push(vertical(rows,first,i,pixel))
    }
  }
  c.restore()
  if(!motion.length)return
  return (time,ctx=c)=>{
    ctx.save();clip(ctx);ctx.lineCap='round'
    for(const draw of motion)draw(ctx,time/1000)
    ctx.restore()
  }
}

// Away from the ball-to-cup putting line each cell has its own downhill
// vector. Sample the actual relief once, then animate in projected pixels.
export function terrainDots(c,h,points,screen,pixel,clip,gradient=rollGrade){
  const lanes=[]
  for(const p of points){
    const center=screen(p)
    if(lanes.some(q=>dist(center,q.center)<31*pixel))continue
    const [gx,gy]=gradient(h,p),slope=Math.hypot(gx,gy)
    const [x,y]=center
    const [u,v]=screen([p[0]-gx*.1,p[1]-gy*.1])
    const norm=Math.hypot(u-x,v-y)
    const flat=slope<=.05||norm<.00001
    lanes.push({center,dx:flat?0:(u-x)/norm,dy:flat?0:(v-y)/norm,
      rate:flat?0:speed(slope),phase:.3+lanes.length%3*.2})
  }
  if(!lanes.length)return
  return (time,ctx=c)=>{
    ctx.save();clip(ctx);ctx.lineCap='round'
    for(const {center:[x,y],dx,dy,rate,phase} of lanes){
      const t=(phase+rate*time/24000)%1
      const offset=(t-.5)*24*pixel
      dot(ctx,x+dx*offset,y+dy*offset,2.55*pixel,dx,dy,Math.min(1,t*5,(1-t)*5),pixel)
    }
    ctx.restore()
  }
}
