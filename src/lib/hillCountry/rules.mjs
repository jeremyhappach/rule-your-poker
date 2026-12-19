// Distances and positions are local yards, time is milliseconds, grade is percent.
export const version = 'ptown-golf/1'
export const clubs = [
  ['Driver',260,9,10],['3 wood',225,8,8],['5 iron',185,7,6],['7 iron',150,6,4],['Wedge',110,5,2],
  ['Putter',30,3,7],['Putter',100,3,5],['Putter',200,3,3.5]
]
export const lies = {
  tee:['Tee',100,100,9], fairway:['Fairway',95,100,8],
  light:['Light rough',86,94,7], medium:['Medium rough',76,85,5], heavy:['Heavy rough',60,75,3.5],
  good:['Good sand',80,90,5], settled:['Settled sand',61,79,4], buried:['Buried sand',40,60,2.5],
  green:['Green',100,100,7]
}
export function check(v, reason='Invalid request') { if(!v) throw Error(reason) }
export const dist = ([x,y],[a,b]) => Math.hypot(x-a,y-b)
export const bearing = ([x,y],[a,b]) => Math.atan2(a-x,b-y)*180/Math.PI
const point = (p,q,f) => [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]
const move = (p,degrees,d) => [p[0]+d*Math.sin(degrees*Math.PI/180),p[1]+d*Math.cos(degrees*Math.PI/180)]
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
  return inside(h.fairway,p)?'fairway':'rough'
}
export function rest(h,p,random,tee=false) {
  const ground=tee?'tee':surface(h,p)
  const choices={rough:['light','medium','heavy'],sand:['good','settled','buried']}[ground]
  const id=choices?choices[random(choices.length)]:ground
  const [,min,max]=lies[id]
  return {p:round(p),ground,id,mul:min===max?min:min+random(max-min+1)}
}
export const legal = b => ({tee:[0,1,2,3,4],fairway:[1,2,3,4],rough:[2,3,4],sand:[4],green:[5,6,7]})[b.ground]
export const band = (b,k) => k>=5?clubs[k][3]:k===4&&['tee','fairway'].includes(b.ground)?10:lies[b.id][3]
export function recommend(h,b) {
  const bag=legal(b), d=dist(b.p,h.pin)
  if(b.ground==='tee')return 0
  if(b.ground==='green')return bag.find(k=>clubs[k][1]+.001>=d*(powerOnly(h,k)?3:3.1))??7
  return [...bag].reverse().find(k=>clubs[k][1]*b.mul/100>=d*.99)??bag[0]
}
function elevation(h,p) {
  const rows=h.elevation
  const i=rows.findIndex(([y])=>y>p[1])
  if(i<=0)return rows[i<0?rows.length-1:0][1]
  const [y,z]=rows[i-1], [end,top]=rows[i]
  return z+(top-z)*(p[1]-y)/(end-y)
}
// Pre-revision-2 rests have no putting setting. They retain their original return pass.
export const powerOnly=(h,k)=>k>=5&&h.putting==='power'
export const swingDuration=(h,k)=>h.meterMs*(powerOnly(h,k)?1:2)
export function contact(b,k,T,powerTap,accuracyTap,h) {
  check(Number.isFinite(powerTap)&&powerTap>0&&powerTap<=T)
  const power=powerTap/T*b.mul/100
  if(h&&powerOnly(h,k)){
    check(accuracyTap===undefined,'Putt already ends at power')
    return {bend:0,power,length:clubs[k][1]*power,duff:false}
  }
  check(Number.isFinite(accuracyTap)&&accuracyTap>=T&&accuracyTap<=2*T&&accuracyTap>powerTap)
  const error=(1.88*T-accuracyTap)*100/T, width=band(b,k)
  const duff=Math.abs(error)>width+1e-8
  const bend=duff||Math.abs(error)<1e-8?0:clubs[k][2]*error/width
  return {error,bend,power,length:clubs[k][1]*power*(duff?.15:1),duff}
}
export function project(h,b,k,angle,length=clubs[k][1]*b.mul/100) {
  if(k>=5)return move(b.p,angle,length/3)
  const rise=elevation(h,move(b.p,angle,length))-elevation(h,b.p)
  return move(b.p,angle,Math.max(length*.7,length-rise)).map((v,i)=>v+h.wind[i]*length*.005)
}
export function strike(h,b,{club:k,aim,powerTap,accuracyTap},random) {
  check(legal(b).includes(k)&&Number.isFinite(aim)&&Math.abs(aim)<=360)
  const {bend,length,duff}=contact(b,k,h.meterMs,powerTap,accuracyTap,h)
  const dir=aim+bend, putt=k>=5, trace=[], start=b.p
  let p=start,land=start,holed=false,hitTree=false,t=0,ground=b.ground
  const mark=(z=0)=>trace.push([t,...round(p),Math.round(z*100)/100])
  mark()
  if(!putt) {
    const end=project(h,b,k,dir,length)
    const high=length*[.115,.14,.19,.22,.29][k], flight=Math.round(550+length*5.5)
    for(let i=1;i<=48;i++){
      const f=i/48,z=4*high*f*(1-f)
      p=point(start,end,f)
      t=Math.round(f*flight)
      if(h.trees.some(tree=>dist(tree,p)<tree[2]&&z<tree[3])){
        hitTree=true; mark(z);t+=250;mark();break
      }
      mark(z)
    }
    land=p;ground=surface(h,p)
  }
  // Step the roll, measuring closest approach on each segment so a putt cannot tunnel through the cup.
  const roll=putt?length/3:clubs[k][3]*(length/clubs[k][1])*(hitTree?.05:1)
  const n=Math.max(16,Math.ceil(roll*4))
  const unit=move([0,0],dir,1)
  for(let i=1;i<=n&&ground!=='water'&&ground!=='out'&&ground!=='sand';i++) {
    const f=i/n,green=ground==='green',scale=ground==='rough'?.25:1
    const step=roll*(2-2*f+1/n)*scale/n
    const slope=green?h.slope:[0,0]
    const q=p.map((a,j)=>a+step*(unit[j]-slope[j]*.10*f*3))
    const z=putt||f>.35?0:Math.sin(f/.35*Math.PI)*Math.min(1.2,roll*.12)
    const segment=dist(p,q)
    const closest=point(p,q,Math.max(0,Math.min(1,((h.pin[0]-p[0])*(q[0]-p[0])+(h.pin[1]-p[1])*(q[1]-p[1]))/(segment**2||1))))
    t+=Math.max(1,Math.round((putt?1050+Math.min(1200,length*16):720)/n))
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
  const after=holed?null:dist(start,end)<.001?b:rest(h,round(end),random)
  return {before:b,after,club:k,aim,powerTap,...(accuracyTap===undefined?{}:{accuracyTap}),duff,hitTree,holed,penalty,
    hazard:penalty?ground:null,land:round(land),trace,ms:t+350}
}
