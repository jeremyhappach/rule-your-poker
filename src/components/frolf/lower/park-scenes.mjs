import {add,sub,mul,lerp as mix,norm,rgb,tau} from '../mesh.mjs'
import {blob,Draw,head,joint,shoe} from './park-people.mjs'

// These small ensembles share a rug and use the same bones and draw
// buffer as the two circles. All of their movement is presentation only.
const {PI:pi,sin:S,cos:C}=Math
const clamp=x=>Math.min(1,Math.max(0,x))
const tint=(hex,k)=>mul(rgb(hex),k)
const off=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
const leather='#633622',ivory='#fff0ce'
const addAt=(p,a,s=1)=>q=>off(p,s*(q[0]*C(a)-q[1]*S(a)),s*(q[0]*S(a)+q[1]*C(a)),s*q[2])
const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}

function arc(m,at,r,thick,col,n=20,st=0,end=tau){
  let p
  for(let j=0;j<=n;j++){
    const a=st+(end-st)*j/n,q=at(r*C(a),r*S(a))
    if(j)m.tube(p,q,thick,thick,col,5)
    p=q
  }
}
const plum='#7b2d52',blue='#2c7487',gold='#f6b544',aqua='#36c7b0',coral='#eb6449'

function flower(m,p,r,color=ivory,angle=0){
  const k=(x,y,z)=>off(p,x*C(angle)-y*S(angle),x*S(angle)+y*C(angle),z)
  for(let j=0;j<6;j++)m.oval(k(.64*r*C(tau*j/6),0,.64*r*S(tau*j/6)),r*.42,r*.19,r*.44,color,6,angle)
  m.oval(k(0,r*.15,0),r*.38,r*.24,r*.38,'#ffad2e',7,angle)
}

function peace(m,p,r,col){
  const q=(x,z)=>off(p,x,0,z)
  arc(m,q,r,.006,col,16)
  m.tube(q(0,-r),q(0,r),.005,.005,col,5)
  for(const f of [-1,1])m.tube(q(0,0),q(r*f*.72,-r*.69),.005,.005,col,5)
}
const looks=[
  ['#d49265','#47291d','#dd6447','#456387','headband',gold],
  ['#f4b68c','#894522','#337e7a','#54768a','headband',coral],
  ['#ae6946','#281d20','#f3b849','#6c3d58','headband','#42c6c0'],
  ['#df9d70','#593524','#297e84','#355574','headband','#ffbf47'],
  ['#ae714b','#2c2020','#ca5048','#587284','headband','#73dbce'],
  ['#e1a076','#733520','#fff0cf','#cb3855','headband','#ffb541'],
  ['#ae704b','#281c22','#ffb548','#087e86','headband','#eb5f5d']
]

function crown(m,p,yaw,nod,id,t,spin=0){
  const spec=looks[id],hair=spec[1],band=spec[5]
  const at=(x,y,z)=>off(p,x*C(yaw)-(y-z*nod)*S(yaw),x*S(yaw)+(y-z*nod)*C(yaw),z+y*nod)
  head(m,p,yaw,nod,spec,[0,3,4].includes(id)?0:id===1?1:id===2?3:5)
  if(m.far)return
  const length=[.21,.37,.41,.24,.265,.435,.39][id]
  for(let j=-4;j<=4;j++){
    const u=j*.026,v=-.102+j*j*.004
    const dx=spin*length*.52+.026*S(j*.84+t*3),dy=spin*spin*-.123-.024
    const base=at(u,v,.061),end=at(u+dx,v+dy,-length+.015*C(j+t*4))
    const mid=off(mix(base,end,.54),-.33*dx,-.018,0)
    m.tube(base,mid,.043,.044,tint(hair,1+.09*(j%3)),6)
    m.tube(mid,end,.044,.019,tint(hair,1+.105*(j%3)),6)
    m.oval(mid,.043,.044,.05,tint(hair,1+.09*(j%3)),6)
  }
  const bandRow=(z,w,d,col)=>[...at(0,-.007,z),w,d,col]
  m.profiles([bandRow(.027,.139,.145),bandRow(.035,.141,.146,ivory),bandRow(.068,.136,.145,band),bandRow(.074,.132,.142,ivory)],band,18,yaw)
  if(id===0||id===4||id===1){
    for(const s of [-1,1]){
      m.oval(at(s*.049,.111,-.009),.043,.012,.039,'#302d38',10,yaw)
      m.oval(at(s*.049+.013,.123,.003),.011,.003,.006,'#a7d6d5',6,yaw)
    }
    m.tube(at(-.101,.106,.004),at(.101,.106,.004),.004,.004,'#ad8644',5)
  }
  if([1,2,5,6].includes(id)){
    flower(m,at(.098,.098,.062),.052,id%2?ivory:'#ff785b',yaw-.64)
    for(const f of [-1,1]){
      m.oval(at(.111*f,.026,-.084),.015,.015,.032,gold)
      const lock=at(.108*f,.056,-length*.65)
      m.tube(at(.111*f,.024,.023),lock,.032,.018,hair,6)
    }
  }
}

