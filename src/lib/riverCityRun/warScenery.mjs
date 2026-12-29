import {paintFront} from './streetArt.mjs';

// Street presentation only. Survey stations are ten meters apart, in local
// east/north/up meters. Lateral setbacks are scaled to the three playable lanes.
export function createWarScene(survey,art,draw){
 return streetScene(survey,art,draw,null);
}
export function createMainScene(survey,art,draw,driveEnd){
 return streetScene(survey,art,draw,driveEnd);
}
function streetScene({route,buildings,junctions,diamonds,sites,school,mainContinuation},art,draw,driveEnd){
 const {box,plane,polygon,worldText,glow,sprite}=draw;
 const signs=Object.fromEntries(Object.entries(art).map(([name,url])=>{
  const asset=new Image();asset.src=url;return [name,asset];
 }));
 const paint=draw.paintFront??paintFront;
 for(const [,,,name,w,h] of sites??[])if(w)signs[name]=paint(name,w,h);
 if(school)signs[school.name]=paint(school.name,school.width,school.height);
 const crossStreets=junctions.filter(([,name])=>/Grand|Prospect|Central|Wisconsin/.test(name));
 const model=(s)=>{
  const i=Math.max(0,Math.min(route.length-2,Math.floor(s/10))),u=s/10-i;
  const a=route[i],b=route[i+1];
  return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
 };
 // Keep the sunset in the west as the bluff road bends from north to west.
 const panorama=sites?1:1.5;
 let local=false;
 let eye,fx,fy,cos,sin,distance;
 const cache=new Map();
 function begin(s){
  distance=s;eye=model(s);cache.clear();
  const a=model(s-10),b=model(s+10),len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  fx=(b[0]-a[0])/len;fy=(b[1]-a[1])/len;
  // Once controls close, pan toward the south-facing view from the road.
  const u=Math.min(1,Math.max(0,(s-(driveEnd??2700))/22.5)),angle=u*u*(3-2*u)*Math.PI/2;
  cos=Math.cos(angle);sin=Math.sin(angle);
 }
 function project(x,y,z){
  if(local)return [x,y,z];
  if(Math.abs(z)<3&&distance<=(driveEnd??2700))return [x,y,z];
  let q=cache.get(z);
  if(!q){
   const p=model(distance+z),dx=p[0]-eye[0],dy=p[1]-eye[1];
   q=[dx*fy-dy*fx,p[2]-eye[2],dx*fx+dy*fy,1,0];
   // Rotate each slice along its local tangent, including the Grand Blvd bend.
   if(z!==0){
    const a=model(distance+z-6),b=model(distance+z+6),u=b[0]-a[0],v=b[1]-a[1],len=Math.hypot(u,v);
    q[3]=(u*fx+v*fy)/len;q[4]=(v*fx-u*fy)/len;
   }
   cache.set(z,q);
  }
  const right=x*q[3]+q[0],ahead=q[2]+x*q[4];
  return [right*cos+ahead*sin,y+q[1],ahead*cos-right*sin];
 }
 function sky(c,w,h,horizon){
  const g=c.createLinearGradient(0,0,0,horizon+26);
  for(const [v,col] of [[0,'#101e36'],[.36,'#344267'],[.69,'#ae6570'],[.89,'#ffab6e'],[1,'#f9c78a']])g.addColorStop(v,col);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.fillStyle='#ffdf9f';c.beginPath();c.arc(w*.68/panorama,horizon-18,w*.067/panorama,0,Math.PI*2);c.fill();
  for(let i=0;i<25;i++){
   c.fillStyle=i%2?'#ffd2a931':'#4d426540';
   c.beginPath();c.ellipse((i*153)%w,horizon*(.5+(i*31%42)/100),w*(.045+(i%6)*.03),1+i%4,-.03,0,Math.PI*2);c.fill();
  }
  for(let j=0;j<3;j++){
   c.fillStyle=['#815565','#514459','#263444'][j];c.beginPath();c.moveTo(-6,h);
   for(let x=-6;x<=w+6;x+=6){
    const y=horizon-6+j*9+Math.sin(x*.019+j*2)*6+Math.sin(x*.063)*2;
    c.quadraticCurveTo(x,y-4-Math.sin(x*7)*3,x+5,y);
   }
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
 // Cars in the lots face the street. They are scenery only. Keep the
 // moving obstacles visually distinct and on their existing timing.
 function parked(x,z,color){
  if(z>76)return car(x,z,true,color);
  const side=Math.sign(x),nose=x-side*2.16,near=z-.91;
  plane(x-2.3,x+2.3,z-1.05,z+1.05,.026,'#151924aa',.07);
  box(x,.27,z,4.3,.72,1.8,[color,color,color]);
  const glass='#243545',left=x-1.52,right=x+1.52;
  polygon([[left,.98,near],[left+.64,1.58,near+.15],[right-.64,1.58,near+.15],[right,.98,near]],glass);
  box(x,.99,z,.11,.59,1.55,steel);
  plane(x-.88,x+.88,z-.76,z+.76,1.59,color,1);
  polygon([[x-1.52*side,.99,near],[x-.88*side,1.58,near+.15],[x-.88*side,1.58,z+.76],[x-1.52*side,.99,z+.91]],'#405369');
  box(nose,.34,z,.14,.14,1.84,steel);
  box(nose,.62,z,.09,.23,.84,steel);
  for(const end of [-1,1]){
   box(nose,.67,z+end*.66,.12,.18,.36,cream);
   const axle=x+end*1.39;
   box(axle,.03,z,.58,.55,1.89,['#151923','#252630','#14141a']);
   box(axle,.16,z-.97,.3,.28,.04,steel);
  }
 }
 function signal(z,name){
  for(const side of [-1,1]){
   box(side*5.4,0,z,.18,6.71,.18,steel);
   box(side*3.35,6.38,z,4.25,.25,.17,steel);
   box(side*2.4,5.06,z,.58,1.33,.36,steel);
   for(let j=0;j<3;j++)box(side*2.4,5.18+.39*j,z-.2,.29,.27,.08,j===0?['#69ffb3','#8affe2','#56cead']:['#161c22','#323534','#172a27']);
   glow(side*2.4,5.29,z-.31,.46,.42);
  }
  box(0,6.5,z,6.4,1.32,.24,cream);
  box(0,6.57,z-.14,6.25,1.18,.1,['#116048','#298273','#123739']);
  worldText(name,0,6.91,z-.28,sites?Math.min(.82,9/name.length):.79,'#fffde2','Arial');
 }
 // Facades use the measured center station and side. Compress the parking
 // setbacks for the cart's field of view, retaining room for the foreground.
 const frontage={
  "Emo's":{offset:11.4,width:11.5,height:11.4,lot:13},
  Walgreens:{offset:18,width:23,height:8.45,lot:24},
  'Alwan & Sons':{offset:17.6,width:22,height:9.35,lot:22},
  LaGondola:{offset:16.7,width:15.7,height:5.87,lot:16},
  Crusens:{offset:13.3,width:18.8,height:9.4,lot:18}
 };
 const lots=buildings.filter(b=>frontage[b[5]]);
 function besideLandmark(s,side,padding){
  return lots.some(([at,r,,,,name])=>Math.sign(r)===side&&Math.abs(s-at)<frontage[name].lot+padding);
 }
 function pylon(image,x,z,w,h,base){
  box(x,0,z,.32,base+.1,.32,['#171d29','#5d5258','#302835']);
  box(x,0,z,.64,.48,.65,['#8f7f76','#d7b893','#706263']);
  sprite(image,x,base,z,w,h);
 }
 function landmark(name,side,z){
  const {offset,width,height,lot}=frontage[name];
  const finish=name==='Crusens',stand=name==="Emo's";
  // Reveal the north elevation during the left pan. From the east, the
  // foreshortened gable sits farther back than the sign by the curb.
  const oblique=finish?cos:0,x=side*(offset+oblique*2.6);
  plane(side*5.75,side*(offset+width*.7),z-lot,z+lot,.003,'#51505d',.028);
  for(const end of [-1,1]){
   const entry=z+end*(lot-4);
   plane(side*4.36,side*6,entry-2,entry+2,.01,'#797377',.031);
  }
  // Leave the stand's walk-up counter and the path to the bar unobstructed.
  if(!stand){
   for(let i=-3;i<=3;i++){
    if(!i&&finish)continue;
    plane(side*6.4,side*10.7,z+i*3.2,z+i*3.2+.095,.01,'#cabe92',.035);
   }
   parked(side*8.7,z+8,'#983d3e');
   parked(side*8.7,z-8,'#526d89');
  }else{
   plane(-17,-6.8,z-4,z+5,.02,'#b6a390',.04);
   parked(-9,z+8,'#366888');
  }
  const span=width*(1-.23*oblique);
  // Keep the contact shadow along the bottom edge during the turn.
  const foot=(u,v)=>[x+u*cos-v*sin,.03,z+u*sin+v*cos];
  const half=span*.45;
  polygon([foot(-half,-.5),foot(half,-.5),foot(half,.4),foot(-half,.4)],'#241f2d60',.05);
  sprite(signs[name],x,0,z,span,height*(1-.09*oblique));
  if(finish)pylon(signs.marquee,-6.8,z+10.6,6.4,4.18,4.7);
  if(name==='LaGondola')pylon(signs.leonardosSign,-6.9,z+9,6.8,6.8,2.5);
 }
 function block([s,r,len,depth,id,name],z){
  const side=Math.sign(r),x=side*Math.max(8,Math.abs(r)*.42),w=Math.min(18,depth*.36),d=Math.min(27,len*.8);
  if(frontage[name])return landmark(name,side,z);
  const height=3.2+(id%3)*1.12;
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
 }
 // The two closest Peoria Stadium diamonds. The survey starts at the
 // backstop, then follows the two foul lines and the outfield arc.
 function ballfields(d){
  if(d<2350)return;
  plane(5.8,76,Math.max(-30,2546-d),195,-.04,'#4b6246',-.2);
  for(const [,outline] of diamonds){
   if(outline[0][0]-d>260)continue;
   const field=outline.map(([s,r])=>[r*.42,.014,s-d]);
   polygon(field,'#52794f',.022);
   const [x,,z]=field[0],a=field[1],b=field.at(-2);
   const point=(u,v)=>[x+(a[0]-x)*u+(b[0]-x)*v,.022,z+(a[2]-z)*u+(b[2]-z)*v];
   polygon([point(0,0),point(.4,0),point(.37,.23),point(.25,.36),point(0,.43)],'#b9774d',.023);
   polygon([point(.04,.04),point(.23,.04),point(.23,.23),point(.04,.23)],'#557649',.024);
   for(const [u,v] of [[0,0],[.26,0],[.26,.26],[0,.26]]){
    const [bx,,bz]=point(u,v);
    plane(bx-.35,bx+.35,bz-.5,bz+.5,.035,'#fff1cf',.026);
   }
   for(let i=1;i<field.length-2;i++){
    const [x0,,z0]=field[i],[x1,,z1]=field[i+1];
    if(Math.min(z0,z1)>170||Math.max(z0,z1)<-15)continue;
    polygon([[x0,0,z0],[x0,1.9,z0],[x1,1.9,z1],[x1,0,z1]],'#142f38a1');
    polygon([[x0,1.9,z0],[x0,2.03,z0],[x1,2.03,z1],[x1,1.9,z1]],'#ebbe62');
    for(let u=0;u<1;u+=.25)box(x0+(x1-x0)*u,0,z0+(z1-z0)*u,.1,2,.1,steel);
   }
  }
 }
 const northOnly=new Set(['Grand Blvd','Dayton Ave','Ashton Ave','Vincent Ave','Faber Ave','New York Ave']);
 function roadside(){
  const d=distance;
  for(let s=Math.floor((d-30)/5)*5;s<d+190;s+=5){
   const z=s-d,wooded=s<1230;
   for(const side of [-1,1]){
    plane(4.32*side,76*side,z,z+5,-.13,wooded?'#465745':'#4e5050',-.3);
    plane(4.36*side,5.7*side,z,z+5,-.03,wooded?'#817a6c':'#a99989',-.1);
    if(side>0&&s>=school.station-85&&s<1230)continue; // Clear the campus frontage.
    if(s>105&&s%20===0&&z>0&&!besideLandmark(s,side,0)){
     const h=9+((s/20+side)%5);
     // Canopy behind the lots, and well back of the ball fields.
     const setback=side>0&&s>2540?55:wooded?22:31;
     sprite(signs.trees,side*setback,0,z,h*1.82,h);
    }
    if(!wooded&&s%25===0&&s<2540&&!besideLandmark(s,side,6)&&!junctions.some(([at])=>Math.abs(s-at)<10)){
     plane(side*5.75,side*8,z-3,z+3,.009,'#68724f',.021);
     if(s%50===0&&!besideLandmark(s,side,52)){
      const h=3.25+(s/50+side)%3;
      sprite(signs.trees,side*11,0,z,h*1.8,h);
     }
    }
    if(!wooded&&s>1200&&s<2670&&s%30===0&&z<90&&!junctions.some(([at])=>Math.abs(s-at)<13)){
     // Parking is confined to the business frontage, away from crossings.
     const lot=buildings.find(([at,r,len,depth])=>Math.abs(at-s)<len*.55&&Math.sign(r)===side&&Math.abs(r)-depth/2>25&&Math.abs(r)<85);
     if(lot&&!besideLandmark(s,side,9)){
      for(let bay=-3;bay<=3;bay++)plane(side*6.7,side*11,z+bay*3,z+bay*3+.085,.012,'#b0a68f',.03);
      parked(side*8.8,z-1.5,side<0?'#5081a2':'#9c3932');
      parked(side*8.8,z+4.5,side<0?'#c48656':'#cfc2aa');
     }
    }
    if(wooded&&s>105&&s%15===0){
     const i=Math.abs(s/15)+(side<0?4:0);
     tree(side*(8+i%6),z,i);tree(side*(15+i%9),z+5,i+2);
    }
    if(s%45===0&&s>0&&s<2670&&!crossStreets.some(([at])=>Math.abs(s-at)<14)&&!besideLandmark(s,side,35)){
     box(side*5.5,0,z,.11,6.4,.12,steel);
     box(side*4.88,6.36,z,1.4,.1,.22,steel);
     box(side*4.23,6.22,z,.63,.14,.28,cream);glow(side*4.22,6.22,z,1.8,.72);
    }
   }
  }
  const schoolZ=school.station-d;
  if(schoolZ> -24&&schoolZ<165){
   const side=Math.sign(school.offset);
   for(let i=-25;i<15;i+=5)plane(5.7*side,42*side,schoolZ+i,schoolZ+i+5,-.04,'#71804b',.01);
   plane(5.7*side,14*side,schoolZ-3,schoolZ+1,.005,'#ccad8c',.03);
   sprite(signs[school.name],side*(11+school.width/2),0,schoolZ,school.width,school.height);
  }
  ballfields(d);
  for(const [at,name] of junctions){
   const z=at-d;if(z<-20||z>170)continue;
   const light=crossStreets.some(([s])=>s===at),span=light?7.8:3.4;
   plane(northOnly.has(name)?-4.35:-46,name==='Indiana Ave'?4.35:46,z-span,z+span,.013,'#424650',.035);
   if(!light)continue;
   for(const side of [-1,1]){
    for(let k=-8;k<=8;k++)plane(k*.52-.15,k*.52+.15,z+side*span-.9,z+side*span+.9,.018,'#f9edc8',.05);
    if(side>0||!northOnly.has(name))plane(side*6,side*36,z-.1,z+.1,.016,'#e8b967',.04);
   }
   for(const side of [-1,1]){
    if(side<0&&northOnly.has(name))continue;
    for(const end of [-1,1]){
     const corner=z+end*(span+1.8);
     box(side*6.3,0,corner,.17,3,.17,steel);
     box(side*6.3,2.45,corner,.58,.73,.46,steel);
     box(side*6.3,2.64,corner-.26,.31,.35,.07,['#ee7946','#ffac63','#8f4834']);
     plane(side*6.8,side*9.8,corner,corner+end*6,.017,'#748053',.05);
    }
    for(let stripe=-6;stripe<=6;stripe++)plane(side*4.7,side*6.1,z+stripe*.94,z+stripe*.94+.42,.02,'#f5ddad',.06);
   }
   if(z+span>4)signal(z+span+1,name.includes('Wisconsin')?'Wisconsin Ave':name.split(' / ')[0]);
  }
  for(const b of buildings){
   const z=b[0]-d;if(z>145||z< -24)continue;
   block(b,z);
  }
 }
 // The west leg is scenery only. Draw its independently surveyed coordinates
 // in camera space so it continues straight as the cart turns north.
 function westLeg(){
  const surface=route[305][2]-eye[2]-.05;
  const point=([x,y],offset)=>[(x-eye[0])*fy-(y+offset-eye[1])*fx,surface,(x-eye[0])*fx+(y+offset-eye[1])*fy];
  local=true;
  for(let i=1;i<mainContinuation.length;i++){
   const a=mainContinuation[i-1],b=mainContinuation[i];
   for(const [r,w,color] of [[-5.7,5.7,'#a89684'],[-4.4,4.4,'#313843'],[-.13,.13,'#d7b268']])
    polygon([point(a,r),point(b,r),point(b,w),point(a,w)],color,-.05+r*.001);
  }
  local=false;
 }
 function mainStreet(){
  const d=distance;
  for(let at=Math.floor((d-25)/5)*5;at<d+185;at+=5){
   const z=at-d;
   for(const side of [-1,1]){
    const park=at>3048&&side>0,woods=at>3270&&side<0&&at<3570;
    const green=park||woods||at>2412&&at<3030||at>855&&at<1420;
    const inTurn=Math.abs(at-3049)<24;
    plane(side*4.32,side*(inTurn?13:65),z,z+5,-.11,green?'#44523f':'#534e50',-.3);
    plane(side*4.36,side*5.7,z,z+5,-.03,park||woods?'#797251':'#ac9b89',-.1);
    if(inTurn||at<0||junctions.some(([m,,dir])=>(!dir||dir===side)&&Math.abs(m-at)<10))continue;
    if((park||woods)&&at%15===0){
     const h=9+at/15%4;
     sprite(signs.trees,side*(park&&at>3400?34:19),0,z,h*1.82,h);
     if(woods||at<3370)tree(side*(8+at%4),z,at/5);
    }else if(green&&at%30===0&&Math.abs(at-2412)>45&&at<3570)tree(side*7.2,z,at/5+side);
    if(at%45===0&&!park&&!woods&&at<3030&&z<92&&Math.abs(at-2412)>36){
     box(side*5.48,0,z,.12,5.8,.12,steel);
     box(side*5.48,5.65,z,.42,.7,.42,cream);glow(side*5.48,6,z,1.35,.68);
    }
   }
  }
  for(const [at,name,side,,light] of junctions){
   const z=at-d;if(z< -20||z>150)continue;
   const span=light?6.5:3.3;
   if(name==='Farmington Rd'){
    // Main continues west at the signal. The playable strip follows the right arm.
    westLeg();
    if(z>10)signal(z-6,'Farmington Rd ↱');
    continue;
   }
   plane(side>0?4.32:-39,side<0?-4.32:39,z-span,z+span,.013,'#424650',.035);
   if(light){
    for(const end of [-1,1]){
     for(let i=-7;i<=7;i++)plane(i*.56-.17,i*.56+.17,z+end*span-.85,z+end*span+.85,.02,'#f3e7cd',.05);
     plane(end*6,end*38,z-.11,z+.11,.017,'#e8b967',.04);
    }
    if(z+span>4)signal(z+span+1,name);
   }else if(z<75){
    const x=(side||1)*5.65;
    box(x,0,z+4,.08,3.15,.08,steel);
    box(x,2.74,z+4,3.2,.71,.13,['#15644d','#24866d','#0e3e34']);
    worldText(name,x,2.94,z+3.88,.4,'#fff');
   }
  }
  for(const [at,r,len,depth,id,levels] of buildings){
   const z=at-d;if(z< -20||z>145)continue;
   const side=Math.sign(r),w=Math.min(17,depth*.45),l=Math.min(42,len*.84);
   const x=side*(Math.max(6.4,(Math.abs(r)-depth*.5)*.6)+w/2);
   const h=levels?Math.min(35,levels*3.15):at<840&&len>=10?8+id%9:4+id%4;
   const brick=['#aa7255','#936457','#76585b','#b69478','#835957','#886b64'][id%6];
   box(x,0,z,w,h,l,[brick,'#5d5259','#684b4c']);
   box(x,h,z,w+.17,.31,l+.15,['#513e42','#b39981','#846d63']);
   if(z>82||Math.abs(r)>47)continue;
   const edge=x-side*(w/2+.04);
   for(let y=1;y<h-1;y+=3.22){
    const glass=(id+Math.floor(y))%3===0?cream:['#374455','#636076','#44495a'];
    box(x,y,z-l/2-.05,w*.72,1.43,.12,glass);
    for(const k of [-1,0,1])box(edge,y,z+k*l*.285,.14,1.52,l*.18,glass);
   }
   if(at>1430&&at<2400&&Math.abs(r)<31)box(edge,2.85,z,1.3,.43,l*.8,['#623e46','#c2734a','#7a4244']);
  }
  // Face the illustrated frontages toward the camera. Ground the signs at
  // their mapped station, with setbacks scaled for the three-lane view.
  for(const [at,r,,name,w,h] of sites){
   const z=at-d;if(z< -22||z>146)continue;
   const side=Math.sign(r);
   if(name==="Duck's"){
    for(const dz of [-11,-5,4,10])sprite(signs.trees,-27,0,z+dz,21,13);
    plane(-31,-5.72,z-13,z+12,.006,'#504b49',.04);
    sprite(signs[name],-16,0,z,16,8);
   }else if(name==='One World'){
    sprite(signs[name],11.9,0,z,12,9.6);
   }else if(name==='Harper Hall'){
    sprite(signs[name],-16.4,0,z,21,18);
    sprite(signs.gateway,-11.4,0,z-38,11.6,5.8);
   }else{
    // Leave room to see the next storefront past the Madison marquee.
    const edge=side*(name==='Madison'?10:6),x=edge+side*w/2;
    const depth=name==='Madison'?6:Math.min(19,w*.85),glass=name==='Becker';
    const wall=glass?'#244764':name==='Père Marquette'?'#603937':'#785754';
    plane(edge,edge+side*w,z-1,z+depth,.01,'#2a1f2b66',.04);
    polygon([[edge,0,z],[edge,h*.91,z],[edge,h*.91,z+depth],[edge,0,z+depth]],wall);
    if(z<75)for(let y=1;y<h*.9-1.5;y+=3.15){
     for(let i=1;i<depth-2;i+=3.4){
      polygon([[edge,y,z+i],[edge,y+1.6,z+i],[edge,y+1.6,z+i+2],[edge,y,z+i+2]],glass?'#5688a0':'#383342');
     }
    }
    sprite(signs[name],x,0,z,w,h);
   }
  }
 }
 return {begin,project,sky,roadside:sites?mainStreet:roadside,car,panorama,
  get pan(){return sites?0:Math.min(panorama-1,Math.max(0,Math.atan2(fy,-fx)*.44));},
  get caption(){
   if(school)return distance>school.station-110&&distance<school.station-6?'Washington School →':'';
   if(distance>700)return '';
   // Identify the closest visible frontage on each side in the existing HUD.
   let left='',right='';
   for(const [at,r,,name] of sites){
    if(at>distance+105)break;
    if(at<distance+16)continue;
    if(r<0&&!left)left='← '+name;
    if(r>0&&!right)right=name+' →';
   }
   return left&&right?left+' · '+right:left||right;
  }
 };
}
