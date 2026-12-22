// War Drive presentation only. Survey stations are ten meters apart, in local
// east/north/up meters. Lateral setbacks are scaled to the three playable lanes.
export function createWarScene({route,buildings,junctions},art,draw){
 const {box,plane,polygon,worldText,glow,sprite}=draw;
 const signs=Object.fromEntries(Object.entries(art).map(([name,url])=>{
  const asset=new Image();asset.src=url;return [name,asset];
 }));
 const crossStreets=junctions.filter(([,name])=>/Grand|Prospect|Central|Wisconsin/.test(name));
 const model=(s)=>{
  const i=Math.max(0,Math.min(route.length-2,Math.floor(s/10))),u=s/10-i;
  const a=route[i],b=route[i+1];
  return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
 };
 let eye,fx,fy,cos,sin,distance;
 const cache=new Map();
 function begin(s){
  distance=s;eye=model(s);cache.clear();
  const a=model(s-10),b=model(s+10),len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  fx=(b[0]-a[0])/len;fy=(b[1]-a[1])/len;
  // Once controls close, pan toward the south-facing view from the road.
  const u=Math.min(1,Math.max(0,(s-2700)/22.5)),angle=u*u*(3-2*u)*Math.PI/2;
  cos=Math.cos(angle);sin=Math.sin(angle);
 }
 function project(x,y,z){
  if(Math.abs(z)<3&&distance<=2700)return [x,y,z];
  let q=cache.get(z);
  if(!q){
   const p=model(distance+z),dx=p[0]-eye[0],dy=p[1]-eye[1];
   q=[dx*fy-dy*fx,p[2]-eye[2],dx*fx+dy*fy];cache.set(z,q);
  }
  const right=x+q[0];
  return [right*cos+q[2]*sin,y+q[1],q[2]*cos-right*sin];
 }
 function sky(c,w,h,horizon){
  const g=c.createLinearGradient(0,0,0,horizon+26);
  for(const [v,col] of [[0,'#101e36'],[.36,'#344267'],[.69,'#ae6570'],[.89,'#ffab6e'],[1,'#f9c78a']])g.addColorStop(v,col);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.fillStyle='#ffdf9f';c.beginPath();c.arc(w*.68,horizon-18,w*.067,0,Math.PI*2);c.fill();
  for(let i=0;i<25;i++){
   c.fillStyle=i%2?'#ffd2a931':'#4d426540';
   c.beginPath();c.ellipse((i*153)%w,horizon*(.5+(i*31%42)/100),w*(.045+(i%6)*.03),1+i%4,-.03,0,Math.PI*2);c.fill();
  }
  for(let j=0;j<3;j++){
   c.fillStyle=['#815565','#514459','#263444'][j];c.beginPath();c.moveTo(0,h);
   for(let x=0;x<=w+3;x+=3)c.lineTo(x,horizon-9+j*9+Math.sin(x*.019+j*2)*6-Math.sin(x*7)*2);
   c.lineTo(w,h);c.fill();
  }
 }
 const steel=['#333849','#69707a','#232b38'],cream=['#d5b687','#fff7bd','#8f7155'];
 function tree(x,z,i){
  const h=3+(i*7%11)*.28;
  box(x,0,z,.32,h,.32,['#402d2e','#645553','#3e3436']);
  const color=['#354b40','#324840','#253d39','#445344','#6b5138'][i%5];
  const canopy=[[x-h*.62,h*.58,z],[x-h*.87,h*1.14,z],[x-h*.45,h*1.76,z],[x+.1,h*1.96,z],
   [x+h*.51,h*1.67,z],[x+h*.8,h*1.1,z],[x+h*.64,h*.61,z],[x,h*.49,z]];
  polygon(canopy,color);polygon([canopy[1],canopy[2],canopy[3],[x+h*.22,h*1.4,z-.06],[x-.5,h*1.2,z-.06]],'#f1a25833',1);
 }
 function car(x,z,cross,color){
  const w=cross?4.4:2,d=cross?1.85:4.45;
  const colors=[color,'#c89e86','#543844'];
  box(x,.26,z,w,.83,d,colors);
  box(x,1.08,z,w*.76,.58,d*.67,['#263949','#b3ab9e','#3c5660']);
  for(const side of [-1,1]){
   box(x+side*w*.34,.09,z-d*.46,.36,.49,.26,steel);
   box(x+side*w*.4,.68,z-d*.51,.32,.16,.12,side<0&&cross?cream:['#fb4a3e','#ff9981','#6d3232']);
  }
 }
 function signal(z,name){
  for(const side of [-1,1]){
   box(side*5.4,0,z,.18,6.5,.18,steel);
   box(side*3.35,6.3,z,4.25,.14,.17,steel);
   box(side*2.4,5.06,z,.58,1.33,.36,steel);
   for(let j=0;j<3;j++)box(side*2.4,5.18+.39*j,z-.2,.29,.27,.08,j===0?['#69ffb3','#8affe2','#56cead']:['#161c22','#323534','#172a27']);
   glow(side*2.4,5.29,z-.31,.46,.42);
  }
  box(0,6.17,z,6.4,1.07,.24,cream);
  box(0,6.23,z-.14,6.26,.95,.1,['#116048','#298273','#123739']);
  worldText(name,0,6.54,z-.28,.55,'#fffde2','Arial');
 }
 function block([s,r,len,depth,id,name],z){
  const side=Math.sign(r),x=side*Math.max(8,Math.abs(r)*.42),w=Math.min(18,depth*.36),d=Math.min(27,len*.8);
  if(name==="Emo's"||name==='Crusens'){
   const finish=name==='Crusens';
   const center=finish?-17.6:-13.6;
   const front=finish?-12.6:-10.8;
   plane(finish?-26:-19,-4.55,z-(finish?20:13),z+(finish?18:13),.003,'#545264',.028);
   for(let i=-3;i<=3;i++)plane(-10.7,-6.4,z+i*3.2,z+i*3.2+.095,.01,'#cabe92',.035);
   if(finish){car(-9,z+7.8,true,'#8b3737');car(-9,z-7.8,true,'#566883')}
   // The art is independently replaceable. Use its north elevation as the
   // camera rounds the corner and retain a roof volume behind the facade.
   if(finish||z>45)box(center,0,z,finish?9:5,finish?4.2:3.2,finish?16:8,['#864537','#ab463a','#834239'],.89);
   sprite(signs[name],front,0,z,finish?18:10.6,finish?9:11.2);
   return;
  }
  const height=name?5.3:3.2+(id%3)*1.12;
  const brick=['#765251','#825e50','#5f5958','#b18367','#725960'][id%5];
  box(x,0,z,w,height,d,[brick,'#645158','#926c59']);
  box(x,height,z,w+.35,.31,d+.35,['#352f37','#705558','#433c42']);
  if(z<78&&Math.abs(r)<61){
   box(x,2.9,z-d/2-.15,w*.8,.24,.55,['#934536','#dc7756','#763334']);
   for(const sign of [-1,1])box(x+sign*w*.24,1.2,z-d/2-.13,.11,1.4,.15,steel);
   const inner=x-side*(w*.5+.025);
   for(let i=-1;i<=1;i++)box(inner,1.04,z+i*d*.266,.14,1.43,d*.16,cream);
   box(x,1.2,z-d/2-.04,w*.58,1.38,.13,['#f8bc75','#ffebbc','#bc8b59']);
  }
  if(name){
   const signZ=z-d/2-.2;
   box(x,height-1.3,signZ,w+1,1.4,.32,['#872e33','#e38d6d','#4e2633']);
   worldText(name,x,height-.91,signZ-.27,.77,'#fff2c4','Arial','#752629');
  }
 }
 function roadside(){
  const d=distance;
  for(let s=Math.floor((d-30)/5)*5;s<d+190;s+=5){
   const z=s-d,wooded=s<1230;
   for(const side of [-1,1]){
    plane(4.32*side,76*side,z,z+5,-.13,wooded?'#465745':'#4e5050',-.3);
    plane(4.36*side,5.7*side,z,z+5,-.03,wooded?'#817a6c':'#a99989',-.1);
    if(!wooded&&s>1200&&s<2670&&s%30===0&&z<90&&!junctions.some(([at])=>Math.abs(s-at)<13)){
     // Parking is confined to the business frontage, away from crossings.
     const lot=buildings.find(([at,r,len,depth])=>Math.abs(at-s)<len*.55&&Math.sign(r)===side&&Math.abs(r)-depth/2>25&&Math.abs(r)<85);
     if(lot){
      for(let bay=-3;bay<=3;bay++)plane(side*6.7,side*11,z+bay*3,z+bay*3+.085,.012,'#b0a68f',.03);
      car(side*8.8,z-1.5,true,side<0?'#5081a2':'#9c3932');
      car(side*8.8,z+4.5,true,side<0?'#c48656':'#cfc2aa');
     }
    }
    if(wooded&&s>105&&s%15===0){
     const i=Math.abs(s/15)+(side<0?4:0);
     tree(side*(8+i%6),z,i);tree(side*(15+i%9),z+5,i+2);
    }
    if(s%45===0&&s>0&&s<2670&&(s<1545||s>1619)&&!crossStreets.some(([at])=>Math.abs(s-at)<14)){
     box(side*5.5,0,z,.11,6.4,.12,steel);
     box(side*4.88,6.36,z,1.4,.1,.22,steel);
     box(side*4.23,6.22,z,.63,.14,.28,cream);glow(side*4.22,6.22,z,1.8,.72);
    }
   }
  }
  // The strip opens onto the stadium grounds on the north side.
  if(d>2350)plane(5.8,72,Math.max(-20,2550-d),190,-.04,'#405c49',-.2);
  for(const [at,name] of junctions){
   const z=at-d;if(z<-20||z>170)continue;
   const light=crossStreets.some(([s])=>s===at),span=light?7.8:3.4;
   plane(-46,46,z-span,z+span,.013,'#424650',.035);
   if(!light)continue;
   for(const side of [-1,1]){
    for(let k=-8;k<=8;k++)plane(k*.52-.15,k*.52+.15,z+side*span-.9,z+side*span+.9,.018,'#f9edc8',.05);
    plane(side*6,side*36,z-.1,z+.1,.016,'#e8b967',.04);
   }
   for(const side of [-1,1]){
    for(const end of [-1,1]){
     const corner=z+end*(span+1.8);
     box(side*6.3,0,corner,.17,3,.17,steel);
     box(side*6.3,2.45,corner,.58,.73,.46,steel);
     box(side*6.3,2.64,corner-.26,.31,.35,.07,['#ee7946','#ffac63','#8f4834']);
     plane(side*6.8,side*9.8,corner,corner+end*6,.017,'#748053',.05);
    }
    for(let stripe=-6;stripe<=6;stripe++)plane(side*4.7,side*6.1,z+stripe*.94,z+stripe*.94+.42,.02,'#f5ddad',.06);
   }
   signal(z+span+1,name.includes('Wisconsin')?'Wisconsin Ave':name.split(' / ')[0]);
  }
  for(const b of buildings){
   const z=b[0]-d;if(z>145||z< -24)continue;
   block(b,z);
  }
 }
 return {begin,project,sky,roadside,car};
}
