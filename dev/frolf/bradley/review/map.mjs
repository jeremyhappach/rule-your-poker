// Review space is the 4096-wide county export, north up. Each photographic
// layer has the same Mercator extent, regardless of its native resolution.
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function toMap(ref,[x,y]){
  const [a,b]=ref.tee,dx=ref.pin[0]-a,dy=ref.pin[1]-b
  const scale=3/ref.length
  return [a+scale*(dx*y-dy*x),b+scale*(dy*y+dx*x)]
}
export function geo([west,,east,north],[x,y]){
  const step=(east-west)/4096
  return [180/Math.PI*(west+x*step)/6378137,180/Math.PI*Math.atan(Math.sinh((north-y*step)/6378137))]
}
export const landmarks={
  2:[['bush','Bush']],4:[['ring','Tree ring']],5:[['bend','Left turn']],
  6:[['tree','Guard tree']],7:[['turn7','Late right']],
  8:[['road8','Road edge'],['mulch8','Mulch bed']],9:[['woods9','Tree stand']],
  10:[['cross11','Crossing to 11']],11:[['canopy11','11–12 canopy']],
  12:[['cross13','Across road'],['along13','Down road']],
  ...Object.fromEntries([13,14,15,16,17,18].map(n=>[n,[['side'+n,(n<17?'Creek ':'Road ')+n]]]))
}
export function directionGap(a,b,c,d){
  if(!dist(a,b)||!dist(c,d))return null
  const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])
  const diff=Math.abs(angle(a,b)-angle(c,d))
  return Math.min(diff,2*Math.PI-diff)*180/Math.PI
}
// Modern OSM road centerline in county export pixels. See README for the
// five source ways. Only the end segments are tagged as bridges. This is
// geographic context, independent of a player's historical sketch.
export const crossingRoad=[
  [2700.6,3322.4],[2744.9,3450.6],[2800.2,3604.9],[2807,3658.3],
  [2918.8,3681.6],[3124.8,3707.5],[3187.8,3667.7],[3316.1,3601.2],[3565.1,3484]
]
const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2)
export const betweenBridges=[
  midpoint(crossingRoad[0],crossingRoad[1]),...crossingRoad.slice(1,-1),
  midpoint(crossingRoad.at(-2),crossingRoad.at(-1))
]

// Keep pedestrian links independent of the tee-to-pin routes. A missing
// waypoint leaves a straight segment. No unmarked road crossing is inferred.
export function walkTo(n,marks){
  const from=marks['b'+(n-1)],to=marks['t'+n]
  if(!from||!to)return []
  const via=n===11?[marks.cross11]:n===13?[marks.cross13,marks.along13]:[]
  return [from,...via.filter(Boolean),to]
}
export function walkLength(points,distance=dist){
  return points.slice(1).reduce((sum,p,i)=>sum+distance(points[i],p),0)
}
export const bendKey={5:'bend',7:'turn7'}
export function sideOf(a,b,p){
  // North is up and image y increases southward.
  return Math.sign((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))
}

export function heights({side,step,feet10}){
  const bytes=Uint8Array.from(atob(feet10),x=>x.charCodeAt(0)),view=new DataView(bytes.buffer)
  const read=(x,y)=>view.getInt16(2*(y*side+x),true)/10
  return ([x,y])=>{
    const u=x/step,v=y/step
    if(u<0||v<0||u>side-1||v>side-1)return null
    const i=Math.min(Math.floor(u),side-2),j=Math.min(Math.floor(v),side-2)
    const row=k=>read(i,k)*(i+1-u)+read(i+1,k)*(u-i)
    return row(j)*(j+1-v)+row(j+1)*(v-j)
  }
}

