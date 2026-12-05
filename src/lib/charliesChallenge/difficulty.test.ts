import {describe,it,expect} from 'vitest';
import {configuration,VERSION,CHASE_VERSION,type Difficulty} from './rules';
import {mathProblem} from './math';
import {createRun,applyIntent,advance,obstacleAt,pizzaAt,routeObstacle,project,type Run,type Direction} from './core';
import {swipeIntent} from './gestures';
const rng=()=>0;
function start(play:Difficulty='standard',math:Difficulty='standard'){return createRun('r','u','blue',play,0,rng,VERSION,math);}
function route(play:Difficulty='standard'){const s=start(play);return applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},1,rng);}
function move(s:Run,lane:Direction|null,at:number){for(let i=0;s.lane!==lane&&i<2;i++)s=applyIntent(s,{type:'move',direction:lane==='left'||lane===null&&s.lane==='right'?'left':'right'},at,rng);return s;}
function win(s:Run){for(let guard=0;s.status==='active'&&guard<200;guard++){
 if(s.phase==='question')s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},s.updatedAt+1,rng);
 else if(s.phase==='chase'){
  if(s.obstacle<s.config.rules.obstacles){const at=obstacleAt(s),kind=routeObstacle(s,s.obstacle);s=kind==='left'||kind==='right'?move(s,kind,at-100):applyIntent(s,{type:kind},at-100,rng);s=advance(s,at,rng);}
  else if(s.obstacle===s.config.rules.obstacles){s=move(s,s.pizzaLane!,pizzaAt(s)-100);s=advance(s,pizzaAt(s),rng);}else s=advance(s,s.deadline!,rng);
 }else if(s.phase==='battle'&&s.cue==='windup'){s=applyIntent(s,{type:'dodge',direction:s.blockedSide==='left'?'right':'left',cycle:s.cycle},s.deadline!-100,rng);s=advance(s,s.deadline!,rng);}
 else if(s.phase==='battle'&&s.cue==='open'){s=applyIntent(s,{type:'attack',cycle:s.cycle},s.updatedAt+1,rng);if(s.phase==='battle')s=advance(s,s.deadline!,rng);}else s=advance(s,s.deadline!,rng);
 }return s;}
describe('independent difficulty /4',()=>{
 for(const math of ['simple','standard','challenge'] as const)for(const play of ['simple','standard','challenge'] as const)it(`completes ${math} math / ${play} play`,()=>{const s=start(play,math),reference=start('simple',math);expect(s.question).toEqual(reference.question);expect(s.config.rules).toEqual(configuration('red',play,VERSION,'simple').rules);expect(win(s)).toMatchObject({phase:'victory',energy:100,lives:3,score:4150});});
 it('keeps math nonnegative, nontrivial, within level and progressive at every gate',()=>{
  for(const level of ['simple','standard','challenge'] as const)for(let stage=0;stage<3;stage++)for(let seed=0;seed<100;seed++){
   let x=seed+1;const random=(n:number)=>{x=(x*1664525+1013904223)>>>0;return x%n;};
   const c=configuration('blue','simple',VERSION,level),q=mathProblem(c,stage,seed,random);
   expect(q.text).not.toMatch(/(?:^|\s)0(?:\s|$)/);expect(q.answer).toBeGreaterThan(0);expect(q.answer).toBeLessThanOrEqual(q.text.includes('×')?100:c.mathRules!.limits[stage]);
  }
  expect(mathProblem(configuration('blue','simple',VERSION,'standard'),1,1,rng).text).toContain('?');
  expect(mathProblem(configuration('blue','simple',VERSION,'challenge'),2,2,rng).text).toContain('×');
 });
 it('requires a late dodge and permits multiple separately timed hits',()=>{
  let s=start();s=applyIntent(s,{type:'answer',value:s.question.choices.find(n=>n!==s.question.answer)!,questionId:1},1,rng);s=advance(s,s.deadline!,rng);
  const early=applyIntent(s,{type:'dodge',cycle:s.cycle,direction:'left'},s.updatedAt+1,rng);expect(advance(early,early.deadline!,rng).energy).toBe(80);
  s=applyIntent(s,{type:'dodge',cycle:s.cycle,direction:'left'},s.deadline!-100,rng);s=advance(s,s.deadline!,rng);expect(s.energy).toBe(100);
  s=applyIntent(s,{type:'attack',cycle:s.cycle},s.updatedAt+1,rng);const hp=s.hp;
  expect(()=>applyIntent(s,{type:'attack',cycle:s.cycle},s.updatedAt+100,rng)).toThrow('wait_for_opening');
  s=applyIntent(s,{type:'attack',cycle:s.cycle},s.updatedAt+350,rng);expect(s.hp).toBe(hp-1);
  expect(swipeIntent(project(s,0,s.updatedAt),0,-80)).toEqual({type:'attack',cycle:s.cycle});
  expect(()=>applyIntent(s,{type:'attack',cycle:s.cycle},s.deadline!,rng)).toThrow('wait_for_opening');
 });
 it('side obstacles demand their clear lane, and pizza requires its lane exactly once',()=>{
  let s=route('simple');s={...s,obstacle:2,deadline:obstacleAt(s,2)};s=applyIntent(s,{type:'jump'},s.deadline!-100,rng);expect(advance(s,s.deadline!,rng).energy).toBe(90);
  s=move(s,'left',s.deadline!-50);expect(advance(s,s.deadline!,rng).energy).toBe(100);
  s={...s,obstacle:s.config.rules.obstacles,deadline:pizzaAt(s),energy:50,pizzaLane:'right',pizzaReward:28};
  expect(advance(s,s.deadline!,rng)).toMatchObject({energy:50,pizzaCollected:false,event:'pizza_missed'});
  s=move(s,'right',s.deadline!-100);s=advance(s,s.deadline!,rng);expect(s).toMatchObject({energy:78,pizzaCollected:true});expect(advance(s,s.updatedAt+1,rng).energy).toBe(78);
 });
 it('varies rewards and lanes, extends routes and preserves frozen v3',()=>{
  const rewards=new Set<number>(),lanes=new Set();for(let n=0;n<3;n++){let s=start();s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:1},1,m=>n%m);rewards.add(s.pizzaReward!);lanes.add(s.pizzaLane);}expect(rewards.size).toBe(3);expect(lanes.size).toBe(3);
  for(const play of ['simple','standard','challenge'] as const){const old=configuration('blue',play,CHASE_VERSION),fresh=configuration('blue',play);expect(fresh.rules.chaseMs).toBeGreaterThan(old.rules.chaseMs);expect(fresh.rules.openMs).toBeLessThan(old.rules.openMs);expect(old.mathDifficulty).toBeUndefined();}
  expect(advance(route(),1e9,rng)).toMatchObject({phase:'game_over',lives:0});
 });
});
