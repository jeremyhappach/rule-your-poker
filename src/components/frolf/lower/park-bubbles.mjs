import {dot} from '../mesh.mjs'

// Transparent, camera-facing films use the course depth buffer. Draw them
// back to front after the opaque pass without writing depth or changing
// the mesh attributes used by the next player, flyover or throw frame.
const vertex=`#version 300 es
precision highp float;
uniform vec3 eye,right,topAxis,forward,at;
uniform vec2 lens;
uniform float radius;
out vec2 coord;
void main(){
  coord=vec2(gl_VertexID==1||gl_VertexID==3?1.:-1.,gl_VertexID>1?1.:-1.);
  vec3 delta=at+radius*(coord.x*right+coord.y*topAxis)-eye;
  float depth=dot(delta,forward);
  gl_Position=vec4(vec2(dot(delta,right),dot(delta,topAxis))*lens,depth*1.0008-.16,depth);
}`
const fragment=`#version 300 es
precision highp float;
in vec2 coord;
out vec4 frag;
uniform vec2 life;
void main(){
  float d=length(coord);
  if(d>=1.)discard;
  float z=sqrt(max(0.,1.-d*d));
  float hue=8.*z+coord.y*2.6+coord.x*2.4+life.y;
  vec3 tint=.7+.3*cos(hue+vec3(0.,2.1,4.2));
  float gleam=1.-smoothstep(.05,.21,length((coord-vec2(-.34,.58))*vec2(.86,1.35)));
  gleam+=1.-smoothstep(.025,.09,length(coord-vec2(-.56,.34)));
  gleam+=smoothstep(.78,.97,d)*smoothstep(.12,.7,-coord.x+coord.y);
  gleam+=smoothstep(.62,.89,d)*smoothstep(.1,.96,coord.x-coord.y);
  vec3 film=mix(tint+vec3(.035,.065,.09),vec3(1.),min(1.,gleam));
  float a=(.086+.78*pow(d,6.)+.12*smoothstep(.36,.93,d)+gleam)*life.x;
  frag=vec4(film,clamp(a,0.,1.)*smoothstep(0.,.045,1.-d));
}`

export function bubblePass(canvas){
  const gl=canvas.getContext('webgl2')
  const course=gl.getParameter(gl.CURRENT_PROGRAM)
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    const message=gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error(message)
  }
  const keys=['eye','right','topAxis','forward']
  const u=Object.fromEntries([...keys,'lens','at','radius','life'].map(k=>[k,gl.getUniformLocation(program,k)]))
  function draw(cam,films){
    gl.useProgram(program)
    for(const k of keys)gl.uniform3fv(u[k],cam[k])
    gl.uniform2fv(u.lens,cam.lens)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    films.sort((a,b)=>dot(b,cam.forward)-dot(a,cam.forward))
    for(const [x,y,z,r,a,s] of films){
      gl.uniform3f(u.at,x,y,z)
      gl.uniform1f(u.radius,r)
      gl.uniform2f(u.life,a,s)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ZERO)
    gl.useProgram(course)
  }
  return {draw,dispose:()=>gl.deleteProgram(program)}
}
