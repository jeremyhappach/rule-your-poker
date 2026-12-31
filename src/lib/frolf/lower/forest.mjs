import {seed} from '../course.mjs'
export const speciesStyles={
  birch:   {form:'columnar', bark:6,  base:.35,clear:.23,density:25,leaf:'#94b651'},
  elm:     {form:'spreading',bark:72, base:.46,clear:.27,density:47,leaf:'#649441'},
  oak:     {form:'spreading',bark:100,base:.34,clear:.14,density:76,leaf:'#4d7a34'},
  maple:   {form:'rounded',  bark:46, base:.29,clear:.17,density:60,leaf:'#739c39'},
  sycamore:{form:'rounded',  bark:23, base:.41,clear:.25,density:35,leaf:'#87a75e'},
  pine:    {form:'layered',  bark:82, base:.24,clear:.14,density:42,leaf:'#236447',pine:true},
  spruce:  {form:'conical',  bark:60, base:.13,clear:.04,density:90,leaf:'#34695d',pine:true},
  cedar:   {form:'columnar', bark:67, base:.18,clear:.07,density:72,leaf:'#397144',pine:true}
}
export function hangingLimbs(tree){
  if(!tree.limbDensity)return []
  const count=Math.ceil(tree.limbDensity/5)
  return Array.from({length:count},(_,i)=>{
    const a=i*2.4+.21,width=.245+.05*Math.cos(i*4)
    const r=1-width-.13*(.5+.5*Math.sin(i*5+1))
    const level=i<2?0:(i*.618)%1*.88
    return {x:r*Math.cos(a),y:r*Math.sin(a),level,width}
  })
}
// Upper branches can still catch throws when hanging limbs are turned off.
export const knockdownChance=(tree,part)=>Math.max(part==='crown'?50:0,tree.limbDensity??0)

