// One fixed-step table in portrait coordinates. Ball zero is the cue.
export const version='shootin-stick/2',W=1000,H=2000
// Coordinates stay normalized to the cushion noses. Scale distances, speeds
// and rolling deceleration together, preserving the physical stroke.
const inch=W/39
export const nine=Object.freeze({version:'shootin-stick/1',R:22.5,scale:1,corner:54,side:54})
export const seven=Object.freeze({version,R:1.125*inch,scale:50/39,corner:4.5*inch/Math.SQRT2,side:2.5*inch})
export function tableFor(id){
 if(id===version)return seven
 if(id===nine.version)return nine
 throw Error('arcade:refresh_required')
}
export const pockets=[[0,0],[W,0],[0,H/2],[W,H/2],[0,H],[W,H]]
export const pocketNames=['top left','top right','left side','right side','bottom left','bottom right']
export const rails={T:'top',B:'bottom',L:'left',R:'right'}
const round=x=>Math.round(x*1e5)/1e5
const len=Math.hypot
const requireValid=b=>{if(!b)throw Error('arcade:invalid_action')}
const group=n=>n===8?null:n<8?'SOLIDS':'STRIPES'
export function rack(seed,table=seven){
 const spacing=45.02*table.scale
 const balls=[[500,1520]],ids=Array.from({length:15},(_,i)=>i+1).filter(n=>n!==8)
 let v=parseInt(seed.slice(0,8),16)
 const pick=n=>((v=(Math.imul(v,1664525)+1013904223)>>>0)%n)
 for(let i=ids.length-1;i;i--){
  const j=pick(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]
 }
 const a=ids.pop(),b=ids.splice(ids.findIndex(n=>group(n)!==group(a)),1)[0]
 let k=0
 for(let row=0;row<=4;row++)for(let x=0;x<=row;x++,k++){
  const id=k===4?8:k===10?a:k===14?b:ids.pop()
  balls[id]=[500+(x-row/2)*spacing,round(500-row*spacing*Math.sqrt(.75))]
 }
 return {balls,breaking:true,hand:'head',groups:null}
}
export function free(balls,p,hand='any',table=seven){
 const {R}=table
 if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))return false
 const [x,y]=p
 return x>=R&&x<=W-R&&y>=R&&y<=H-R&&(hand!=='head'||y>1500)
  &&pockets.every(([u,v])=>len(x-u,y-v)>44*table.scale)
  &&balls.every((b,i)=>!i||!b||len(x-b[0],y-b[1])>=2*R)
}
function spot(balls,y,table){
 for(let step=0;step<200;step++)for(const dy of [-step,step]){
  const p=[500,y+dy*10]
  if(free(balls,p,'any',table))return p
 }
 throw Error('arcade:no_space')
}
export function guide(balls,angle,{R}=seven){
 const [x,y]=balls[0],u=Math.cos(angle),v=Math.sin(angle)
 let d=Math.min(((u>0?W-R:R)-x)/(u||1e-12),((v>0?H-R:R)-y)/(v||1e-12)),first=0
 if(Math.abs(u)<1e-10)d=((v>0?H-R:R)-y)/v
 if(Math.abs(v)<1e-10)d=((u>0?W-R:R)-x)/u
 balls.forEach((p,i)=>{
  if(!i||!p)return
  const a=p[0]-x,b=p[1]-y,along=a*u+b*v,cross=a*v-b*u
  if(along<=0||Math.abs(cross)>2*R)return
  const t=Math.max(0,along-Math.sqrt((2*R)**2-cross*cross))
  if(t<d){d=t;first=i}
 })
 return {first,x:x+u*d,y:y+v*d}
}

