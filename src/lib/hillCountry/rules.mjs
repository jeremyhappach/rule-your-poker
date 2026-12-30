// Distances and positions are local yards, time is milliseconds, grade is percent.
export const version = 'ptown-golf/1'
// IDs 0–7 are embedded in existing cards and replays. Bag order is separate.
// Name, nominal distance, max bend, rollout, loft, timing allowance, family.
export const clubs = [
  ['Driver',260,9,10,10,0,'Wood'],['3 Wood',225,8,8,15,.15,'Wood'],
  ['5 Iron',185,7,6,26,.5,'Iron'],['7 Iron',150,6,4,34,.85,'Iron'],
  ['Pitching Wedge',110,5,2,46,2,'Wedge'],
  ['Putter',30,3,7,3,0,'Putter'],['Putter',100,3,5,3,0,'Putter'],['Putter',200,3,3.5,3,0,'Putter'],
  ['5 Wood',210,7.8,7.4,18,.25,'Wood'],['7 Wood',200,7.4,6.8,21,.4,'Wood'],
  ['2 Iron',215,8.6,9,17,-.8,'Iron'],['3 Iron',205,8.1,8,20,-.4,'Iron'],
  ['4 Iron',195,7.5,7,23,.1,'Iron'],['6 Iron',168,6.5,5,30,.65,'Iron'],
  ['8 Iron',137,5.7,3.5,38,1.15,'Iron'],['9 Iron',124,5.4,3,42,1.5,'Iron'],
  ['Sand Wedge',90,4.6,1.5,54,1.85,'Wedge'],['Lob Wedge',70,4.1,.9,60,1.6,'Wedge'],
  ['Approach Wedge',50,3.8,.5,64,1.5,'Wedge']
]
const longBag=[0,1,8,9,10,11,12,2,13,3,14,15,4,16,17]
export const putter=k=>k>=5&&k<=7
export const graduated=h=>h?.shotModel==='contact/1'
export const windElevation='terrain/3'
export const spinFlight='terrain/4'
export const puttingFlight='terrain/5'
export const approachFlight='terrain/6'
export const touchFlight='terrain/7'
const hasApproach=version=>version===approachFlight||version===touchFlight
const gentlePutts=version=>version===puttingFlight||hasApproach(version)
const spinEnabled=version=>version===spinFlight||gentlePutts(version)
export const isTerrainFlight=version=>version==='terrain/2'||version===windElevation||spinEnabled(version)
const flightVersion=h=>h?.round?.flight?.version??h?.practiceFlight
const terrainFlight=h=>isTerrainFlight(flightVersion(h))
export const canSpin=(h,k)=>spinEnabled(flightVersion(h))&&!putter(k)
// Horizontal is right of aim, vertical is forward roll. One contact point
// within the ball, so a diagonal cannot combine two full-strength effects.
export function checkSpin(h,k,spin){
  if(spin===undefined)return
  check(canSpin(h,k)&&Array.isArray(spin)&&spin.length===2&&
    spin.every(Number.isFinite)&&Math.hypot(...spin)<=1+1e-9,'Invalid spin')
}

