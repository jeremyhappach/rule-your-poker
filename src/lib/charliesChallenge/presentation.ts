import type {Direction,View} from './core';
import {LEGACY_VERSION,VERSION} from './rules';

export const IMPACT_MS=450;
export function impactAt(s:View){return s.cueAt??((s.deadline??s.updatedAt)-s.config.rules.openMs);}
export function centerThreat(s:View,now:number){
 return s.phase==='battle'&&(s.cue==='windup'||s.cue==='open'&&now<impactAt(s)+IMPACT_MS);
}
/** Visual return only. The server retains its resolved dodge and damage receipt. */
export function displayLane(s:View,now:number,direction?:Direction,dodgedAt?:number):Direction|null {
 if(s.ruleset===VERSION&&s.phase==='chase')return s.lane??null;
 if(s.ruleset===VERSION&&s.cue==='windup'&&now>s.postureUntil)return null;
 const lane=s.ruleset===VERSION?s.lane:s.lane??direction??(s.ruleset===LEGACY_VERSION&&s.posture==='dodge'?'left':null);
 if(!lane||s.phase!=='battle'||s.cue==='recovery')return null;
 if(centerThreat(s,now))return lane;
 return now<Math.max((dodgedAt??impactAt(s))+1000,impactAt(s)+IMPACT_MS)?lane:null;
}
export function travelProgress(s:View,now:number){
 if(s.phase==='chase')return Math.max(0,Math.min(1,(now-s.phaseAt)/s.config.rules.chaseMs));
 return ['entrance','battle','defeat'].includes(s.phase)&&s.opponent==='boss'?1:0;
}