// Radius at each fraction of the crown's height. Both flight and the
// Frolf scene use these profiles, including the overlapping pine tiers.
export const profiles={
  rounded:[[0,.15],[.16,.78],[.46,1],[.72,.87],[.91,.57],[1,0]],
  spreading:[[0,.08],[.17,.83],[.35,1],[.67,.95],[.88,.64],[1,0]],
  columnar:[[0,.48],[.08,.93],[.28,1],[.75,.97],[.9,.83],[1,0]],
  conical:[[0,1],[.23,.82],[.5,.54],[.74,.28],[1,0]],
  layered:[[0,1],[.32,.54],[.21,.87],[.55,.32],[.43,.65],[.78,.18],[.65,.44],[1,0]]
}
export const forms=[...Object.keys(profiles),'vase']
export function crownRadius(profile,level){
  let width=0
  for(let i=1;i<profile.length;i++){
    const [a,r]=profile[i-1],[b,s]=profile[i]
    const f=(level-a)/(b-a)
    if(f>=0&&f<=1)width=Math.max(width,r+(s-r)*f)
  }
  return width
}
export const individualTrunkMax=20
// Coordinates in feet relative to the foot of the trunk. Reuse the same
// tapered segments and individual leaf clusters in both views and flight.
const vases=new WeakMap()
export function vaseGeometry(tree,holeAngle=0){
  if(!holeAngle&&vases.has(tree))return vases.get(tree)
  const {height:h,width,trunk,crownBase:base,limbDensity=0,leafCover=45}=tree
  const w=width/2,r=trunk/2,low=tree.limbHeight??base*.6
  const fork=Math.min(h*.92,Math.max(base*.49,low+h*.068))
  const wood=[],leaves=[]
  const reach=(a,f,z)=>[w*f*Math.cos(a),w*f*Math.sin(a),z]
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  const join=(a,b,start,end)=>wood.push({a,b,start,end})
  // Each leader has its own seed. Changing foliage or adding lower limbs
  // never shifts another branch. Lower arms spread first, then turn up.
  function leader(i,lower){
    const rand=seed(7627+7919*i+(lower?1967:0))
    // The playtest rotates the whole park into the tee's frame.
    const angle=holeAngle+(lower?.08:.64)+i*2.4
    const spread=lower?.61+rand()*.28:i===0?.18:.55+rand()*.29
    const z=lower?low+(fork-low)*i/8:fork*(.72+.047*i)
    const top=lower?base+(h-base)*(.18+.24*rand()):h*(i===0?1:.76+.2*rand())
    const radius=Math.min(r*(lower?.26+.16*rand():i===0?.74:.35+.14*rand()),(h-z)*.42)
    const start=lower?z+radius:z
    const sweep=lower?.17+rand()*.24:.36+rand()*.21
    const at=(direction,extent,up)=>reach(angle+direction,spread*extent,start+(top-start)*up)
    const nodes=[[0,0,start],at(rand()*.3-.16,lower?.25:.19,sweep*.59),
      at(rand()*.32-.17,lower?.62:.55,sweep),at(rand()*.2-.12,.86,sweep+(1-sweep)*.44),at(0,1,1)]
    // A continuous curve keeps heavy boughs joined at the forks. Start
    // secondary twigs on that same curve instead of on a straight chord.
    const sizes=[1,.79,.49,.23,.026]
    function curve(k,t){
      const a=nodes[Math.max(0,k-1)],b=nodes[k],c=nodes[k+1],d=nodes[Math.min(4,k+2)]
      return b.map((x,j)=>x+t*.5*((c[j]-a[j])+t*((2*a[j]-5*x+4*c[j]-d[j])+t*(3*x-3*c[j]+d[j]-a[j]))))
    }
    for(let k=0;k<4;k++){
      const width=t=>radius*(sizes[k]+(sizes[k+1]-sizes[k])*t)
      for(let j=0;j<4;j++)join(curve(k,j/4),curve(k,(j+1)/4),width(j/4),width((j+1)/4))
    }
    function twigs(a,dir,length,size,depth){
      const rise=(.42+rand()*.65)*length*h
      const b=reach(dir,length*(.82+rand()*.61),Math.min(h,a[2]+rise))
      b[0]+=a[0];b[1]+=a[1]
      const scale=Math.max(1,Math.hypot(b[0],b[1])/(w*.99))
      b[0]/=scale;b[1]/=scale
      const bend=mix(a,b,.52)
      bend[0]+=Math.sin(dir)*w*length*.15;bend[1]-=Math.cos(dir)*w*length*.15
      bend[2]-=rise*.12
      join(a,bend,size,size*.69);join(bend,b,size*.69,size*.32)
      if(depth){
        twigs(b,dir+.32+rand()*.67,length*.64,size*.5,depth-1)
        twigs(bend,dir-.63-rand()*.86,length*.68,size*.42,depth-1)
      }else{
        const rank=rand(),amount=leafCover/100
        if(rank>=amount||b[2]<base)return
        const span=w*(.07+.085*amount)*(.8+.35*rank)
        const dz=Math.min(span*.83,(h-base)*.23)
        const inset=Math.min(.91,(w-span)/(Math.hypot(b[0],b[1])||1))
        const at=[b[0]*inset,b[1]*inset,Math.max(base+dz,Math.min(h-dz,b[2]))]
        leaves.push({at,span,dz,tone:.78+.34*rank})
      }
    }
    for(let j=0;j<7;j++){
      const k=1+Math.floor(j/3),dir=angle+(j%2?1:-1)*(.52+rand()*.95)
      const tip=curve(k,.12+.27*(j%3))
      twigs(tip,dir,.1+rand()*.115,radius*(.34-.026*j),2)
    }
  }
  for(let i=0;i<6;i++)leader(i,false)
  for(let i=0;i<Math.ceil(7*limbDensity/100);i++)leader(i,true)
  const shape={fork,wood,leaves,height:h}
  if(!holeAngle)vases.set(tree,shape)
  return shape
}

