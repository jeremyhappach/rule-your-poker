import {describe,it,expect} from 'vitest';
import {createRun,project,type Phase,type View} from './core';
import {gestureKey,keyIntent,swipeIntent} from './gestures';
const view=(phase:Phase):View=>({...project(createRun('run','owner','blue','simple',0,()=>0,'charlies-challenge/3'),0,0),phase});
describe('phase-specific Charlie gestures',()=>{
 it('maps up/down only to chase jump/duck',()=>{
  const s=view('chase');expect(swipeIntent(s,0,-80)).toEqual({type:'jump'});expect(swipeIntent(s,0,80)).toEqual({type:'duck'});
  expect(swipeIntent(s,80,0)).toBeNull();expect(swipeIntent(s,0,-12)).toBeNull();expect(swipeIntent(s,50,50)).toBeNull();
 });
 it('maps left/right only to a fight dodge in the exact cycle',()=>{
  const s=view('battle');expect(swipeIntent(s,-80,0)).toEqual({type:'dodge',direction:'left',cycle:0});expect(swipeIntent(s,80,0)).toEqual({type:'dodge',direction:'right',cycle:0});
  expect(swipeIntent(s,0,-80)).toBeNull();expect(swipeIntent({...s,cue:'open'},80,0)).toBeNull();expect(swipeIntent({...s,cue:'recovery'},80,0)).toBeNull();
 });
 it.each(['question','entrance','defeat','retry','victory','game_over'] as Phase[])('ignores swipes in %s',phase=>{
  expect(swipeIntent(view(phase),80,0)).toBeNull();expect(swipeIntent(view(phase),0,-80)).toBeNull();
 });
 it('attacks only on an unused green opening, with a deliberate upward swipe',()=>{
  const s={...view('battle'),cue:'open' as const};expect(swipeIntent(s,0,-80)).toEqual({type:'attack',cycle:0});
  for(const bad of [{...s,cue:'windup' as const},{...s,cue:'recovery' as const},{...s,attackedCycle:0},{...s,status:'completed' as const}])expect(swipeIntent(bad,0,-80)).toBeNull();
  expect(swipeIntent(s,0,80)).toBeNull();expect(swipeIntent(s,80,0)).toBeNull();expect(keyIntent(s,'ArrowUp')).toEqual({type:'attack',cycle:0});
 });
 it('invalidates a gesture across run, phase, cue, cycle or obstacle boundaries',()=>{
  const s=view('battle');for(const delta of [{id:'next'},{phaseAt:1},{phase:'chase' as const},{cue:'open' as const},{cycle:1},{obstacle:1}])expect(gestureKey({...s,...delta})).not.toBe(gestureKey(s));
 });
 it('keeps keyboard and attack controls in their correct phases',()=>{
  expect(keyIntent(view('chase'),'ArrowUp')).toEqual({type:'jump'});expect(keyIntent(view('chase'),'ArrowDown')).toEqual({type:'duck'});
  expect(keyIntent(view('chase'),'KeyA')).toBeNull();expect(keyIntent(view('battle'),'ArrowUp')).toBeNull();expect(keyIntent(view('battle'),'Space')).toBeNull();
  expect(keyIntent(view('battle'),'KeyA')).toBeNull();expect(keyIntent({...view('battle'),cue:'open'},'KeyA')).toEqual({type:'attack',cycle:0});
 });
});
