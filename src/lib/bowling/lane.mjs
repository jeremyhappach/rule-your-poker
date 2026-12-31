// Dimensions in inches. z runs down the lane from the foul line.
export const positions = []
for (let row=0;row<4;row++) {
  for (let col=0;col<=row;col++) positions.push({x:(col-row/2)*12,z:720+row*6*Math.sqrt(3)})
}
export const rack = positions.map((_,i)=>i+1)
function wave(ms, pass) {
  return 1-Math.abs(1-ms/pass%2)
}
export const powerAt = ms => wave(ms,1150)
export const hookAt = ms => 1-wave(ms,1450)
const round = x => Math.round(x*100)/100

export function path(start,aim,hook,power,z) {
  const t = z/720
  const bend = Math.max(0,(t-.34)/.66)
  return start+(aim-start)*t + hook*(24-8*power)*bend*bend
}

export function simulate(pins,input) {
  return rollLane(pins,input,classic)
}

const classic = Object.freeze({
  powerAt,hookAt,path,
  speed:power=>160+180*power,
  drag:2.9, sweep:2.45, tip:39, ballImpulse:1.48, pinImpulse:1.64,
})

// Keep the same contact solver and exact v1 constants for historical deliveries.
export function rollLane(pins,input,model) {
  const {start,aim,powerMs,hookMs} = input
  if (Object.keys(input).length !== 4 || ![start,aim,powerMs,hookMs].every(Number.isSafeInteger) ||
      Math.abs(start)>16 || Math.abs(aim)>22 || Math.min(powerMs,hookMs)<0) throw Error('Invalid delivery')
  const power = model.powerAt(powerMs), hook = 2*model.hookAt(hookMs)-1
  const speed = model.speed(power)
  const ball = {x:start,z:0,vx:0,vz:speed,mass:15,r:4.28}
  const bodies = [ball,...pins.map(n=>({...positions[n-1],...model.pin?.(),n,vx:0,vz:0,mass:3.35,r:2.38,hit:null}))]
  let gutter = false, contact = null
  const frames = []
  const dt = 1/400
  const limit = Math.ceil((720/speed+1.08)/dt)
  for (let i=0;i<=limit;i++) {
    const ms = i*2.5
    if (i%8 === 0) {
      frames.push([round(ball.x),round(ball.z),...bodies.slice(1).filter(p=>p.hit !== null)
        .map(p=>[p.n,round(p.x),round(p.z),p.hit])])
    }
    if (contact === null) {
      const target = model.path(start,aim,hook,power,ball.z+speed*dt)
      if (!gutter && Math.abs(target)>20.75) gutter = Math.sign(target)
      ball.vx = gutter ? (25*gutter-ball.x)*16 : (target-ball.x)/dt
    }
    for (const p of bodies) {
      p.x += p.vx*dt
      p.z += p.vz*dt
      if (p !== ball) {
        const drag = Math.exp(-model.drag*dt)
        p.vx *= drag
        p.vz *= drag
      }
    }
    if (gutter || ball.z < 713) continue
    for (let a=0;a<bodies.length;a++) {
      const p = bodies[a]
      for (let b=a+1;b<bodies.length;b++) {
        const q = bodies[b]
        const dx = q.x-p.x, dz = q.z-p.z, distance = Math.hypot(dx,dz)
        // A falling pin sweeps a wider area as it tips onto its side.
        const reach = body => body.r+(body.hit != null ? Math.min(body.sweep??model.sweep,(ms-body.hit)*.042) : 0)
        if (distance > reach(p)+reach(q) || distance === 0) continue
        const nx = dx/distance, nz = dz/distance
        const closing = (p.vx-q.vx)*nx+(p.vz-q.vz)*nz
        if (closing <= 0) continue
        const impulse = (p === ball ? model.ballImpulse : model.pinImpulse)*(q.elasticity??1)*closing/(1/p.mass+1/q.mass)
        if (p === ball && contact === null) contact = ms
        for (const [body,sign] of [[p,-1],[q,1]]) {
          const dv = sign*impulse/body.mass
          if (body.hit === null) {
            if (Math.abs(dv)<(body.tip??model.tip)) continue
            body.hit = ms
          }
          body.vx += dv*nx
          body.vz += dv*nz
        }
      }
    }
  }
  return {power:round(power),hook:round(hook),gutter:!!gutter,frames,contact:contact ?? 720000/speed,
    left:bodies.slice(1).filter(p=>p.hit === null).map(p=>p.n)}
}
