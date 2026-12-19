export function illustrate(canvas,id,mul){
  const ctx=canvas.getContext('2d'),tau=Math.PI*2;
  ctx.setTransform(canvas.width/150,0,0,canvas.height/120,0,0);
  const tee=id==='tee',sand=['good','settled','buried'].includes(id),rough=['light','medium','heavy'].indexOf(id)+1;
  let seed=3581;
  const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
  const stops=(g,v)=>{v.forEach((c,i)=>g.addColorStop(i/(v.length-1),c));return g};
  const grad=(y,y2,...v)=>stops(ctx.createLinearGradient(0,y,0,y2),v);
  const oval=(x,y,rx,ry,color,rot=0)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot,0,tau);ctx.fillStyle=color;ctx.fill()};
  const shape=(path,col)=>{ctx.fillStyle=col;ctx.fill(new Path2D(path))};
  const rect=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
  const blade=(x,y,h,w,k,co)=>{
   ctx.beginPath();ctx.moveTo(x-w*.5,y);ctx.quadraticCurveTo(x-w*.5+k*.12,y-h*.64,x+k,y-h);
   ctx.quadraticCurveTo(x+w*.65+k*.25,y-h*.60,x+w*.5,y);ctx.fillStyle=co;ctx.fill()
  };
  const sandGrain=(n,y0)=>{for(let j=0;j<n;j++){
   const x=rand()*150,y=y0+(120-y0)*rand(),s=.15+rand()*.85;
   oval(x,y,s*1.45,s,(j%3)?'#8f571e39':'#fff1b49c')
  }};
  const cy=tee?39:sand?(id==='good'?56:id==='settled'?65:72+(52-mul)*.35):58+rough*2;
  const radius=tee?31:sand?31:35;
  if(sand){
   rect(0,0,150,120,grad(0,120,'#b98649','#f3d094','#efbd76','#d79954'));
   for(let j=0;j<7;j++)oval(120-j*11,j*9,80,2.4,'#f9dfab57',-.19);
   sandGrain(1550,0);
   if(id!=='good'){
    const buried=id==='buried';
    oval(75,73,buried?66:52,buried?39:24,grad(32,110,'#ffedb3','#ce8c3e','#8d5429'));
    oval(75,70,buried?59:46,buried?32:21,grad(40,96,'#643812','#b87333','#f1bd65'));
    for(let j=0;j<280;j++){
     const t=rand()*tau,d=rand()*10,rx=(buried?58:45)+d,ry=(buried?31:19)+d;
     oval(75+Math.cos(t)*rx,70+Math.sin(t)*ry,rand()*3+.5,rand()*1.8+.35,rand()>.5?'#ffe197':'#c8883e')
    }
   }
  }else{
   rect(0,0,150,120,grad(0,65,'#559cc1','#ffde9b','#658c31'));
   shape('M0 28 Q33 12 85 26 T150 16 V46 H0Z','#70875a');
   for(let j=0;j<140;j++)oval(rand()*150,36+rand()*7,rand()*12+5,rand()*13+9,grad(17,44,['#949938','#83782c','#d5b944','#8d9527'][j%4],'#1e421e'));
   rect(0,39,150,81,grad(39,120,'#b2c248','#7da52b','#507e1c'));
   for(let j=-2;j<11;j++)shape('M'+(j*18-10)+' 39 l10 0 '+(j*11+1)+' 81 -16 0Z','#eff6672f');
   for(let j=0;j<3000;j++){let y=40+rand()*80;oval(rand()*150,y,.3+rand()*.58,.3+rand()*.83,rand()>.5?'#173c1532':'#e6ec7657',rand()-.5)}
   const heights=[1.4,16,40,60];
   for(let j=0;j<(rough===0?0:rough===1?150:400);j++){
    const h=heights[rough]*(.33+.99*rand()),y=58+rand()*40;
    blade(rand()*150,y,h,2+4*rand(),(rand()-.5)*h*.75,['#173f17','#3e6716','#799726','#2b5e1c','#9bb334'][j%5])
   }
  }
  if(!sand||id==='good'){
   ctx.save();ctx.translate(83,tee?100:cy+radius-2);ctx.scale(tee?.6:1,.24);
   oval(0,0,47,47,stops(ctx.createRadialGradient(0,0,3,0,0,47),['#1a1b0ec9','#15190c88','#33231200']));ctx.restore();
   oval(77,tee?99:cy+radius-3,tee?9:26,tee?3:5,'#1c180e8e')
  }
  if(tee){
   shape('M58 66 L92 66 Q92 73 82 77 L78 103 L72 103 L68 77 Q58 74 58 66','#8e261e');
   shape('M60 67 L87 67 Q86 73 78 76 L75 98 L72 77 Q62 75 60 67','#fc5933');
   oval(75,67,16,3,'#ffb670');
  }
  ctx.save();ctx.translate(75,cy);ctx.scale(radius/35,radius/35);
  const sphere=stops(ctx.createRadialGradient(-13,-16,2,-4,-5,42),['#fffef1','#fffefa','#e9e9e6','#bec6d2','#68778d']);
  oval(0,0,35,35,sphere);
  for(let j=-5;j<=5;j++){
   const lat=j*.264,y=34*Math.sin(lat),r=33.6*Math.cos(lat),n=Math.round(7.7*Math.cos(lat));
   for(let i=-n;i<=n;i++){
    const lon=(i+(j%2?0:.5))*Math.PI/(2*n+1),x=r*Math.sin(lon);
    if(x*x+y*y>1100)continue;
    const skew=Math.max(.32,Math.cos(lon)),h=Math.cos(lat)*1.95;
    oval(x,y+.65,2.25*skew,h,'#ffffff69');oval(x,y,2.25*skew,h,'#52658045');
    oval(x+.35,y+.35,1.75*skew,h*.77,'#f4f7f866')
   }
  }
  ctx.restore();
  if(sand){
   if(id!=='good'){
    const lip=id==='buried'?65+(mul-48)*.38:84;
    ctx.save();ctx.beginPath();ctx.moveTo(10,70);ctx.bezierCurveTo(32,95,51,lip-8,74,lip);ctx.bezierCurveTo(105,lip+5,118,88,141,69);
    ctx.bezierCurveTo(131,124,20,126,10,70);ctx.closePath();ctx.clip();
    rect(0,0,150,120,grad(lip,112,'#ffe19e','#f0b869','#d29351','#ab6833'));sandGrain(1300,lip-7);ctx.restore();
    for(let j=0;j<105;j++){const x=rand()*70-35;oval(75+x,lip+rand()*8-3+Math.max(0,Math.abs(x)-23)*.5,rand()*2+.45,rand()*1.8+.33,j%3?'#eed097':'#b47935')}
   }
  }else{
   const count=[190,43,110,165][rough],hi=[2.8,17,30,46][rough]+(rough===3?(72-mul)*.45:0);
   for(let j=0;j<count;j++){
    const x=rand()*150,y=(tee?100:cy+radius-1)+rand()*15,h=(.34+.93*rand())*hi*(Math.abs(x-75)<18?.80:1.1),k=(rand()-.5)*h;
    blade(x,y,h,rough?3.5+rand()*3:2,k,grad(y-h,y,['#c7db45','#94cb37','#dbde53','#83b635'][j%4],['#234b0b','#214713','#3d7220'][j%3]))
   }
   if(rough)for(let j=0;j<85;j++)blade(rand()*150,118+rand()*8,hi*(.22+.55*rand()),3+rand()*4,(rand()-.5)*20,['#8eb72c','#497f17','#598c23','#9fbc34'][j%4])
  }
 }
