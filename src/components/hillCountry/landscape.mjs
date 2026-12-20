import {inside} from '../../lib/hillCountry/rules.mjs'

// Course-space details use stable positions across the map and the landing lens.
// The authored fairway, bunker, water and green paths are the clipping masks.
const tau=Math.PI*2
function seed(value){
  return ()=>((value=(Math.imul(1664525,value)+1013904223)>>>0)/4294967296)
}
function layer(n){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  return canvas
}
function dab(g,x,y,rx,ry,color,tilt=0){
  g.beginPath();g.ellipse(x,y,rx,ry,tilt,0,tau);g.fillStyle=color;g.fill()
}
function shade(g,x,y,r,colors){
  const v=g.createRadialGradient(x,y,0,x,y,r)
  colors.forEach((s,i)=>v.addColorStop(i/(colors.length-1),s))
  return v
}
const crowns=[]
function oak(index){
  if(crowns[index])return crowns[index]
  const v=layer(160),g=v.getContext('2d'),rand=seed(91+index*1329)
  const colors=[
    ['#182d1e','#32471c','#576329','#899338','#b9b44e','#d8cb73'],
    ['#152e23','#27482d','#486331','#718642','#9ba84f','#ced487'],
    ['#252719','#544a18','#856722','#ac8b35','#daaa45','#ffda78'],
    ['#102b26','#213f2c','#365c39','#54804a','#8da752','#b8c87b']
  ][index%4]
  const nodes=[]
  for(let i=0;i<29;i++){
    const theta=rand()*tau,r=rand()**.56*49
    nodes.push([80+Math.cos(theta)*r,80+Math.sin(theta)*r,13+rand()*16])
  }
  nodes.sort((a,b)=>a[0]+a[1]-b[0]-b[1])
  for(const [x,y,r] of nodes){
    dab(g,x,y,r,r*.91,colors[0])
    const lum=Math.min(3,Math.floor((x+y-40)/55))
    for(let j=0;j<64;j++){
      const theta=tau*rand(),f=rand()**.59
      const u=f*Math.sin(theta),w=f*Math.cos(theta)
      const light=Math.min(5,Math.max(0,Math.floor(.35+.74*lum+(u+w)*.96+rand()*1.9)))
      const size=1+rand()*r*.22
      dab(g,x+u*r,y+w*r,size,size*.84,colors[light],theta)
    }
  }
  for(let j=0;j<350;j++){
    const [x,y,r]=nodes[Math.floor(rand()*nodes.length)]
    const t=rand()*tau
    dab(g,x+r*Math.cos(t),y+r*Math.sin(t),.45+rand()*1.65,.8,j%3?'#fde78a60':'#101e20a8',t)
  }
  crowns[index]=v
  return v
}
let grain
function texture(){
  if(grain)return grain
  const im=layer(384),g=im.getContext('2d'),rand=seed(8564)
  const data=g.createImageData(384,384)
  for(let i=0;i<data.data.length;i+=4){
    const k=rand()
    data.data[i]=k>.5?255:25;data.data[i+1]=k>.5?246:37;data.data[i+2]=k>.5?179:12
    data.data[i+3]=Math.floor(52*Math.abs(k-.5))
  }
  g.putImageData(data,0,0)
  grain=im;return im
}