// A bar-table mouth spans the two visible cushion tips. A grazing
// ball can hit a rounded jaw before its centre crosses the pocket shelf.
// Reflect only approaching contacts, once, against the named cushion.
function barPocket(p,v,rail){
 const {corner,side,R}=seven
 const right=p[0]>W/2,bottom=p[1]>H/2
 const x=right?W-p[0]:p[0],y=bottom?H-p[1]:p[1]
 if(x>=R&&y>=R)return -1
 const sx=right?-1:1,sy=bottom?-1:1
 function jaw(dx,dy,name,pocket){
  const dist=len(dx,dy)
  if(dist>=R||!dist)return
  const nx=sx*dx/dist,ny=sy*dy/dist
  p[0]+=(R-dist)*nx;p[1]+=(R-dist)*ny
  const normal=v[0]*nx+v[1]*ny
  if(normal<0){
   v[0]-=1.78*normal*nx;v[1]-=1.78*normal*ny
   rail(name,pocket)
  }
 }
 if(x<corner&&y<corner){
  const pocket=(bottom?4:0)+Number(right)
  if(x<R)jaw(x,y-corner,right?'R':'L',pocket)
  if(y<R)jaw(x-corner,y,bottom?'B':'T',pocket)
  if(x+y<corner-R*.65)return pocket
 }else if(x<R&&H/2-y<side){
  const pocket=2+Number(right)
  jaw(x,y-(H/2-side),right?'R':'L',pocket)
  if(x<=0)return pocket
 }
 return -1
}

// Velocity in table units per second. Maximum travel per substep is
// below a quarter diameter even at break speed. Frames never drive physics.
export function simulate(balls,input,frames=false,table=seven){
 const {R,scale}=table
 const {angle,power,spin}=input
 requireValid(Number.isFinite(angle)&&Math.abs(angle)<=7&&Number.isFinite(power)&&power>0&&power<=1
  &&Array.isArray(spin)&&spin.length===2&&spin.every(Number.isFinite)&&len(...spin)<=1.00001)
 const b=balls.map(p=>p&&[...p]),vel=b.map(()=>[0,0]),events=[],film=[]
 const speed=(80+5100*power)*scale,dt=1/600
 vel[0]=[speed*Math.cos(angle),speed*Math.sin(angle)]
 let side=spin[0],follow=-spin[1],time=0,hit=false
 // Keep the tick at index 3 for replay. Only rounded jaw contacts
 // append a pocket number to the existing physical rail event.
 const event=(kind,ball,contact,...detail)=>events.push([kind,ball,contact,time,...detail])
 const snap=()=>film.push(b.map(p=>p&&p.slice()))
 for(;time<9600;time++){
  if(frames&&time%10===0)snap()
  let moving=false
  for(let i=0;i<16;i++){
   const p=b[i],v=vel[i]
   if(!p)continue
   const s=len(...v)
   if(!s)continue
   moving=true
   p[0]+=v[0]*dt;p[1]+=v[1]*dt
   // The cushion ends at the jaw. Inside its opening a ball can
   // cross the cushion line without recording a phantom bank.
   const hole=table===nine?pockets.findIndex(([x,y])=>{
    const dx=Math.abs(p[0]-x),dy=Math.abs(p[1]-y)
    if(y===1000)return dx<R&&dy<44||len(dx,dy)<37
    return Math.min(dx,dy)<R&&Math.max(dx,dy)<60||len(dx,dy)<43
   }):barPocket(p,v,(rail,pocket)=>event('rail',i,rail,pocket))
   if(hole>=0){event('pot',i,hole);b[i]=null;continue}
   for(let axis=0;axis<2;axis++){
    const high=axis?H:W,positive=p[axis]>high-R
    if(!positive&&p[axis]>=R)continue
    if(table===seven){
     const along=p[1-axis],length=axis?W:H
     if(along<seven.corner||along>length-seven.corner||(!axis&&Math.abs(along-H/2)<seven.side))continue
    }
    const sign=positive?-1:1
    p[axis]=positive?high-R:R
    if(v[axis]*sign>=0)continue
    event('rail',i,axis?(positive?'B':'T'):(positive?'R':'L'))
    v[1-axis]=v[1-axis]*.975+(i?0:(axis?-1:1)*sign*side*Math.abs(v[axis])*.31)
    v[axis]*=-.78
    if(!i){side*=.58;follow*=.7}
   }
   const now=len(...v),factor=now<7*scale?0:Math.max(0,1-dt*(365*scale/now+.16))
   v[0]*=factor;v[1]*=factor
  }
  if(!moving)break
  side*=.99935;follow*=.9994
  for(let i=0;i<15;i++)if(b[i])for(let j=i+1;j<16;j++)if(b[j]){
   const a=b[i],c=b[j],dx=c[0]-a[0],dy=c[1]-a[1]
   if(dx*dx+dy*dy>=4*R*R)continue
   const dist=len(dx,dy)||.001,nx=dx/dist,ny=dy/dist
   const u=vel[i],v=vel[j],closing=(u[0]-v[0])*nx+(u[1]-v[1])*ny
   const push=(2*R-dist)/2+.000001
   a[0]-=nx*push;a[1]-=ny*push;c[0]+=nx*push;c[1]+=ny*push
   if(closing<=.001)continue
   const force=closing*.98
   if(closing>1)event('hit',i,j)
   u[0]-=nx*force;u[1]-=ny*force;v[0]+=nx*force;v[1]+=ny*force
   if(i===0&&!hit&&closing>1){
    hit=true
    // Follow/draw takes effect once the two balls separate.
    vel[0].spin=[nx,ny,closing*follow*.54,side*closing*.055,0]
   }
  }
  const f=vel[0].spin
  if(f&&b[0]){
   const [x,y,z,w]=f
   vel[0][0]+=(x*z-y*w)/72;vel[0][1]+=(y*z+x*w)/72
   if(++f[4]===72)delete vel[0].spin
  }
 }
 // Stop sub-resolution motion, including balls balanced on a jaw.
 const final=b.map(p=>p&&p.map((x,i)=>round(Math.max(R,Math.min((i?H:W)-R,x)))))
 if(frames)film.push(final)
 return {balls:final,events,film,ticks:time}
}