function reliefLayer({side,step},height){
  const layer=document.createElement('canvas')
  layer.width=layer.height=side
  const ctx=layer.getContext('2d'),img=ctx.createImageData(side,side)
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const z=height([x*step,y*step])
    const k=Math.max(0,Math.min(1,(z-510)/85))
    const index=(y*side+x)*4
    img.data[index]=28+220*k
    img.data[index+1]=126+79*k
    img.data[index+2]=191-109*k
    img.data[index+3]=120
  }
  ctx.putImageData(img,0,0)
  return layer
}

export function guideMatrix(ref){
  const [[x,y],[u,v]]=ref.marks
  // PDF points are y-up. Poppler renders each 432 x 576 sheet at 2x.
  const a=2*(u-x),b=2*(y-v),d=a*a+b*b
  const [left,top]=ref.tee,dx=ref.pin[0]-left,dy=ref.pin[1]-top
  const c=(dx*a+dy*b)/d,s=(dy*a-dx*b)/d
  return [c,s,-s,c,left-2*x*c+2*(576-y)*s,top-2*x*s-2*(576-y)*c]
}

// March each 2-yard cell and label contours in feet relative to the modern tee.
export function contours(field){
  const grid=[],segments=[]
  for(let y=-24;y<=Math.ceil(field.pin[1])+30;y+=2){
    const row=[]
    for(let x=-58;x<=58;x+=2)row.push([x,y,3*field.height(x,y)])
    grid.push(row)
  }
  for(let j=1;j<grid.length;j++)for(let i=1;i<grid[j].length;i++){
    const corners=[grid[j-1][i-1],grid[j-1][i],grid[j][i],grid[j][i-1]]
    const z=corners.map(p=>p[2])
    for(let l=5*Math.ceil(Math.min(...z)/5);l<=Math.max(...z);l+=5){
      const hits=[]
      for(let t=0;t<4;t++){
        const [x,y,h]=corners[t],[u,v,k]=corners[(t+1)%4]
        if((h>=l)===(k>=l))continue
        const f=(l-h)/(k-h)
        hits.push([x+f*(u-x),y+f*(v-y)])
      }
      for(let t=0;t<hits.length;t+=2)segments.push([hits[t],hits[t+1],l])
    }
  }
  return segments
}

