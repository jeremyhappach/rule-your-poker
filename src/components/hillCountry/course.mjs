import {dist,bearing,clubs,putter} from '../../lib/hillCountry/rules.mjs'

import {finishView} from './finishView.mjs'
import {trackShot} from './tracking.mjs'
import {landscape} from './landscape.mjs'
import {contours,landingMark,target,puttGuide,closeApproach,approachGrid} from './contours.mjs'

const cache=new WeakMap()
// Frame the actual shot in the same bearing as the course map. Reserve
// clear space above and on both sides for the flag and phone controls.
export function shotFrame(points,az,w,H,horizontal){
  const co=Math.cos(az),si=Math.sin(az)
  const local=([x,y])=>{
    const across=x*co-y*si,along=x*si+y*co
    return horizontal?[along,across]:[across,-along]
  }
  const projected=points.map(local)
  const range=i=>{
    const values=projected.map(p=>p[i])
    return [Math.min(...values),Math.max(...values)]
  }
  const [left,right]=range(0),[top,bottom]=range(1)
  const scale=Math.min(w*.62/Math.max(.9,right-left),H*.59/Math.max(.9,bottom-top))
  const trans=(point,ratio=1)=>{
    const [x,y]=local(point)
    return [w*.49+(x-(left+right)/2)*scale*ratio,H*.56+(y-(top+bottom)/2)*scale*ratio]
  }
  return {scale,trans}
}
// The same transform projects authored polygons, saved traces and the current target.
export function map(canvas,h,ball,overview=false,club,focus=null,scene,plan) {
  const d=Math.min(2,devicePixelRatio||1), w=canvas.width=Math.round(canvas.clientWidth*d), H=canvas.height=Math.round(canvas.clientHeight*d)
  const surface=document.createElement('canvas')
  surface.width=w;surface.height=H
  const g=surface.getContext('2d'),c=canvas.getContext('2d')
  const green=ball.ground==='green'&&!overview
  const from=overview?h.tee.at:ball.p
  const landing=club!==undefined&&!putter(club)?clubs[club][1]:0
  const span=Math.max(green?2.6:overview&&!scene?410:55,dist(from,h.pin),landing*1.05)
  const horizontal=w/H>1.25&&!green
  const spanAtFocus=!focus?0:green?Math.max(1.6,dist(ball.p,focus)*1.35):Math.max(22,dist(ball.p,focus)*.32)
  const baseScale=focus?Math.min(w,H)/spanAtFocus:(horizontal?w:H)*.70/span
  const lateral=overview&&!focus&&!scene?Math.min(baseScale*1.7,(horizontal?H:w)/143):baseScale
  const az=bearing(from,h.pin)*Math.PI/180,co=Math.cos(az),si=Math.sin(az)
  const origin=focus&&green?[(from[0]+focus[0])/2,(from[1]+focus[1])/2]:focus??from
  const base=([x,y])=>{
    const dx=x-origin[0],dy=y-origin[1],u=(dx*co-dy*si)*lateral,v=(dx*si+dy*co)*baseScale
    if(focus)return [w*.5+u,H*.5-v]
    return horizontal?[w*.14+v,H*.5+u]:[w*.5+u,H*.85-v]
  }
  let scale=baseScale,trans=base
  const longClub=plan&&!putter(club)&&dist(ball.p,plan.end)>dist(ball.p,h.pin)*1.2
  if(plan&&(plan.fit||focus&&longClub)){
    const points=[ball.p,h.pin,plan.end]
    const frame=shotFrame(points,az,w,H,horizontal)
    scale=frame.scale
    trans=frame.trans
  }
  if(plan){
    // Transform world coordinates, never the clipped image of the previous
    // frame. The flag, ball, grid, labels and terrain all use this projection.
    const projectBase=trans,{x,y,scale:factor}=plan.view
    // Leave room for the ball above the controls on short screens. Apply
    // this to the starting frame only, so the user's pan stays unrestricted.
    const ballY=projectBase(ball.p)[1],limit=(plan.controlsTop-12)*d
    const fit=limit>H*.2&&ballY>limit&&ballY<=H?(limit-H*.12)/(ballY-H*.12):1
    scale*=fit*factor
    trans=p=>{
      const [u,v]=projectBase(p)
      return [(u*fit+w*.5*(1-fit))*factor+x*d,(v*fit+H*.12*(1-fit))*factor+y*d]
    }
  }
  const pi=Math.PI
  const a=trans([0,0]),xx=trans([1,0]),yy=trans([0,1])
  const matrix=[xx[0]-a[0],xx[1]-a[1],yy[0]-a[0],yy[1]-a[1]]
  const pad=focus?Math.ceil(Math.max(w,H)*.24):0
  const tag=[h.hash,h.number,h.practice,w,H,pad,...matrix.map(v=>v.toFixed(5))].join(':')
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
  const cupR=green?Math.max(.09*scale,6*d):4*d
  disk(x,y,cupR,'#f4ecc5')
  disk(x,y,green?Math.max(.08*scale,4.5*d):3*d,'#1f3114')
  g.strokeStyle='#fff8df';g.lineWidth=d*1.6;g.beginPath();g.moveTo(x,y);g.lineTo(x,y-25*d);g.stroke()
  g.fillStyle='#d93425';g.beginPath();g.moveTo(x,y-26*d);g.lineTo(x+17*d,y-21*d);g.lineTo(x,y-16*d);g.fill()
  function reset(){c.drawImage(surface,0,0)}
  const finish=finishView(c,w,H,h)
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
      const detail=!longClub||scale*zoom>=10*d
      const flow=closeApproach(h,ball)?approachGrid(c,h,trans,d/zoom,ball):
        (focus&&detail||green&&putter(k))?contours(c,h,ball,k,a,longClub?h.pin:p,trans,{scale,pixel:d,zoom}):null
      if(putter(k)){
        ballAt(ball.p)
        return puttGuide(c,trans(ball.p),[u,v],{
          pixel:d/Math.sqrt(zoom),ballR:(green?6:4.5)*d,cup:[x,y,cupR,cupR],flow
        })
      }
      const overlay=()=>{
        line([ball.p,p],true)
        landingMark(c,u,v,Math.min(w,H)*.032/zoom,1)
        if(longClub&&(focus||plan.view.scale<1)&&Math.hypot(u-x,v-y)>40*d){
          c.save()
          c.font='600 '+11*d+'px system-ui'
          c.textAlign='center';c.textBaseline='middle'
          function tag(px,py,text,color,below){
            const width=c.measureText(text).width+14*d
            const cx=below?px:px+(px>w*.56?-1:1)*(width/2+16*d)
            const cy=below?py+25*d:py
            c.fillStyle='#091e2de8'
            c.beginPath();c.roundRect(cx-width/2,cy-10*d,width,20*d,9*d);c.fill()
            c.fillStyle=color;c.fillText(text,cx,cy)
          }
          const across=Math.abs(x-u)>Math.abs(y-v)
          tag(u,v,'Full '+Math.round(dist(ball.p,p))+' yd','#ffe39e',across)
          tag(x,y,'Pin '+Math.round(dist(ball.p,h.pin))+' yd','#ffffff',across)
          c.restore()
        }
        ballAt(ball.p)
      }
      overlay()
      if(flow)return time=>{flow(time);overlay()}
    },
    frame(e,t){
      reset()
      const state=trackShot(e,t),[u,v]=trans(state.p)
      const pts=e.trace.slice(0,state.i+1).map(q=>q.slice(1))
      line([...pts,state.p],!!e.penalty&&t>e.trace.at(-2)[0])
      const mark=finish(e,t,state,u,v,(green?6:4.5)*d,Math.min(state.height*scale*.62,H*.23))
      if(state.drop<1){
        c.beginPath();c.arc(mark.x,mark.y-mark.lift,mark.r*(1-state.drop),0,pi*2)
        c.fillStyle='#fff';c.fill();c.strokeStyle='#344635';c.lineWidth=d;c.stroke()
      }
    }
  }
}