function body(m,id,hip,chest,w=.22){
  const [skin,,shirt,,,trim]=looks[id],woman=id===5||id===6
  const neck=off(chest,0,.017,.168)
  m.tube(off(chest,0,0,-.02),neck,.081,.07,skin,9)
  const row=(t,a,b,col)=>[...mix(hip,chest,t),a,b,col]
  m.profiles([row(-.13,0,0),row(-.12,w,.156),row(.01,w,.163,trim),row(.15,w*.92,.154),
    row(.34,w*(woman?.82:.9),.139),row(.72,w*1.01,.168),
    row(.9,w*1.06,.143),row(.99,w*.91,.12),row(1.056,w*.6,.09),row(1.064,.08,.077,trim)],shirt,14)
  if(m.far)return off(neck,0,.027,.047)
  for(const f of [-1,1]){
    const a=off(chest,f*.087,.105,.017),mid=off(mix(hip,chest,.76),f*.086,.177,0),b=off(mix(hip,chest,.54),0,.172,0)
    m.tube(a,mid,.006,.006,leather,5);m.tube(mid,b,.006,.006,leather,5)
    for(let i=0;i<5;i++)m.oval(mix(mid,b,i*.18),.011,.012,.011,[gold,ivory,coral,blue,aqua][i],5)
  }
  peace(m,off(mix(hip,chest,.47),0,.177,0),.047,id===5?plum:ivory)
  return off(neck,0,.027,.047)
}

function arm(m,id,chest,side,hand,pole,slim=false){
  const [skin,,shirt,,,trim]=looks[id]
  const shoulder=off(chest,side*(slim?.181:.211),0,-.045)
  const elbow=joint(shoulder,hand,pole,.31,.333)
  const wrist=mix(elbow,hand,.843)
  m.oval(shoulder,.092,.097,.092,shirt)
  m.tube(shoulder,elbow,.073,.051,skin,8)
  const cuff=slim?.41:.64
  m.tube(shoulder,mix(shoulder,elbow,cuff),.093,.098,shirt,9)
  m.tube(mix(shoulder,elbow,cuff-.066),mix(shoulder,elbow,cuff),.101,.1,trim,9)
  m.oval(elbow,.054,.053,.052,skin,7)
  m.tube(elbow,mix(elbow,wrist,.31),.052,.057,skin,8)
  m.tube(mix(elbow,wrist,.31),wrist,.057,.034,skin,8)
  m.tube(wrist,hand,.034,.042,skin,7)
  if(!m.far)for(const [i,c] of [gold,id%2?coral:aqua,ivory].entries()){
    m.tube(mix(elbow,wrist,.76+i*.073),mix(elbow,wrist,.818+i*.073),.046,.046,c,8)
  }
  m.oval(hand,.044,.04,.053,skin,8)
  m.oval(off(hand,-side*.032,.011,.01),.019,.023,.029,skin,6)
  if(slim&&!m.far){
    const v=mul(norm(sub(hand,wrist)),.084)
    for(let j=-1;j<=1;j++){
      const p=off(hand,.016*j,0,0)
      m.tube(p,off(add(p,v),j*.009,0,0),.013,.009,skin,6)
    }
  }
}

