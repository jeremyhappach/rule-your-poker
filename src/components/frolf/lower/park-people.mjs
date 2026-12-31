// Local axes are across, forward, up in yards. Emit the game's interleaved
// position / colour buffer directly and reuse it between animation frames.
import {rgb,tau,add,sub,mul,lerp as mix,norm as unit,cross,dot,up} from '../mesh.mjs'
import {reaction} from './park-groups.mjs'
const {PI:pi,sin:S,cos:C,abs,hypot:H}=Math
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
const tint=(hex,k)=>mul(rgb(hex),k)
export function joint(a,b,pole,l=.32,r=l){
  const v=sub(b,a),dist=H(...v)||.001,u=unit(v),k=clamp((l*l+dist*dist-r*r)/(2*dist),-l,l)
  return add(add(a,mul(u,k)),mul(unit(sub(pole,mul(u,dot(u,pole)))),Math.sqrt(Math.max(0,l*l-k*k))))
}
const table={}
export class Draw {
  constructor(){this.buf=new Float32Array(32768);this.start()}
  start(){this.n=0;this.frame([0,0,0],0);this.far=false}
  append(vertices){
    while(this.n+vertices.length>this.buf.length){
      const b=new Float32Array(this.buf.length*2)
      b.set(this.buf);this.buf=b
    }
    this.buf.set(vertices,this.n);this.n+=vertices.length
  }
  get data(){return this.buf.subarray(0,this.n)}
  frame(p,yaw,k=1){this.base=p;this.c=C(yaw)*k;this.s=S(yaw)*k;this.k=k}
  vert(a,c,l){
    if(this.n+6>=this.buf.length){const b=new Float32Array(this.buf.length*2);b.set(this.buf);this.buf=b}
    let n=this.n;const b=this.buf
    b[n++]=this.base[0]+a[0]*this.c-a[1]*this.s;b[n++]=this.base[1]+a[0]*this.s+a[1]*this.c;b[n++]=this.base[2]+a[2]*this.k
    b[n++]=c[0]*l;b[n++]=c[1]*l;b[n++]=c[2]*l;this.n=n
  }
  quad(a,b,c,d,col,lit=true){
    let l=1
    if(lit){
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=d[0]-a[0],v=d[1]-a[1],w=d[2]-a[2]
      const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u
      l=.81+.31*((-this.c-.45*this.s)*i+(this.s-.45*this.c)*j+1.4*this.k*k)/(Math.sqrt((i*i+j*j+k*k)*3.16)*this.k||1)
    }
    const s=rgb(col);this.vert(a,s,l);this.vert(b,s,l);this.vert(c,s,l);this.vert(a,s,l);this.vert(c,s,l);this.vert(d,s,l)
  }
  profiles(rows,col,n=9,yaw=0){
    if(this.far)n=Math.min(n,6)
    const circle=table[n]??=Array.from({length:n},(_,i)=>[C(tau*i/n),S(tau*i/n)])
    let prev=[],ca=C(yaw),sa=S(yaw)
    for(const [x,y,z,w,d,color] of rows){
      const next=[]
      for(const [u,v] of circle)next.push([x+w*u*ca-d*v*sa,y+d*v*ca+w*u*sa,z])
      if(prev.length)for(let i=0,j=n-1;i<n;j=i++)this.quad(prev[j],prev[i],next[i],next[j],color||col)
      prev=next
    }
  }
  oval([x,y,z],w,d,h,col,n=8,yaw=0){
    const rows=this.far?[[0,-1],[1,0],[0,1]]:[[0,-1],[.78,-.68],[1,.06],[.77,.66],[0,1]]
    this.profiles(rows.map(([r,q])=>[x,y,z+h*q,w*r,d*r]),col,n,yaw)
  }
  tube(a,b,r,s,col,n=7,flat=1){
    if(this.far)n=Math.min(n,5)
    const v=unit(sub(b,a)),u=unit(cross(v,abs(v[2])>.9?[1,0,0]:up)),w=mul(cross(v,u),flat)
    const circle=table[n]??=Array.from({length:n},(_,i)=>[C(tau*i/n),S(tau*i/n)])
    let p,q
    for(let i=0;i<=n;i++){
      const [c,f]=circle[i%n],t=add(mul(u,c),mul(w,f)),l=add(a,mul(t,r)),h=add(b,mul(t,s))
      if(i){this.quad(p,l,h,q,col);if(r)this.quad(a,l,p,a,col);if(s)this.quad(b,q,h,b,col)}
      p=l;q=h
    }
  }
  shape(p,w,d,h,col,yaw=0){
    const at=(x,y,z)=>add(p,[x*w*C(yaw)-y*d*S(yaw),y*d*C(yaw)+x*w*S(yaw),h*z])
    const a=at(-1,-1,-1),b=at(1,-1,-1),c=at(1,1,-1),d1=at(-1,1,-1),e=at(-1,-1,1),f=at(1,-1,1),g=at(1,1,1),j=at(-1,1,1)
    this.quad(e,f,g,j,col);this.quad(a,b,f,e,col);this.quad(b,c,g,f,col);this.quad(c,d1,j,g,col);this.quad(d1,a,e,j,col);this.quad(d1,c,b,a,col)
  }
}
export function blob(m,p,w,d,col,angle=0){
  let prev
  for(let i=0;i<=14;i++){
    const u=C(i*tau/14)*w,v=S(i*tau/14)*d
    const next=add(p,[u*C(angle)-v*S(angle),v*C(angle)+u*S(angle),0])
    if(i)m.quad(p,prev,next,p,col,false)
    prev=next
  }
}

