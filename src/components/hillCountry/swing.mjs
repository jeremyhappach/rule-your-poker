// A down-the-line pose rig. Positions are in golfer model units relative
// to the contact point, with the camera looking along the positive Z axis.
const pi=Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f)
const project=([x,y,z=0])=>[x+.16*z,y-.31*z]
function gradient(c,x,y,w,colors){
  const g=c.createLinearGradient(x-w,y,x+w,y)
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
}
function blob(c,x,y,w,h,color,angle=0){
  c.beginPath();c.ellipse(x,y,w,h,angle,0,2*pi);c.fillStyle=color;c.fill()
}
function segment(c,a,b,r,s,colors){
  const [x,y]=a,[u,v]=b
  c.save();c.translate(x,y);c.rotate(Math.atan2(y-v,x-u)+pi*.5)
  const l=Math.hypot(u-x,v-y),paint=Array.isArray(colors)?gradient(c,0,0,r,colors):colors
  c.beginPath();c.moveTo(-r,0);c.bezierCurveTo(-r,-r,r,-r,r,0)
  c.lineTo(s,l);c.bezierCurveTo(s,l+s,-s,l+s,-s,l);c.closePath()
  c.fillStyle=paint;c.fill();c.restore()
}
// Solve a two-link arm in its bending plane. The hands share a single grip.
function elbow(a,b,side){
  const v=b.map((x,i)=>x-a[i]),len=Math.max(1,Math.hypot(...v))
  const axis=v.map(x=>x/len),pole=[-.88,.35,side*.65]
  const along=pole.reduce((q,x,i)=>q+x*axis[i],0),perp=pole.map((x,i)=>x-along*axis[i])
  const rise=Math.sqrt(Math.max(0,63**2-len**2/4))/Math.max(.01,Math.hypot(...perp))
  return mix(a,b,.5).map((x,i)=>x+perp[i]*rise)
}
const navy=['#060e21','#142649','#253b60','#3d5070'],khaki=['#514033','#988570','#cec1a3','#fff0cf']
const skin=['#783924','#c5733e','#eda15f','#ffcf95'],white=['#868a91','#edece5','#fffdf4']
const shaft=['#071725','#edf4fa','#26333b']
export function swingPose(e,t){
  const contact=e.contactMs??0,dt=t-contact
  // On the fringe the golfer stays in frame. Rock the shoulders through
  // a short pendulum stroke, meeting the ball at the same contact frame.
  if(e.club>=5&&e.club<=7){
    const arc=dt<=0?-Math.sin(Math.PI*clamp(-dt/Math.max(1,contact)))*.18:smooth(dt/255)*.22
    const z=Math.sin(arc),lift=1-Math.cos(arc)
    return {hip:[-163,-161,0],shoulder:[-129,-239,0],grip:[-105,-119-120*lift,120*z],
      head:[0,-239*lift,239*z],twist:-.22*arc,back:0,finish:0}
  }
  const amount=.66+.34*(e.stroke??12)/12
  // Join the downswing and release at the same angular velocity. A cubic
  // decelerates through the follow-through to a motionless finish.
  const top=contact*.61,down=contact-top
  const up=dt>=0?0:t<top?smooth(t/top):1-((t-top)/down)**2
  const failed=e.duff||e.whiff
  const release=failed?.26:amount
  const duration=Math.min(failed?270:410,3*release*3.72*down/(2*amount*4.33))
  const f=dt<=0?0:clamp(dt/duration)
  const speed=down?2*amount*4.33*duration/(down*release*3.72):0
  const back=up*amount,finish=release*(smooth(f)+speed*f*(1-f)**2)
  const twist=1.42*(back-finish)
  const hip=[-163+4*back-9*finish,-161-12*finish+6*back,14*finish-7*back]
  const shoulder=[-129-13*back-28*finish,-239-22*finish+6*back,11*finish]
  const grip=[-105+34*Math.sin(pi*back)-55*back-92*finish,-119-165*back**1.65-169*finish, -60*Math.sin(pi*back)+56*Math.sin(pi*finish)]
  const angle=Math.atan2(119,105)-4.33*back+3.72*finish
  const head=[grip[0]+Math.cos(angle)*Math.hypot(105,119),grip[1]+Math.sin(angle)*Math.hypot(105,119),grip[2]-55*Math.sin(back*pi)+53*Math.sin(finish*pi)]
  return {hip,shoulder,grip,head,twist,back,finish}
}

