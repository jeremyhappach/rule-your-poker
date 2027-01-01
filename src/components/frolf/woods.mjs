import {inside} from '../../lib/hillCountry/rules.mjs'
import {timberField} from '../../lib/frolf/field.mjs'
import {seed,basket,dist} from '../../lib/frolf/course.mjs'
import {mesh,mul,lerp,rgb,add,tau} from './mesh.mjs'

// Rasterize the real paths and hazard edges onto the terrain mesh. Bin
// segments once per scene instead of traversing the park at every vertex.
function prepareSurface(field){
  if(!field.roads)return ()=>null
  const rows=new Map()
  function strip(points,radius,color){
    const shade=rgb(color)
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i]
      const dx=u-x,dy=v-y,dd=dx*dx+dy*dy||1
      const lo=Math.min(x,u)-radius,hi=Math.max(x,u)+radius
      if(lo>74||hi< -74)continue
      for(let row=Math.floor(Math.min(y,v)-radius);row<=Math.max(y,v)+radius;row++){
        if(!rows.has(row))rows.set(row,[])
        rows.get(row).push({x,y,dx,dy,dd,lo,hi,radius,shade})
      }
    }
  }
  for(const points of field.roads)strip(points,.38,'#f6d7a0')
  for(const points of field.water)strip(points,.81,'#afa987')
  for(const [type,points] of field.lines){
    if(type==='stream')strip(points,2.65,'#598e99')
    else strip(points,type==='footway'?1.1:3,type==='footway'?'#cec5a3':'#888b83')
  }
  const water=rgb('#44959c')
  return (x,y)=>{
    if(field.water.some(path=>inside(path,[x,y])))return water
    for(const seg of rows.get(Math.floor(y))??[]){
      if(x<seg.lo||x>seg.hi)continue
      const a=x-seg.x,b=y-seg.y
      const t=Math.max(0,Math.min(1,(a*seg.dx+b*seg.dy)/seg.dd))
      if((a-t*seg.dx)**2+(b-t*seg.dy)**2<=seg.radius**2)return seg.shade
    }
  }
}

// Both the terrain triangles and camera use these exact cell boundaries.
export function terrainAxes(length){
  const axis=(a,b,min,max)=>{
    const out=[]
    for(let n=a;n<=b;) {out.push(n);n+=n<min||n>=max?2:.55}
    return out
  }
  return {xs:axis(-74,74,-14,14),ys:axis(-46,length+61,-8,length+13)}
}