// Horizontal rings in local feet. The two inside edges meet at the split.
// Rotation is the clockwise bearing through the gap, fixed in park space.
function birchGeometry(tree,holeAngle){
  const {height:h,crownBase:base,splitHeight:split,vAngle,rotation}=tree
  const rad=Math.PI/180,axis=holeAngle-rotation*rad
  const w=tree.width/2,r=tree.trunk/2,span=h-base
  const trunks=[],wood=[],leaves=[],stems=[]
  const point=(x,y,z)=>[x*Math.cos(axis)-y*Math.sin(axis),x*Math.sin(axis)+y*Math.cos(axis),z]
  const join=(a,b,start,end)=>wood.push({a,b,start,end})
  if(split>0)trunks.push({a:[0,0,0],b:[0,0,split],start:r,end:r})
  // The left stem leans farther. Both turn upright as they reach their
  // crowns, even on a tall, narrow tree with a wide fork.
  const run=Math.min(base+span*.22-split,Math.max(.01,w*.56-r*.53)/Math.tan(vAngle*.6*rad))
  for(const side of [-1,1]){
    const radius=r*(side<0?.47:.53),slope=Math.tan(vAngle*(side<0?.6:.4)*rad)
    const top=base+span*(side<0?.91:1),bend=split+run
    const offset=side*(radius+slope*run)
    const stem=z=>point(side*(radius+slope*Math.min(z-split,run)),0,z)
    stems.push(stem)
    trunks.push({a:stem(split),b:stem(bend),start:radius,end:radius*.84},
      {a:stem(bend),b:stem(top),start:radius*.84,end:radius*.06})
    const rand=seed(side<0?811:1201)
    const spread=Math.max(w*.1,w-Math.abs(offset))
    function cluster(p,size,low){
      const rank=rand(),tone=.78+rand()*.33
      if(rank>=(tree.crownDensity??100)/100)return
      const dz=Math.min(size*1.24,(top-low)*.24)
      leaves.push({at:[p[0],p[1],Math.max(low+dz,Math.min(top-dz,p[2]))],span:size,dz,tone})
    }
    for(let i=0;i<19;i++){
      const level=(i+.5)/19,z=base+level*(top-base)
      const angle=i*2.4+side*.84
      const size=spread*crownRadius(profiles[tree.form],level)
      const tip=(turn,length,up)=>point(offset+Math.cos(angle+turn)*size*length,
        Math.sin(angle+turn)*size*length,Math.min(top,z+up*(top-base)))
      const elbow=tip(0,.39,0),end=tip(.19,.73,.05),twig=tip(-.53,.67,.09)
      const thick=radius*(.38-.26*level)
      join(stem(Math.max(split,z-span*.09)),elbow,thick,thick*.62)
      join(elbow,end,thick*.62,thick*.08);join(elbow,twig,thick*.48,thick*.07)
      cluster(elbow,size*.44,base);cluster(end,size*.29,base);cluster(twig,size*.31,base)
    }
    cluster(stem(top),spread*.38,base)
  }
  for(const {x,y,level,width} of hangingLimbs(tree)){
    const low=tree.limbHeight+(base-tree.limbHeight)*level
    const dz=Math.min(w*width*.6,(h-low)/3)
    const tip=point(x*w,y*w,low+dz)
    const z=Math.max(split,Math.min(base+span*.08,low+span*.17))
    const elbow=point(x*w*.7,y*w*.7,Math.min(h,low+dz*1.7))
    join(stems[x<0?0:1](z),elbow,r*.21,r*.14);join(elbow,tip,r*.14,r*.035)
    if((tree.crownDensity??100)>0){
      leaves.push({at:tip,span:w*width,dz,tone:.9})
    }
  }
  return {fork:base,trunks,wood,leaves,height:h}
}

export const openCrown=f=>f.vAngle!=null||f.form==='vase'||f.crownDensity<100
const woodlandCrowns=new WeakMap()
// A stand can contain hundreds of trees. A tapered leader and a few forked
// boughs per tree serve the map, playtest and flight test. The tree ID fixes
// the branches and leaf sites independently of either density slider.
export function branchGeometry(tree,holeAngle=0){
  if(tree.form==='vase')return vaseGeometry(tree,holeAngle)
  if(!holeAngle&&woodlandCrowns.has(tree))return woodlandCrowns.get(tree)
  if(tree.vAngle!=null){
    const shape=birchGeometry(tree,holeAngle)
    if(!holeAngle)woodlandCrowns.set(tree,shape)
    return shape
  }
  let key=19
  for(const ch of tree.id)key=(Math.imul(key,31)+ch.charCodeAt(0))>>>0
  const rand=seed(key),wood=[],leaves=[]
  const {height:h,crownBase:base}=tree,w=tree.width/2,r=tree.trunk/2
  const span=h-base,pine=tree.treeType==='evergreen',profile=profiles[tree.form]
  const amount=tree.crownDensity/100,phase=holeAngle+rand()*Math.PI*2
  const at=(angle,reach,z)=>[w*reach*Math.cos(angle),w*reach*Math.sin(angle),z]
  const join=(a,b,start,end)=>wood.push({a,b,start,end})
  function cluster(point,scale,low=base){
    const rank=rand(),tone=.77+rand()*.33
    if(rank>=amount)return
    const size=scale*(.16+.32*amount)*Math.min(1,Math.cbrt((amount-rank)*9))
    const radius=w*size,dz=Math.min((h-low)*.24,span*size*.54)
    const inset=Math.min(1,(w-radius)/(Math.hypot(point[0],point[1])||1))
    const center=[point[0]*inset,point[1]*inset,Math.max(low+dz,Math.min(h-dz,point[2]))]
    leaves.push({at:center,span:radius,dz,tone})
  }
  join([0,0,base],[0,0,h],r*.74,r*.038)
  const count=pine?12:9
  for(let i=0;i<count;i++){
    const t=i/count,angle=phase+i*2.4+rand()*.4
    const z=base+span*t*(pine?.91:.73)
    const top=Math.min(.99,(z-base)/span+(pine?.05+.04*rand():.19+.16*rand()))
    const reach=crownRadius(profile,top)*(.79+.21*rand())
    const elbow=at(angle,reach*.47,z+span*(pine?.01:.025+.13*rand()))
    const tip=at(angle+rand()*.46-.23,reach,base+span*top)
    const thick=r*(.37-.21*t)
    join([0,0,z],elbow,thick,thick*.56)
    if(pine)join(elbow,tip,thick*.56,thick*.09)
    else{
      const bend=at(angle+.26*rand()-.13,reach*.76,elbow[2]*.55+tip[2]*.45)
      const twig=at(angle+(i%2?.33:-.33),reach*.96,Math.min(h,tip[2]+span*(rand()-.5)*.27))
      join(elbow,bend,thick*.56,thick*.32)
      join(bend,tip,thick*.32,thick*.07)
      join(bend,twig,thick*.24,thick*.045)
    }
    const fork=at(angle+(i%2?-.49:.49),reach*.86,Math.min(h,tip[2]+span*(pine?.035:.12)))
    join(elbow,fork,thick*.4,thick*.06)
    const size=pine?1-.68*t:1-.2*t
    cluster(elbow,size);cluster(tip,size);cluster(fork,size*.8)
  }
  cluster([0,0,h],pine?.4:.88)
  // A tree customized out of a stand can also have hanging limbs.
  for(const {x,y,level} of hangingLimbs(tree)){
    const low=tree.limbHeight+(base-tree.limbHeight)*level
    const tip=at(Math.atan2(y,x)+holeAngle,Math.hypot(x,y),low)
    join([0,0,base],tip,r*.4,r*.07)
    cluster(tip,.67,low)
  }
  const shape={fork:base,wood,leaves,height:h}
  if(!holeAngle)woodlandCrowns.set(tree,shape)
  return shape
}

