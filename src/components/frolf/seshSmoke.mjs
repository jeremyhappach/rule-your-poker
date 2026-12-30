// A suspended, translucent dye advected by a breeze and rotating eddies.
// All distances are relative to the width of the bench.
function flow(initial){
 const cols=512,rows=232,num=cols*rows,scale=176,step=1/20
 const tables=Array.from({length:3},()=>{
  const cosX=new Float32Array(cols),cosY=new Float32Array(rows)
  const sinX=new Float32Array(cols),sinY=new Float32Array(rows)
  return {cosX,cosY,sinX,sinY}
 })
 const vx=new Float32Array(num),vy=new Float32Array(num)
 const {cos,sin,min,max,exp}=Math
 function wind(t){
  const specs=[[8.4,.076,.074,.5,.23],[17.5,.058,.058,.63,3.7],[36.4,.036,.036,.91,1.8]]
  for(let k=0;k<3;k++){
   const {cosX,cosY,sinX,sinY}=tables[k],[w,a,b,f,p]=specs[k]
   for(let i=0;i<cols;i++){
    const x=(i-cols/2)/scale
    const A=w*(x-.039*t)+sin(t*f+p)*.98+p
    cosX[i]=a*cos(A);sinX[i]=b*sin(A)
   }
   for(let j=0;j<rows;j++){
    const y=(j-167)/scale
    const A=w*(y+.047*t)+cos(t*f+p)*.93
    cosY[j]=cos(A);sinY[j]=sin(A)
   }
  }
  const [p,q,r]=tables
  const m=step*scale
  for(let j=0;j<rows;j++){
   const y=(j-167)/scale,dx=.022+max(0,-y)*.14+.012*cos(t*.56+j*.03)
   const dy=-.063+sin(t*.49)*.008
   const k=j*cols
   for(let i=0;i<cols;i++){
    const a=p.cosX[i]*p.sinY[j]+q.cosX[i]*q.sinY[j]+r.cosX[i]*r.sinY[j]
    const b=p.sinX[i]*p.cosY[j]+q.sinX[i]*q.cosY[j]+r.sinX[i]*r.cosY[j]
    vx[k+i]=m*(dx+a);vy[k+i]=m*(dy-b)
   }
  }
 }
 let old=new Float32Array(num),cur=new Float32Array(num),tick=0
 cur.set(initial)
 tick=flowTime
 function inject(x,y,radius,strength){
  const X=cols/2+x*scale,Y=167+y*scale,r=radius*scale,d=r*2
  for(let j=max(1,Math.floor(Y-d));j<min(rows-1,Y+d);j++){
   for(let i=max(1,Math.floor(X-d));i<min(cols-1,X+d);i++){
    const n=j*cols+i
    const amount=exp(-((i-X)**2+(j-Y)**2)/(r*r))*strength
    cur[n]+=amount*(1-cur[n]*.57)
   }
  }
 }
 function evolve(){
  const t=tick*step
  wind(t)
  const tmp=old;old=cur;cur=tmp
  for(let j=2;j<rows-2;j++){
   for(let i=2,n=j*cols+2;i<cols-2;i++,n++){
    const x=i-vx[n],y=j-vy[n],xi=x|0,yi=y|0,k=yi*cols+xi
    const a=x-xi,b=y-yi
    const c00=old[k],c10=old[k+1],c01=old[k+cols],c11=old[k+cols+1]
    const top=c00+a*(c10-c00),btm=c01+a*(c11-c01)
    let value=top+b*(btm-top)
    if(value>.0002&&xi>=1&&yi>=1&&xi<cols-2&&yi<rows-2){
     // Limit the dispersion of thin curls during backtracing.
     const left=c00+b*(c01-c00),right=c10+b*(c11-c10)
     const xx=(1-b)*(old[k-1]+old[k+2])+b*(old[k+cols-1]+old[k+cols+2])-left-right
     const yy=(1-a)*(old[k-cols]+old[k+cols*2])+a*(old[k-cols+1]+old[k+cols*2+1])-top-btm
     const dk=.206*(xx*a*(1-a)+yy*b*(1-b))
     value=min(max(c00,c10,c01,c11),max(0,value-dk))
    }
    cur[n]=value*.9945
   }
  }
  inject(-.258+.034*cos(t*1.84)+.026*sin(.71*t),.044,.028,.20+.145*cos(1.58*t))
  inject(.096+.042*cos(t*1.39),.052,.032,.162+.1*sin(1.52*t))
  inject(-1.13+.063*sin(t*.91),.2,.047,.070+.049*cos(1.18*t))
  inject(.612+.039*cos(t*1.09),.205,.040,.055+.042*cos(1.77*t))
  inject(-.724+.043*cos(t*1.09),.049,.073,.034+.018*cos(1.25*t))
  tick++
 }
 return {cols,rows,scale,step,evolve,get tick(){return tick},get density(){return cur},get last(){return old}}
}
// seshDrift.bin starts the scene with smoke in motion. To regenerate, run
// flow from zero for 370 ticks and store each rounded density times 140.
const flowTime=370


export function createSmoke(c,initial,ramp){
  const {abs}=Math
  const fluid=flow(initial)
  const {cols,rows,scale,step}=fluid
  const gas=document.createElement('canvas')
  gas.width=cols;gas.height=rows
  const paint=gas.getContext('2d'),mist=paint.createImageData(cols,rows),alpha=new Float32Array(cols*rows)
  for(let j=0;j<rows;j++){
   const y=(j-167)/scale
   for(let i=0;i<cols;i++){
    const x=(i-cols*.5)/scale,k=i+j*cols
    const warm=1-ramp(x-y*.64,-.9,.08)
    mist.data[4*k]=217+38*warm;mist.data[4*k+1]=231+9*warm;mist.data[4*k+2]=240-32*warm
    const behind=ramp(y,.024,-.058)+(1-ramp(y,.024,-.058))*ramp(abs(x),.45,.62)
    alpha[k]=ramp(abs(x),1.435,1.03)*ramp(y,-.94,-.53)*ramp(y,.31,.04)*behind*182
   }
  }
  return function smoke(t,bench){
   const next=flowTime+t/step
   while(fluid.tick<=next)fluid.evolve()
   const a=fluid.tick-next,l=fluid.last,r=fluid.density
   for(let k=0;k<l.length;k++){
    const v=r[k]+a*(l[k]-r[k])
    mist.data[4*k+3]=alpha[k]*v/(.68+v)
   }
   paint.putImageData(mist,0,0)
   const {x,y,w}=bench
   c.save()
   c.globalCompositeOperation='screen'
   c.imageSmoothingQuality='medium'
   c.drawImage(gas,x-cols/2/scale*w,y-167/scale*w,cols/scale*w,rows/scale*w)
   c.restore()
  }
}
