import {rings,sectors} from '../../lib/darts/board.mjs'

import {extent} from '../../lib/darts/precision.mjs'

// Keep every scoring coordinate on its wire. Extend only the unscored
// margins to the edges of the playable canvas on rectangular screens.
export function screenAxis(value,size,scale){
  const wire=rings.at(-1)
  if(Math.abs(value)<=wire)return value
  return Math.sign(value)*(wire+(Math.abs(value)-wire)*(size/(2*scale)-wire)/(extent-wire))
}

const tau = 2*Math.PI
export const colors = ['#46ffe0','#ffcd55','#ff755b']
export const scaleFor = (w,h)=>Math.min(w,h)/452
let backing, cacheKey

// Paint the stationary cabinet and sisal once at the device's pixel density.
function board(ctx,w,h,s) {
  const ring = (r,fill,edge,width=1) => {
    ctx.beginPath()
    ctx.arc(0,0,r,0,tau)
    if (fill) {ctx.fillStyle=fill;ctx.fill()}
    if (edge) {ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke()}
  }
  const glow = ctx.createRadialGradient(w*.48,h*.4,0,w*.5,h*.5,Math.max(w,h)*.75)
  glow.addColorStop(0,'#946645')
  glow.addColorStop(.58,'#442c22')
  glow.addColorStop(1,'#090f16')
  ctx.fillStyle = glow
  ctx.fillRect(0,0,w,h)
  for (let x=0;x<w;x+=3) {
    ctx.fillStyle = x%51 === 0 ? '#10070492' : x%2 ? '#00000010' : '#ffd29509'
    ctx.fillRect(x,0,x%51 === 0 ? 2 : .75,h)
  }
  ctx.translate(w/2,h/2)
  ctx.scale(s,s)
  ctx.shadowColor='#04060b'
  ctx.shadowBlur=16
  ctx.shadowOffsetY=7
  ring(221,'#131411')
  ctx.shadowBlur=ctx.shadowOffsetY=0
  const brass = ctx.createLinearGradient(-80,-220,90,218)
  for (const [at,color] of [[0,'#fff0b7'],[.22,'#b68b45'],[.46,'#76512d'],[.8,'#f3ce83'],[1,'#6c4b27']]) {
    brass.addColorStop(at,color)
  }
  ring(220,brass)
  ring(216,'#111c20','#291c10',2)
  ring(211,null,'#847455')
  ring(176,'#212524','#685b45',1.4)
  const [bull,outer,ti,to,di,dout] = rings
  for (const [i,n] of sectors.entries()) {
    ctx.save()
    ctx.rotate(i*tau/20)
    const a = -Math.PI/2-Math.PI/20, b = a+Math.PI/10
    const wedge = (r,R,c) => {
      ctx.beginPath()
      ctx.arc(0,0,R,a,b)
      ctx.arc(0,0,r,b,a,true)
      ctx.closePath()
      ctx.fillStyle = c
      ctx.fill()
    }
    const band = i%2 ? '#097458' : '#c02e32'
    wedge(outer,dout,i%2 ? '#efdcb2' : '#191e20')
    wedge(ti,to,band)
    wedge(di,dout,band)
    ctx.beginPath()
    ctx.moveTo(outer*Math.cos(a),outer*Math.sin(a))
    ctx.lineTo(dout*Math.cos(a),dout*Math.sin(a))
    ctx.strokeStyle='#ccba9b'
    ctx.lineWidth=1.05
    ctx.stroke()
    ctx.translate(0,-193)
    ctx.rotate(-i*tau/20)
    ctx.font='600 23px system-ui'
    ctx.fillStyle='#fff3dc'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(n,0,0)
    ctx.restore()
  }
  ring(outer,'#097458')
  ring(bull,'#ca2633')
  for (const r of rings) ring(r,null,'#ead9b5',1)
  // Fixed speckle stays in place across a replay or resize.
  for (let i=0;i<10500;i++) {
    const a=i*2.39996, r=170*Math.sqrt(i/10500)
    ctx.fillStyle=i%2 ? '#ffffff14' : '#00000018'
    ctx.fillRect(Math.cos(a)*r,Math.sin(a)*r,.8,1.65)
  }
  const light = ctx.createLinearGradient(0,-220,0,220)
  light.addColorStop(0,'#ffedb925')
  light.addColorStop(.42,'#ffffff00')
  light.addColorStop(1,'#00000038')
  ring(215,light)
}

