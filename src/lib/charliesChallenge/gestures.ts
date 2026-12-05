import {isVerticalRuleset,VERSION} from './rules';
import type {Intent,View} from './core';

export const gestureKey=(s:View)=>[s.id,s.phase,s.phaseAt,s.cycle,s.cue,s.obstacle].join(':');

/** Direction is classified once, after a deliberate axis-dominant movement. */
export function swipeIntent(s:View,dx:number,dy:number,threshold=28):Intent|null {
 if(s.status!=='active')return null;
 const x=Math.abs(dx),y=Math.abs(dy);
 if(s.phase==='chase'&&s.ruleset===VERSION&&x>=threshold&&x>y*1.25)return {type:'move',direction:dx<0?'left':'right'};
 if(s.phase==='chase'&&y>=threshold&&y>x*1.25)return {type:dy<0?'jump':'duck'};
 if(s.phase==='battle'&&s.cue==='open'&&(s.ruleset===VERSION||s.attackedCycle!==s.cycle)&&dy<=-threshold&&y>x*1.25){
  return isVerticalRuleset(s.ruleset)?{type:'attack',cycle:s.cycle}:{type:'attack'};
 }
 if(s.phase==='battle'&&s.cue==='windup'&&x>=threshold&&x>y*1.25){
  return isVerticalRuleset(s.ruleset)?{type:'dodge',direction:dx<0?'left':'right',cycle:s.cycle}:{type:'dodge',direction:dx<0?'left':'right'};
 }
 return null;
}

export function keyIntent(s:View,code:string):Intent|null {
 if(s.phase==='chase'){
  if(code==='ArrowLeft'||code==='ArrowRight')return swipeIntent(s,code==='ArrowLeft'?-100:100,0);
  if(code==='ArrowUp'||code==='Space')return {type:'jump'};
  if(code==='ArrowDown')return {type:'duck'};
 }
 if(s.phase==='battle'){
  if(code==='ArrowLeft'||code==='ArrowRight')return swipeIntent(s,code==='ArrowLeft'?-100:100,0);
  if(code==='KeyA'||code==='ArrowUp')return swipeIntent(s,0,-100);
 }
 return null;
}
