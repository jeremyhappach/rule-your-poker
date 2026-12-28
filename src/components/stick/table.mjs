import {guide,W,H,seven,pockets} from '../../lib/stick/engine.mjs'

export const edge=92
const tau=Math.PI*2
export const colors=['#fffaea','#ffbf02','#205bdb','#eb3424','#7334b8','#f56b0e','#008855','#a52e3b','#12161a']
function disk(c,x,y,r,fill,stroke,width=2){
 c.beginPath();c.arc(x,y,r,0,tau)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function rect(c,x,y,w,h,r,fill,stroke,line=2){
 c.beginPath();c.roundRect(x,y,w,h,r)
 c.fillStyle=fill;c.fill()
 if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
}
function gradient(g,...stops){
 stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));return g
}
function path(c,points,stroke,width){
 c.beginPath()
 for(const [x,y] of points)c.lineTo(x,y)
 c.lineWidth=width;c.strokeStyle=stroke;c.stroke()
}
function cabinet(table){
 const bar=table===seven
 const surface=document.createElement('canvas')
 surface.width=W+2*edge;surface.height=H+2*edge
 const c=surface.getContext('2d')
 c.translate(edge,edge)
 const gold=gradient(c.createLinearGradient(0,0,880,1800),'#ffdf92','#7f4819','#ffdd88','#985520','#ffe6ac')
 const wood=gradient(c.createLinearGradient(-90,0,1090,330),'#27110d','#71351b','#33170f','#813e1e','#46200f','#251209')
 rect(c,-89,-89,W+178,H+178,110,'#130a06',gold,5)
 rect(c,-80,-80,W+160,H+160,102,wood,'#b07132',4)
 let seed=797
 const random=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296)
 for(let i=0;i<170;i++){
  const x=random()*1180-90
  path(c,[[x,-70],[x+random()*20,420],[x-7,1500],[x+10,2070]],'#00000013',random()*3)
 }
 rect(c,-37,-37,W+74,H+74,66,'#03291f',gold,5)
 rect(c,-11,-11,W+22,H+22,48,gradient(c.createRadialGradient(480,940,110,500,970,1190),'#10815e','#096449','#044534'))
 for(let i=0;i<65000;i++){
  c.fillStyle=i%2?'#ffffff0b':'#002c251c'
  c.fillRect(random()*W,random()*H,2,2)
 }
 c.save();c.translate(500,1000);c.rotate(-.14)
 c.textAlign='center';c.fillStyle='#bfffe316'
 c.font='italic 900 76px Georgia';c.fillText('Shootin’ Stick',0,0)
 c.font='600 23px Georgia';c.fillText('P  •  T  O  W  N     P  O  K  E  R',0,52)
 c.restore()
 for(const y of [500,1500])disk(c,500,y,8,'#fff5cb55')
 for(const [x,y,angle] of [[0,0,0],[W,H,Math.PI],[W,0,Math.PI/2],[0,H,-Math.PI/2]]){
  c.save();c.translate(x,y);c.rotate(angle)
  for(let k=0;k<(angle===0||angle===Math.PI?1:2);k++){
   const offset=k*1000
   c.save();c.translate(offset,0)
   c.shadowColor='#001e1caa';c.shadowBlur=14;c.shadowOffsetY=7
   const long=angle!==0&&angle!==Math.PI
   const left=long&&k===1?table.side:table.corner,right=long&&k===0?table.side:table.corner
   const depth=bar?W*1.875/39:33
   const cut=lip=>bar?depth*Math.tan((lip===table.side?14:52)*Math.PI/180):27
   c.beginPath();c.moveTo(left-cut(left),-depth);c.lineTo(W-right+cut(right),-depth)
   c.lineTo(W-right,0);c.lineTo(left,0);c.closePath()
   c.fillStyle=gradient(c.createLinearGradient(0,-34,0,2),'#093b27','#248759','#0d5f41','#083727');c.fill()
   c.shadowBlur=c.shadowOffsetY=0
   path(c,[[left-cut(left)+2,1-depth],[W-right+cut(right)-2,1-depth]],'#bbe5aa72',3)
   for(let j=1;j<4;j++){
    const dx=j*250
    c.beginPath();c.moveTo(dx-9,-55);c.lineTo(dx,-67);c.lineTo(dx+9,-55);c.lineTo(dx,-46);c.closePath();c.fillStyle=gold;c.fill()
   }
   c.restore()
  }
  c.restore()
 }
 for(const [x,y] of pockets){
  const radius=bar?(y===H/2?table.side-9:table.corner-12):y===1000?46:51
  disk(c,x,y,radius+6,'#1b0f0b',gold,5)
  disk(c,x,y,radius,gradient(c.createRadialGradient(x,y,9,x,y,radius),'#010404','#030809','#291c13','#100907'))
 }
 return surface
}
const beds=new Map()
export function draw(canvas,{balls,angle,table=seven,power=0,spin=[0,0],aim=false,call,head=false,place=false}){
 if(!canvas||!balls)return
 const c=canvas.getContext('2d')
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height)
 const {R,scale}=table
 if(!beds.has(table))beds.set(table,cabinet(table))
 const bed=beds.get(table)
 c.drawImage(bed,0,0);c.translate(edge,edge)
 if(head){
  c.setLineDash([14,10]);path(c,[[0,1500],[W,1500]],'#d9ffda77',3);c.setLineDash([])
 }
 if(call&&pockets[call.pocket]){
  const [x,y]=pockets[call.pocket]
  disk(c,x,y,60*scale,null,'#ffe285',8)
 }
 const cue=balls[0]
 let first=0
 if(cue&&aim&&!place){
  const [x,y]=cue,g=guide(balls,angle,table)
  first=g.first
  c.setLineDash([17,13])
  path(c,[[x,y],[g.x,g.y]],'#ffffffcf',4);c.setLineDash([])
  disk(c,g.x,g.y,R,'#ffffff1a','#fffbd8',3)
  c.save();c.translate(x,y);c.rotate(angle);c.translate(-R-(9+power*255)*scale,0)
  // A 58-inch cue with a half-inch tip. The table frame clips the butt.
  if(table===seven)c.scale(58*W/39/840,scale)
  c.shadowColor='#001b1b88';c.shadowBlur=9;c.shadowOffsetY=6
  c.beginPath();c.moveTo(0,-5);c.lineTo(-840,table===seven?-12.5:-16);c.lineTo(-840,table===seven?12.5:16);c.lineTo(0,5);c.closePath()
  c.fillStyle=gradient(c.createLinearGradient(0,-11,0,11),'#7f421c','#f5c780','#fff4c1','#b36e33','#613413');c.fill()
  c.clip();c.shadowBlur=c.shadowOffsetY=0
  rect(c,-840,-18,400,36,0,'#391a12')
  for(const x of [-808,-495,-470,-448])rect(c,x,-16,7,32,0,'#edbc65')
  rect(c,-28,-7,28,14,0,'#f7edcf');rect(c,-7,-7,7,14,0,'#4aa2aa')
  c.restore()
 }
 balls.forEach((p,i)=>{
  if(!p)return
  const [x,y]=p
  if(i&&i===first)disk(c,x,y,R+10,null,'#edffbb',4)
  if(i===call?.ball||(!i&&place))disk(c,x,y,R+6,null,'#ffcc43',5)
  c.save();c.translate(x,y)
  disk(c,2*scale,6*scale,R+1,'#001a1a7a')
  const color=colors[i>8?i-8:i]
  disk(c,0,0,R,i>8?'#fff9e8':color)
  c.clip()
  if(i>8)rect(c,-R,-13*scale,R*2,26*scale,0,color)
  if(i){
   disk(c,0,0,12.8*scale,'#fff9e9')
   c.fillStyle='#101219';c.font='900 '+21*scale+'px Arial';c.textAlign='center';c.textBaseline='middle'
   c.fillText(String(i),0,scale,23*scale)
  }
  disk(c,0,0,R,gradient(c.createRadialGradient(-5,-7,1,0,0,R),'#fff0','#fff0','#00000010','#00000060'))
  disk(c,-8*scale,-13*scale,4*scale,'#ffffffb0')
  if(!i&&aim&&Math.hypot(...spin)>.01)disk(c,spin[0]*15*scale,spin[1]*15*scale,3.7*scale,'#ce3030')
  c.restore()
 })
}
