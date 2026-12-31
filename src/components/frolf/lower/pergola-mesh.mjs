import {mul,rgb,lerp} from '../mesh.mjs'
import {seed} from '../../../lib/frolf/course.mjs'
import {roofDepth,roofPoint,slab,timbers} from '../../../lib/frolf/lower/pergola.mjs'

const lower=([x,y,z],d)=>[x,y,z-d]
const shade=(color,k)=>mul(rgb(color),k)

// Bake the grain, courses of shingles and contact shadows into the course
// buffer. No images, transparent layers or per-landmark draw calls in play.
export function pergolaMesh(m,s,detail=true){
  const {point}=s,rng=seed(8202)
  const tone=(col,range)=>shade(col,1+range*(rng()-.5))
  function face(a,b,c,d,col,lit=true){
    m.quad(point(a),point(b),point(c),point(d),col,lit)
  }
  function gradient(a,b,c,d,col,lo,hi){
    const A=point(a),B=point(b),C=point(c),D=point(d)
    const dark=shade(col,lo),light=shade(col,hi)
    m.vertex(A,dark);m.vertex(B,dark);m.vertex(C,light)
    m.vertex(A,dark);m.vertex(C,light);m.vertex(D,light)
  }
  // A thin, continuous skirt and pale weathered concrete with trowel seams.
  const corners=[[-3,-4,slab],[3,-4,slab],[3,4,slab],[-3,4,slab]]
  for(const [i,a] of corners.entries()){
    const b=corners[(i+1)%4]
    gradient([a[0],a[1],s.bottom],[b[0],b[1],s.bottom],b,a,'#b4a99c',.54,.91)
  }
  face(...corners.map(([x,y])=>[x,y,s.bottom]).reverse(),'#766c5e')
  const n=detail?6:2
  let last
  for(let j=0;j<=4*n;j++){
    const row=[]
    for(let i=0;i<=3*n;i++){
      const x=-3+2*i/n,y=-4+2*j/n
      const post=Math.hypot(Math.abs(x)-2.36,Math.min(Math.abs(y),Math.abs(Math.abs(y)-3.55)))
      const edge=Math.max(0,Math.abs(x-.64)-2.36,Math.abs(y-.42)-3.52)
      const bench=Math.max(0,1-2.5*Math.abs(x+1.93))*Number(Math.abs(y)<3.54)
      const k=.73+.31*Math.min(1,edge*1.9)-.41*Math.max(0,1-post*1.65)-.24*bench
      row.push({p:point([x,y,slab]),c:mul(tone('#b9b3a9',.09),k)})
    }
    if(last)for(let i=1;i<row.length;i++){
      const a=last[i-1],b=last[i],c=row[i],d=row[i-1]
      for(const v of [a,b,c,a,c,d])m.vertex(v.p,v.c)
    }
    last=row
  }
  if(detail){
    const z=slab+.001
    for(const x of [-1,1])face([x,-4,z],[x+.009,-4,z],[x+.009,4,z],[x,4,z],'#716b62',false)
    for(const y of [-2,0,2])face([-3,y,z],[3,y,z],[3,y+.009,z],[-3,y+.009,z],'#716b62',false)
  }
  // Square-sawn posts, two rows of beams and the side bench. Long tapered
  // marks follow the grain of each board. Darken the wood under the eaves.
  function wood({kind,lo,hi}){
    const [x,y,z]=lo,[u,v,w]=hi
    const post=kind==='post',bench=kind==='bench'
    const base=tone(post?'#6c554a':bench?'#6d5441':'#503a29',.10)
    const ring=[[x,y,z],[u,y,z],[u,v,z],[x,v,z]]
    const top=ring.map(([x,y])=>[x,y,w])
    for(let i=0;i<4;i++){
      const j=(i+1)%4,a=ring[i],b=ring[j],c=top[j],d=top[i]
      const col=mul(base,[.95,.69,.80,1.03][i])
      gradient(a,b,c,d,col,post?1.08:.82,post?.56:1.03)
      if(!detail)continue
      const count=post?17:kind==='beam'&&Math.hypot(b[0]-a[0],b[1]-a[1])>1?5:0
      for(let k=0;k<count;k++){
        const dx=Math.sign(b[1]-a[1])*.0025,dy=-Math.sign(b[0]-a[0])*.0025
        const at=(t,h)=>{
          const [p,q,r]=lerp(lerp(a,b,t),lerp(d,c,t),h)
          return point([p+dx,q+dy,r])
        }
        const start=rng()**2*.86,end=start+(.27+.73*rng())*(1-start),f=rng()*.96
        const strip=(t,l)=>post?at(l,t):at(t,l)
        m.triangle(strip(start,f),strip(end,f+.011),strip((start+end)/2,f+.021+rng()*.035),
          mul(col,rng()<.48?.57:1.09),false)
      }
    }
    face(...ring.reverse(),mul(base,.56),false)
    face(...top,mul(base,bench?1.25:1.04))
  }
  for(const t of timbers)wood(t)
  const rows=detail?18:6
  for(let side=0;side<4;side++){
    const roof=(t,r,depth=0)=>lower(roofPoint(side,t,r),depth)
    const columns=detail?(side%2?18:14):8
    // Keep every course welded even at the tips. Alternating joints and
    // a dark trailing edge give the gray shingles a shallow overlap.
    const u=(i,j)=>2*(i+(i&&i<columns&&j%2?.4:0))/columns-1
    for(let j=0;j<rows;j++){
      const r=j/rows,R=(j+1)/rows
      for(let i=0;i<columns;i++){
        const a=roof(u(i,j),r),b=roof(u(i,j+1),R),c=roof(u(i+1,j+1),R),d=roof(u(i+1,j),r)
        const tile=tone(['#787675','#696b6d','#7c7c7a','#717471','#807b70','#777779'][Math.floor(6*rng())],.18)
        const light=[1.04,.84,.94,1.12][side]
        if(detail){
          const p=lerp(b,a,.083),q=lerp(c,d,.083)
          gradient(b,c,q,p,'#403f3d',.74,1.18)
          gradient(p,q,d,a,tile,light*1.03,light*.84)
        }else face(a,b,c,d,tile)
        if(j===rows-1){
          gradient(lower(b,roofDepth),lower(c,roofDepth),lower(c,.045),lower(b,.045),tone('#654935',.12),1.02,.63)
          gradient(lower(b,.045),lower(c,.045),c,b,'#353433',.6,1.04)
        }
      }
    }
    // Tongue-and-groove decking, exposed rafters and diagonal hip rafters.
    const steps=detail?4:3,bays=detail?(side%2?12:10):6
    for(let j=0;j<steps;j++){
      const r=j/steps,R=(j+1)/steps
      for(let i=0;i<bays;i++){
        const start=2*i/bays-1,end=2*(i+1)/bays-1
        face(roof(start,r,roofDepth),roof(end,r,roofDepth),roof(end,R,roofDepth),roof(start,R,roofDepth),
          tone('#443123',.15),false)
      }
      for(let i=0;i<bays;i++){
        const t=2*i/bays-1
        const a=roof(t,r,roofDepth-.026),b=roof(t,R,roofDepth-.026)
        const lateral=side%2?[0,.034,0]:[.034,0,0]
        const offset=(p,k)=>p.map((v,i)=>v+k*lateral[i])
        const left=offset(a,-1),right=offset(b,-1),inner=offset(b,1),outer=offset(a,1)
        const ends=[left,right,inner,outer],bottom=ends.map(p=>lower(p,.102))
        face(...bottom,'#66472f',false)
        if(detail||i===0)for(const k of [0,2]){
          const l=(k+1)%4
          face(ends[k],ends[l],bottom[l],bottom[k],'#503621',false)
        }
        if(j===steps-1)face(right,inner,bottom[2],bottom[1],'#795437',false)
      }
    }
    // A narrow folded cap follows the curved hip all the way to the corner.
    for(let j=0;j<10;j++){
      const r=j/10,R=(j+1)/10
      const a=roof(-1,r,-.039),b=roof(-1,R,-.039)
      const fold=([x,y,z],k)=>[x+k*.053,y+(side%2?1:-1)*k*.053,z-.05]
      for(const k of [-1,1])face(a,b,fold(b,k),fold(a,k),k===1?'#555451':'#6d6a65',false)
    }
  }
  for(const sign of [-1,1]){
    face([0,-1.045,4.75],[0,1.045,4.75],[sign*.11,1.045,4.65],[sign*.11,-1.045,4.65],'#5e5b55',false)
    if(!detail)continue
    for(const x of [-2.36,2.36]){
      wood({kind:'bracket',lo:[x-.07,sign*3.71-.06,2.51],hi:[x+.07,sign*3.71+.06,2.97]})
      m.tube(point([x,sign*3.77,2.58]),point([x,sign*3.784,2.58]),.026,.026,'#a89669',8)
    }
  }
}
