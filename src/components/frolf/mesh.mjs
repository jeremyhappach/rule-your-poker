// World space is right, down the fairway, up. Vertex colours are baked into
// the static course once, keeping the moving scene to two WebGL draw calls.
export const add=(p,q)=>p.map((v,i)=>v+q[i])
export const sub=(p,q)=>p.map((v,i)=>v-q[i])
export const mul=(p,n)=>p.map(v=>v*n)
export const lerp=(p,q,n)=>add(p,mul(sub(q,p),n))
export const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
export const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
export const norm=p=>mul(p,1/(Math.hypot(...p)||1))
export const up=[0,0,1],tau=2*Math.PI
const light=norm([-1,-.45,1.4])
const colors=new Map()
export function rgb(hex){
  if(Array.isArray(hex))return hex
  if(!colors.has(hex))colors.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255))
  return colors.get(hex)
}
export function mesh(){
  const data=[]
  function vertex(p,c){
    data.push(...p,...c)
  }
  function triangle(a,b,c,hex,lit=true){
    const k=lit?.78+.32*dot(norm(cross(sub(b,a),sub(c,a))),light):1
    const col=mul(rgb(hex),k)
    vertex(a,col);vertex(b,col);vertex(c,col)
  }
  function quad(a,b,c,d,col,lit){
    triangle(a,b,c,col,lit);triangle(a,c,d,col,lit)
  }
  function tube(a,b,r,s,col,n=8,flat=1,axis){
    const dir=norm(sub(b,a))
    const v=norm(cross(dir,axis??(Math.abs(dir[2])>.9?[1,0,0]:up)))
    const u=cross(v,dir)
    let prev,next
    for(let i=0;i<=n;i++){
      const theta=tau*i/n
      const offset=add(mul(u,Math.cos(theta)),mul(v,Math.sin(theta)*flat))
      const p=add(a,mul(offset,r)),q=add(b,mul(offset,s))
      if(i){
        quad(prev,p,q,next,col)
        if(s)triangle(b,next,q,col)
        if(r)triangle(a,p,prev,col)
      }
      prev=p;next=q
    }
  }
  function oval(p,w,l,h,col,n=8,m=5,noise){
    let prev=[]
    for(let j=0;j<=m;j++){
      const lat=j*Math.PI/m-Math.PI/2
      const row=[]
      for(let i=0;i<n;i++){
        const a=(i+(j%2)*.5)*tau/n
        const r=noise?.()??1
        row.push(add(p,[w*Math.cos(a)*Math.cos(lat)*r,l*Math.sin(a)*Math.cos(lat)*r,h*Math.sin(lat)*r]))
      }
      if(j)for(let i=0;i<n;i++){
        const k=(i+1)%n
        quad(prev[i],prev[k],row[k],row[i],col)
      }
      prev=row
    }
  }
  return {data,triangle,quad,tube,oval,vertex}
}

function shader(gl,type,source){
  const s=gl.createShader(type)
  gl.shaderSource(s,source);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
}
export function display(canvas,{vertices,forest,pin,terrainEnd=vertices.length/6}){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl)throw Error('Turn on WebGL 2 to play this hole.')
  const prog=gl.createProgram()
  gl.attachShader(prog,shader(gl,gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 color;
    uniform vec3 eye, right, topAxis, forward;
    uniform vec2 lens, pin;
    uniform float ortho;
    uniform int sceneryStart;
    out float viewDepth;
    out vec3 shade;
    out vec3 world;
    void main(){
      vec3 delta=point-eye;
      float depth=dot(delta,forward);
      float w=ortho>0.0?ortho:depth;
      gl_Position=vec4(vec2(dot(delta,right),dot(delta,topAxis))*lens,
        ortho>0.0?(depth/120.-1.)*w:depth*1.0008-.16,w);
      viewDepth=gl_VertexID>=sceneryStart?depth:10000.;
      world=point;
      float fog=ortho>0.0?0.:smoothstep(7.,128.,depth)*.86;
      if(length(point.xy-pin)<.49) fog*=.24;
      shade=mix(color,vec3(.88,.93,.86),fog);
    }`))
  gl.attachShader(prog,shader(gl,gl.FRAGMENT_SHADER,`#version 300 es
    precision mediump float;
    in vec3 shade;
    in vec3 world;
    uniform vec3 disc;
    uniform float clearDepth;
    in float viewDepth;
    out vec4 frag;
    void main(){
      if(viewDepth<clearDepth)discard;
      float dz=disc.z-world.z;
      float gap=length(world.xy-disc.xy-vec2(.55,.24)*dz);
      float s=dz>.01?(1.-smoothstep(.07,.15+dz*.07,gap))*.46/(1.+dz*.22):0.;
      frag=vec4(shade*(1.-s),1.);
    }`))
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  gl.uniform2fv(gl.getUniformLocation(prog,'pin'),pin)
  const uniforms=Object.fromEntries(['eye','right','topAxis','forward','lens','ortho','disc','sceneryStart','clearDepth'].map(k=>[k,gl.getUniformLocation(prog,k)]))
  const fixed=gl.createBuffer(),live=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,fixed)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.enable(gl.DEPTH_TEST)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  function draw(buffer,count,cam){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0)
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12)
    // Leave whole silhouettes at the inspection point. Omit overhanging
    // foreground foliage, and a trunk only if it blocks the sight line.
    let first=0
    if(cam?.cutaway){
      const [rx,ry]=cam.right
      for(const tree of forest){
        const dx=tree.x-cam.eye[0],dy=tree.y-cam.eye[1]
        const across=Math.abs(rx*dx+ry*dy),along=rx*dy-ry*dx
        if(along>cam.cutaway||along<-.3*tree.h||across>.29*tree.h)continue
        const stop=along<(cam.clearDepth??Infinity)&&across<tree.r+.26?tree.start:tree.crown
        gl.drawArrays(gl.TRIANGLES,first,stop-first)
        first=tree.end
      }
    }
    gl.drawArrays(gl.TRIANGLES,first,count/6-first)
  }
  return (cam,body,disc)=>{
    gl.uniform3fv(uniforms.disc,disc)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    for(const k of ['eye','right','forward','topAxis'])gl.uniform3fv(uniforms[k],cam[k])
    gl.uniform2fv(uniforms.lens,cam.lens)
    gl.uniform1f(uniforms.ortho,cam.ortho)
    gl.uniform1f(uniforms.clearDepth,cam.clearDepth??0)
    gl.uniform1i(uniforms.sceneryStart,terrainEnd)
    draw(fixed,vertices.length,cam)
    gl.uniform1i(uniforms.sceneryStart,cam.actorEnd??body.data.length/6)
    gl.bindBuffer(gl.ARRAY_BUFFER,live)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(body.data),gl.DYNAMIC_DRAW)
    draw(live,body.data.length)
  }
}