function sit(m,id,hip){
  const jeans=looks[id][3]
  m.oval(hip,.19,.143,.137,jeans,10)
  for(const f of [-1,1]){
    const a=off(hip,f*.098,0,0),k=[.399*f,.221,.166+(f===1?.012:0)],ankle=[-f*.072,f===1?.489:.348,.103]
    m.tube(a,k,.13,.1,jeans,10)
    m.oval(k,.104,.105,.104,jeans,8)
    m.tube(k,mix(k,ankle,.48),.097,.102,jeans,9)
    m.tube(mix(k,ankle,.48),ankle,.102,.077,jeans,9)
    m.tube(mix(k,ankle,.85),ankle,.085,.084,tint(jeans,1.26),8)
    shoe(m,ankle,f*1.45,id%2?'#91462e':'#364454',id)
  }
}

function rug(m,x,y,w,d,palette){
  const [base,rim,high]=palette
  m.frame([x,y,0],0)
  // Subdivide the fabric and long stripes before draping over the survey.
  function strip(x,y,w,d,z,c){
    const cols=Math.ceil(w*10),rows=Math.ceil(d*10)
    const pt=(i,j)=>[x+w*(2*i/cols-1),y+d*(2*j/rows-1),z]
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      m.quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),c,false)
    }
  }
  strip(0,0,w,d,.026,base)
  for(const f of [-1,1]){
    for(let j=0;j<4;j++){
      strip(0,f*(d-.047-j*.05),w,.013+(j===1?.015:0),.032,[ivory,rim,high,rim][j])
      strip(f*(w-.046-j*.05),0,.013+(j===1?.015:0),d-.21,.034,[ivory,rim,high,rim][j])
    }
    for(let j=-w+.036;j<w;j+=.052)m.shape([j,f*(d+.033),.027],.009,.043,.003,ivory,.067*S(j*10))
  }
  for(let j=.285;j<2*w-.23;j+=.122){
    const u=j-w
    for(const f of [-1,1])m.shape([u,(d-.285)*f,.032],.039,.039,.002,high,pi/4)
  }
  m.frame([0,0,0],0)
}

function picnic(m){
  rug(m,0,.02,1.8,1.06,['#9e3755','#ec7e42','#fcd163'])
  for(let j=0;j<16;j++){
    const a=tau*j/16,p=(r,b)=>[r*C(b),-.32+r*S(b),.033]
    m.quad(p(.126,a),p(.25,a-.17),p(.39,a),p(.25,a+.17),j%2?ivory:gold,false)
  }
  blob(m,[0,-.32,.036],.122,.122,blue)
  blob(m,[0,-.32,.039],.076,.076,coral)
  for(const s of [-1,1])for(let j=0;j<4;j++){
    m.shape([s*1.493,.38-j*.24,.036],.068,.068,.001,ivory,pi*.25)
  }
}
const period=5.1

function breath(t,dt,f){
  const phase=(t+dt+period*20)%period
  const lift=smooth(.18,1.28,phase)-smooth(3.2,4.76,phase)
  const exhale=smooth(1.25,1.61,phase)-smooth(2.87,3.44,phase)
  const hip=[0,0,.153],chest=[.02*S(2*t+dt),.092+.05*exhale,.661+.012*C(t*2+dt)]
  const skull=off(chest,0,.044,.215)
  const angle=Math.PI*(1-lift),arc=.124*S(angle)
  const bottle=[-f*.124,.465,.325]
  const tip=off(skull,f*.014,.233,-.068+.032*exhale)
  const ring=off(mix(off(bottle,0,0,-.045),tip,lift),f*arc*.29,arc*.46,arc*.16)
  const hand=off(ring,f*(.06*lift+.115*S(angle)),.008,-.158*C(angle))
  return {hip,chest,skull,ring,bottle,hand,phase,lift,exhale,angle}
}