export const tealCenter=12
export const lies = {
  tee:['Tee',100,100,9], fairway:['Fairway',95,100,8],
  light:['Light rough',86,94,7], medium:['Medium rough',76,85,5], heavy:['Heavy rough',60,75,3.5],
  good:['Good sand',80,90,5], settled:['Settled sand',60,80,4], buried:['Buried sand',40,60,2.5],
  tight:['Tight fairway',95,98,7], green:['Green',100,100,7]
}
export function check(v, reason='Invalid request') { if(!v) throw Error(reason) }
export const dist = ([x,y],[a,b]) => Math.hypot(x-a,y-b)
export const bearing = ([x,y],[a,b]) => Math.atan2(a-x,b-y)*180/Math.PI
const point = (p,q,f) => [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]
export const move = (p,degrees,d) => [p[0]+d*Math.sin(degrees*Math.PI/180),p[1]+d*Math.cos(degrees*Math.PI/180)]
const round = p => p.map(x=>Math.round(x*10000)/10000)
export function inside(poly,p) {
  let yes=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [x,y]=poly[i], [a,b]=poly[j]
    if((y>p[1])!==(b>p[1]) && p[0]<(a-x)*(p[1]-y)/(b-y)+x) yes=!yes
  }
  return yes
}
export function surface(h,p) {
  if(!inside(h.bounds,p))return 'out'
  if(h.water.some(a=>inside(a,p)))return 'water'
  if(h.sand.some(a=>inside(a,p)))return 'sand'
  if(inside(h.green,p))return 'green'
  if(h.rough.some(a=>inside(a,p)))return 'rough'
  return inside(h.fairway,p)||h.fairwayIslands?.some(a=>inside(a,p))?'fairway':'rough'
}
export function rest(h,p,random,tee=false) {
  const ground=tee?'tee':surface(h,p)
  if(graduated(h)){
    const options={rough:['light','medium','heavy'],sand:['good','settled','buried'],fairway:['fairway','tight']}[ground]
    const id=options?options[random(options.length)]:ground
    return {p:round(p),ground,id,range:lies[id].slice(1,3)}
  }
  // Rounds admitted before contact/1 keep their original draws and sand range.
  const choices={rough:['light','medium','heavy'],sand:['good','settled','buried']}[ground]
  const id=choices?choices[random(choices.length)]:ground
  const [min,max]=id==='settled'?[61,79]:lies[id].slice(1,3)
  return {p:round(p),ground,id,mul:min===max?min:min+random(max-min+1)}
}
const fullBag=[...longBag,5,6,7]
const approachBag=[...longBag,18]
const approachFull=[...approachBag,5,6,7]
const available=h=>hasApproach(flightVersion(h))?(h.round?approachFull:approachBag):(h?.round?fullBag:longBag)
export const legal = (b,h) => b.range&&b.ground!=='green'?available(h):({tee:[0,1,2,3,4],fairway:[1,2,3,4],rough:[2,3,4],sand:[4],green:[5,6,7]})[b.ground]
// The server freezes this profile on new cards. Saved holes without it retain
// their original linear return, widths and deadline.
const slowReturn=(h,k)=>graduated(h)&&h.accuracy==='return/2'&&!putter(k)
export function band(b,k,h) {
  if(!b.range)return putter(k)?clubs[k][3]:k===4&&['tee','fairway'].includes(b.ground)?10:lies[b.id][3]
  if(putter(k))return 0
  const base=lies[b.id][3],bonus=clubs[k][5]
  if(b.ground==='sand'||b.ground==='rough')return Math.max(1.5,base+(bonus-1)*.6)
  if(slowReturn(h,k))return Math.min(11.75,base+bonus+(b.ground==='tee'?2.5:3))
  return Math.min(10,base+bonus)
}
export const potential=b=>b.range?.[1]??b.mul
export function recommend(h,b) {
  const bag=legal(b,h).filter(k=>!putter(k)), d=dist(b.p,h.pin)
  if(b.ground==='tee'){
    // Match the yardage printed for this tee. Keep Driver available for a
    // manual choice on a par 3 and prefer the shorter club on an exact tie.
    const yards=h.tee?.yards??d
    return bag.filter(k=>!putter(k)&&(h.par!==3||k!==0)).reduce((best,k)=>{
      const gap=Math.abs(clubs[k][1]-yards)-Math.abs(clubs[best][1]-yards)
      return gap<0||gap===0&&clubs[k][1]<clubs[best][1]?k:best
    })
  }
  if(b.ground==='green'||h.round&&b.ground==='fairway'&&d<12){
    // Compare the printed ranges in feet. Saved ball coordinates are rounded.
    const putters=legal(b,h).filter(putter)
    return putters.find(k=>clubs[k][1]+.001>=d*3)??putters.at(-1)
  }
  const suitable=b.range?bag.filter(i=>b.ground==='sand'?clubs[i][6]==='Wedge':b.ground!=='rough'||clubs[i][6]!=='Wood')
    .sort((i,j)=>clubs[j][1]-clubs[i][1]):bag
  return [...suitable].reverse().find(k=>clubs[k][1]*potential(b)/100>=d*.99)??suitable[0]
}
function profile(h,p) {
  const rows=h.elevation
  const i=rows.findIndex(([y])=>y>p[1])
  if(i<=0)return rows[i<0?rows.length-1:0][1]
  const [y,z]=rows[i-1], [end,top]=rows[i]
  return z+(top-z)*(p[1]-y)/(end-y)
}
// Survey samples are frozen on versioned cards. Cache only the decoded
// bytes, keyed by the immutable grid rather than by course name or hole number.
const decoded=new WeakMap()
function surveyHeight(grid,[x,y]){
  let data=decoded.get(grid)
  if(!data){
    const bytes=Uint8Array.from(atob(grid.yards1024),c=>c.charCodeAt(0))
    data=new DataView(bytes.buffer)
    decoded.set(grid,data)
  }
  // Catmull-Rom interpolation keeps the roll gradient continuous at cell edges.
  const u=Math.min(grid.width-2,Math.max(1,x-grid.x))
  const v=Math.min(grid.height-2,Math.max(1,y-grid.y))
  const i=Math.min(grid.width-3,Math.floor(u)),j=Math.min(grid.height-3,Math.floor(v))
  const cubic=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
  function row(r){
    const offset=2*(r*grid.width+i)
    return cubic(data.getInt16(offset-2,true),data.getInt16(offset,true),
      data.getInt16(offset+2,true),data.getInt16(offset+4,true),u-i)
  }
  return cubic(row(j-1),row(j),row(j+1),row(j+2),v-j)/1024
}
// Heights and coordinates are yards. A smooth apron blends the green shelf into the fairway.
export function elevation(h,p){
  if((h.practice==='preview'||h.frontNine||h.surveyed)&&h.terrain?.survey)return surveyHeight(h.terrain.survey,p)
  let z=profile(h,p)
  if(!graduated(h))return z
  const [x,y]=p,land=h.terrain
  for(const [u,v,rx,ry,height] of land.mounds){
    const q=1-((x-u)/rx)**2-((y-v)/ry)**2
    if(q>0)z+=height*q*q*q
  }
  const [u,v,step,rise,radius]=land.green
  const apron=Math.min(1,Math.max(0,(radius+6-Math.hypot(x-u,y-v))/6))
  if(apron){
    const tilt=((x-u)*h.slope[0]+(y-v)*h.slope[1])*.01
    const shelf=rise*(.5+.5*Math.tanh((y-step+.14*(x-u))/3.8))
    z+=apron*apron*(3-2*apron)*(tilt+shelf)
  }
  return z
}
export function grade(h,[x,y]){
  if(!graduated(h))return inside(h.green,[x,y])?h.slope:[0,0]
  return [(elevation(h,[x+.1,y])-elevation(h,[x-.1,y]))*500,
    (elevation(h,[x,y+.1])-elevation(h,[x,y-.1]))*500]
}
// Pre-revision-2 rests have no putting setting. They retain their original return pass.
export const powerOnly=(h,k)=>putter(k)&&h?.putting==='power'
// Keep the center at 12% and 1.88 passes. Cross the final 24% at half
// speed so equal offsets to either side have equal time and equal bend.
export function swingDuration(h,k){
  if(powerOnly(h,k))return meterTime(h,k)
  return 2*h.meterMs+(slowReturn(h,k)?Math.ceil(h.meterMs*tealCenter/100):0)
}
// Give putts a longer outward stroke and finer control near the start.
// The meter, stroke animation and server resolve the same fraction of range.
const touchPutt=(h,k)=>powerOnly(h,k)&&flightVersion(h)===touchFlight
export const meterTime=(h,k)=>touchPutt(h,k)?Math.round(h.meterMs*1.45):h.meterMs
function strength(h,k,t){
  return touchPutt(h,k)?t*(.62+.38*t):t
}
export function meterPercent(h,k,T,t){
  if(touchPutt(h,k))return strength(h,k,Math.min(1,t/T))*100
  if(t<=T||powerOnly(h,k))return Math.min(100,t*100/T)
  const left=200-t*100/T
  if(!slowReturn(h,k))return Math.max(0,left)
  const join=3*tealCenter
  return left>join?100-(100-left)*(100-2*tealCenter)/(100-join):Math.max(0,(left+tealCenter)/2)
}
export function contact(b,k,T,powerTap,accuracyTap,h) {
  check(Number.isFinite(powerTap)&&powerTap>0&&powerTap<=T)
  const selected=strength(h,k,powerTap/T)
  if(h&&powerOnly(h,k)){
    check(accuracyTap===undefined,'Putt already ends at power')
    return {bend:0,power:selected,length:clubs[k][1]*selected,duff:false,multiplier:100}
  }
  check(Number.isFinite(accuracyTap)&&accuracyTap>=T&&accuracyTap<=(h?swingDuration(h,k):2*T)&&accuracyTap>powerTap)
  const error=meterPercent(h,k,T,accuracyTap)-tealCenter, width=band(b,k,h)
  const distance=Math.abs(error)
  const [min,max]=b.range??[b.mul,b.mul]
  if(distance>width+1e-8){
    const power=selected*min/100
    return {error,bend:0,power,length:clubs[k][1]*power*.15,duff:true}
  }
  const accuracyDistance=Math.min(1,distance/width)
  const gain=isTerrainFlight(h?.round?.flight?.version)&&!putter(k)?1+.20*accuracyDistance**2:1
  const bend=distance<1e-8?0:clubs[k][2]*error/width*gain
  const multiplier=max-accuracyDistance*(max-min)
  const power=selected*multiplier/100
  return {error,bend,power,length:clubs[k][1]*power,duff:false,multiplier}
}
// Resistance follows the surface on each roll step. The starting lie's
// existing contact range distinguishes tight turf, rough depth and sand.
export function puttResistance(b,ground){
  if(ground==='green')return 1
  const lie=ground===b.ground?potential(b)/100:1
  return lie*(ground==='sand'?.10:ground==='rough'?.32:ground==='tee'?.74:.81)
}
// f=1 is the nominal level-ground carry. Continue below launch height
// for downhill shots. Wind and bend displace the sampled terrain as well
// as the ball. The trace stores height above the ground at that point.
function trajectory(h,b,k,aim,length,bend=0,duff=false){
  const origin=elevation(h,b.p)
  const high=length*(duff?.055:.074+clubs[k][4]*.00435)
  const enhanced=flightVersion(h)===windElevation||spinEnabled(flightVersion(h))
  // The wind vector points downwind in the hole's coordinate system.
  // Scale yards per MPH by the actual carry after power and lie.
  // Below a full 7 iron, halving carry quarters displacement at equal loft.
  const loft=duff?0:clubs[k][4]
  const exposure=(.006+.00016*loft)*Math.min(1,length/150)
  const drift=(mph,f)=>enhanced?mph*length*exposure*f*f:mph*length*.005*f
  const position=f=>{
    const p=move(b.p,aim+bend*f,length*f)
    return [p[0]+drift(h.wind[0],f),p[1]+drift(h.wind[1],f)]
  }
  // Flatten the descent more for steeply landing clubs. Level carry stays
  // at f=1. A rise intercepts the arc sooner and a drop extends it. Sample
  // the ground under the moving ball only, even on a layup or a dogleg.
  const descent=enhanced?loft/30:0
  const clearance=f=>{
    const z=4*high*f*(1-f)/(1+descent*Math.min(1,f)**2)
    return z-(elevation(h,position(f))-origin)
  }
  // Bracket first contact on the one-yard survey, including rising ground
  // before the nominal target. Grid samples are bounded beyond its edges.
  const steps=Math.max(16,Math.ceil(length))
  let i=1
  // The signed survey spans less than 64 yards vertically. Beyond this
  // time even the bottom of the survey is above the falling ball.
  const limit=Math.ceil(steps*(1+Math.sqrt(16*(1+descent)/high)))
  while(i<limit&&clearance(i/steps)>0)i++
  let low=(i-1)/steps,highTime=i/steps
  for(let j=0;j<18;j++){
    const mid=(low+highTime)/2
    if(clearance(mid)>0)low=mid
    else highTime=mid
  }
  return {position,clearance,landing:highTime}
}
export function project(h,b,k,angle,length=clubs[k][1]*(putter(k)&&h.round?1:potential(b)/100)) {
  if(putter(k)){
    if(!h.round||b.ground==='green')return move(b.p,angle,length/3)
    let p=b.p
    for(let i=0;i<80;i++){
      const ground=i?surface(h,p):b.ground
      if(['water','out'].includes(ground)||ground==='sand'&&b.ground!=='sand')break
      p=move(p,angle,length/240*puttResistance(b,ground))
    }
    return p
  }
  if(terrainFlight(h)){
    const path=trajectory(h,b,k,angle,length)
    return path.position(path.landing)
  }
  const rise=elevation(h,move(b.p,angle,length))-elevation(h,b.p)
  return move(b.p,angle,Math.max(length*.7,length-rise)).map((v,i)=>v+h.wind[i]*length*.005)
}
// Both the ball and the green overlay use the frozen card's effective grade.
export function rollGrade(h,p,green=true){
  return graduated(h)?grade(h,p).map(g=>Math.max(-6,Math.min(6,g))*(green?1:.36)):green?h.slope:[0,0]
}
export function swingMotion(h,k,powerTap,duff=false){
  return graduated(h)?{contactMs:putter(k)?360:duff?610:675,stroke:Math.round(strength(h,k,powerTap/meterTime(h,k))*12)}:{}
}
// The visible path is determined before drawing the next lie. A foreground
// animation can use it without access to the server's private draw.
export function flight(h,b,{club:k,aim,powerTap,accuracyTap,spin}) {
  checkSpin(h,k,spin)
  check(legal(b,h).includes(k)&&Number.isFinite(aim)&&Math.abs(aim)<=360)
  const {bend,length,duff}=contact(b,k,meterTime(h,k),powerTap,accuracyTap,h)
  // Keep a duff a duff. Sidespin curves through the existing wind and
  // terrain samples, so obstacles see exactly the path shown in playback.
  const [side,top]=duff||!spin?[0,0]:spin
  const curve=bend+side*2.5
  const dir=aim+curve, putt=putter(k), trace=[], start=b.p
  const motion=swingMotion(h,k,powerTap,duff),contactMs=motion.contactMs??0
  let p=start,land=start,holed=false,hitTree=false,t=contactMs,ground=b.ground
  const mark=(z=0)=>trace.push([t,...round(p),Math.round(z*100)/100])
  if(contactMs)trace.push([0,...start,0])
  mark()
  if(!putt) {
    const path=terrainFlight(h)?trajectory(h,b,k,aim,length,curve,duff):null
    const end=path?null:project(h,b,k,dir,length)
    const high=length*(graduated(h)?(duff?.055:.074+clubs[k][4]*.00435):[.115,.14,.19,.22,.29][k])
    // Add height between the already solved release and first ground contact.
    // Fade out with distance and club loft. Trees still see the airborne arc.
    const lift=flightVersion(h)===touchFlight&&!duff
      ?Math.max(0,(clubs[k][4]-30)/34)*Math.max(0,1-(length/110)**2):0
    const flight=Math.round((550+length*5.5*(path?.landing??1))*(1+.17*lift))
    for(let i=1;i<=48;i++){
      const f=i/48,at=f*(path?.landing??1)
      const z=path?(i===48?0:Math.max(.01,path.clearance(at)+4*f*(1-f)*high*.48*lift)):4*high*f*(1-f)
      p=path?path.position(at):point(start,end,f)
      t=contactMs+Math.round(f*flight)
      if(h.trees.some(tree=>dist(tree,p)<tree[2]&&z<tree[3])){
        hitTree=true; mark(z);t+=250;mark();break
      }
      mark(z)
    }
    land=p;ground=surface(h,p)
  }
  // Step the roll, measuring closest approach on each segment so a putt cannot tunnel through the cup.
  const modern=canSpin(h,k)
  const roll=putt?length/3:clubs[k][3]*(length/clubs[k][1])*(hitTree?.05:1+top*.8)
  // A constant-deceleration roll takes time proportional to sqrt(distance).
  const rollMs=!putt?720:touchPutt(h,k)
    ?Math.min(5400,480+360*Math.sqrt(length)):1050+Math.min(1200,length*16)
  const n=Math.max(16,Math.ceil(roll*4))
  const unit=move([0,0],dir+(hitTree?0:side*12),1)
  const offGreen=putt&&!!h.round&&b.ground!=='green'
  // Sand absorbs the bounce and most remaining momentum, even when
  // crossing the lip mid-roll. Old rounds stop at first sand contact.
  let sandDrag=1
  for(let i=1;i<=n&&ground!=='water'&&ground!=='out'&&(ground!=='sand'||modern||offGreen&&b.ground==='sand');i++) {
    if(modern&&ground==='sand')sandDrag=.045
    const f=i/n,green=ground==='green'
    const scale=offGreen?puttResistance(b,ground):ground==='rough'?.25:1
    const step=roll*(2-2*f+1/n)*scale*sandDrag/n
    let slope=rollGrade(h,p,green)
    if(green&&putt&&gentlePutts(flightVersion(h))){
      // Retain the existing break across the line. Limit downhill acceleration
      // and uphill drag together, with the gentlest response on soft taps.
      const along=unit[0]*slope[0]+unit[1]*slope[1]
      const drag=touchPutt(h,k) ? .74-.14*Math.min(1,length/90) : 0
      slope=slope.map((g,j)=>g-.30*(g-unit[j]*along)-drag*unit[j]*along)
    }
    const q=p.map((a,j)=>a+step*(unit[j]-slope[j]*.10*f*3))
    const z=putt||sandDrag<1||f>.35?0:Math.sin(f/.35*Math.PI)*Math.min(1.2,roll*.12)
    const segment=dist(p,q)
    const closest=point(p,q,Math.max(0,Math.min(1,((h.pin[0]-p[0])*(q[0]-p[0])+(h.pin[1]-p[1])*(q[1]-p[1]))/(segment**2||1))))
    t+=Math.max(1,Math.round(rollMs/n))
    if(z<.04&&dist(closest,h.pin)<.115&&roll*(1-f)**2<2.1){
      holed=true;p=h.pin;mark();break
    }
    p=q;ground=surface(h,p)
    if(i===n||i%Math.ceil(n/32)===0||['water','out','sand'].includes(ground))mark(z)
  }
  const penalty=Number(['water','out'].includes(ground))
  let end=p
  if(ground==='water') {
    const eligible=h.relief.filter(r=>dist(r,h.pin)>=dist(p,h.pin))
    end=eligible.sort((a,c)=>dist(a,p)-dist(c,p))[0]??start
  }
  if(ground==='out')end=start
  if(penalty){t+=400;mark();t+=400;p=end;mark()}
  return {before:b,end,club:k,aim,powerTap,...(spin?{spin}:{}),...motion,...(accuracyTap===undefined?{}:{accuracyTap}),duff,hitTree,holed,penalty,
    hazard:penalty?ground:null,land:round(land),trace,ms:t+350}
}
export function strike(h,b,input,random){
  const {end,...event}=flight(h,b,input)
  const after=event.holed?null:dist(b.p,end)<.001?b:rest(h,round(end),random)
  return {...event,after}
}