export function golfer(c,x,y,scale,e,t){
  const {hip,shoulder,grip,head,twist,back,finish}=swingPose(e,t)
  const dt=t-(e.contactMs??0)
  c.save();c.translate(x,y);c.scale(scale,scale)
  const hips=project(hip),upper=project(shoulder),hand=project(grip),club=project(head)
  blob(c,-226,22,114,11,'#15231052',-.09)
  for(const side of [1,-1]){
    const pivot=side<0?finish:0
    const seat=project([hip[0]-side*13*Math.sin(twist*.6),hip[1],hip[2]+side*19])
    const knee=project([-144+(side<0?-11*finish:0),-81-pivot*13,side*35+pivot*25])
    const ankle=project([-164-side*3,15-pivot*24,side*43])
    const [u,v]=ankle
    blob(c,u+13,v+11,28,5,'#1119178a')
    c.save();c.translate(u,v);c.rotate(pivot*.85)
    blob(c,14,10,28,6,'#0d1725');blob(c,14,6,28,7,gradient(c,16,5,24,white))
    blob(c,1,2,13,7,'#d5d5c9')
    segment(c,[14,6],[20,3],1.4,1.7,'#656363');c.restore()
    segment(c,knee,ankle,17,13,khaki);segment(c,seat,knee,26,17,khaki)
    segment(c,[knee[0]-10,knee[1]-1],[knee[0]+7,knee[1]+5],1,.4,'#4f423a9e')
  }
  blob(c,...hips,30,22,gradient(c,...hips,30,khaki))
  const shoulders=[1,-1].map(side=>[shoulder[0]-side*32*Math.sin(twist),shoulder[1]+side*8*back,shoulder[2]+side*31*Math.cos(twist)])
  function arm(i){
    const top=shoulders[i],joint=project(elbow(top,grip,i===0?1:-1)),sleeve=mix(project(top),joint,.63)
    segment(c,project(top),joint,13,9,skin);segment(c,joint,hand,10,6,skin)
    segment(c,project(top),sleeve,17,13,navy)
    segment(c,mix(sleeve,joint,.01),mix(sleeve,joint,.07),13,13,'#8392a3')
  }
  arm(0)
  segment(c,hips,upper,27,28+10*Math.abs(Math.sin(twist)),navy)
  segment(c,project(shoulders[0]),project(shoulders[1]),20,19,navy)
  const waist=mix(hips,upper,.135)
  segment(c,[waist[0]-26,waist[1]-6],[waist[0]+25,waist[1]+6],4,4,'#261e1e')
  for(const k of [.28,.33,.39]){
    const [u,v]=mix(hips,upper,k)
    segment(c,[u-20,v-3],[u+4,v+2],1,.4,'#48618a76')
  }
  const face=[upper[0]+26-21*finish,upper[1]-29-7*finish]
  segment(c,upper,face,13,12,skin);segment(c,upper,mix(upper,face,.29),18,16,'#0f1b31')
  const [u,v]=face
  blob(c,u,v,17,21,gradient(c,u,v,16,skin),.35)
  blob(c,u-7-5*finish,v+2,14,15,'#2a201e')
  blob(c,u+4,v+5,4.5,6,'#d69162')
  blob(c,u+14-22*finish,v-3,14,4,'#f4e6c7',.29)
  blob(c,u-1,v-10,18,14,gradient(c,u,v,19,white),.24)
  blob(c,u-9,v-5,6.2,3.3,'#141d2a',.19)
  arm(1)
  segment(c,hand,club,2.3,1.8,shaft)
  segment(c,mix(hand,club,-.12),mix(hand,club,.17),4.1,3.2,'#0c1720')
  blob(c,hand[0]-1,hand[1]-4,9,10,'#e4e2ce',-.2)
  blob(c,hand[0]+3,hand[1]+3,7.7,9,gradient(c,...hand,9,skin),-.26)
  c.save();c.translate(...club);c.rotate(Math.atan2(club[1]-hand[1],club[0]-hand[0])-.95)
  blob(c,-5,4,e.club===0?13:9,6,gradient(c,-5,4,11,['#17222a','#0b0c15','#a5bbca']),-.21)
  c.restore()
  if(dt>0&&dt<420&&!(e.club>=5&&e.club<=7)&&(e.duff||['sand','rough'].includes(e.before?.ground))){
    const f=dt/420,sand=e.before?.ground==='sand'
    c.globalAlpha=1-f*f
    for(let j=0;j<(sand?56:32);j++){
      const r=(j*37%83)/83,height=(j*13%17)/17
      blob(c,(r-.29)*145*f,-(height*112+24)*4*f*(1-f)-45*f,1.2+r*2.3,sand?1.6:5,
        sand?j%3?'#ffe6a4':'#a47b32':j%2?'#cad654':'#546824',r*5+f*6)
    }
  }
  c.restore()
}

export function putterHead(c,x,y,r,e,t){
  const dt=t-e.contactMs,amount=(e.stroke??6)/12
  const top=e.contactMs*.56,down=e.contactMs-top
  const back=dt>=0?0:t<top?smooth(t/top):Math.cos(pi*.5*(t-top)/down)
  const through=dt<=0?0:Math.sin(pi*.5*clamp(dt/down))
  const v=y+r*1.36+(back-through)*r*(.4+1.1*amount)
  c.save();c.translate(x,v);c.rotate((through-back)*.09)
  segment(c,[-r*1.65,-r*.22],[-r*21,-r*9],Math.max(2,.12*r),Math.max(4,.18*r),shaft)
  c.beginPath();c.roundRect(-2.18*r,-.36*r,4.36*r,.78*r,.2*r)
  c.fillStyle=gradient(c,0,0,2.1*r,['#0d1d26','#738792','#26333a','#11242b']);c.fill()
  c.lineWidth=1.3;c.strokeStyle='#dbdfd0';c.stroke()
  segment(c,[0,-r*.3],[0,r*.25],1.2,1.2,'#fff')
  c.restore()
}
