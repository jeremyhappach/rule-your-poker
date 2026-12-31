import {positions,path} from '../../lib/bowling/lane.mjs'

const tau = Math.PI*2
const clamp = t=>Math.min(1,Math.max(0,t))
const ease = t=>clamp(t)**2*(3-2*clamp(t))

function paint(ctx,coords,colors) {
  const grad=ctx.createLinearGradient(...coords)
  colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
  return grad
}
function oval(c,x,y,w,h,color) {
  c.fillStyle=color
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,tau)
  c.fill()
}
function pin(c,x,y,size,tilt) {
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  c.rotate(tilt)
  const body=new Path2D('M-1.35 0 Q-3 -3 -1.74 -6 Q-.58 -8 -.91 -10.8 C-1.84 -13 -1.24 -15 0 -15 C1.5 -15 1.8 -13 .94 -10.8 Q.62 -8 1.81 -6 Q3 -3 1.35 0 Z')
  c.fillStyle=paint(c,[-2.45,0,2.45,0],['#a5b4c5','#ffffff','#fffaf1','#cad5da','#697887'])
  c.fill(body)
  c.lineWidth=.14
  c.strokeStyle='#5b5260'
  c.stroke(body)
  c.clip(body)
  c.fillStyle=paint(c,[-1,0,1,0],['#c01c1b','#ff362a','#9a0f15'])
  c.fillRect(-2,-10.6,4,.9)
  c.fillRect(-2,-9.1,4,.9)
  c.restore()
}

function sphere(c,x,y,r,turn) {
  c.save()
  c.translate(x,y)
  const glow=c.createRadialGradient(-r*.39,-r*.55,0,0,0,r)
  for (const [at,color] of [[0,'#bffaff'],[.18,'#4fa4f6'],[.47,'#2853bb'],[.84,'#0a1449'],[1,'#23318b']]) glow.addColorStop(at,color)
  oval(c,0,0,r,r,glow)
  c.clip()
  c.rotate(.42)
  for (let i=0;i<5;i++) {
    const angle=turn+i*tau/5
    if (Math.cos(angle)<0) continue
    c.strokeStyle=i%2 ? '#46c7ef88' : '#7589ff99'
    c.lineWidth=r*.14
    c.beginPath()
    const base=r*Math.sin(angle)
    c.moveTo(-r,base*.4)
    c.bezierCurveTo(-r*.4,base-r*.32,r*.3,base+r*.4,r,base*.3)
    c.stroke()
  }
  for (const [dx,dy] of [[-.22,-.38],[.19,-.38],[0,.12]]) {
    const a=turn+dy
    if (Math.cos(a)<=0) continue
    oval(c,r*dx,r*Math.sin(a),r*.108,r*.135*Math.cos(a),'#080d24')
  }
  oval(c,-r*.44,-r*.46,r*.078,r*.25,'#ffffffad')
  c.restore()
}

function filmFrame(shot,elapsed) {
  const frame=elapsed/20
  const frames=shot.frames
  const i=Math.min(Math.floor(frame),frames.length-1)
  const [x,z,...pins]=frames[i]
  const [nx,nz,...next]=frames[i+1] ?? frames[i]
  const lerp=(a,b)=>a+(b-a)*(frame-i)
  const moving=new Map(pins.map(([n,px,pz,hit])=>{
    const other=next.find(p=>p[0]===n)
    return [n,{x:lerp(px,other?.[1] ?? px),z:lerp(pz,other?.[2] ?? pz),hit}]
  }))
  return {x:lerp(x,nx),z:lerp(z,nz),moving}
}

// The aim marker and touch hit testing use the exact same projection as the ball.
export function camera(w,h,travel,extended){
  const z=Math.min(775,Math.max(0,travel))
  const follow=ease(z/775)
  const unit=extended ? Math.min(w/47,h/34)*(1+.15*follow) : Math.min(w/43,h/40)*(1+.07*follow)
  // A lower camera trails the release, catching up gently toward the pin deck.
  // The ball always gains ground on the camera, with no mid-lane reversal.
  const focus=extended ? .91*(z-162*(1-Math.exp(-z/162))) : follow*555
  const perspective=extended ? 2.44 : 1.77
  const foul=extended ? .946 : .88
  const head=extended ? Math.max(.206, .145+11*unit/h/(1+perspective)) : foul-1.63/2.77
  return {unit,focus,follow,perspective,foul,slope:(foul-head)*(1+perspective)}
}