export function woods(field=timberField){
  const {trees,height,rough,pin}=field
  const length=pin[1]
  const surface=prepareSurface(field)
  const m=mesh(),rng=seed(913),pick=a=>a[Math.floor(rng()*a.length)]
  const {tube,triangle,oval,quad}=m
  const pos=(x,y,h=0)=>[x,y,height(x,y)+h]
  // Sample canopy shadows on the same ground mesh used for elevation.
  const shade=new Map()
  for(const [x,y,r,h] of trees){
    for(let i=Math.floor(y-3);i<y+12;i++){
      if(!shade.has(i))shade.set(i,[])
      shade.get(i).push([x,y,r,h])
    }
  }
  const nearTee=(x,y)=>Math.abs(x)<13&&y<21&&y>-7
  const green=rgb('#acd66a'),grass=rgb('#82b555'),edge=rgb('#528546')
  function turf(x,y){
    const cover=surface(x,y)
    if(cover)return cover
    const n=Math.sin(y*.31+x*.12)+Math.cos(x*.69-y*.14)
    if(field.mulch&&dist([x,y],field.mulch)<4.3+n*.4)return mul(rgb('#996542'),.85+rng()*.3)
    const apron=dist([x,y],pin)<7+n*.3
    let light=1+rng()*.078+n*.041
    for(const [a,b,r,h] of shade.get(Math.floor(y))??[]){
      const u=x-a,v=y-b
      if(u< -2||u>18)continue
      if((u-h*.48)**2+(v-h*.21)**2<12+rng()*6||u>=0&&u<h*.5&&Math.abs(v-.44*u)<r*1.3)light*=.80
      if(u*u+v*v<2)light*=.69
    }
    const center=rough(x+n*.55,y)?edge:grass
    const color=apron?green:lerp(center,green,Math.max(0,.25-Math.abs(x)*.018))
    return mul(color,light)
  }
  const {xs,ys}=terrainAxes(length)
  let last
  for(const y of ys){
    const row=xs.map(x=>({p:pos(x,y),c:turf(x,y)}))
    if(last)for(let i=1;i<xs.length;i++){
      const a=last[i-1],b=last[i],c=row[i],d=row[i-1]
      for(const v of [a,b,c,a,c,d])m.vertex(v.p,v.c)
    }
    last=row
  }
  const terrainEnd=m.data.length/6,forest=[]
  for(const [x,y,r,h,oak] of trees){
    const tree={x,y,r,h,start:m.data.length/6}
    const detailed=Math.abs(x)<19&&y<length+21&&y>-9
    const base=pos(x,y,-.3)
    const trunk=(dx,dy,f)=>add(base,[dx,dy,f*h])
    const bark=pick(['#654633','#775339','#584436','#886446'])
    tube(base,trunk(0,0,.11),r*1.55,r,bark,7)
    tube(trunk(0,0,.10),trunk(0,0,.84),r,r*.49,bark,7)
    if(detailed){
      for(let j=0;j<6;j++){
        const a=tau*j/6
        tube(trunk(0,0,.065),pos(x+Math.cos(a)*r*3,y+Math.sin(a)*r*3,-.035),r*.66,r*.16,bark,4)
      }
    }
    tree.crown=m.data.length/6
    const leaf=pick(['#639944','#83ae44','#377445','#94b344','#42824b','#aab741'])
    if(oak){
      // Keep the inner branches out of the sight line on the new layout.
      const natural=h*(.16+rng()*.072)
      const width=field.woods&&y>0&&y<length?Math.min(natural,(Math.abs(x)-2.5)/2):natural
      for(let j=0;j<(detailed?8:4);j++){
        const a=j*2.4+x
        const spread=j===0?0:width*(.45+rng()*.5)
        const p=trunk(Math.cos(a)*spread,Math.sin(a)*spread,j===0?.9:.54+rng()*.31)
        if(detailed)tube(trunk(0,0,.31+j*.031),p,r*.54,r*.12,bark,5)
        oval(p,width*.85,width*.78,width*.91,mul(rgb(leaf),.68+rng()*.45),
          detailed?7:5,detailed?4:3,()=>.77+rng()*.46)
      }
    }else{
      const pine=pick(['#195544','#21634c','#2d704a','#337f55'])
      for(let j=0;j<6;j++){
        const f=.29+j*.106,w=(.16-j*.015)*h
        const tip=trunk(0,0,f+.23)
        const rim=Array.from({length:detailed?17:9},(_,i)=>{
          const a=tau*i/(detailed?17:9)
          const k=w*(.68+rng()*.51)
          return trunk(k*Math.cos(a),k*Math.sin(a),f+rng()*.066)
        })
        for(let i=0;i<rim.length;i++){
          triangle(rim[i],rim[(i+1)%rim.length],tip,mul(rgb(pine),.88+rng()*.28+j*.043))
          if(detailed)triangle(rim[(i+1)%rim.length],rim[i],trunk(0,0,f+.09),pine)
        }
      }
    }
    forest.push({...tree,end:m.data.length/6})
  }
  // Blades, wildflowers and leaf litter break up the sunlit fairway edges.
  for(let i=0;i<9000;i++){
    const x=(rng()-.5)*(i<2800?20:45),y=i<2800?rng()*22-6:rng()*(length+36)-12
    if(surface(x,y))continue
    const verge=rough(x,y)||nearTee(x,y)&&Math.abs(x)>3.2
    if(!verge&&rng()<.72)continue
    const col=pick(['#a6c953','#5a883b','#3f733e','#b5cf62','#d5d87e'])
    const h=verge?.11+rng()*.36:.044
    const p=pos(x,y,-.013)
    for(let j=-1;j<=1;j++){
      triangle(p,add(p,[h*.24,h*.12,0]),add(p,[h*j*.59,0,h*(1+rng()*.4)]),col,false)
    }
    if(verge&&rng()<.1)oval(add(p,[0,0,h]),.064,.06,.041,pick(['#ffbd40','#fff5ce','#ffa343']),4,2)
  }
  function slab(w,y1,y2,z,c){
    quad([-w,y1,z],[w,y1,z],[w,y2,z],[-w,y2,z],c,false)
  }
  slab(1.115,-3.75,.46,.019,'#817e68')
  for(let i=0;i<3;i++)slab(1.085,-3.72+i*1.38,-2.36+i*1.38,.025,'#d5ccb4')
  slab(1.085,.29,.4,.029,'#f7b842')
  for(let i=0;i<680;i++){
    const p=[rng()*2.11-1.06,rng()*3.93-3.69,.029]
    triangle(p,add(p,[.026,0,0]),add(p,[.01,.029,0]),pick(['#afa78e','#e8e0c7']),false)
  }
  // Tee marker and trail sign.
  const stake=pos(-1.83,.42)
  tube(stake,add(stake,[0,0,1.04]),.061,.061,'#674938',6)
  tube(add(stake,[0,0,.73]),add(stake,[0,0,1.19]),.255,.255,'#124339',8,.26)
  tube(add(stake,[0,0,1.19]),add(stake,[0,0,1.23]),.27,.27,'#ffbb34',8,.3)
  return {vertices:new Float32Array(m.data),forest,pin,terrainEnd}
}

export const basketPoint=field=>[...field.pin,field.height(...field.pin)]
export function drawBasket(m,impact,target=basketPoint(timberField)){
  const {tube}=m
  const at=(r,a,z)=>add(target,[r*Math.cos(a),r*Math.sin(a),z])
  const ring=(r,z,thick,color)=>{
    for(let i=0;i<20;i++)tube(at(r,tau*i/20,z),at(r,tau*(i+1)/20,z),thick,thick,color,5)
  }
  const silver='#d5e5eb',gold='#ffb614',steel='#95aab0'
  tube(target,at(0,0,1.54),.034,.034,steel)
  tube(at(0,0,basket.top),at(0,0,1.57),.338,.338,gold,24)
  ring(basket.radius,basket.rim,.016,gold)
  ring(.26,basket.base,.014,silver)
  ring(.32,.79,.009,steel)
  for(let i=0;i<16;i++){
    const a=tau*i/16
    tube(at(.26,a,basket.base),at(.36,a,basket.rim),.009,.009,silver,5)
    tube(at(0,0,basket.base),at(.26,a,basket.base),.009,.009,steel,5)
    const sway=impact<0?0:Math.sin(impact*.035+i*.35)*Math.exp(-impact*.005)*.095
    const joint=at(.24+sway,a,1.065)
    tube(at(.3,a,basket.top),joint,.009,.009,silver,4)
    tube(joint,at(.078,a,.86),.01,.01,i%2?steel:silver,4)
  }
  tube(at(0,0,1.56),at(0,0,2.03),.012,.012,silver,5)
  m.triangle(at(0,0,2.03),at(.36,0,1.925),at(0,0,1.82),'#ff5424',false)
}
