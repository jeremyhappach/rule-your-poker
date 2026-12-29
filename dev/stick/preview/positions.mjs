import {play,pockets,tableFor,version} from '../../../src/lib/stick/engine.mjs'

// One initial position, then actual calls and strokes. No frame or outcome fixtures.
export function visit(kind,rules=version){
 const table=tableFor(rules),balls=Array(16).fill(null),normal=kind==='run'
 if(kind==='early'){
  balls[0]=[500,500];balls[1]=[314,314];balls[8]=[165,165];balls[9]=[680,965]
  const before={balls,groups:['SOLIDS','STRIPES'],hand:null,breaking:false}
  const input={action:'shot',angle:-.75*Math.PI,spin:[0,0],power:.23,call:{ball:1,pocket:0,route:[1]}}
  return [{before,input,...play(before,0,input,'df342d11',false,table)}]
 }
 balls[0]=[500,1000];balls[9]=[655,210]
 const order=normal?[0,3,4,5,1]:[0,3,4]
 order.forEach((p,i)=>{
  const [x,y]=pockets[p],[a,b]=balls[i],distance=i===3?300:i===4?410:163
  const scale=distance/Math.hypot(a-x,b-y)
  balls[i+1]=[x+(a-x)*scale,y+(b-y)*scale]
 })
 if(normal){balls[6]=[640,1250];balls[8]=[140,1370];order.push(2)}
 else{balls[8]=balls[3];balls[3]=null}
 let board={balls,groups:['SOLIDS','STRIPES'],breaking:false,hand:null}
 return order.map((p,i)=>{
  const ball=!normal&&i===2?8:i+1
  const [px,py]=ball===4?[1000,1971]:ball===5?[970,0]:pockets[p]
  const [bx,by]=board.balls[ball],[cx,cy]=board.balls[0]
  const offset=ball===6?0:2*table.R/Math.hypot(bx-px,by-py)
  const input={action:'shot',angle:Math.atan2(by+(by-py)*offset-cy,bx+(bx-px)*offset-cx),
   power:ball===6?.265:.36,spin:[0,ball===8&&kind==='scratch'?-1:0],
   call:{ball,pocket:ball===8&&kind==='wrong'?3:p,route:[ball]}}
  const before=board,result=play(before,0,input,'00000001',false,table)
  board=result.board
  return {before,input,...result}
 })
}