export function landscape(g,h){
  const rand=seed(45766)
  const fill=(path,color)=>{g.fillStyle=color;g.fill(path)}
  const edge=(path,width,color)=>{g.lineWidth=width;g.strokeStyle=color;g.stroke(path)}
  const clip=(path,paint)=>{g.save();g.clip(path);paint();g.restore()}
  const path=a=>{
    const v=new Path2D()
    a.forEach(([x,y],j)=>j?v.lineTo(x,y):v.moveTo(x,y));v.closePath();return v
  }
  function fringe(poly,width,colors){
    poly.forEach(([x,y],i)=>{
      const [u,v]=poly[(i+1)%poly.length],d=Math.hypot(u-x,v-y),theta=Math.atan2(v-y,u-x)
      for(let j=0;j<d;j+=.21+rand()*.35){
        const size=width*(.2+rand()*.8)
        dab(g,x+(u-x)*j/d,y+(v-y)*j/d,size*1.6,size*.61,colors[Math.floor(rand()*colors.length)],theta)
      }
    })
  }
  function speck(x,y,w,H,count,colors,size){
    for(let j=0;j<count;j++){
      const r=(rand()+.16)*size
      dab(g,x+rand()*w,y+rand()*H,r,r*(.25+rand()*.42),colors[j%colors.length],rand()*2)
    }
  }
  function bbox(a){
    const x=a.map(p=>p[0]),y=a.map(p=>p[1])
    return [Math.min(...x),Math.min(...y),Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y)]
  }
  g.save();g.lineJoin='round'
  g.fillStyle='#777533';g.fillRect(-800,-700,1600,1800)
  const bounds=path(h.bounds),fairway=path(h.fairway),green=path(h.green)
  fill(bounds,'#798832')
  for(let j=0;j<570;j++){
    const x=rand()*380-190,y=rand()*610-100,r=5+rand()*27
    const spot=shade(g,x,y,r,[['#4a591b95','#d9b85e6b','#3a4a1b5c','#dcba5b38'][j%4],'#929c3400'])
    dab(g,x,y,r,r,spot)
  }
  speck(-160,-50,320,500,18000,['#ffdf7752','#35491163','#e1bd515c','#6c663a6e'],.85)
  // A narrow limestone trail meanders outside the fairway.
  const trail=new Path2D('M-66 -23 C-68 72 -41 78 -51 150 S-76 229 -57 270 S-49 335 -42 359 S-35 412 65 407')
  edge(trail,5.5,'#65512f66');edge(trail,3.7,'#ad9157');edge(trail,2.9,'#e4c98c');edge(trail,.5,'#fff1bd')
  edge(fairway,6,'#384a1856');edge(fairway,3.9,'#708d29')
  fill(fairway,'#9eae39')
  clip(fairway,()=>{
    const v=g.createLinearGradient(-30,130,29,130)
    v.addColorStop(0,'#617824');v.addColorStop(.29,'#9eae3e');v.addColorStop(.76,'#abb544');v.addColorStop(1,'#87972e')
    g.fillStyle=v;g.fillRect(-90,0,180,445)
    for(let y=0;y<430;y+=16){
      const stripe=new Path2D('M-90 '+y+'q88 20 180 -5v8q-92 25 -180 5z')
      fill(stripe,'#f6ed8e41')
    }
    for(let j=-16;j<20;j++){
      const a=j*14
      g.fillStyle='#424f0c18';g.beginPath();g.moveTo(a,0);g.lineTo(a-80,440);g.lineTo(a-73,440);g.lineTo(a+7,0);g.fill()
    }
    for(const [x,y,r,ry,z] of h.terrain?.mounds??[]){
      dab(g,x+5,y+5,r,ry,shade(g,x+5,y+5,r,[z>0?'#ffe07861':'#384d2370','#80983b00']))
      dab(g,x-9,y-9,r,ry,shade(g,x-9,y-9,r,[z>0?'#3a4e1b37':'#d8ca4928','#60983b00']))
    }
    speck(-44,0,76,415,4500,['#344a121f','#fff3a52e'],.47)
  })
  fringe(h.fairway,.8,['#85992a8a','#a8ba488a','#cad0545c'])
  for(const r of h.rough)fill(path(r),'#72812f')
  for(const a of h.water){
    const water=path(a),[x,y,w,H]=bbox(a)
    edge(water,4.2,'#605927');edge(water,2.8,'#dbc581')
    fill(water,'#3a9783')
    clip(water,()=>{
      dab(g,x+w/2,y+H/2,H,H,shade(g,x+.58*w,y+H*.58,H*.54,['#093e4e','#1d6568','#5fbea4']))
      edge(water,7,'#376c4a6b');edge(water,3,'#83dbbd8c');edge(water,.6,'#e3f3be')
      for(let j=0;j<1550;j++){
        const u=x+rand()*w,v=y+rand()*H
        dab(g,u,v,rand()*1.65+.05,.055+rand()*.065,j%3?'#d3f8dd4d':'#073d468a',-.085)
      }
    })
    fringe(a,1.05,['#f7edba','#b69354','#837740','#645935','#c0bf7c'])
  }
  edge(green,5,'#46681d');edge(green,3.3,'#789925')
  const [gx,gy,gw,gh]=bbox(h.green)
  fill(green,shade(g,gx+gw*.65,gy+gh*.66,gw*.95,['#cfda69','#abc74a','#79a52b']))
  clip(green,()=>{
    for(let j=-1;j<18;j++){
      const t=gy+j*3
      fill(path([[gx,t],[gx+gw,t+7],[gx+gw,t+8.5],[gx,t+1.5]]),'#fcffb020')
    }
  })
  fringe(h.green,.5,['#88a62e9e','#acbf399a','#bed94e87'])
  for(const a of h.sand){
    const bunker=path(a),[x,y,w,H]=bbox(a)
    edge(bunker,3,'#58651d');edge(bunker,1.65,'#856331')
    fill(bunker,'#f4d798')
    clip(bunker,()=>{
      edge(bunker,2.5,'#c29153');edge(bunker,1.38,'#8b5a37')
      dab(g,x+w*.55,y+H*.57,H,H,shade(g,x+.44*w,y+.62*H,H*.47,['#fff3c6ab','#ffd58c00']))
      for(let j=0;j<21;j++){
        const r=j*.89
        const ridge=new Path2D();ridge.ellipse(x+w*.61,y+H*.37,r+.3,r*1.4+.4,.39,0,tau)
        edge(ridge,.18,'#aa743530')
      }
      speck(x,y,w,H,1200,['#9a663132','#fff9d870','#ffc96c38'],.28)
    })
    fringe(a,1.13,['#f4d792','#b99951','#ecb65b','#59641d','#63732c'])
  }
  for(const tee of h.tees){
    const [x,y]=tee.at
    dab(g,x,y,8,6,'#5e701a');dab(g,x+.2,y+.7,7.25,5.25,'#a6b53c')
    for(const t of [-4,4])dab(g,x+t,y,.75,.75,tee.name==='Gold'?'#ffd04b':'#ffffdf')
  }
  const canopy=[]
  // Extra woodland is scenery beyond the playable bounds. Interior crowns are authored collision trees.
  for(let j=0;j<3900;j++){
    const x=rand()*410-205,y=rand()*630-94
    if(inside(h.bounds,[x,y]))continue
    canopy.push([x,y,3+rand()*10,Math.floor(16*rand())])
  }
  for(const [x,y,r] of h.trees)canopy.push([x,y,r*1.42,Math.floor(16*rand())])
  canopy.sort((a,b)=>a[1]-b[1])
  for(const [x,y,r] of canopy){
    dab(g,x-r*.6,y-r*.84,r*1.26,r*.79,'#10231d80',.72)
    dab(g,x-r*.22,y-r*.47,r*1.1,r*.93,'#14281da3')
  }
  for(const [x,y,r,j] of canopy)g.drawImage(oak(j),x-r,y-r,2*r,2*r)
  for(const m of h.landmarks){
    const [x,y]=m.at
    for(let j=0;j<86;j++){
      const u=x+rand()*12-8,v=y+(rand()-.5)*27,r=rand()*2+.2
      dab(g,u-.7,v-1,r*1.35,r*1.1,'#453a2ba0')
      dab(g,u,v,r*1.25,r,'#a38a64')
      dab(g,u+.21*r,v+.29*r,r,r*.72,j%2?'#eed39d':'#e5c186')
    }
  }
  g.restore()
  g.save();g.setTransform(1,0,0,1,0,0)
  g.fillStyle=g.createPattern(texture(),'repeat');g.fillRect(0,0,g.canvas.width,g.canvas.height)
  const size=Math.max(g.canvas.width,g.canvas.height)
  g.fillStyle=shade(g,g.canvas.width*.5,g.canvas.height*.49,size*.71,['#feea9700','#f4b93805','#0a21176e'])
  g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore()
}