export function describe(call){
 if(!call)return 'Break'
 const steps=call.route.map(x=>rails[x]?rails[x]+' rail':typeof x==='string'?'off '+x.slice(1):x)
 // The heading already names the first ball on a direct shot or bank.
 // Show the cue explicitly when contacts precede the called ball.
 if(call.route[0]===call.ball)steps.shift()
 else steps.unshift('cue')
 return 'Call '+call.ball+(steps.length?' · '+steps.join(' → '):'')+' → '+pocketNames[call.pocket]
}
// On an open table with one entire group already down, calling eight
// claims that group for this shot (WPA 4.4).
function openEight(board){
 return !board.groups&&(!board.balls.slice(1,8).some(Boolean)||!board.balls.slice(9).some(Boolean))
}
export function validCall(board,actor,call){
 if(!call||!Number.isInteger(call.ball)||!Number.isInteger(call.pocket)||!pockets[call.pocket])return false
 const {route,ball}=call
 if(!Array.isArray(route)||!route.length||route.length>32)return false
 const own=board.groups?.[actor]
 if(own?(board.balls.some((p,i)=>i&&p&&group(i)===own)?group(ball)!==own:ball!==8):ball===8&&!openEight(board))return false
 let moving=0
 for(const step of route){
  if(typeof step==='string'&&Object.hasOwn(rails,step))continue
  const off=typeof step==='string'&&/^o([1-9]|1[0-5])$/.test(step)
  const id=off?Number(step.slice(1)):step
  if(!Number.isInteger(id)||!id||!board.balls[id]||id===moving)return false
  if(!off)moving=id
 }
 return moving===ball
}
// Work back from the actual pot. Only the final run of jaw contacts at
// this pocket is part of entry. Any other contact by this ball ends it.
function pocketEntry(events,{ball,pocket}){
 let end=events.findIndex(([kind,a,b])=>kind==='pot'&&a===ball&&b===pocket)
 while(end>0){
  const [kind,a,b,,jawPocket]=events[end-1]
  if(kind==='hit'&&b===ball)break
  if(a===ball&&(kind!=='rail'||jawPocket!==pocket))break
  end--
 }
 return end
}
// Follow the declared moving ball. A number transfers the route to that
// ball, "o5" keeps following the current ball after contact with five.
export function made(events,call){
 const end=pocketEntry(events,call)
 if(end<0)return false
 let moving=0,index=0
 for(let i=0;i<end;i++){
  const [type,a,b]=events[i]
  if(type==='hit'){
   if(a!==moving&&b!==moving)continue
   const other=a===moving?b:a,step=call.route[index++]
   if(step===other)moving=other
   else if(step!=='o'+other)return false
  }else if(a===moving){
   if(type!=='rail'||call.route[index++]!==b)return false
  }
 }
 return moving===call.ball&&index===call.route.length
}
export function judge(board,side,call,{balls,events}){
 const first=events.findIndex(e=>e[0]==='hit'&&e[1]===0)
 const target=events[first]?.[2],scratch=!balls[0],eight=!balls[8]
 const pots=events.filter(([k,i])=>k==='pot'&&i)
 const next={...board,breaking:false,hand:null,balls,choice:null}
 const result=(label,pass=true,won=null)=>({board:next,label,pass,won})
 if(board.breaking){
  const spread=new Set(events.filter(([k,i])=>k==='rail'&&i).map(e=>e[1])).size
  if(eight){
   next.choice=scratch?'eightFoul':'eight'
   return result(scratch?'Scratch and 8 on break':'8 on break',scratch)
  }
  if(!pots.length&&spread<4){
   next.choice='illegal'
   if(scratch)next.hand='head'
   return result('Illegal break')
  }
  if(scratch){next.hand='head';return result('Scratch on break')}
  return pots.length?result('Legal break · table open',false):result('Dry break')
 }
 const own=board.groups?.[side],onEight=own?!board.balls.some((p,i)=>i&&p&&group(i)===own):call.ball===8&&openEight(board)
 const wrong=onEight?target!==8:own?group(target)!==own:target===8
 const foul=scratch?'Scratch':first<0?'No contact':wrong?'Wrong first ball':
  !events.slice(first+1).some(e=>e[0]==='rail'||e[0]==='pot')?'No rail after contact':null
 const ok=!foul&&made(events,call)
 if(eight){
  const win=onEight&&ok
  return result(win?'Called 8 · rack won':(foul||(!onEight?'Early 8':'Missed 8 call'))+' · rack lost',false,win?side:1-side)
 }
 if(foul){next.hand='any';return result(foul+' · ball in hand')}
 if(!ok)return result(pots.some(e=>e[1]===call.ball)?'Wrong pocket or route':'Call missed')
 if(!own){
  next.groups=[]
  next.groups[side]=group(call.ball);next.groups[1-side]=call.ball<8?'STRIPES':'SOLIDS'
 }
 return result('Made '+call.ball+' · shoot again',false)
}
export function play(board,side,input,seed,practice=false,table=seven){
 const {action,place,call}=input
 const start={...board,balls:board.balls.slice()}
 const change=(board,label,pass=false)=>({board,label,pass,won:null,events:[]})
 if(practice&&action==='rerack')return change(rack(seed,table),'New rack')
 if(practice&&(action==='reset'||action==='place')){
  requireValid(action==='reset'||free(start.balls,place,'any',table))
  start.balls[0]=action==='reset'?spot(start.balls,1520,table):place
  return change(start,'Cue ready')
 }
 if(board.choice){
  const illegal=board.choice==='illegal'
  if(action==='rerack'||(illegal&&action==='return'))return change(rack(seed,table),'New break',action==='return')
  requireValid(action==='accept')
  if(!illegal)start.balls[8]=spot(start.balls,500,table)
  if(board.choice==='eightFoul')start.hand='head'
  start.choice=null
  return change(start,illegal?'Table accepted':'8 spotted')
 }
 requireValid(action==='shot'&&(practice||board.breaking?!call:validCall(board,side,call)))
 if(place){
  requireValid((practice||board.hand)&&free(start.balls,place,practice?'any':board.hand,table))
  start.balls[0]=place
 }
 requireValid(start.balls[0])
 const {balls,events,ticks}=simulate(start.balls,input,false,table)
 if(practice){
  const scratch=!balls[0]
  if(scratch)balls[0]=spot(balls,1520,table)
  return {...change({...board,balls,breaking:false,hand:null},scratch?'Scratch · cue reset':'Ready'),events,ticks}
 }
 return {...judge(start,side,call,{balls,events}),events,ticks}
}