export function lane(c,w,h,state,film,aim) {
  const shot=film?.shot
  const ball=shot ? filmFrame(shot,film.t) : {x:aim.start,z:0,moving:new Map()}
  const extended=state.version==='bowling/2'||state.version==='bowling/3'
  const {unit,focus,follow,perspective,foul,slope}=camera(w,h,ball.z,extended)
  const center=w/2-clamp(ball.z/600)*Math.max(-12,Math.min(12,ball.x))*.003*w
  function at(x,z) {
    const f=(z-focus)/720
    const depth=1+f*perspective
    // Lift the far deck slightly so the rear rows stay legible in portrait.
    const deck=clamp((z-720)/42)*((extended ? .051 : .066)-.035*follow)
    return {x:center+unit*x/depth,y:h*(foul-slope*f/depth-deck),s:unit/depth}
  }
  const top=at(0,762).y
  const strip=(a,b,near,far,color)=>{
    const p=at(a,near),q=at(b,near),u=at(b,far),v=at(a,far)
    c.fillStyle=color
    c.beginPath()
    c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.lineTo(u.x,u.y);c.lineTo(v.x,v.y)
    c.fill()
  }
  c.fillStyle=paint(c,[0,0,0,h],['#0a1729','#132e40','#090f19'])
  c.fillRect(0,0,w,h)
  const signY=top*(extended ? .24 : .36)
  c.fillStyle=paint(c,[0,0,0,top],['#101d30','#1c4251','#0b1926','#02070e'])
  c.fillRect(0,0,w,top+1)
  for (let i=-4;i<=4;i++) {
    c.fillStyle=i%2 ? '#00000020' : '#ffffff08'
    c.fillRect(center+i*w/7,0,w/7-2,top)
  }
  const labelSize=Math.min(top*(extended ? .26 : .22),w*.065)
  c.font='italic 900 '+labelSize+'px system-ui'
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle='#ffdc87'
  c.shadowColor='#ffbd4277'
  c.shadowBlur=12
  c.fillText('P–TOWN',center,signY)
  c.shadowColor='transparent'
  for (const sign of [-1,1]) {
    c.fillStyle='#53e8dc'
    c.fillRect(center+sign*labelSize*2.9,signY,sign*w*.33,2)
    c.fillStyle='#2f9eac'
    c.fillRect(center+sign*labelSize*3.2,signY+5,sign*w*.33,1)
  }
  const far=at(0,762).s
  c.fillStyle='#08101c'
  c.fillRect(center-25*far,top*.64,50*far,top*.38)
  c.fillStyle='#ffbb61'
  c.fillRect(center-25*far,top*.64,50*far,2)
  const near=focus-100
  const boards=['#d59750','#edae61','#e7a457','#edb86d','#e1a259','#e6a963','#d89b50']
  for (const side of [-1,1]) {
    strip(21*side,82*side,near,762,'#17263a')
    strip(21*side,29*side,near,762,'#091625')
    for (const [a,b,color] of [[21,22,'#774624'],[22,23,'#294961'],[26,28,'#3b4e65'],[28,29,'#7e949c'],[29,29.7,'#68e9df'],[31,33,'#22384b'],[34,34.3,'#137488']]) {
      strip(side*a,side*b,near,762,color)
    }
    for (let z=0;z<760;z+=52) if (z>=near) strip(side*30,side*33,z,z+12,'#ffe3a866')
  }
  strip(-21,21,near,762,'#b97944')
  for (let i=0;i<39;i++) {
    const a=-20.75+41.5*i/39
    strip(a,a+1.056,near,762,boards[(i*5+Math.floor(i/4))%boards.length])
    strip(a+.63,a+.67,near,762,'#924f262b')
    for (let z=42+(i*63)%157;z<762;z+=176) if (z>=near) strip(a,a+1.05,z,z+.9,'#77402155')
  }
  strip(-20.8,20.8,near,762,paint(c,[0,top,0,h],['#fff5bd77','#94533244','#fff3c148','#67391242']))
  for (const x of [-18,-12,10,16]) strip(x,x+2.5,near,762,'#fffbbb30')
  if(extended){
    // Range markers and staggered board joints give the tracking shot depth.
    for(const side of [-1,1]){
      for(const [x,z] of [[11,408],[16,480]]){
        if(z+35>near)strip((x-.5)*side,(x+.5)*side,Math.max(near,z),z+35,'#79421f99')
      }
      for(let z=120;z<720;z+=120){
        if(z>near)strip(22*side,28*side,z,z+3,'#78dbd6aa')
      }
    }
  }
  if (near<0) strip(-21,21,-3,0,'#572e1d')
  for (let i=-3;i<=3;i++) {
    const z=200-Math.abs(i)*22
    if (z<near) continue
    const p=at(i*5,z), q=at(i*5,z+13)
    c.fillStyle='#633a24'
    c.beginPath()
    c.moveTo(p.x-p.s*.55,p.y);c.lineTo(q.x,q.y);c.lineTo(p.x+p.s*.55,p.y);c.fill()
    if (near<45) {
      const dot=at(i*5,45)
      oval(c,dot.x,dot.y,dot.s*.23,dot.s*.12,'#663418')
    }
  }
  if (!shot && !state.result && !state.waiting) {
    c.save()
    c.setLineDash([6,7])
    c.lineWidth=2.7
    c.strokeStyle='#fff9ce'
    c.shadowColor='#2c220f'
    c.shadowBlur=3
    c.beginPath()
    for (let z=0;z<=720;z+=10) {
      const p=at(path(aim.start,aim.aim,0,1,z),z)
      c.lineTo(p.x,p.y)
    }
    c.stroke()
    c.restore()
    const target=extended ? at(path(aim.start,aim.aim,0,1,660),660) : at(aim.aim,696)
    oval(c,target.x,target.y,9,4,'#044943')
    oval(c,target.x,target.y,6,2.4,'#60ffdc')
  }
  const standing=shot ? shot.before : state.card.pins
  const objects=standing.map(n=>{
    const pos=ball.moving.get(n) ?? positions[n-1]
    const p=at(pos.x,pos.z)
    const fall=pos.hit != null ? ease((film.t-pos.hit)/180) : 0
    return {...p,n,z:pos.z,fall,tilt:fall*Math.sign(pos.x-positions[n-1].x || 1)*1.5}
  })
  if (!state.result || shot) objects.push({...at(ball.x,ball.z),z:ball.z})
  for (const o of objects.sort((a,b)=>b.z-a.z)) {
    if (o.z>770 || o.z<near) continue
    if (o.n) {
      if (o.fall && Math.abs(o.x-center)>o.s*27) continue
      oval(c,o.x,o.y,o.s*3.2,o.s*.65,'#63371f77')
      pin(c,o.x,o.y,o.s*(extended?1:.91),o.tilt)
    } else {
      const r=o.s*4.28
      oval(c,o.x,o.y,r*1.12,r*.32,'#4d281c99')
      sphere(c,o.x,o.y-r*(Math.abs(ball.x)>21 ? .45 : .89),r,-ball.z/4.28)
    }
  }
  if (shot && (shot.mark==='X' || shot.mark==='/') && film.t>shot.contact) {
    const t=(film.t-shot.contact)/1060
    c.globalAlpha=clamp((1-t)*2.2)
    for (let i=0;i<(shot.mark==='X' ? 42 : 22);i++) {
      const direction=i%2 ? 1 : -1
      const x=w*(.5+direction*(.35+(i%8)*.058)*t)
      const y=h*(.54-(.88+(i*13%19)*.047)*t+1.55*t*t)
      c.save()
      c.translate(x,y)
      c.rotate(i+8*t)
      c.fillStyle=['#ffdb72','#72ffe3','#fff9df'][i%3]
      c.fillRect(-2,-4,4,8*Math.cos(t*15+i))
      c.restore()
    }
  }
}