// The same local pose is used on flat ground and slopes. Ground-level
// geometry is draped once during setup, independently of the moving body.
const linen='#eee3cb',sole='#ede5cf',ink='#263039',leather='#633622'
const looks=[
  ['#ce8c64','#422920','#ba5233','#485d70','waves','bands'],
  ['#edb78b','#995d35','#dec99d','#39495b','cap','print'],
  ['#985b40','#2a211f','#477b7c','#c3996c','crop','stripe'],
  ['#dc9971','#5f3624','#43506d','#72899e','long','print'],
  ['#e3aa7f','#cc954e','#e6b252','#565243','ponytail','bands'],
  ['#b77957','#221d1b','#853c49','#9e865e','beanie','print'],
  ['#edb690','#503125','#d8d4ba','#487373','waves','stripe'],
  ['#b0704c','#292121','#456248','#647d94','cap','bands'],
]
const off=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
export function head(m,base,yaw,nod,look,i){
  const [skin,hair]=look,style=look[4],c=C(yaw),s=S(yaw)
  const at=(a,b,h)=>off(base,a*c-(b-h*nod)*s,a*s+(b-h*nod)*c,h+b*nod)
  const ring=(h,w,d,b=0)=>[...at(0,b,h),w,d]
  m.profiles([ring(-.132,.021,.035,.064),ring(-.118,.065,.072,.033),ring(-.049,.094,.101,.016),ring(.025,.098,.117),ring(.092,.088,.09),ring(.125,.014,.02)],skin,10,yaw)
  if(style==='headband')m.oval(at(0,-.014,.071),.127,.139,.095,hair,12,yaw)
  else m.oval(at(0,-.018,.072),.109,.123,.09,hair,10,yaw)
  if(m.far)return
  for(const f of [-1,1]){
    m.oval(at(.097*f,-.009,-.02),.019,.024,.036,skin,6,yaw)
    m.oval(at(.04*f,.106,-.011),.016,.009,.0065,hair,6,yaw)
    m.tube(at(.024*f,.112,.01),at(.066*f,.09,.016),.006,.004,hair,4)
    m.oval(at(f*.088,-.044,.033),.025,.072,.056,hair,6,yaw)
  }
  m.tube(at(0,.106,.015),at(0,.127,-.05),.009,.018,skin,5)
  m.tube(at(-.024,.102,-.081),at(.024,.102,-.081),.004,.004,tint(skin,.58),5)
  if(i===0||i===7){
    m.oval(at(0,.042,-.116),.068,.078,.047,hair,9,yaw)
    for(const f of [-1,1])m.tube(at(f*.086,.023,-.046),at(f*.044,.077,-.114),.016,.032,hair,6)
  }
  if(style==='headband')m.oval(at(0,-.058,.017),.121,.101,.121,hair,11,yaw)
  if(['waves','long','ponytail'].includes(style)){
    const len=style==='long'?.30:style==='waves'?.16:.086
    for(let j=-3;j<=3;j++){
      const x=.034*j,v=-.115+j*j*.011
      m.oval(at(x,v,.056-len*.49),.043,.060,len*.78+.024,hair,7,yaw)
    }
    if(style==='ponytail'){
      m.tube(at(0,-.11,.066),at(.02,-.174,-.23),.046,.07,hair,7)
      m.oval(at(0,-.134,.054),.048,.045,.044,'#973b30')
    }
  }
  if(style==='cap'||style==='beanie'){
    const col=i===1?'#214c46':i===7?'#8c3f29':'#bf7942'
    m.profiles([ring(.021,.123,.156,-.009),ring(.057,.129,.161,-.009),ring(.063,.128,.161,-.009),ring(.126,.112,.144,-.012),ring(.172,.073,.091,-.012),ring(.19,0,0)],col,10,yaw)
    if(style==='cap'){
      const dir=i===7?-1:1
      m.oval(at(0,.145*dir,.034),.107,.104,.012,col,10,yaw)
      m.oval(at(0,.142*dir,.086),.028,.009,.029,linen,6,yaw)
    }
  }
  if(i===2||i===4){
    for(const f of [-1,1])m.oval(at(f*.048,.11,-.009),.044,.015,.03,'#251f24',8,yaw)
    m.tube(at(-.1,.095,.003),at(.1,.095,.003),.006,.006,ink)
  }
}
export function shoe(m,p,yaw,shade,i){
  const at=(x,y,z)=>off(p,x*C(yaw)-y*S(yaw),x*S(yaw)+y*C(yaw),z)
  const row=(y,z,w,d,col)=>[...at(0,y,z),w,d,col]
  m.profiles([row(.045,-.099,0,0),row(.045,-.098,.081,.155),row(.045,-.069,.083,.158,sole),row(.05,-.027,.079,.149,shade),row(.006,.022,.073,.094,shade),row(0,.038,.05,.058,shade)],sole,9,yaw)
  if(!m.far){
    for(const dy of [.051,.075,.099])m.tube(at(-.034,dy,.030-.32*dy),at(.034,dy,.030-.32*dy),.005,.005,sole,4)
    m.oval(at(0,.161,-.043),.059,.044,.023,i%3?sole:shade,7,yaw)
  }
}
function props(m,a){
  const {chair,i}=a
  if(chair){
    const fabric=i===2?'#22565b':'#9b4e42',al='#bdb8ac'
    for(const f of [-1,1]){
      const x=f*.252
      m.tube([x,-.24,0],[x,.25,.424],.016,.016,al)
      m.tube([x,.28,0],[x,-.235,.42],.016,.016,al)
      m.tube([x,-.183,.39],[x,-.32,.895],.016,.016,al)
      m.tube([x,-.22,.54],[x,.24,.54],.019,.019,al)
      m.tube([x,.18,.38],[x,.18,.54],.012,.012,al)
    }
    m.shape([0,.025,.408],.25,.22,.017,fabric)
    for(let i=0;i<7;i++)m.shape([0,-.303+.01*i,.87-i*.045],.25,.014,.025,i===1?linen:fabric)
  }else{
    const rug=[['#a24f40','#e2b764','#ede1b8'],['#2d6468','#ba814a','#dedcc4'],['#684556','#a85137','#f8cf84']][i%3]
    m.shape([0,.115,.009],.601,.628,.005,rug[0])
    for(const f of [-1,1]){
      for(const [j,w] of [.013,.032,.009,.017].entries())m.shape([f*(.564-.051*j),.115,.016],w,.628,.002,rug[1+j%2])
      for(let j=0;j<19;j++)m.shape([-.57+.063*j,.115+f*.642,.012],.009,.018,.002,rug[2])
    }
  }
  const p=a.drum,z=p[2],y=p[1],r=p[0]
  const foot=chair?.045:.025
  const row=(u,w,c)=>[0,y,foot+(z-foot)*u,r*w,r*w,c]
  const wood=['#93512c','#ac6b34','#854426','#713721'][i%4]
  m.profiles([row(0,.74),row(.06,.752,leather),row(.1,.68),row(.39,.47),row(.43,.51,ink),row(.73,.922),row(.92,1),row(.99,1.025,linen),row(1,.96,leather),row(1,.0,'#efd2a0')],wood,16)
  if(!m.far)for(let j=0;j<16;j++){
    const a=j*pi/8
    for(const u of [-1,1])m.tube([r*.53*C(a),y+r*.53*S(a),foot+(z-foot)*.43],[r*C(a+u*.195),y+r*S(a+u*.195),z-.026],.005,.005,j%2?linen:ink,4)
  }
  if([0,3,5].includes(i)){
    m.tube([.49,-.11,.022],[.49,-.11,.18],.042,.046,i===3?'#314c60':'#8b382c')
    m.tube([.49,-.11,.175],[.49,-.11,.186],.043,.042,sole)
  }
}
function human(m,a,t,game,react){
  const {i,chair}=a
  const [skin,,tee,pants,style,art]=looks[i%looks.length]
  const stand=!!game,action=game?.pose[a.j]??{f:0,side:0}
  const v=action.f,phase=t*tau*1.5,beat=(i%3===0?phase:phase/2)+i*.41
  const sway=S(t*(1.47+.053*i)+i*1.86),nod=C(beat+.52)
  const lean=stand?-.081*v*action.side+.032*sway:.025*S(beat*.5)
  const z=stand?.927+.012*sway-.164*react+.032*v:chair?.498:.147
  const hip=[lean,-.012*v,z],move=stand?.037+.018*sway-.073*v-.082*react:.116+.033*nod-.138*react
  const chest=off(hip,lean*.65+react*(i%2?.083:-.067),move,.526-.078*react+(stand?.004*sway:-.019*nod))
  const yaw=stand?game.look(a)*.66+react*.63:.115*sway+react*(i%2?-.73:.84)
  const p=(h,w,d,c)=>[...mix(hip,chest,h),w,d,c]
  const wide=i%3===0?1.09:style==='ponytail'?.92:1
  m.oval(hip,.184,.145,.142,pants,9)
  for(const f of [-1,1]){
    const h=off(hip,.098*f,0,0)
    let knee,ankle
    const kick=f===action.side?v:0
    if(stand){
      const flat=[f*(.193+.04*S(i*2)),.045*f*S(i+1),.102]
      ankle=kick?mix(flat,action.ankle,kick):flat
      knee=joint(h,ankle,[f*.17,1,.03],.452,.442)
      if(kick)knee=mix(knee,action.knee,kick*kick)
    }else if(chair){knee=[f*.287,.345,.505];ankle=[f*.31,.46,.103]}
    else {knee=[f*.404,.218,.224+.04*S(i)];ankle=[f*.072,.42,.106]}
    const denim=i===3||i===7||(!stand&&i%2===0)
    m.tube(h,mix(h,knee,.83),.132,.111,pants,9)
    m.tube(mix(h,knee,.75),mix(h,knee,.928),.115,.119,tint(pants,.91),9)
    const col=denim?pants:skin
    m.oval(knee,denim?.101:.084,.083,.091,col,8)
    m.tube(mix(h,knee,.82),knee,.094,.08,col)
    const calf=mix(knee,ankle,.34)
    m.tube(knee,calf,denim?.10:.078,denim?.108:.082,col,8)
    m.tube(calf,ankle,denim?.108:.082,denim?.084:.047,col,8)
    if(!denim){
      const height=i%3?.31:.54
      m.tube(ankle,mix(ankle,knee,height),.055,.073,linen,8)
      m.tube(mix(ankle,knee,height-.096),mix(ankle,knee,height-.042),.073,.074,tee,8)
    }
    shoe(m,ankle,stand?f*(-.132+.49*kick):chair?-f*.23:f*1.4,i%3===1?'#af9881':ink,i)
  }
  const neck=off(chest,0,.014,.151)
  m.tube(off(chest,0,0,-.035),neck,.087,.078,skin)
  m.profiles([p(-.128,0,0),p(-.117,.221*wide,.164),p(-.067,.22*wide,.166),p(.067,.209*wide,.152),p(.32,.19*wide,.144),p(.78,.233*wide,.158),p(.95,.239*wide,.131),p(1.046,.172,.106),p(1.1,.093,.09),p(1.09,.078,.072,ink)],tee,12)
  if(!m.far){
    if(art==='stripe'||art==='bands'){
      for(const f of art==='stripe'?[.31,.46,.61,.76]:[.51,.60]){
        m.profiles([p(f,.235*wide,.162),p(f+.045,.236*wide,.162)],f===.6?ink:linen,12)
      }
    }else{
      const mid=mix(hip,chest,.675)
      m.oval(off(mid,0,.156,0),.097,.009,.087,i===5?'#e1b350':'#315c5e',12)
      m.oval(off(mid,.016,.165,.023),.037,.004,.036,'#e8ad50',9)
      for(let j=0;j<3;j++)m.shape(off(mid,0,.168,-.025-.014*j),.076-.008*j,.003,.003,linen)
    }
    if(stand&&(i===1||i===3)){
      const flannel=i===1?'#8a3e32':'#385753'
      m.profiles([p(-.41,.246,.187),p(-.23,.241,.18),p(.008,.232,.167),p(.085,.216,.163)],flannel,12)
      for(const f of [-1,1])m.tube(off(hip,0,.173,0),off(hip,f*.087,.22,-.25),.046,.042,flannel)
      for(const h of [-.32,-.22,-.12])m.profiles([p(h,.248,.19),p(h+.021,.248,.19)],ink,12)
    }
  }
  for(const f of [-1,1]){
    const shoulder=off(chest,f*.207*wide,.001,-.049)
    let wrist,elbow
    if(stand){
      const rise=v*(f===action.side?.171:.25)
      elbow=off(shoulder,f*(.08+.15*v+.1*react),-.026-.081*f*v,-.302+.059*v)
      wrist=off(elbow,f*(.02+.15*v+.02*sway),.124+.052*sway+react*.18,-.285+rise+.455*react+.042*C(t*3+i+f))
    }else{
      const [r,y,h]=a.drum
      const hits=i%3===0?[0,2,4,6]:i%3===1?[1,3,6,7]:[0,2,4,5,6]
      const b=(t*3)%8
      let dist=2
      for(const [j,k] of hits.entries())if((j%2?1:-1)===f)dist=Math.min(dist,abs(b-k),8-abs(b-k))
      const lift=(.136+.03*C(beat+f))*Math.min(1,dist*1.8)
      wrist=[f*(r*.48+lift*.195),y-.066-lift*.27,h+.028+lift+.162*react]
      elbow=joint(shoulder,wrist,[f*.77,-.56,-1],.30,.293)
    }
    const hem=mix(shoulder,elbow,.64)
    m.oval(shoulder,.1,.114,.102,tee)
    m.tube(shoulder,hem,.112,.103,tee,9)
    m.tube(mix(shoulder,elbow,.613),mix(shoulder,elbow,.7),.106,.107,tint(tee,.91),8)
    m.tube(mix(shoulder,elbow,.6),elbow,.073,.057,skin)
    m.oval(elbow,.058,.058,.058,skin,6)
    const fore=mix(elbow,wrist,.27)
    m.tube(elbow,fore,.057,.062,skin)
    m.tube(fore,wrist,.062,.036,skin)
    if(!m.far&&(i+f)%3===0)m.tube(mix(elbow,wrist,.8),mix(elbow,wrist,.89),.049,.048,ink)
    const hand=stand?add(wrist,mul(unit(sub(wrist,elbow)),.049)):off(wrist,-f*.014,.059,-.003)
    m.oval(hand,.042,stand?.041:.086,stand?.073:.027,skin,8)
    if(!m.far)m.oval(off(hand,-f*.034,.017,0),.019,.034,.02,skin,6)
  }
  head(m,off(neck,.012*sway,.043+(stand?0:.014*nod),.043-.033*react),yaw,stand?-.19+.065*sway-.14*react:-.155-.084*nod,looks[i%looks.length],i)
}