function bubbles(m,t,g){
  for(const {base:ground,yaw,k,i:id} of g.actors){
    const [dt,f]=[[1.72,-1],[0,1],[3.31,-1]][id]
    const base=off(ground,0,0,.028)
    m.frame(base,yaw,k)
    const {hip,chest,skull,ring,bottle,hand,phase,lift,exhale,angle}=breath(t,dt,f)
    sit(m,id,hip)
    body(m,id,hip,chest,.221)
    crown(m,skull,(1-lift)*f*.23,-.29*(1-lift)+.045*exhale,id,t)
    const color=[gold,aqua,'#ee6582'][id]
    const at=z=>off(bottle,0,0,z)
    m.profiles([[-.193,0],[-.192,.069],[-.061,.071],[-.045,.063],[-.014,.059],[0,.063],[.006,.061],[.006,.042],[0,.041]].map(([z,r])=>[...at(z),r,r]),color,14)
    m.tube(at(-.14),at(-.074),.072,.072,ivory,14)
    m.tube(at(-.009),at(.001),.065,.065,coral,14)
    m.tube(at(.002),at(.004),.046,.046,'#4a777d')
    arm(m,id,chest,-f,off(bottle,-f*.06,0,-.114),[-f,-.5,-1])
    arm(m,id,chest,f,hand,[f,-.4,-1])
    const loop=(x,z)=>off(ring,x*C(angle),.003,z+x*S(angle))
    arc(m,loop,.048,.0085,color,15)
    m.tube(mix(ring,hand,.24),hand,.009,.01,color,6)
    m.tube(hand,off(hand,f*.018,0,-.066*C(angle)),.023,.017,color)
    // Place each bubble on the wand at the instant of release.
    const world=addAt(base,yaw,k)
    for(let j=0;j<7;j++){
      const born=1.45+.221*j+(j%2)*.032,age=(phase-born+period)%period
      const seed=id*15+j,ttl=2.71+1.25*(.5+.5*S(seed*94.641))
      if(age>=ttl)continue
      const emit=breath(t-age,dt,f).ring
      const drift=.83*(1-Math.exp(-age*2))
      const pos=world(off(emit,age*.092*S(seed*3.7)+.106*S(age*2.2+seed)*age,
        drift*(.65+.45*C(seed+1))+.077*age,
        age*(.34+.099*C(seed*2.14))+.085*S(3*age+seed)*age*.62))
      const driftWind=.186*age+.045*age*S(seed+age)
      pos[0]+=driftWind*C(g.yaw)
      pos[1]+=driftWind*S(g.yaw)
      const size=(.037+.04*(1+C(7.73*seed)))*smooth(0,.24,age)
      g.bubbles.push([...pos,size,clamp((ttl-age)*5),seed*.7+t])
    }
  }
}

function musicSpot(m){
  rug(m,0,.38,1.477,.875,['#28636b','#d46a43','#fce095'])
  for(const s of [-1,1])m.oval([.689*s,.45,.081],.431,.335,.077,s===1?'#9e384f':'#e88943',14)
}

