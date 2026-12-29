// Original elevations. Paint once per course, never in the animation loop.
// The canvas aspect ratio is also the aspect ratio of its world-space sprite.
export function paintFront(name,width,height,restored){
 if(typeof document==='undefined')return null;
 const image=restored??document.createElement('canvas');
 if(!restored)image.addEventListener('contextrestored',()=>paintFront(name,width,height,image));
 image.width=480;
 image.height=Math.round(480*height/width);
 const c=image.getContext('2d'),h=image.height;
 const ivory='#ffeac1',gold='#ffc876',ink='#192336',red='#bd3934',blue='#27549b';
 function rect(x,y,w,d,color){c.fillStyle=color;c.fillRect(x,y,w,d);}
 function text(label,x,y,size,color,max=460,font='Arial'){
  c.fillStyle=color;c.font='bold '+size+'px '+font;c.textAlign='center';
  c.fillText(label,x,y,max);
 }
 function line(x,y,u,v,color,w=3){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=color;c.stroke();
 }
 function wash(y,end,top,base){
  const g=c.createLinearGradient(0,y,0,end);
  g.addColorStop(0,top);g.addColorStop(1,base);return g;
 }
 function bays(x,y,w,d,cols,rows,trim,light=gold,pad=5){
  const a=w/cols,b=d/rows;
  rect(x,y,w,d,trim);
  const glass=wash(y,y+d,'#61809a','#1b2e42');
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const l=x+i*a+pad,t=y+j*b+pad;
   rect(l,t,a-pad*2,b-pad*2,ink);
   rect(l+2,t+3,a-pad*2-4,b-pad*2-5,(i+3*j)%7<2?light:glass);
   rect(l,t+b*.32,a-pad*2,2,trim);
   rect(l,t+b-pad*2-2,a-pad*2,3,'#fbd69a77');
  }
 }
 function bulbs(y){
  for(let i=15;i<475;i+=16)rect(i,y,7,6,ivory);
 }
 function doors(){
  bays(6,h-108,468,108,6,1,ink,gold,5);
  rect(171,h-106,138,106,'#322b33');
  bays(177,h-102,126,94,2,1,'#745645',gold,4);
  rect(231,h-48,17,6,ivory);
 }
 if(name==='Apollo'){
  rect(6,8,468,h-8,'#8b503e');
  rect(4,8,472,16,ink);bulbs(13);
  bays(21,41,438,h-222,6,1,'#b87955',gold,9);
  doors();
  rect(10,h-180,460,81,'#4d302c');
  rect(1,h-179,478,65,'#321d27');
  rect(13,h-114,454,13,gold);
  text('A P O L L O',240,h-128,50,ivory,420,'Georgia');
  bulbs(h-177);bulbs(h-121);
  for(const x of [48,420])rect(x,h-104,13,104,ivory);
 }else if(name==='Courthouse'){
  // Limestone screen, narrow staggered openings, recessed ground level.
  rect(12,40,456,h-40,ink);
  bays(36,h-76,408,76,12,1,'#737581',ivory,3);
  rect(2,31,476,h-107,wash(31,h-76,'#f6dcb2','#b28f78'));
  for(let i=0;i<24;i++){
   rect(7+i*19.5,37,3,h-114,'#a9846b');
   for(let j=0;j<5;j++)rect(11+i*19.5,47+j*44+(i%2)*9,9,26,(i+j)%6?ink:ivory);
  }
  rect(6,23,468,9,ivory);rect(142,0,165,22,'#bcb09b');
  rect(12,h-105,456,42,'#51463f');
  text('PEORIA COUNTY',240,h-72,39,ivory,438,'Georgia');
 }else if(name==='416 Main'){
  rect(20,30,440,h-30,'#ccb392');
  bays(38,68,404,h-220,10,12,'#bba58b',ivory);
  for(const x of [12,67,393,448])rect(x,45,19,h-149,'#f2d5a5');
  for(const y of [18,45,h-157])rect(2,y,476,16,'#ebc799');
  doors();
  rect(5,h-145,470,44,'#765d4e');
  text('416  MAIN',240,h-110,42,ivory,442,'Georgia');
 }else if(name==='Becker'){
  // Blue curtain wall with stepped shoulders.
  for(const [x,y,w,n] of [[6,132,468,10],[57,74,366,8],[132,6,216,5]]){
   rect(x,y,w,h-y,'#173952');
   bays(x+4,y+13,w-8,h-y-50,n,14,'#254967','#9fd6e7',2);
   rect(x,y,w,7,'#a5dbea');rect(x+2,y,4,h-y,'#92bcc6');
  }
  rect(9,h-65,462,65,ink);text('401  MAIN',240,h-18,45,ivory);
 }else if(name==='Père Marquette'){
  const brick='#854739';
  rect(9,101,462,h-101,brick);
  bays(15,123,450,h-262,9,11,brick,ivory,9);
  for(const y of [96,112,241,h-142])rect(4,y,472,9,'#e5af7c');
  for(let x=22;x<474;x+=47)line(x,103,x,50,ink,4);
  rect(8,53,464,43,'#362632');rect(154,10,172,45,'#362632');
  c.shadowColor='#ff3133';c.shadowBlur=12;
  text('HOTEL',240,47,42,'#ff7963');
  text('PERE MARQUETTE',240,89,51,'#ff7764');
  c.shadowBlur=0;
  doors();rect(0,h-137,480,36,'#432634');bulbs(h-112);
 }else if(name==='Madison'){
  rect(7,12,466,h-12,'#f4dcb8');
  for(const x of [36,425])rect(x,25,17,h-106,'#ccad83');
  for(const x of [136,240,344]){
   c.fillStyle=ink;c.beginPath();c.arc(x,91,38,Math.PI,2*Math.PI);c.fill();
   rect(x-38,91,76,66,ink);rect(x-34,157,68,7,'#dcb176');
   rect(x-38,192,76,h-370,ink);
  }
  for(let x=71;x<410;x+=10)rect(x,h-220,4,45,ink);
  rect(67,h-222,346,5,ink);
  doors();rect(2,h-181,476,73,'#255143');
  rect(8,h-161,464,44,red);
  text('M A D I S O N',240,h-124,44,ivory,428,'Georgia');bulbs(h-177);bulbs(h-115);
 }else if(name==='Washington School'){
  // The long classroom wing sits behind a taller brick block and blue entry.
  rect(5,15,156,h-15,'#8e4838');
  for(let y=20;y<h;y+=7)rect(6,y,154,1,'#b26a51');
  rect(0,8,166,10,'#5d4c46');
  rect(145,45,331,h-45,'#c9ab89');rect(137,39,343,11,ivory);
  bays(159,72,300,51,9,1,'#ecd6b4',gold,3);
  rect(25,79,184,h-79,'#bea992');
  bays(51,99,121,h-99,4,1,blue,ivory,3);
  rect(11,68,208,19,'#ebd5b4');rect(9,85,209,6,ink);
  for(const x of [23,199])rect(x,88,5,h-88,blue);
  line(220,h-9,360,h-9,blue);line(220,h-28,360,h-28,blue);
  for(let x=220;x<=360;x+=35)rect(x,h-28,3,28,blue);
  rect(8,24,313,36,'#17365f');
  text('RESERVOIR GIFTED ACADEMY',165,50,25,ivory,301);
 }else{
  const hoops=name==='Hoops',coffee=name==='Intuition';
  rect(5,5,470,h-5,coffee?'#c18c69':hoops?'#e8d4a8':'#823c37');
  bays(20,19,440,h-201,5,1,hoops?'#e4c7a3':'#573637',gold,7);
  doors();
  rect(0,h-174,480,74,coffee?'#183f40':hoops?'#872d21':'#1e192f');
  if(hoops){
   text('HOOPS',165,h-128,54,ivory,300);
   text('P U B   &   P I Z Z A',165,h-105,22,gold);
  }else if(coffee){
   text('INTUITION',240,h-128,49,ivory,416,'Georgia');
   text('C O F F E E',240,h-105,23,ivory);
  }else{
   c.shadowColor='#ff2863';c.shadowBlur=10;
   text('NEON BISON',240,h-121,51,'#ffb2ad');
   c.shadowBlur=0;
   for(const y of [h-170,h-108])rect(10,y,460,4,'#66e6e8');
  }
 }
 return image;
}