// Resolve the forks and leaf clusters once in the course's yard frame.
// The lowest leaf follows the edited surface under its tip, even on a hill.
export function limbGeometry(t,height,length){
  if(!t.limbDensity)return []
  const [x,y,,h]=t.collider,w=t.radius/3,ground=height(x,y)
  const base=ground+t.crownBase/3,span=h-t.crownBase/3
  const close=Math.abs(x)<23&&y>-9&&y<length+15
  return hangingLimbs(t).map(({x:u,y:v,width,level})=>{
    const dx=w*u,dy=w*v,radius=w*width
    const clearance=(t.limbHeight+(t.crownBase-t.limbHeight)*level)/3
    const depth=Math.min((h-clearance)*.25,radius*.66)
    const tip=[x+dx,y+dy,height(x+dx,y+dy)+clearance+depth]
    const elbow=[x+.49*dx-.1*dy,y+.49*dy+.1*dx,tip[2]+depth*1.32]
    const stem=[x,y,Math.min(base+span*.24,ground+clearance+depth*1.48)]
    const forks=close?[-1,1].map(side=>[
      x+dx*.79-dy*.24*side,y+dy*.79+dx*.24*side,tip[2]+depth*(.82+.31*side)
    ]):[]
    return {stem,elbow,tip,radius,depth,level,forks}
  })
}
export function preset(type){
  if(type==='bush')return {height:5,width:8}
  const pine=type==='evergreen'
  return {treeType:type,form:pine?'layered':'rounded',height:pine?50:45,
    width:pine?18:24,trunk:pine?1.1:1.3,crownBase:pine?5:16}
}
// Bark is a visual finish only. Keep the same palette in the inspector,
// overhead stem and 3D trunk, with the original wood tone at the midpoint.
export function barkColor(density=50,pine=false,birch=false){
  const mid=pine?[105,72,55]:[118,83,57]
  const end=density<50?(birch?[251,249,239]:[238,228,202]):[80,54,38]
  return '#'+mid.map((v,i)=>Math.round(v+(end[i]-v)*Math.abs(density-50)/50).toString(16).padStart(2,'0')).join('')
}

export function treeStyle(f){
  if(f.kind==='bush')return {...preset('bush'),...f}
  const type=f.treeType||'deciduous',defaults=preset(type)
  const crownBase=f.crownBase??Math.round((f.height??defaults.height)*(type==='evergreen'?.1:.35)*10)/10
  return {...defaults,barkDensity:50,rootRadius:0,rootFade:f.rootRadius?0:50,limbDensity:0,leafCover:45,...f,crownBase,
    limbHeight:f.limbHeight??Math.round(crownBase*6)/10}
}