function guitar(m,id,beat,chest){
  const sun=id===3,angle=.275+.031*C(beat*.5+id)
  const p=off(chest,.113,.258,-.215)
  const loc=(u,v,z=0)=>off(p,-u*C(angle)+v*S(angle),z,u*S(angle)+v*C(angle))
  const tone=sun?'#f4b45d':'#d67839',edge=sun?'#753825':'#552829'
  const outline=[[-.39,0],[-.38,.082],[-.342,.15],[-.29,.196],[-.216,.221],[-.142,.218],[-.087,.19],[-.024,.15],[.013,.142],[.065,.153],[.109,.173],[.166,.171],[.213,.146],[.248,.112],[.265,.051],[.268,0]]
  const path=outline.concat(outline.slice(1,-1).reverse().map(([u,v])=>[u,-v]))
  for(let i=0;i<path.length;i++){
    const a=path[i],b=path[(i+1)%path.length]
    const point=(v,z,s=1)=>loc(v[0]*s,v[1]*s,z)
    m.quad(point(a,-.105),point(a,.023),point(b,.023),point(b,-.105),edge)
    m.quad(point(a,.024),point(b,.024),point(b,.024,.946),point(a,.024,.946),ivory,false)
    m.quad(loc(0,0,.024),point(a,.024,.946),point(b,.024,.946),loc(0,0,.024),tone,false)
    m.quad(loc(0,0,-.105),point(b,-.105),point(a,-.105),loc(0,0,-.105),edge,false)
  }
  function flat(u,v,w,h,z,c){m.quad(loc(u-w,v-h,z),loc(u+w,v-h,z),loc(u+w,v+h,z),loc(u-w,v+h,z),c,false)}
  function face(u,v,r,d,z,c){
    for(let j=0;j<22;j++){
      const pos=i=>loc(u+r*C(tau*i/22),v+d*S(tau*i/22),z)
      m.quad(loc(u,v,z),pos(j),pos(j+1),loc(u,v,z),c,false)
    }
  }
  face(-.028,-.099,.092,.041,.026,'#69301f')
  face(.002,0,.082,.082,.027,edge)
  face(.002,0,.073,.073,.028,'#ffeec8')
  face(.002,0,.062,.062,.029,'#301e1b')
  flat(-.196,0,.02,.083,.028,edge)
  flat(-.181,0,.005,.061,.032,ivory)
  m.tube(loc(.131,0,.0),loc(.68,0,.0),.043,.033,edge,8)
  flat(.377,0,.281,.042,.041,'#462b26')
  if(!m.far)for(let i=0;i<13;i++)flat(.112+.023*i+.0016*i*i,0,.002,.042,.042,'#e7c9a6')
  flat(.724,0,.086,.052,.035,edge)
  m.tube(loc(.661,0),loc(.808,0),.046,.052,edge,8)
  if(!m.far)for(let i=0;i<6;i++){
    const dy=(i-2.5)*.0105
    m.tube(loc(-.188,dy,.046),loc(.662,dy,.046),.0013,.0013,'#fbe2b0',4)
    const side=i%2?1:-1,u=.684+Math.floor(i/2)*.047
    m.tube(loc(u,0),loc(u,side*.067),.008,.008,'#dfc17d',5)
    m.oval(loc(u,side*.067),.013,.012,.014,ivory,5)
  }
  const chord=.447+.045*Math.tanh(3*S(beat*.25+id))+.032*S(beat*.5)
  const grip=loc(chord,-.045,.04),strum=loc(-.044+.017*C(beat*2),.018+.102*S(beat*2+.24*id),.082)
  arm(m,id,chest,-1,grip,[-.3,.13,-1])
  arm(m,id,chest,1,strum,[1,.3,-.36])
  for(let i=0;i<4;i++){
    const u=chord+(i-1.5)*.018
    m.tube(loc(u,-.057,.071),loc(u,.019+.012*C(i+beat*.5),.053),.012,.01,looks[id][0],6)
  }
  m.tube(strum,off(strum,-.053,.002,-.021),.017,.012,ivory,6)
}

function skirt(m,base,turn,speed,phase,id){
  const [,,,c,,accent]=looks[id]
  const lightTint=id===5?'#ec6951':'#31aba0'
  const strips=[[0,.188,c],[.135,.221,c],[.166,.241,accent],[.38,.301,c],[.41,.315,lightTint],[.455,.331,lightTint],[.67,.401,c],[.698,.416,ivory],[.728,.422,accent],[.84,.448,lightTint],[.89,.465,c],[.912,.471,ivory],[.962,.489,c],[1,.495,accent]]
  let prev
  const pt=(u,r,a)=>{
    const flutter=.024*S(10*a+phase-.75*u)+.013*S(15*a-u*3+phase*.63)
    const radius=r+u*u*(.216*speed+flutter*1.8+.035*S(3*a+phase))
    const lift=u*u*(.104*speed+.045*C(3*a+phase)+.034*S(a+phase*.42))
    const theta=a-u*turn*.49
    return off(base,radius*C(theta),radius*S(theta),.036-.8*u+lift)
  }
  const count=m.far?18:48
  for(const [u,r,colour] of strips){
    const row=[]
    for(let i=0;i<count;i++)row.push(pt(u,r,tau*i/count))
    if(prev) for(let i=0;i<count;i++){
      const j=(i+1)%count
      m.quad(row[i],row[j],prev[j],prev[i],colour)
    }
    prev=row
  }
  if(m.far)return
  for(let j=0;j<18;j++){
    const a=j*tau/18
    const q=(u,v)=>pt(u,.373+(u-.55)*.34+.008,a+v)
    m.quad(q(.482,0),q(.553,.084),q(.635,0),q(.553,-.084),j%2?ivory:accent,false)
  }
  for(let j=0;j<22;j++){
    const a=j*tau/22,p=pt(.79,.449,a)
    m.oval(p,.018,.018,.018,ivory,5)
  }
}