// Twenty contacts in a 16-second loop. At 14 the bag drops, then stays
// on the lawn until the toe scoop at 16. The audio follows these contacts.
const schedule=[0,2,2,4,1,1,3,0,3,2,4,4,1,3,0,0,0,2,1,3]
export function passplan(actors,height){
  const n=actors.length
  let seen=-1
  return schedule.map((idx,i)=>{
    if(i===0||idx!==schedule[i-1]&&i!==14)seen++
    const j=i>=14&&i<=16?Math.floor(n*.36):i>16?(seen+1)%n:(seen*2+(n%2?0:Math.floor(seen/(n/2))))%n
    const a=actors[j],side=(i%2?-1:1),knee=[1,4,8,10,13,18].includes(i),scoop=i===16
    const shin=knee?[side*.13,.422,.94]:scoop?[side*.12,.35,.57]:[side*.14,.366,.788]
    const ankle=knee?[side*.15,.342,.508]:scoop?[side*.08,.606,.11]:[side*.065,.624,.454]
    const contact=knee?add(shin,[0,.0,.132]):add(ankle,[-side*.026,.076,.069])
    const [x,y,z]=contact,{base,k,yaw}=a
    const p=add(base,[k*(x*C(yaw)-y*S(yaw)),k*(y*C(yaw)+x*S(yaw)),z*k])
    const ground=height(p[0],p[1])+.056
    return {p,ground,j,side,knee:shin,ankle,scoop,drop:i===14,rest:i===15}
  })
}
export function play(t,passes){
  const beat=(t/.8)%20,i=Math.floor(beat),f=beat-i
  const a=passes[i],b=passes[(i+1)%20],pose={}
  for(const [e,u] of [[a,f],[b,1-f]]){
    if(e.drop||e.rest)continue
    let s=clamp(1-u/(e.scoop?.75:.57))
    if(e.scoop&&e===a)s=clamp(1-u/1.03)
    if(s>0&&(!pose[e.j]||pose[e.j].f<s)){
      pose[e.j]={...e,f:s*s*(3-2*s)}
      if(e.scoop&&e===a){
        pose[e.j].ankle=add(e.ankle,[0,.04,.441*S(pi*f)])
        pose[e.j].knee=add(e.knee,[0,.041,.25*S(pi*f)])
      }
    }
  }
  let p=mix(a.p,b.p,f)
  if(a.drop||a.rest){
    p=[...passes[16].p];p[2]=passes[16].ground+(a.rest?.108*clamp((f-.76)/.24)**2:0)
    if(a.drop)p[2]+=.074*abs(S(f*19))*Math.max(0,1-3*f)
  }else {
    if(b.drop){const end=passes[16].p;p=mix(a.p,[end[0],end[1],passes[16].ground],f)}
    p[2]+=(a.scoop?3.6:b.drop?2.75:3.43)*f*(1-f)
  }
  const look=o=>{
    const [x,y]=sub(p,o.base)
    return clamp(-Math.atan2(x*C(o.yaw)+y*S(o.yaw),y*C(o.yaw)-x*S(o.yaw)),-1.15,1.15)
  }
  return {p,pose,look}
}
function sack(m,p,t,height){
  m.frame([0,0,0],0)
  const r=.056
  const floor=height(p[0],p[1])
  p[2]=Math.max(p[2],floor+.05)
  blob(m,[p[0],p[1],floor+.008],.068,.048,'#4d7836')
  const u=[.75*C(t*13),.75*S(t*13),.66]
  const at=d=>add(p,mul(u,d*r))
  m.tube(at(-1),at(-.51),.016,.05,'#a02925',9)
  m.tube(at(-.52),at(.09),.05,.057,'#ff9720',9)
  m.tube(at(.085),at(.53),.057,.05,'#ffe950',9)
  m.tube(at(.53),at(1),.05,.016,'#ce3c22',9)
}

export function furniture(group,height){
  const m=new Draw()
  for(const a of group.actors){
    const start=m.n
    m.frame(a.base,a.yaw,a.k)
    if(!group.ring)props(m,a)
    m.frame(a.base,0)
    if(group.ring){
      blob(m,[.48,.218,.004],.795,.226,'#6b923f',.423)
      blob(m,[.53,.236,.005],.667,.161,'#567934',.423)
      blob(m,[.96,.43,.006],.14,.128,'#597538')
    }else blob(m,[.26,.13,.006],.69,.41,'#64843b',.35)
    const b=m.buf
    for(let i=start;i<m.n;i+=6){
      if(b[i+2]-a.base[2]<.03)b[i+2]+=height(b[i],b[i+1])-a.base[2]
    }
  }
  return m.data.slice()
}

export function actorsMesh(m,group,t,height,ms,far){
  const {ring,actors,passes,contacts}=group
  m.start()
  m.far=far
  const game=ring?play(t,passes):null
  for(const a of actors){
    m.frame(a.base,a.yaw,a.k)
    human(m,a,t,game,reaction(contacts?.[a.j],ms,a.j))
  }
  if(game&&!far)sack(m,game.p,t,height)
  return m.data
}
