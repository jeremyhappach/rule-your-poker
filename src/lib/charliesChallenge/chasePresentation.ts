import {obstacleAt,routeObstacle,pizzaAt,type View} from './core';
export const APPROACH_MS=2400, PASS_MS=750;
export function chaseObstacles(s:View,now:number){
 if(s.phase!=='chase')return [];
 return Array.from({length:s.config.rules.obstacles},(_,index)=>{
  const at=obstacleAt(s,index),progress=(now-at+APPROACH_MS)/APPROACH_MS;
  return {index,at,kind:routeObstacle(s,index),progress,passed:index<s.obstacle};
 }).filter(o=>now>=o.at-APPROACH_MS&&now<o.at+PASS_MS&&o.index<=s.obstacle);
}
// Keep the accepted posture visibly clear of the object through its crossing.
// This projects a receipt; it never grants a clear or changes damage.
export function chasePosture(s:View,now:number){
 if(s.phase!=='chase'||!['jump','duck'].includes(s.posture??''))return null;
 const start=s.postureUntil-(s.config.rules.postureMs??1100);
 const crossing=Array.from({length:s.config.rules.obstacles},(_,i)=>({at:obstacleAt(s,i),kind:routeObstacle(s,i)}))
  .find(o=>o.kind===s.posture&&o.at>=start&&o.at<=s.postureUntil&&now<o.at+450);
 if(!crossing&&now>s.postureUntil)return null;
 const end=crossing?crossing.at+450:s.postureUntil;
 const lift=Math.max(0,Math.min(1,(now-start)/130,(end-now)/400));
 return {pose:s.posture!,lift};
}
export function chasePizza(s:View,now:number){
 const at=pizzaAt(s);
 if(s.phase!=='chase'||now<at-APPROACH_MS||now>at+700)return null;
 return {at,progress:Math.min(1,(now-at+APPROACH_MS)/APPROACH_MS),collected:s.pizzaCollected??s.obstacle>s.config.rules.obstacles,resolved:s.obstacle>s.config.rules.obstacles,lane:s.pizzaLane??null,reward:s.pizzaReward??s.config.values.pizza};
}