function dancer(m,t,actor,beat,height){
  const {base,i:id,k}=actor,f=id===6?1:-1
  const phase=beat/4+(f===1?1.68+.28*S(beat/8):.15)
  const cycle=phase+.65*S(phase)-.091*S(phase*2)
  const speed=clamp((1+.65*C(phase)-.182*C(phase*2))/1.5)
  const yaw=actor.yaw-f*(cycle+pi+.3)
  const center=addAt(base,actor.yaw-pi)([f*.138*S(phase),.37*C(phase)-f*.017,0])
  center[2]=height(center[0],center[1])+.001
  const pivot=beat+f*.86
  const bounce=.017*C(pivot*2)+.016*speed
  const hip=[.046*S(pivot),.018*C(pivot),.943+bounce]
  const chest=off(hip,.082*S(phase+.35),.037*S(pivot),.515)
  m.frame(center,yaw,k)
  const [skin]=looks[id]
  for(const s of [-1,1]){
    const step=Math.max(0,s*S(pivot))
    const foot=[s*(.116+.088*step),.19*s*C(pivot),.061+.095*step]
    const knee=joint(off(hip,.08*s,0,0),foot,[.11*s,1,0],.455,.436)
    m.tube(off(hip,.08*s,0,0),knee,.107,.078,skin,8)
    m.tube(knee,foot,.077,.042,skin,8)
    m.oval(off(foot,0,.046,0),.064,.129,.052,skin)
    m.oval(off(foot,0,.049,-.039),.07,.139,.022,'#69391e')
    m.tube(off(foot,-.047,.123,-.005),off(foot,.033,.063,.042),.012,.012,gold)
  }
  skirt(m,hip,-f*speed,speed,phase,id)
  const skull=body(m,id,hip,chest,.184)
  crown(m,skull,.34*f*speed+.113*S(phase),.11+.061*S(pivot),id,t,f*speed)
  for(const s of [-1,1]){
    const sway=S(phase*.99+s*1.4+f)*.48+.49
    const reach=.134+1.267*sway+.19*S(phase*2+f)
    const hand=off(chest,s*(.185+.578*C(reach)),.105+.125*C(phase*2+s),.537*S(reach)+.068*C(pivot+s)-.046)
    arm(m,id,chest,s,hand,[s*.62,-.83,-.7],true)
  }
}

function band(m,t,g,height){
  const beat=t*tau*1.46
  for(const actor of g.actors){
    const {base,yaw,k,i:id}=actor
    if(id>=5){dancer(m,t,actor,beat,height);continue}
    const f=id===3?-1:1
    m.frame(off(base,0,0,.061),yaw,k)
    const hip=[0,0,.156],chest=off(hip,.033*S(beat*.5+f),.06+.015*S(beat+id),.532+.012*S(beat+id))
    sit(m,id,hip)
    const skull=body(m,id,hip,chest,.226)
    crown(m,skull,-.15*f+.13*S(beat*.25),-.118+.083*S(beat+id),id,t)
    guitar(m,id,beat,chest)
  }
}

export function sceneFurniture(g,height){
  const m=new Draw()
  if(g.kind==='bubbleBlanket')picnic(m)
  else{
    musicSpot(m)
    for(const f of [-1,1])blob(m,[f*2.034+.24,.19,.016],.65,.37,'#64843b',.35)
  }
  const project=addAt(g.target,g.yaw)
  const data=m.data,ground=new Map()
  for(let i=0;i<data.length;i+=6){
    const [x,y]=project([data[i],data[i+1],0])
    const key=x+','+y
    if(!ground.has(key))ground.set(key,height(x,y))
    data[i]=x;data[i+1]=y;data[i+2]+=ground.get(key)
  }
  return data
}

export function sceneActors(m,g,t,height,far){
  m.start()
  m.far=far
  if(g.kind==='bubbleBlanket'){
    g.bubbles=[]
    bubbles(m,t,g)
  }else band(m,t,g,height)
  return m.data
}
