import {add,sub,mul,norm,lerp,cross,up} from './mesh.mjs'
import {height as defaultHeight,rad,unit,discRadius} from '../../lib/frolf/course.mjs'
import {ease} from '../hillCountry/tracking.mjs'
import {releaseHeight} from '../../lib/frolf/discs.mjs'

export function discAxes(bank,aim,pitch=0,spin=0){
  const [x,y]=unit(aim),b=bank*rad,a=pitch*rad
  const forward=[x*Math.cos(a),y*Math.cos(a),Math.sin(a)]
  const right=[y,-x,0]
  const normal=add(mul(right,Math.sin(b)),mul(cross(right,forward),Math.cos(b)))
  const stamp=add(mul(cross(forward,normal),Math.cos(spin)),mul(forward,Math.sin(spin)))
  return {normal,stamp}
}
export function discMesh(m,p,bank,aim,col,t,pitch=0,spin=t*.022){
  const {normal,stamp:axis}=discAxes(bank,aim,pitch,spin)
  const at=n=>add(p,mul(normal,n))
  m.tube(at(-.012),at(.003),discRadius,discRadius,col,20)
  m.tube(at(.003),at(.014),discRadius,.089,col,20)
  m.tube(at(.014),at(.015),.042,.042,'#ffffd7',12)
  const stamp=add(at(.015),mul(axis,.024))
  m.tube(stamp,add(stamp,mul(normal,.001)),.016,.016,col,8)
}

