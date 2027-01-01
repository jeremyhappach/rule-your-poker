import {inside,check} from '../hillCountry/rules.mjs'
import {discRadius,dist} from './course.mjs'

// Use physical solids only. Roots are ground cover and leaves are penetrable.
// The same test is used for a new finish and for a saved, still-active lie.
export function clearLie(field,p){
  const [x,y]=p,r=discRadius
  if(!inside(field.bounds,p)||field.hazard?.(p))return false
  const z=field.height(x,y)+.018
  for(const [a,b,w,h] of field.trees??[]){
    if(Math.abs(x-a)<w+r&&Math.hypot(x-a,y-b)<w+r&&z<field.height(a,b)+h)return false
  }
  for(const [a,b,w,h] of field.rocks??[]){
    if(Math.hypot(x-a,y-b)<w+r&&z<field.height(a,b)+h+r)return false
  }
  if(field.structure?.blocked?.(x,y,z,r)||field.blocked?.(x,y,z,r))return false
  for(const shelter of field.pergolas??[])if(shelter.blocked(x,y,z,r))return false
  return true
}

// Search from the original mark. Never move a valid adjacent lie, let a
// change of aim select relief, or march through overlapping obstacles.
export function playableLie(field,p){
  if(clearLie(field,p))return p
  const [x,y]=p,away=Math.atan2(y-field.pin[1],x-field.pin[0]),distance=dist(p,field.pin)
  const directions=Array.from({length:48},(_,i)=>{
    const angle=away+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/24
    return [Math.cos(angle),Math.sin(angle)]
  })
  const limit=Math.max(...field.bounds.map(v=>dist(v,p)))
  let nearest
  for(let span=.02;span<=limit;span+=Math.max(.02,span*.05)){
    for(const [a,b] of directions){
      const q=[x+span*a,y+span*b].map(n=>Math.round(n*1e4)/1e4)
      if(!clearLie(field,q))continue
      if(dist(q,field.pin)>=distance)return q
      nearest??=q
    }
    if(nearest&&span>dist(nearest,p)+1)return nearest
  }
  // A boundary can leave no radial path out. Use a surveyed playable
  // point, never an invalid or out-of-bounds coordinate.
  if(nearest)return nearest
  check(field.tee&&clearLie(field,field.tee),'Course has no playable relief')
  return field.tee
}
