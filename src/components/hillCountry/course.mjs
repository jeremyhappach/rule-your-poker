import {dist,bearing,project} from '../../lib/hillCountry/rules.mjs'

// The same transform projects authored polygons, saved traces and the current target.
export function map(canvas,h,ball,overview=false,club,focus=null) {
  const d=Math.min(2,devicePixelRatio||1), w=canvas.width=Math.round(canvas.clientWidth*d), H=canvas.height=Math.round(canvas.clientHeight*d)
  const surface=document.createElement('canvas')
  surface.width=w;surface.height=H
  const g=surface.getContext('2d'),c=canvas.getContext('2d')
  const green=ball.ground==='green'&&!overview
  const from=overview?h.tee.at:ball.p
  const landing=club<5?dist(from,project(h,ball,club,bearing(from,h.pin))):0
  const span=Math.max(green?2.6:overview?410:55,dist(from,h.pin),landing*1.05)
  const landscape=w/H>1.25&&!green
  const scale=focus?Math.min(w,H)/Math.max(48,dist(ball.p,focus)*.36):(landscape?w:H)*.70/span
  const lateral=overview&&!focus?Math.min(scale*1.7,(landscape?H:w)/143):scale
  const az=bearing(from,h.pin)*Math.PI/180,co=Math.cos(az),si=Math.sin(az)
  const trans=([x,y])=>{
    const origin=focus??from
    const dx=x-origin[0],dy=y-origin[1],u=(dx*co-dy*si)*lateral,v=(dx*si+dy*co)*scale
    if(focus)return [w*.5+u,H*.5-v]
    return landscape?[w*.14+v,H*.5+u]:[w*.5+u,H*.85-v]
  }
  const pi=Math.PI
  let seed=184
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function disk(x,y,r,color){
    g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill()
  }
  function poly(a,col,edge){
    g.beginPath();a.forEach((p,i)=>i?g.lineTo(...trans(p)):g.moveTo(...trans(p)));g.closePath()
    g.lineWidth=d*1.5;g.strokeStyle=edge;g.fillStyle=col;g.fill();g.stroke()
  }
  g.fillStyle='#394f24';g.fillRect(0,0,w,H)
  for(let j=0;j<320;j++){
    const x=w*rand(),y=H*rand(),r=(8+rand()*17)*d
    disk(x+4*d,y+5*d,r,'#2b441e')
    disk(x,y,r,['#526828','#576c23','#475f20','#445723'][j%4])
  }
  poly(h.bounds,'#6b882e','#b0af6f')
  poly(h.fairway,'#91af3e','#5e822c')
  g.save();g.clip()
  g.fillStyle='#dcdf593b'
  for(let a=-40;a<900;a+=30){
    const q=trans([-100,a]),r=trans([100,a]),s=trans([100,a+15]),t=trans([-100,a+15])
    g.beginPath();g.moveTo(...q);g.lineTo(...r);g.lineTo(...s);g.lineTo(...t);g.fill()
  }
  g.restore()
  for(const a of h.water){
    poly(a,'#217a8d','#c7c580')
    g.save();g.clip()
    for(let i=0;i<650;i++){g.fillStyle='#a1eaff52';g.fillRect(w*rand(),H*rand(),d*rand()*15,d)}
    g.restore()
  }
  for(const a of h.sand)poly(a,'#f1d89f','#946f38')
  for(const a of h.rough)poly(a,'#769037','#67832c')
  poly(h.green,'#9fbf47','#547f30')
  if(green){
    g.save();g.clip()
    const cell=Math.max(scale,d*30)
    g.strokeStyle='#fcf1a65c';g.lineWidth=d
    for(let x=0;x<w;x+=cell)for(let y=0;y<H;y+=cell)g.strokeRect(x,y,cell,cell)
    const [x,y]=trans(h.pin),[u,v]=trans(h.pin.map((p,j)=>p-h.slope[j]))
    if(Math.hypot(...h.slope)>.05){
      g.fillStyle='#faffc492';g.font='bold '+12*d+'px system-ui'
      for(let i=cell/2;i<w;i+=cell*2)for(let j=cell/2;j<H;j+=cell*2){
        g.save();g.translate(i,j);g.rotate(Math.atan2(v-y,u-x));g.fillText('→',0,0);g.restore()
      }
    }
    g.restore()
  }
  for(const t of h.trees){
    const [x,y]=trans(t),r=t[2]*scale
    disk(x+r*.5,y+r*.5,r*1.3,'#1f401975')
    disk(x,y,r*1.2,'#28491b')
    for(let j=0;j<28;j++){
      const a=rand()*2*pi,f=rand()
      disk(x+Math.cos(a)*r*f,y+Math.sin(a)*r*f,r*.42,['#526a1b','#4c631c','#7a8928','#345616'][j%4])
    }
  }
  for(let j=0;j<Math.min(w*H/12,75000);j++){
    g.fillStyle=j%2?'#e8ed6f1a':'#10261617';g.fillRect(rand()*w,rand()*H,d,d)
  }
  const [x,y]=trans(h.pin)
  disk(x,y,green?Math.max(.09*scale,6*d):4*d,'#f4ecc5')
  disk(x,y,green?Math.max(.08*scale,4.5*d):3*d,'#1f3114')
  g.strokeStyle='#fff8df';g.lineWidth=d*1.6;g.beginPath();g.moveTo(x,y);g.lineTo(x,y-25*d);g.stroke()
  g.fillStyle='#d93425';g.beginPath();g.moveTo(x,y-26*d);g.lineTo(x+17*d,y-21*d);g.lineTo(x,y-16*d);g.fill()
  function reset(){c.drawImage(surface,0,0)}
  function ballAt(p,z=0){
    const [u,v]=trans(p),lift=Math.min(z*scale*.62,H*.23)
    c.beginPath();c.ellipse(u+3*d,v+3*d,5*d,3*d,0,0,pi*2);c.fillStyle='#091b1ba0';c.fill()
    c.beginPath();c.arc(u,v-lift,(green?6:4.5)*d,0,pi*2);c.fillStyle='#fff';c.fill();c.strokeStyle='#344635';c.lineWidth=d;c.stroke()
  }
  function line(pts,dots){
    c.beginPath();pts.forEach((p,j)=>j?c.lineTo(...trans(p)):c.moveTo(...trans(p)))
    c.lineCap='round';c.setLineDash(dots?[d,6*d]:[])
    c.lineWidth=4*d;c.strokeStyle='#122b2166';c.stroke()
    c.lineWidth=2*d;c.strokeStyle='#fff7bc';c.stroke();c.setLineDash([])
  }
  return {
    aim(k,a){
      reset()
      const p=project(h,ball,k,a,k>=5?dist(ball.p,h.pin)*3:undefined)
      line([ball.p,p],true)
      const [u,v]=trans(p)
      c.beginPath();c.ellipse(u,v,Math.max(5*d,dist(ball.p,p)*lateral*.065),Math.max(3*d,dist(ball.p,p)*scale*.03),landscape&&!focus?pi/2:0,0,2*pi)
      c.fillStyle='#ffed8061';c.fill();c.strokeStyle='#fff89f';c.lineWidth=2*d;c.stroke()
      ballAt(ball.p)
      return [u/d,v/d]
    },
    frame(e,t){
      reset()
      const pts=[],trace=e.trace
      let p=trace[0]
      for(const q of trace){
        if(q[0]>t){
          const f=(t-p[0])/(q[0]-p[0])
          p=q.map((u,j)=>p[j]+f*(u-p[j]));pts.push(p.slice(1));break
        }
        p=q;pts.push(p.slice(1))
      }
      line(pts,!!e.penalty&&t>trace.at(-2)[0])
      if(!e.holed||t<trace.at(-1)[0])ballAt(p.slice(1),p[3])
    }
  }
}