// Resolve a bent joint in the plane of the two endpoints and the preferred
// bend. The wrist is also the starting pose of the disc, including a putt.
function joint(a,b,pole,length){
  const v=sub(b,a),c=norm(cross(v,cross(pole,v)))
  return add(lerp(a,b,.5),mul(c,Math.sqrt(Math.max(.001,length**2-(Math.hypot(...v)*.5)**2))))
}
export function player(m,lie,aim,style,putt,phase,height=defaultHeight){
  const {tube,oval}=m
  const [rx,ry]=unit(aim)
  const world=([x,y,z])=>[lie[0]+x*ry+y*rx,lie[1]-x*rx+y*ry,height(...lie)+z]
  const overhead=style==='tomahawk',roller=style==='roller'
  const fore=style==='forehand'||overhead,wind=ease(phase/.56),snap=ease((phase-.56)/.44),follow=ease((phase-1)/.72)
  const backhand=style==='backhand'&&!putt
  const load=wind-snap
  const shirt='#ff6335',trim='#ffba5a',ink='#142d40',skin='#bd754a',white='#fff6dc'
  const center=-.48+load*(fore?-.035:.045)-.055*follow
  const offset=-.46-.18*load+.10*snap+.09*follow
  const hipZ=1.015-.086*load-.029*snap
  // Coil away from the target with the throwing shoulder forward.
  // The chest opens ahead of the wrist and continues past release.
  const twist=backhand?1.05+.90*wind-1.44*ease((phase-.53)/.48)-1.10*follow:putt?-.09:(fore?.38:-.46)+(fore?.69:-.83)*load+(fore?-.73:1.08)*snap
  const hip=world([center,offset,hipZ])
  const local=(x,y,z)=>world([center+x*Math.cos(twist)-y*Math.sin(twist),offset+x*Math.sin(twist)+y*Math.cos(twist),hipZ+z])
  const shoulder=local(0,.082,.51)
  const axis=sub(local(1,0,0),hip)
  const torso=(z,y)=>local(0,y,z)
  // Project the silhouette onto the pad or the sloped ground under the lie.
  const shadow=(p,r)=>{
    const dz=p[2]-height(...lie)
    const x=p[0]+.55*dz,y=p[1]+.24*dz
    const pad=Math.abs(x)<1.09&&y<.45&&y>-3.75
    const at=(a,b)=>[a,b,pad?.032:height(a,b)+.022]
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,b=(i+1)*Math.PI/5
      m.triangle(at(x,y),at(x+Math.cos(a)*r,y+Math.sin(a)*r*.69),
        at(x+Math.cos(b)*r,y+Math.sin(b)*r*.69),pad?'#979678':'#648842',false)
    }
  }
  for(let i=0;i<9;i++)shadow(lerp(hip,shoulder,i/8),.24)
  shadow(torso(.76,.09),.17)
  for(const sign of [-1,1]){
    const x=center+sign*.245,y=-.46+sign*(fore?-.15:.21)
    const ankle=world([x,y,.13])
    ankle[2]=height(ankle[0],ankle[1])+.13+(sign<0?.098*follow:0)
    const socket=world([center+sign*.105,offset,hipZ])
    const knee=joint(socket,ankle,sub(world([x+sign*.12,y+.4,.46]),ankle),.477)
    const hem=lerp(socket,knee,.82)
    tube(socket,hem,.129,.118,ink,10)
    tube(hem,knee,.094,.077,skin)
    oval(knee,.079,.08,.082,skin)
    tube(knee,ankle,.082,.045,skin,9)
    tube(ankle,lerp(ankle,knee,.32),.056,.066,white)
    tube(lerp(ankle,knee,.23),lerp(ankle,knee,.27),.066,.067,ink)
    for(let i=0;i<8;i++)shadow(lerp(ankle,socket,i/8),.102+i*.004)
    const sole=add(ankle,[0,.05,-.068])
    for(let i=-1;i<=1;i++)shadow(add(sole,[-.027,.092*i,0]),.103)
    oval(sole,.087,.171,.055,white,10)
    oval(add(sole,[0,0,.036]),.083,.154,.059,ink,10)
    oval(add(sole,[0,0,.063]),.054,.092,.038,'#335870')
  }
  tube(local(0,0,-.12),torso(.09,.02),.201,.173,ink,12,.76,axis)
  tube(torso(.047,0),torso(.47,.073),.183,.238,shirt,12,.63,axis)
  tube(torso(.47,.073),torso(.572,.084),.237,.157,shirt,12,.67,axis)
  tube(torso(.408,.064),torso(.435,.07),.234,.236,trim,12,.65,axis)
  tube(shoulder,torso(.7,.107),.091,.083,skin)
  tube(torso(.55,.08),torso(.588,.091),.122,.112,ink,12,.85,axis)
  const head=local(0,.112,.742)
  oval(head,.124,.136,.163,skin,12,8)
  const gaze=backhand?.35*load-.22*follow:0
  const face=(x,y,z)=>add(head,[x*Math.cos(gaze)-y*Math.sin(gaze),x*Math.sin(gaze)+y*Math.cos(gaze),z])
  for(const sign of [-1,1])oval(face(sign*.114,0,-.01),.026,.03,.042,skin)
  oval(add(head,[0,-.032,.043]),.131,.134,.119,'#412e28',10)
  oval(add(head,[0,.004,.116]),.146,.154,.103,white,14,6)
  tube(add(head,[0,0,.071]),add(head,[0,0,.094]),.148,.148,ink,16)
  oval(face(0,.141,.075),.127,.124,.014,ink,12)
  oval(add(head,[0,0,.217]),.022,.022,.011,shirt,8)
  const ready=overhead?[.02,-.44,1.57]:roller?[-.09,-.25,1.13]:putt?[-.015,-.26,1.105]:fore?[.03,-.4,1.22]:[-.36,-.055,1.31]
  const back=overhead?[-.17,-.97,1.91]:roller?[-.62,-1.17,1.48]:putt?[-.4,-.43,.86]:fore?[.02,-.95,1.28]:[-.86,-1.08,1.285]
  const release=[0,0,putt?1.14:releaseHeight(style)]
  const finish=overhead?[-.77,.13,1.12]:roller?[.12,-.22,1.16]:putt?[-.25,.25,1.39]:fore?[-.91,.26,1.46]:[.29,-.3,1.52]
  // Pull across the chest behind the leading elbow, then extend along
  // the throw line. Keep the hand on the trace origin at contact.
  function pull(){
    if(phase<=.56)return lerp(ready,back,wind)
    if(phase<.81)return lerp(back,[-.52,-.245,1.385],((phase-.56)/.25)**1.6)
    if(phase<1){
      const u=(phase-.81)/.19
      return [-.52*(1-u)**1.55,-.245*(1-u),1.385-.045*u]
    }
    const swing=Math.min(1,(phase-1)/.72)
    return [.30*Math.sin(2.25*swing),.145*Math.sin(Math.PI*swing)-.33*follow,release[2]+.23*follow]
  }
  const hand=world(backhand?pull():lerp(lerp(lerp(ready,back,wind),release,snap),finish,follow))
  for(const sign of [-1,1]){
    const a=local(.2*sign,.086,.489)
    const grip=phase<1?mul(sub(world([-.095,0,0]),world([0,0,0])),1-ease((phase-.84)/.16)):[0,0,0]
    const wrist=sign>0?add(hand,grip):local(-.33,.07-.29*snap,-.045+.14*load+.11*follow)
    const pole=backhand&&sign>0
      ?sub(world([center+.24-.51*load,offset+.61-.72*load,1.32-.20*load]),a)
      :sub(world([center+sign*.86,offset-.34,overhead&&sign>0?1.72:1.12]),a)
    const elbow=joint(a,wrist,pole,.347),sleeve=lerp(a,elbow,.63)
    for(let i=0;i<7;i++)shadow(lerp(a,wrist,i/7),.083)
    oval(a,.104,.099,.104,shirt)
    tube(a,sleeve,.104,.087,shirt,10)
    tube(lerp(a,elbow,.51),sleeve,.093,.091,trim)
    tube(sleeve,elbow,.073,.066,skin)
    oval(elbow,.066,.067,.068,skin)
    tube(elbow,wrist,.067,.044,skin,9)
    tube(lerp(elbow,wrist,.76),lerp(elbow,wrist,.9),.055,.052,ink)
    oval(wrist,.055,.069,.052,skin)
  }
  return hand
}
