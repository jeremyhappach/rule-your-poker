import {heightAt,lineAt,extent,version as dartVersion} from '../../lib/darts/precision.mjs'
import {powerAt,hookAt,version as bowlVersion} from '../../lib/bowling/precision.mjs'
import {scaleFor} from '../darts/view.mjs'

const locks=[
  {field:'verticalMs',title:'↕  Height',prompt:'Stop the gold marker at your aim height',button:'Lock height',legend:'↔  Line'},
  {field:'horizontalMs',title:'✓  Height',prompt:'Height set · Stop at the teal ticks',button:'Lock line & throw',legend:'↔  Line'},
]

export function timing(version,steps){
  if(version===dartVersion)return locks
  if(version===bowlVersion)return [
    {...steps[0],position:powerAt,prompt:'Lock power in the narrow teal band'},
    {...steps[1],position:hookAt,prompt:'Center for straight · Time either side for hook'},
  ]
  return steps
}

// Use the board's millimetre transform and the server's exact sweep functions.
// Only the moving pip is gold. Teal marks the sight and the locked height.
export function drawLocks(ctx,w,h,aim,stage,ms){
  const s=scaleFor(w,h)
  ctx.translate(w/2,h/2)
  ctx.scale(s,s)
  const y=heightAt(stage===1?ms:aim.verticalMs,aim.y)
  const x=stage===1?aim.x:lineAt(ms,aim.x)
  const ink='#04161c',gold='#ffd248',teal='#67f4d3'
  function rule(ax,ay,bx,by,color,width){
    ctx.beginPath()
    ctx.moveTo(ax,ay)
    ctx.lineTo(bx,by)
    ctx.lineCap='round'
    ctx.lineWidth=(width+3)/s
    ctx.strokeStyle=color===gold?ink:'#061821b8'
    ctx.stroke()
    ctx.lineWidth=width/s
    ctx.strokeStyle=color
    ctx.stroke()
  }
  if(stage===1){
    rule(x,-extent,x,extent,'#fff8daac',1)
    for(const side of [-1,1])rule(x+side*8,aim.y,x+side*22,aim.y,teal,2)
  }else{
    rule(-extent,y,extent,y,teal,1.5)
    for(const side of [-1,1])rule(aim.x,y+side*8,aim.x,y+side*22,teal,2)
  }
  // Keep the moving marker readable on a short screen. Its crossing point
  // stays in board units, even when the display size or pixel ratio changes.
  ctx.translate(x,y)
  ctx.scale(1/s,1/s)
  if(stage===2)ctx.rotate(Math.PI/2)
  ctx.lineCap='round'
  for(const [width,color] of [[6.5,ink],[3.5,gold]]){
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.beginPath()
    ctx.moveTo(0,-10)
    ctx.lineTo(0,10)
    ctx.moveTo(-6,0)
    ctx.lineTo(6,0)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(0,0,2,0,2*Math.PI)
  ctx.fillStyle=ink
  ctx.fill()
}
