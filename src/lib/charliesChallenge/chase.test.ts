import {it,expect} from 'vitest';
import {createRun,applyIntent,advance,obstacleAt,pizzaAt,project} from './core';
import {configuration,CHASE_VERSION as VERSION,VERTICAL_VERSION,LEGACY_VERSION,type Difficulty} from './rules';
import {chaseObstacles,chasePosture,chasePizza} from './chasePresentation';
const rng=()=>0;
const route=()=>{const s=createRun('r','u','blue','simple',0,rng,VERSION);return applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},1,rng);};
it.each(['simple','standard','challenge'] as Difficulty[])('doubles %s travel without changing combat, obstacles or frozen rules',difficulty=>{
 const old=configuration('blue',difficulty,VERTICAL_VERSION),fresh=configuration('blue',difficulty,VERSION);
 expect(fresh.rules.chaseMs).toBe(old.rules.chaseMs*2);
 expect({...fresh.rules,chaseMs:old.rules.chaseMs}).toEqual(old.rules);
 expect(configuration('blue',difficulty,LEGACY_VERSION).rules.chaseMs).toBe(difficulty==='challenge'?9000:8000);
});
it('shows the barrier before its crossing and retains it after confirmed clearance',()=>{
 let s=route();const at=obstacleAt(s);expect(chaseObstacles(project(s,0,0),at-2000)).toHaveLength(1);
 s=applyIntent(s,{type:'jump'},at-700,rng);s=advance(s,at,rng);
 expect(s.event).toBe('clear');expect(s.energy).toBe(100);
 expect(chaseObstacles(project(s,1,at),at+400)[0]).toMatchObject({index:0,passed:true,kind:'jump'});
 expect(chasePosture(project(s,1,at),at+200)?.lift).toBeGreaterThan(0);
 expect(chaseObstacles(project(s,1,at),at+751)).toHaveLength(0);
});
it('a wrong posture still damages the player despite visible crossing animation',()=>{
 let s=route();const at=obstacleAt(s);s=applyIntent(s,{type:'duck'},at-700,rng);s=advance(s,at,rng);
 expect(s.event).toBe('hit');expect(s.energy).toBe(90);
 expect(chaseObstacles(project(s,1,at),at+200)[0].passed).toBe(true);
});
it('separates the last duck from a visible 2.4-second pizza approach and one recovery',()=>{
 let s=route();s=advance(s,obstacleAt(s),rng);const last=obstacleAt(s);
 s=applyIntent(s,{type:'duck'},last-700,rng);s=advance(s,last,rng);
 const pizza=pizzaAt(s);expect(pizza-last).toBe(2700);expect(s.energy).toBe(90);
 expect(chasePizza(project(s,2,last),pizza-2401)).toBeNull();
 expect(chasePizza(project(s,2,last),pizza-2300)).toMatchObject({collected:false});
 s=advance(s,pizza,rng);expect(s.energy).toBe(100);expect(s.event).toBe('pizza');
 expect(chasePizza(project(s,3,pizza),pizza+100)?.collected).toBe(true);
 expect(advance(s,pizza+100,rng).energy).toBe(100);
 expect(advance(s,s.phaseAt+16000,rng).phase).toBe('entrance');expect(s.ruleset).toBe(VERSION);
});
