// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {GAME_CATALOG,ARCADE_GAMES,findGame,eligibility,isDiscovered} from './index';
import {rulesModes} from './rulesModes';
import {GAME_KEYS,enumerateAnchoredArtifacts,type GameKey} from '@/lib/geometryLab/descriptorIndex';
import fixture from '../../../dev/lobby-catalog/production-fixture.json';
import evidence from '../../../dev/lobby-catalog/admission-evidence.json';
describe('integrated catalog parity',()=>{
 it('covers exactly deployed defaults and enabled Arcade games without activating placeholders',()=>{
 expect(GAME_CATALOG.filter(g=>!['bowling','shootin-stick','darts','hill-country','frolf','charlies-challenge','backgammon','chess','river-city-run','ship-cap-voyage','horses-blitz','357-drop','crib-lab','chucky-showdown','ptown-words','quintzee','canasta','six-card-golf','battle-31','race-poker','mega-card-golf'].includes(g.id)).map(g=>g.defaultsKey).sort()).toEqual([...fixture.defaults.map(g=>g.game_type),'five-alive'].sort());
 expect(ARCADE_GAMES.filter(g=>!['bowling','shootin-stick','darts','hill-country','frolf','charlies-challenge','river-city-run','ship-cap-voyage','horses-blitz','357-drop','crib-lab','chucky-showdown','mega-card-golf','quintzee'].includes(g.id)).map(g=>g.id).sort()).toEqual([...new Set(fixture.arcadeRules.filter(r=>r.enabled).map(r=>r.game)),'five-alive'].sort());
 expect(new Set(GAME_CATALOG.map(g=>g.id)).size).toBe(GAME_CATALOG.length);
 expect(findGame('holm')?.id).toBe('holm-game');expect(findGame('357')?.defaultsKey).toBe('3-5-7');expect(findGame('six-card-golf')).toMatchObject({availability:'six-card-golf',modes:['multiplayer'],players:{min:2,max:4}});expect(isDiscovered(findGame('six-card-golf')!,{})).toBe(false);
 });
 it('registers Five Alive as one solo Arcade entry with Async help and no live-table admission',()=>{
 const game=findGame('five-alive')!;
 expect(GAME_CATALOG.filter(g=>g.id==='five-alive')).toHaveLength(1);
 expect(game).toMatchObject({defaultsKey:'five-alive',category:'other',order:26,arcadeSection:'originals',modes:['arcade'],players:{min:1,max:1,selection:'solo'},bots:'unsupported',availability:'five-alive',rules:{fixedVersion:'five-alive/1'}});
 expect(rulesModes(game)).toEqual(['arcade','async']);
 expect(isDiscovered(game,{})).toBe(false);
 expect(eligibility(game,{players:1,humans:1},{'five-alive':true})).toBe('Arcade only');
 });
 it('gates Quintzee to approved fake-money rosters and separate Arcade admission',()=>{
 const game=findGame('quintzee')!;expect(game.modes).toEqual(['multiplayer','arcade']);expect(isDiscovered(game,{})).toBe(false);
 for(const players of [2,3,4]){expect(eligibility(game,{players,humans:1,realMoney:false},{quintzee:true})).toBeNull();expect(eligibility(game,{players,humans:players,realMoney:true},{quintzee:true})).toBe('Fake money only');}
 expect(eligibility(game,{players:5,humans:1,realMoney:false},{quintzee:true})).toBe('2–4 players');
 });
 it('keeps Battle 31 local, capability gated and multiplayer only',()=>{const game=findGame('battle-31')!;expect(game.modes).toEqual(['multiplayer']);expect(game.players).toMatchObject({min:2,max:2});expect(isDiscovered(game,{})).toBe(false);});
 it('allows qualified live Words humans in both modes and bots only in fake money',()=>{const game=findGame('ptown-words')!;expect(game.family).toBe('megatouch');expect(game.modes).toEqual(['multiplayer']);expect(isDiscovered(game,{})).toBe(false);for(const players of [2,3,4]){expect(eligibility(game,{players,humans:players,realMoney:true},{'ptown-words':true})).toBeNull();expect(eligibility(game,{players,humans:1,realMoney:false},{'ptown-words':true})).toBeNull();expect(eligibility(game,{players,humans:1,realMoney:true},{'ptown-words':true})).toBe('Bots require fake money');}expect(eligibility(game,{players:2,humans:0,realMoney:false},{'ptown-words':true})).toBe('A human player is required');});
 it('matches the deployed exact-two and range guards, not presentation-family guesses',()=>{
 for(const [id,rpc] of [['boxdrop','boxdrop_configure'],['trip-flip','trip_flip_configure']] as const){expect(evidence.constraints[rpc].join(' ')).toContain('<>2');expect(findGame(id)?.players).toMatchObject({min:2,max:2});}
 for(const [id,rpc] of [['tri-towers','tri_towers_configure'],['eleven-up','eleven_up_configure'],['royal-flash','royal_flash_configure'],['take-two','take_two_configure']] as const){expect(evidence.constraints[rpc].join(' ')).toContain('BETWEEN 2 AND 7');expect(findGame(id)?.players).toMatchObject({min:2,max:7});}
 expect(evidence.constraints.run21_configure.join(' ')).toContain('<>2');
 });
 it('retains only existing geometry keys with real descriptors',()=>{const keys=GAME_CATALOG.flatMap(g=>g.geometry?[g.geometry]:[]);expect(keys.sort()).toEqual([...GAME_KEYS].sort());for(const key of keys)expect(enumerateAnchoredArtifacts(key as GameKey).length).toBeGreaterThan(0);});
 it.each(GAME_CATALOG)('$id fails closed on invalid roster and unavailable capability',game=>{
 const access=Object.fromEntries(GAME_CATALOG.map(g=>[g.availability,true]));
 if(!game.modes.includes('multiplayer')){expect(['charlies-challenge','river-city-run','ship-cap-voyage','horses-blitz','357-drop','mega-card-golf','chucky-showdown','crib-lab','five-alive','frolf','bowling']).toContain(game.id);expect(eligibility(game,{players:1,humans:1},access)).toBe('Arcade only');expect(isDiscovered(game,{})).toBe(false);return;}
 expect(eligibility(game,{players:0,humans:0},access)).not.toBeNull();
 expect(eligibility(game,{players:game.players.max+1,humans:2},access)).not.toBeNull();
 expect(eligibility(game,{players:game.players.min,humans:game.players.min,realMoney:['shootin-stick','darts'].includes(game.id)},access)).toBeNull();
 if(['shootin-stick','darts'].includes(game.id))expect(eligibility(game,{players:2,humans:2,realMoney:false},access)).toBe('Real money only');
 if(game.availability!=='existing-setup'){expect(isDiscovered(game,{})).toBe(false);expect(eligibility(game,{players:2,humans:2},{})).toBe('Currently unavailable');}
 });
 it('allows exactly one bot at a two-seat play-money Backgammon table',()=>{
  const game=findGame('backgammon')!;
  const check=(humans:number,realMoney?:boolean,players=2)=>eligibility(game,{players,humans,realMoney},{backgammon:true});
  expect(check(1,false)).toBeNull();
  expect(check(1,true)).toBe('Bots require fake money');
  expect(check(1)).toBe('Bots require fake money');
  expect(check(0,false)).toBe('A human player is required');
  expect(check(1,false,3)).toBe('Exactly 2 players');
  expect(check(2,false)).toBeNull();
 });
 it('keeps bot policy distinct from seat count and money mode',()=>{
 for(const realMoney of [false,true]){
  expect(eligibility(findGame('eleven-up')!,{players:2,humans:1,realMoney},{'eleven-up':true})).toBe(realMoney?'Bots require fake money':null);
  expect(eligibility(findGame('eleven-up')!,{players:7,humans:1,realMoney},{'eleven-up':true})).toBe(realMoney?'Bots require fake money':null);
  expect(eligibility(findGame('eleven-up')!,{players:2,humans:0,realMoney},{'eleven-up':true})).toBe('A human player is required');
 }
 expect(eligibility(findGame('run21')!,{players:2,humans:1,realMoney:true},{run21:true})).toBe('Bots require fake money');
 expect(eligibility(findGame('run21')!,{players:2,humans:1,realMoney:false},{run21:true})).toBeNull();
 });
});
