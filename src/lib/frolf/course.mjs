import {elevation,grade,dist,bearing} from '../hillCountry/rules.mjs'

export {dist,bearing}
export const rad=Math.PI/180
export const unit=degrees=>[Math.sin(degrees*rad),Math.cos(degrees*rad)]
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
export const feet=d=>Number((3*d).toFixed(d<10?1:0))
export const version='ptown-frolf/1'
export const bag=[
  {id:'distance',name:'Distance driver',speed:12,glide:5,turn:-2,fade:3,color:'#ff824b'},
  {id:'fairway',name:'Fairway driver',speed:8,glide:6,turn:-1,fade:2,color:'#62edce'},
  {id:'mid',name:'Midrange',speed:5,glide:5,turn:-2,fade:1,color:'#ffda55'},
  {id:'putter',name:'Putter',speed:2,glide:3,turn:0,fade:1,color:'#ddadff'}
]
// World coordinates use Links yards. The target and thrower use the same scale.
export const basket={rim:.897,base:.685,top:1.455,radius:.36,chains:.31}
export const discRadius=.116
export const terrain={
  shotModel:'contact/1',elevation:[[-10,0],[2,0],[24,-1.2],[40,-1.65],[63,-.38],[85,1.22],[99,1.28],[125,.68]],
  slope:[-1.2,.4],terrain:{mounds:[[-15,27,17,21,2.1],[13,47,19,29,1.58],
    [-11,68,17,16,-.99],[19,84,14,21,2.15],[-24,90,17,32,3.7]],green:[0,95,89,.5,10]}
}
export const height=(x,y)=>elevation(terrain,[x,y])
export const slope=p=>grade(terrain,p)
export const windOptions=[[3,-1],[0,0],[-7,1],[2,-9],[1,8]]
export const tee=[0,0], pin=[0,95], par=3
export const bounds=[[-35,-12],[35,-12],[35,124],[-35,124]]
export const rough=(x,y)=>Math.abs(x-2*Math.sin(y*.11))>9+2*Math.cos(y*.14)&&dist([x,y],pin)>12

export function seed(n){
  return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
}
// x, y, trunk radius, height and species. Keep the two routes open on
// opposite sides of the fork. The renderer and collision checks share trunks.
function grove(){
  const rng=seed(831)
  const forest=[
    [-5.2,5,.34,16,1],[6,8,.39,18,0],[-8,18,.33,15,0],[8.6,23,.42,19,1],
    [.72,35,.48,18,1],[-9,41,.35,16,0],[9.8,44,.39,17,0],
    [-10,54,.31,16,1],[10.3,64,.48,19,1],[-8.9,73,.4,16,0],
    [8,80,.29,14,0],[-6.2,99,.28,14,1],[7,101,.38,19,0]
  ]
  for(let i=0;i<660;i++){
    const x=rng()*105-52.5,y=rng()*161-22
    if(y<107&&y>-8&&Math.abs(x)<12+2*Math.sin(y*.12))continue
    if(forest.some(p=>dist(p,[x,y])<4.6))continue
    const r=.15+rng()*.27
    forest.push([x,y,r,7+r*21+rng()*7,Number(rng()>.56)])
  }
  return forest
}
export const trees=grove()
export const courseId='timber-hollow/1'
export const settings={rules:version,course:courseId,bag,par,tee,pin,trees,bounds,terrain,basket,discRadius}