function dart(ctx,x,y,index,t) {
  const color=colors[index]
  const u=Math.min(t/340,1), fly=1-u
  const vibration=Math.max(0,t-340)
  ctx.save()
  ctx.translate(x+fly*65,y+fly*285-90*Math.sin(u*Math.PI))
  ctx.rotate(.36+index*.28+fly*.5+.16*Math.sin(vibration/18)*Math.exp(-vibration/98))
  ctx.scale(1+2*fly,1+2*fly)
  ctx.shadowColor='#000a'
  ctx.shadowOffsetX=3
  ctx.shadowOffsetY=5
  ctx.shadowBlur=3
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.lineTo(0,-53)
  ctx.lineWidth=3
  ctx.strokeStyle='#20242b'
  ctx.stroke()
  ctx.shadowColor='transparent'
  ctx.fillStyle='#dfede6'
  ctx.fillRect(-1,-52,1,52)
  ctx.fillStyle='#394959'
  ctx.fillRect(-3.3,-30,6.6,21)
  for (let j=10;j<30;j+=3) {
    ctx.fillStyle='#c4cccb'
    ctx.fillRect(-3,-j,6,1.6)
  }
  ctx.beginPath()
  for (const [a,b] of [[0,-38],[-10,-51],[-7,-65],[0,-61],[7,-65],[10,-51]]) ctx.lineTo(a,b)
  ctx.closePath()
  ctx.fillStyle=color
  ctx.fill()
  ctx.lineWidth=1.4
  ctx.strokeStyle='#20242b'
  ctx.stroke()
  ctx.fillStyle='#0005'
  ctx.fillRect(0,-60,3,18)
  ctx.restore()
  if (u === 1) {
    ctx.beginPath()
    ctx.arc(x,y,4,0,tau)
    ctx.fillStyle=color
    ctx.fill()
    ctx.lineWidth=1.7
    ctx.strokeStyle='#111'
    ctx.stroke()
    if (vibration<280) {
      ctx.save()
      ctx.globalAlpha=1-vibration/280
      ctx.beginPath()
      ctx.arc(x,y,6+vibration*.12,0,tau)
      ctx.strokeStyle=color
      ctx.lineWidth=3
      ctx.stroke()
      ctx.restore()
    }
  }
}

export function drawBoard(ctx,w,h,state,film,sight) {
  const s=scaleFor(w,h)
  const key = [ctx.canvas.width,ctx.canvas.height,w,h].join()
  if (key !== cacheKey) {
    backing=document.createElement('canvas')
    backing.width=ctx.canvas.width
    backing.height=ctx.canvas.height
    const b=backing.getContext('2d')
    b.scale(backing.width/w,backing.height/h)
    board(b,w,h,s)
    cacheKey=key
  }
  ctx.drawImage(backing,0,0,w,h)
  ctx.translate(w/2,h/2)
  ctx.scale(s,s)
  const visit = state.open.length ? state.open : state.last ?? []
  const shots = film?.rival ? film.events.slice(0,film.index+1) : visit
  if (!film && !state.open.length && !state.waiting && !state.result) ctx.globalAlpha=.5
  for (const shot of shots) {
    const t = shot.key === film?.shot.key ? film.t : 2000
    const full=state.timing&&!shot.timedOut
    dart(ctx,full?screenAxis(shot.x,w,s):shot.x,full?screenAxis(shot.y,h,s):shot.y,shot.dart-1,t)
  }
  ctx.globalAlpha=1
  if (film || state.waiting || state.result) return
  ctx.translate(sight.x,sight.y)
  ctx.beginPath()
  ctx.arc(0,0,13,0,tau)
  for (let i=0;i<4;i++) {
    ctx.moveTo(0,-6)
    ctx.lineTo(0,-21)
    ctx.rotate(Math.PI/2)
  }
  ctx.lineWidth=5
  ctx.strokeStyle='#00171c'
  ctx.stroke()
  ctx.lineWidth=2.5
  ctx.strokeStyle='#7ffff0'
  ctx.stroke()
  ctx.fillStyle='white'
  ctx.fillRect(-2,-2,4,4)
}
