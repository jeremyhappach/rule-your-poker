import {describe,it,expect} from 'vitest';
import {advance,applyIntent,blockedSide,createRun,obstacleAt,obstacleKind,type Run,type Direction} from './core';
import {V2_DIFFICULTIES as DIFFICULTIES,LEGACY_VERSION,VERTICAL_VERSION as VERSION,type Difficulty} from './rules';
const rng=(n:number)=>Math.floor(n/2);
const initial=(difficulty:Difficulty='simple')=>createRun('run','owner','blue',difficulty,1000,rng,VERSION);
function fightInput(difficulty:Difficulty='simple'){
 let s=initial(difficulty);
 s=applyIntent(s,{type:'answer',questionId:s.question.id,value:s.question.choices.find(x=>x!==s.question.answer)!},1001,rng);
 return advance(s,s.deadline!,rng);
}
function dodge(s:Run,at=s.updatedAt+1,direction:Direction=s.blockedSide==='left'?'right':'left'){
 return applyIntent(s,{type:'dodge',direction,cycle:s.cycle},at,rng);
}
function battle(s:Run){
 while(s.phase==='battle'){
  if(s.cue==='windup'){s=dodge(s);s=advance(s,s.deadline!,rng);}
  else if(s.cue==='open'){s=applyIntent(s,{type:'attack',cycle:s.cycle},s.updatedAt+1,rng);if(s.phase==='battle')s=advance(s,s.deadline!,rng);}
  else s=advance(s,s.deadline!,rng);
 }return s;
}
function win(s:Run){
 while(s.status==='active'){
  if(s.phase==='question')s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},s.updatedAt+1,rng);
  if(s.phase==='chase'){
   while(s.obstacle<s.config.rules.obstacles){s=applyIntent(s,{type:obstacleKind(s.obstacle)},obstacleAt(s)-100,rng);s=advance(s,obstacleAt(s),rng);}
   s=advance(s,s.phaseAt+s.config.rules.chaseMs,rng);
  }
  if(s.phase==='entrance')s=advance(s,s.deadline!,rng);
  if(s.phase==='battle')s=battle(s);
  if(s.phase==='defeat')s=advance(s,s.deadline!,rng);
 }return s;
}
describe('Charlie vertical /2',()=>{
 it.each(Object.keys(DIFFICULTIES) as Difficulty[])('completes all routes with full energy on %s',d=>{
  const s=win(initial(d));expect(s.ruleset).toBe(VERSION);expect(s.phase).toBe('victory');expect(s.energy).toBe(100);expect(s.lives).toBe(3);expect(s.score).toBe(4150);
 });
 it('freezes Simple at 2.4s tell, 2.6s opening and 1.2s recovery',()=>{
  let s=fightInput();expect(s.deadline!-s.cueAt!).toBe(2400);
  s=dodge(s);s=advance(s,s.deadline!,rng);expect(s.cue).toBe('open');expect(s.deadline!-s.cueAt!).toBe(2600);
  s=advance(s,s.deadline!,rng);expect(s.cue).toBe('recovery');expect(s.deadline!-s.cueAt!).toBe(1200);
  expect(()=>dodge(s)).toThrow('invalid_dodge');expect(()=>applyIntent(s,{type:'attack',cycle:s.cycle},s.updatedAt+1,rng)).toThrow('wait_for_opening');
  s=advance(s,s.deadline!,rng);expect(s.cycle).toBe(1);expect(s.lane).toBeNull();
 });
 it.each([0,1,1200,2399])('accepts dodge %i ms into the windup through its impact',offset=>{
  let s=fightInput();s=dodge(s,s.cueAt!+offset);s=advance(s,s.deadline!,rng);expect(s.energy).toBe(100);
 });
 it('a late dodge cannot undo an impact or protect the next cycle',()=>{
  let s=fightInput();expect(()=>dodge(s,s.deadline!)).toThrow('invalid_dodge');
  s=dodge(s);s=advance(s,s.deadline!+s.config.rules.openMs+s.config.rules.recoveryMs!+s.config.rules.warningMs,rng);expect(s.energy).toBe(80);
 });
 it('rejects stale cycle and phase controls',()=>{
  const s=fightInput();expect(()=>applyIntent(s,{type:'dodge',direction:'left',cycle:-1},s.updatedAt+1,rng)).toThrow();
  expect(()=>applyIntent(s,{type:'jump'},s.updatedAt+1,rng)).toThrow();
  expect(()=>applyIntent(initial(),{type:'dodge',direction:'right',cycle:0},1001,rng)).toThrow();
 });
 it('Jack always leaves an open side and permits correcting a blocked-side dodge',()=>{
  for(let cycle=0;cycle<24;cycle++){
   let s=fightInput();s.opponent='boss';s.stage=2;s.cycle=cycle;s.blockedSide=blockedSide(s);
   expect([null,'left','right']).toContain(s.blockedSide);
   if(s.blockedSide){
    const bad=dodge(s,s.updatedAt+1,s.blockedSide);expect(advance(bad,bad.deadline!,rng).energy).toBe(80);
    s=dodge(bad,bad.deadline!-1,s.blockedSide==='left'?'right':'left');
   }else s=dodge(s);
   expect(advance(s,s.deadline!,rng).energy).toBe(100);
  }
 });
 it('Bazooka returns to a new question without skipped bosses or extra score',()=>{
  let s=battle(fightInput());s=advance(s,s.deadline!,rng);expect(s.phase).toBe('question');expect(s.bosses).toBe(0);expect(s.score).toBe(0);expect(win(s).score).toBe(3900);
 });
 it('retains exact pizza, energy, life and zero-client behavior',()=>{
  let s=initial();s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},1001,rng);
  s=advance(s,s.phaseAt+7400,rng);expect(s.energy).toBe(90);expect(s.event).toBe('pizza');
  s=advance(s,s.deadline!,rng);s.energy=20;s=advance(s,s.deadline!+2400,rng);expect(s.phase).toBe('retry');expect(s.lives).toBe(2);expect(s.energy).toBe(100);
  s=advance(s,1e9,rng);expect(s.phase).toBe('game_over');expect(s.lives).toBe(0);expect(s.deadline).toBeNull();
 });
 it('does not add vertical state or change timing in legacy runs',()=>{
  let s=createRun('old','owner','red','simple',1000,rng,LEGACY_VERSION);
  expect(s.config.rules.warningMs).toBe(1800);expect(s.lane).toBeUndefined();
  s=applyIntent(s,{type:'answer',value:s.question.choices.find(n=>n!==s.question.answer)!,questionId:s.question.id},1001,rng);s=advance(s,s.deadline!,rng);
  s=applyIntent(s,{type:'dodge'},s.updatedAt+1,rng);s=advance(s,s.deadline!,rng);expect(s.energy).toBe(100);expect(s.cueAt).toBeUndefined();
 });
});