const $=id=>document.getElementById(id)
const colors=['#73efee','#ffcf55','#ff99ba']
const sketchColor='#e7ff83'
export function atlas(survey,images,mark){
  const canvas=$('map'),g=canvas.getContext('2d')
  const checked=id=>$(id).checked
  const refs=survey.holes
  const height=heights(survey.relief)
  let layer,index=1,field,guide,lines,mode='1997',scope='group',marks={}
  let w,h,center,zoom,drag,chosen,framed=true
  const pxPerFoot=dist(refs[1].tee,refs[1].pin)/refs[1].length
  const screen=([x,y])=>[w/2+(x-center[0])*zoom,h/2+(y-center[1])*zoom]
  const world=([x,y])=>[center[0]+(x-w/2)/zoom,center[1]+(y-h/2)/zoom]
  const distance=(a,b)=>dist(a,b)/pxPerFoot
  function indices(kind){
    const range={group:[0,3],six:[0,6],nine:[0,9],lower:[9,12],walk:[11,13],finish:[11,18],all:[0,refs.length]}[kind]
    return range?Array.from({length:range[1]-range[0]},(_,i)=>range[0]+i):[index]
  }
  function fit(kind){
    scope=kind;framed=true
    const list=indices(kind).map(i=>refs[i])
    const bounds=list.flatMap(ref=>[ref.tee,ref.pin])
    if(kind==='walk')bounds.push(...crossingRoad,...walkTo(13,marks))
    const extent=k=>[Math.min(...bounds.map(v=>v[k])),Math.max(...bounds.map(v=>v[k]))]
    const [l,r]=extent(0),[t,b]=extent(1)
    center=[(l+r)/2,(t+b)/2]
    const pad=(kind==='hole'?100:kind==='all'?180:290)*pxPerFoot
    zoom=Math.min((w-40)/(r-l+pad),(h-60)/(b-t+pad))
    // Keep the photo in view when framing the long corridor near its edge.
    center=center.map((v,i)=>{
      const margin=Math.min(2048,(i?h:w)/(2*zoom))
      return Math.min(4096-margin,Math.max(margin,v))
    })
    draw()
  }
  function resize(){
    const ratio=Math.min(devicePixelRatio,2)
    w=canvas.clientWidth;h=canvas.clientHeight
    canvas.width=w*ratio;canvas.height=h*ratio
    g.setTransform(ratio,0,0,ratio,0,0)
    if(framed)fit(scope)
    else draw()
  }
  function path(pts,color,width=2,dash=[]){
    if(!pts.length)return
    g.beginPath();g.setLineDash(dash)
    for(const [x,y] of pts)g.lineTo(x,y)
    g.strokeStyle=color;g.lineWidth=width;g.stroke();g.setLineDash([])
  }
  function disc([x,y],r,fill,edge='#0a2920',line=1.5){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2)
    g.fillStyle=fill;g.fill()
    g.strokeStyle=edge;g.lineWidth=line;g.stroke()
  }
  function text([x,y],str,color='white',size=12){
    g.font='bold '+size+'px system-ui'
    g.textAlign='center';g.textBaseline='middle'
    g.strokeStyle='#0c231f';g.lineWidth=3.5;g.strokeText(str,x,y)
    g.fillStyle=color;g.fillText(str,x,y)
  }
  function route(a,b,color,label,active,dashed=false,length=distance(a,b)){
    const start=screen(a),end=screen(b),dx=end[0]-start[0],dy=end[1]-start[1]
    const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len
    const arrow=(t,d)=>[start[0]+t*dx-uy*d,start[1]+t*dy+ux*d]
    path([start,end],'#122923c9',active?6:4)
    path([start,end],color,active?3:2,dashed?[6,5]:[])
    if(len>48)path([arrow(.55-9/len,5),arrow(.55,0),arrow(.55-9/len,-5)],color,3)
    disc(start,active?12:10,color)
    g.fillStyle='#102d26';g.textBaseline='middle';g.textAlign='center'
    g.font='800 12px system-ui';g.fillText(label,...start)
    disc(end,7,'#102b23',color,2);disc(end,2.4,color,color)
    if(len>90)text(arrow(.5,-22),Math.round(length)+' ft',color)
  }
  function draw(){
    if(!field||!center)return
    g.lineJoin='round';g.lineCap='round'
    g.fillStyle=mode==='plan'?'#365744':'#243833';g.fillRect(0,0,w,h)
    const [ox,oy]=screen([0,0])
    if(mode!=='plan'){
      g.drawImage(images[mode],ox,oy,4096*zoom,4096*zoom)
      g.fillStyle='#0c211c29';g.fillRect(0,0,w,h)
    }
    const ref=refs[index],pos=p=>screen(toMap(ref,p))
    if(checked('guide')&&guide){
      g.save();g.translate(ox,oy);g.scale(zoom,zoom);g.transform(...guideMatrix(ref))
      g.globalAlpha=Number($('opacity').value)/100
      // Show only the map panel of the sheet, omitting its score sidebar.
      g.beginPath();g.rect(0,0,648,1152);g.clip()
      g.drawImage(guide,0,0,864,1152);g.restore()
    }
    const parts=[]
    if(checked('relief')){
      layer??=reliefLayer(survey.relief,height)
      const half=survey.relief.step*zoom/2
      g.drawImage(layer,ox-half,oy-half,4096*zoom+2*half,4096*zoom+2*half)
      parts.push('2022 terrain · blue low, gold high')
    }
    if(checked('terrain')){
      const spots=[]
      for(const [a,b,z] of lines){
        const p=pos(a)
        path([p,pos(b)],'#f6ead49c',1)
        if(p[0]>40&&p[0]<w-40&&p[1]>28&&p[1]<h-28&&spots.every(q=>dist(q,p)>95)){
          text(p,z+'′','#fffbdf',10);spots.push(p)
        }
      }
      parts.push('5 ft game contours from tee')
    }
    if(checked('paths')){
      for(const [type,pts] of field.lines){
        const road=type!=='footway'
        path(pts.map(pos),road?'#efebdfaa':'#c8f8ff',road?Math.max(3,18*pxPerFoot*zoom):1.8,road?[]:[4,3])
      }
      for(const line of field.roads)path(line.map(pos),'#ff8375',2,[6,5])
      for(const line of field.water)path(line.map(pos),'#63cbff',3)
      parts.push('Road · dotted path · red OB · blue creek')
    }
    if(checked('lidar')||checked('raw')){
      disc(screen(survey.center),survey.radius*pxPerFoot*zoom,'transparent','#ffffff88',1)
      if(checked('lidar'))for(const {p,center:c,radius,low} of survey.crowns){
        const color=low?'#00ffe3':'#cbef8d'
        disc(screen(c),radius*zoom*pxPerFoot,'#83ce6642',color,1)
        disc(screen(p),low?3.2:2,color)
      }
      if(checked('raw'))for(const p of survey.lower)disc(screen(p),1.5,'#fcbcff','#671546',.45)
      parts.push('2022 pilot near modern 2')
      if(checked('lidar'))parts.push('Lime crown estimate · teal low-return support')
      if(checked('raw'))parts.push('Pink returns 2–16 ft')
    }
    if(checked('trees')){
      for(const [x,y,r] of field.trees)disc(pos([x,y]),Math.max(3.8,r*3*zoom*pxPerFoot),'#fffbe5','#183b27',1.6)
      parts.push('White dots · game trunks on selected hole')
    }
    if(checked('tees')){
      const list=indices(scope)
      const order=list.includes(index)?list.filter(i=>i!==index).concat(index):list
      for(const i of order){
        const f=refs[i]
        route(f.tee,f.pin,colors[i%3],i+1,i===index,false,f.length)
      }
      parts.push('Numbered tees → ringed baskets · modern estimates')
    }
    if(checked('crossings')){
      const road=crossingRoad.map(screen)
      path(road,'#0a2920bc',6)
      path(road,'#f5e7c3',2.5)
      for(const [segment,p,label] of [
        [road.slice(0,2),betweenBridges[0],'A'],
        [road.slice(-2),betweenBridges.at(-1),'B']
      ]){
        path(segment,'#95e1ff',6)
        const center=screen(p)
        disc(center,11,'#0a2920','#95e1ff',2)
        text(center,label,'#95e1ff')
      }
      const length=Math.round(walkLength(betweenBridges,distance)/10)*10
      parts.push('A and B · modern bridge locations · roughly '+length+' ft by road between centers · historical crossing unknown')
    }
    if(checked('pad')){
      const [a,b]=survey.pilot.pad
      const dest=a.map((v,k)=>v+(v-b[k])*100*pxPerFoot/dist(a,b))
      path([screen(b),screen(a)],'#ffffff',5)
      path([screen(a),screen(dest)],'#ffffff',2,[6,4])
      text(screen(dest),'Pad '+survey.pilot.padBearing+'°')
      parts.push('White dashed line · estimated modern pad axis')
    }
    for(let n=1;n<=refs.length;n++){
      const a=marks['t'+n],b=marks['b'+n]
      const walk=walkTo(n,marks)
      if(walk.length)path(walk.map(screen),'#ffffff',2,[2,5])
      const bend=marks[bendKey[n]]
      if(a&&b&&bend){
        route(a,bend,sketchColor,'H'+n,true,true)
        route(bend,b,sketchColor,sideOf(a,bend,b)>0?'↱':'↰',false,true)
      }else if(a&&b)route(a,b,sketchColor,'H'+n,true,true)
      else if(a||b)text(screen(a||b),(a?'Tee ':'Pin ')+n,sketchColor)
    }
    for(const [key,label] of Object.values(landmarks).flat()){
      if(!marks[key])continue
      const p=screen(marks[key])
      disc(p,7,'#24582c',sketchColor,2);text([p[0],p[1]-20],label,sketchColor)
    }
    if(Object.keys(marks).length)parts.push('Lime dashed · your recollection')
    const scale=[5,10,20,30,50,100,200,500].filter(n=>n*pxPerFoot*zoom<Math.min(105,w*.28)).at(-1)??5
    const x=16+scale*pxPerFoot*zoom
    path([[16,h-20],[16,h-15],[x,h-15],[x,h-20]],'#132a23',5)
    path([[16,h-20],[16,h-15],[x,h-15],[x,h-20]],'white',2)
    text([(x+16)/2,h-29],scale+' ft')
    $('legend').textContent=parts.join('  /  ')||'North up · drag the map to pan'
    $('credit').textContent=mode==='plan'?'Game coordinates · north up':mode==='1997'?'1997 © County of Peoria & Merrick':'2024 © Peoria County, Pictometry, TCRPC & Illinois'
  }
  function magnify(k,p=[w/2,h/2]){
    const before=world(p);framed=false
    zoom=Math.max(.08,Math.min(9,zoom*k))
    center=center.map((v,i)=>v+before[i]-world(p)[i])
    draw()
  }
  function cursor(e){
    const rect=canvas.getBoundingClientRect()
    return [e.clientX-rect.left,e.clientY-rect.top]
  }
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0014),cursor(e))}
  canvas.onpointerdown=e=>{
    if(drag)return
    drag={id:e.pointerId,p:cursor(e),origin:center}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    const p=cursor(e)
    if(drag&&drag.id===e.pointerId&&dist(p,drag.p)>4){
      framed=false;drag.moved=true
      center=drag.origin.map((v,i)=>v+(drag.p[i]-p[i])/zoom)
      draw()
    }
    const worldPoint=world(p)
    const closest=checked('lidar')&&survey.crowns.find(t=>dist(t.p,worldPoint)*zoom<7)
    const z=height(worldPoint)
    const start=chosen?.startsWith('b')&&marks['t'+chosen.slice(1)]
    const base=start?height(start):null
    $('location').textContent=closest?closest.high+' ft canopy · '+(closest.low?'low returns nearby':'center estimate'):
      z===null?'Outside survey':base!==null?Math.round(distance(start,worldPoint))+' ft · '+(z>=base?'+':'')+(z-base).toFixed(1)+' ft rise':
      Math.round(z)+' ft elevation · USGS 2022'
  }
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return
    const p=world(cursor(e))
    if(chosen&&!drag.moved&&height(p)!==null)mark(chosen,p)
    drag=null
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onpointerleave=()=>{$('location').textContent=''}
  $('fit').onclick=()=>fit('hole')
  $('return').onclick=()=>fit('group')
  $('six').onclick=()=>fit('six')
  $('nine').onclick=()=>fit('nine')
  $('lower').onclick=()=>fit('lower')
  $('finish').onclick=()=>fit('finish')
  $('walk').onclick=()=>{$('crossings').checked=true;fit('walk')}
  $('all').onclick=()=>fit('all')
  $('plus').onclick=()=>magnify(1.45)
  $('minus').onclick=()=>magnify(1/1.45)
  for(const input of document.querySelectorAll('.layers input'))input.oninput=()=>{
    $('opacityLabel').hidden=!checked('guide');draw()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  return {
    select(n,f,image,kind){
      index=n-1;field=f;guide=image;lines=contours(field)
      fit(kind)
    },
    setMode(v){
      mode=v
      if(v==='plan'){
        for(const id of ['trees','paths','terrain','tees'])$(id).checked=true
        $('guide').checked=false;$('opacityLabel').hidden=true
        fit('hole')
      }else draw()
    },
    update(data,key){
      marks=data;chosen=key;canvas.classList.toggle('mark',!!key);draw()
    },
    distance,height
  }
}
