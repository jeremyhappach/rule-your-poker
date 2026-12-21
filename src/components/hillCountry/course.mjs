import {dist,bearing,project,putter} from '../../lib/hillCountry/rules.mjs'

import {landscape} from './landscape.mjs'
import {contours,landingMark,target} from './contours.mjs'

const cache=new WeakMap()
// The same transform projects authored polygons, saved traces and the current target.
export function map(canvas,h,ball,overview=false,club,focus=null,scene) {
  const d=Math.min(2,devicePixelRatio||1), w=canvas.width=Math.round(canvas.clientWidth*d), H=canvas.height=Math.round(canvas.clientHeight*d)
  const surface=document.createElement('canvas')
  surface.width=w;surface.height=H
  const g=surface.getContext('2d'),c=canvas.getContext('2d')
  const green=ball.ground==='green'&&!overview
  const from=overview?h.tee.at:ball.p
  const landing=club!==undefined&&!putter(club)?dist(from,project(h,ball,club,bearing(from,h.pin))):0
  const span=Math.max(green?2.6:overview&&!scene?410:55,dist(from,h.pin),landing*1.05)
  const horizontal=w/H>1.25&&!green
  const spanAtFocus=!focus?0:green?Math.max(1.6,dist(ball.p,focus)*1.35):Math.max(22,dist(ball.p,focus)*.32)
  const scale=focus?Math.min(w,H)/spanAtFocus:(horizontal?w:H)*.70/span
  const lateral=overview&&!focus&&!scene?Math.min(scale*1.7,(horizontal?H:w)/143):scale
  const az=bearing(from,h.pin)*Math.PI/180,co=Math.cos(az),si=Math.sin(az)
  const origin=focus&&green?[(from[0]+focus[0])/2,(from[1]+focus[1])/2]:focus??from
  const trans=([x,y])=>{
    const dx=x-origin[0],dy=y-origin[1],u=(dx*co-dy*si)*lateral,v=(dx*si+dy*co)*scale
    if(focus)return [w*.5+u,H*.5-v]
    return horizontal?[w*.14+v,H*.5+u]:[w*.5+u,H*.85-v]
  }
  const pi=Math.PI
  const a=trans([0,0]),xx=trans([1,0]),yy=trans([0,1])
  const matrix=[xx[0]-a[0],xx[1]-a[1],yy[0]-a[0],yy[1]-a[1]]
  const tag=[h.hash,h.number,h.practice,w,H,...matrix.map(v=>v.toFixed(5))].join(':')
  const pad=focus?Math.ceil(Math.max(w,H)*.24):0
  let entry=cache.get(canvas)
  if(!entry||tag!==entry.tag||Math.abs(a[0]-entry.x)>pad||Math.abs(a[1]-entry.y)>pad){
    const plate=document.createElement('canvas')
    plate.width=w+pad*2;plate.height=H+pad*2
    const ctx=plate.getContext('2d')
    ctx.setTransform(...matrix,a[0]+pad,a[1]+pad)
    const paint=scene?.map??landscape
    paint(ctx,h)
    entry={tag,plate,x:a[0],y:a[1]};cache.set(canvas,entry)
  }
  g.drawImage(entry.plate,a[0]-entry.x-pad,a[1]-entry.y-pad)
  function disk(x,y,r,color){
    g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill()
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
    aim(k,a,zoom=1){
      reset()
      const p=target(h,ball,k,a)
      const [u,v]=trans(p)
      const flow=focus?contours(c,h,ball,k,a,p,trans,{scale,pixel:d,zoom}):null
      line([ball.p,p],true)
      if(!putter(k))landingMark(c,u,v,Math.min(w,H)*.032/zoom,1)
      ballAt(ball.p)
      return flow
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
