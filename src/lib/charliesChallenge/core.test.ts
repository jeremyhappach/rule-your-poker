import {describe,it,expect} from 'vitest';
import {createRun,applyIntent,advance,project,obstacleAt,obstacleKind,type Run} from './core';
import {configuration,DIFFICULTIES,LEGACY_VERSION,type Difficulty} from './rules';
const seed=(max:number)=>Math.floor(max/2);
const initial=(d:Difficulty='simple')=>createRun('run','owner','blue',d,1000,seed,LEGACY_VERSION);
function fight(s:Run):Run {
 s=advance(s,s.deadline!,seed);
 while(s.phase==='battle'){
  s=applyIntent(s,{type:'dodge'},s.deadline!-100,seed);s=advance(s,s.deadline!,seed);
  s=applyIntent(s,{type:'attack'},s.updatedAt+1,seed);
  if(s.phase==='battle')s=advance(s,s.deadline!,seed);
 }
 return s;
}
export function win(input:Run):Run {
 let s=input;
 while(s.status==='active'){
  if(s.phase==='question')s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},s.updatedAt+1,seed);
  if(s.phase==='chase'){
   while(s.obstacle<s.config.rules.obstacles){s=applyIntent(s,{type:obstacleKind(s.obstacle)},obstacleAt(s)-100,seed);s=advance(s,obstacleAt(s),seed);}
   s=advance(s,s.phaseAt+s.config.rules.chaseMs,seed);
  }
  if(s.phase==='entrance')s=fight(s);
  if(s.phase==='defeat')s=advance(s,s.deadline!,seed);
 }
 return s;
}
describe('Charlie’s Challenge frozen rules',()=>{
 it.each(Object.keys(DIFFICULTIES) as Difficulty[])('completes all three bosses on %s',d=>{const s=win(initial(d));expect(s.phase).toBe('victory');expect(s.bosses).toBe(3);expect(s.energy).toBe(100);expect(s.lives).toBe(3);expect(s.score).toBe(4150);});
 it('starts with an untimed question and hides the answer',()=>{const s=initial();expect(s.phase).toBe('question');expect(s.deadline).toBeNull();expect(project(s,0,1000).question).not.toHaveProperty('answer');expect(advance(s,1e9,seed).phase).toBe('question');});
 it('wrong answer costs no energy, Bazooka never skips a boss or farms points',()=>{let s=initial();const old=s.question.text;s=applyIntent(s,{type:'answer',value:s.question.choices.find(n=>n!==s.question.answer)!,questionId:s.question.id},1001,seed);expect(s.energy).toBe(100);expect(s.opponent).toBe('bazooka');s=fight(s);s=advance(s,s.deadline!,seed);expect(s.phase).toBe('question');expect(s.stage).toBe(0);expect(s.bosses).toBe(0);expect(s.score).toBe(0);expect(s.question.text).not.toBe(old);expect(win(s).score).toBe(3900);});
 it('uses exact damage, pizza cap and retry checkpoint',()=>{let s=initial();s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},1001,seed);s=advance(s,s.phaseAt+8000,seed);expect(s.energy).toBe(90);s=fight(s);s=advance(s,s.deadline!,seed);s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},s.updatedAt+1,seed);s=advance(s,s.phaseAt+8000,seed);s.energy=20;s=advance(s,s.deadline!+s.config.rules.warningMs,seed);expect(s.phase).toBe('retry');expect(s.energy).toBe(100);expect(s.lives).toBe(2);expect(s.bosses).toBe(1);s=advance(s,s.deadline!,seed);expect(s.phase).toBe('entrance');expect(s.stage).toBe(1);expect(s.hp).toBe(s.maxHp);});
 it('recovers without a browser to exactly one terminal game over',()=>{let s=initial();s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},1001,seed);s=advance(s,1e9,seed);expect(s.phase).toBe('game_over');expect(s.lives).toBe(0);expect(s.deadline).toBeNull();expect(advance(s,1e9+1,seed).score).toBe(s.score);expect(()=>applyIntent(s,{type:'attack'},1e9+1)).toThrow('terminal_run');});
 it('rejects stale answers and impossible battle actions',()=>{const s=initial();expect(()=>applyIntent(s,{type:'answer',value:s.question.answer,questionId:0},1001)).toThrow('invalid_answer');expect(()=>applyIntent(s,{type:'attack'},1001)).toThrow('illegal_action');});
 it('settings are validated and each run receives independent tuning',()=>{expect(()=>configuration('invalid' as never,'simple')).toThrow();expect(()=>configuration('blue','constructor' as never)).toThrow();const a=initial(),b=initial();expect(a.config).not.toBe(b.config);expect(a.config.rules).not.toBe(b.config.rules);});
});
