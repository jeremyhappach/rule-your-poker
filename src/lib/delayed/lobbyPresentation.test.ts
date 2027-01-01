// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {orderedLobbyGames,lobbyGameGroup,matchGameMix,matchLobbyStatus} from './lobbyPresentation';
import type {ChildSummary,Home} from './client';
import {discConfig} from '@/lib/frolf/identity.mjs';
import {configuration,OLMOS} from '@/lib/hillCountry/rounds.mjs';
const now=1800000000000;
const child=(game:ChildSummary['game'],patch:Partial<ChildSummary>={}):ChildSummary=>({
 id:game,ordinal:1,game,stake:5,config:{},starter:'a',actor:'b',segment:1,revision:1,terminal:false,
 availableAt:null,lastCallAt:null,expiresAt:new Date(now+3600000).toISOString(),startedAt:null,
 playable:false,playableDeadline:new Date(now+180000).toISOString(),opponentPlayableDeadline:new Date(now+180000).toISOString(),result:null,...patch,
});
const home=(lineup:ChildSummary[],patch:Partial<Home>={}):Home=>({
 id:'match',status:'active',revision:1,realMoney:false,offerHash:'',organizer:'a',opponent:'b',
 players:[{id:'a',name:'Same'},{id:'b',name:'Same'}],createdAt:'',invitationExpiresAt:new Date(now+3600000).toISOString(),acceptedAt:'',
 settledAt:null,held:false,lineup,net:0,completed:0,exposure:5,receipt:null,serverAt:now,...patch,
});
describe('viewer-specific playability versus turn ownership',()=>{
 it('keeps true review and turn counts when only some games hide their finish',()=>{
  const unseen={terminal:true,viewed:false};
  const match=home([child('shootin-stick',unseen),child('chess',unseen),child('tri-towers',unseen)]);
  expect(matchLobbyStatus(match,'a',now)).toMatchObject({hideProgress:true,takeTurn:true,own:0,other:0,turnReviews:2,finalResults:3,results:3,actionable:true,nextDeadline:Infinity});
  expect(match.lineup.map(c=>lobbyGameGroup(c,match,'a',now))).toEqual([0,0,1]);
 });
 it('keeps the authoritative bonus action after game and finale acknowledgments',()=>{
  const bonus=child('tri-towers',{terminal:true,viewed:true,playable:true,bonusAvailable:true,flowVersion:'delayed/sealed/1'});
  const match=home([bonus],{status:'settled',finaleViewed:true,reviewsComplete:true,receipt:{},attention:{invitation:false,turnChildIds:[bonus.id],reviewCount:0,finale:false}});
  expect(matchLobbyStatus(match,'a',now)).toMatchObject({own:1,results:0,finale:false,bonuses:[bonus],actionable:true});
  expect(lobbyGameGroup(bonus,match,'a',now)).toBe(0);
  // A response arriving just after its deadline still schedules reconciliation.
  expect(matchLobbyStatus(match,'a',now+3600000).nextDeadline).toBe(now+180000);
  match.attention!.turnChildIds=[];
  expect(matchLobbyStatus(match,'a',now)).toMatchObject({own:0,bonuses:[],actionable:false});
 });
 it('uses authoritative review and invitation state even when older card fields disagree',()=>{
  const match=home([child('run21',{terminal:true,viewed:false})],{status:'invited',attention:{invitation:false,turnChildIds:[],reviewCount:0,finale:false}});
  expect(matchLobbyStatus(match,'b',now)).toMatchObject({accepts:false,results:0,actionable:false});
 });
 it('makes only invitations, playable turns and unseen completed games actionable',()=>{
  expect(matchLobbyStatus(home([],{status:'invited'}),'b',now).actionable).toBe(true);
  const review=child('run21',{pendingResults:{b:2},playable:false});
  expect(matchLobbyStatus(home([review]),'a',now)).toMatchObject({own:0,results:0,actionable:false});
  expect(matchLobbyStatus(home([{...review,pendingResults:{a:2}}]),'a',now)).toMatchObject({results:0,actionable:false});
  const own=child('boxdrop',{actor:'a',playable:true});
  expect(matchLobbyStatus(home([review,own]),'a',now)).toMatchObject({own:1,results:0,actionable:true});
  expect(matchLobbyStatus(home([{...review,pendingResults:{}},own]),'a',now).actionable).toBe(true);
  expect(matchLobbyStatus(home([{...review,pendingResults:{}},{...own,actor:'b',playable:false}]),'a',now).actionable).toBe(false);
 });
 it('counts one unseen final outcome regardless of unread historical turns',()=>{expect(matchLobbyStatus(home([child('ptown-words',{terminal:true,viewed:false,pendingResults:{b:27},reviewCount:28})]),'a',now).results).toBe(1);expect(matchLobbyStatus(home([child('ptown-words',{terminal:true,viewed:true,pendingResults:{b:27}})]),'a',now).results).toBe(0);});
 it.each(['chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown'] as const)('counts the opponent-owned %s turn despite playable=false',game=>{
  expect(matchLobbyStatus(home([child(game)]),'a',now)).toMatchObject({own:0,other:1,actionable:false,nextDeadline:now+180000});
  expect(matchLobbyStatus(home([child(game,{playable:true})]),'b',now)).toMatchObject({own:1,other:0,actionable:true});
 });
 it('excludes completed, expired, unassigned and unrelated actors and respects own admission',()=>{
  const items=[child('chess'),child('run21',{terminal:true}),child('boxdrop',{playableDeadline:new Date(now).toISOString(),opponentPlayableDeadline:new Date(now).toISOString()}),
   child('quintzee',{actor:null}),child('take-two',{actor:'outsider'}),child('tri-towers',{actor:'a',playable:false})];
  expect(matchLobbyStatus(home(items),'a',now)).toMatchObject({own:0,other:1});
  expect(matchLobbyStatus(home([child('run21',{playable:undefined,playableDeadline:undefined})]),'a',now).other).toBe(1);
 });
 it.each([{status:'invited'},{status:'settled'},{status:'declined'},{held:true},{removedAt:'removed'}])('excludes inactive matches %j',patch=>{
  expect(matchLobbyStatus(home([child('chess')],patch),'a',now)).toMatchObject({own:0,other:0});
 });
});
describe('Five Alive simultaneous obligations with current lobby guards',()=>{
 it.each([null,'a','b'] as const)('counts both players independently of actor %s in a mixed lineup',actor=>{
  const five=child('five-alive',{actor,playable:true,opponentPlayable:true});
  const match=home([five,child('chess'),child('run21',{actor:'a',playable:true})]);
  expect(matchLobbyStatus(match,'a',now)).toMatchObject({own:2,other:2,actionable:true});
  expect(lobbyGameGroup(five,match,'a',now)).toBe(0);
  five.playable=false;
  expect(matchLobbyStatus(match,'a',now)).toMatchObject({own:1,other:2});
  expect(lobbyGameGroup(five,match,'a',now)).toBe(2);
  five.opponentPlayable=false;
  expect(matchLobbyStatus(home([five]),'a',now)).toMatchObject({own:0,other:0,actionable:false,nextDeadline:Infinity});
 });
 it.each([{status:'invited'},{status:'settled'},{status:'declined'},{held:true},{removedAt:'removed'}])('does not revive either player in an inactive match %j',patch=>{
  const five=child('five-alive',{playable:true,opponentPlayable:true}),match=home([five,child('chess')],patch);
  expect(matchLobbyStatus(match,'a',now)).toMatchObject({own:0,other:0,nextDeadline:Infinity});
  expect(lobbyGameGroup(five,match,'a',now)).toBe(2);
 });
 it.each([{terminal:true},{playableDeadline:new Date(now).toISOString(),opponentPlayableDeadline:new Date(now).toISOString()}])('excludes completed or expired simultaneous obligations %j',patch=>{
  expect(matchLobbyStatus(home([child('five-alive',{playable:true,opponentPlayable:true,...patch}),child('chess')]),'a',now)).toMatchObject({own:0,other:1});
 });
});
describe('sealed rounds use independent player deadlines and actual eligible receipts',()=>{
 it.each(['run21','tri-towers','quintzee','boxdrop','take-two','crib-lab','chucky-showdown','mega-card-golf','five-alive'] as const)('counts %s once for each eligible player',game=>{
  const c=child(game,{flowVersion:'delayed/sealed/1',actor:null,playable:true,opponentPlayable:true});
  expect(matchLobbyStatus(home([c]),'a',now)).toMatchObject({own:1,other:1});
  expect(matchLobbyStatus(home([{...c,playableDeadline:new Date(now).toISOString()}]),'a',now)).toMatchObject({own:0,other:1,nextDeadline:now+180000});
  expect(matchLobbyStatus(home([{...c,opponentPlayableDeadline:new Date(now).toISOString()}]),'a',now)).toMatchObject({own:1,other:0,nextDeadline:now+180000});
  expect(matchLobbyStatus(home([{...c,playable:false,opponentPlayable:false}]),'a',now)).toMatchObject({own:0,other:0,nextDeadline:Infinity});
 });
 it('uses exact eligible review counts without admitting hidden attempts or counting turns twice',()=>{
  const c=child('run21',{flowVersion:'delayed/sealed/1',playable:true,opponentPlayable:true,reviewCount:3,pendingResults:{b:8}});
  expect(matchLobbyStatus(home([c]),'a',now)).toMatchObject({own:1,other:1,results:3,actionable:true});
  expect(matchLobbyStatus(home([{...c,reviewCount:0}]),'a',now).results).toBe(0);
  expect(matchLobbyStatus(home([{...c,terminal:true,viewed:false,reviewCount:4}]),'a',now)).toMatchObject({own:0,other:0,results:4});
 });
 it('does not apply an old response viewer deadline to its opponent',()=>{
  const c=child('run21',{flowVersion:'delayed/sealed/1',playable:false,opponentPlayable:true,playableDeadline:new Date(now-1).toISOString(),opponentPlayableDeadline:undefined});
  expect(matchLobbyStatus(home([c]),'a',now)).toMatchObject({own:0,other:1,nextDeadline:now+3600000});
 });
});
it.each([
 ['FL','P-Town Frolf, P-Town Links'],
 ['LF','P-Town Links, P-Town Frolf'],
 ['LL','2x P-Town Links'],
 ['FF','2x P-Town Frolf'],
 ['LFL','2x P-Town Links, P-Town Frolf'],
 ['FLF','2x P-Town Frolf, P-Town Links'],
 ['FLLFF','3x P-Town Frolf, 2x P-Town Links'],
])('counts %s identically from compact cards and frozen match details', (order,label)=>{
 const full=[...order].map((kind,i)=>child('hill-country',{id:String(i),ordinal:i+1,terminal:i===0,
  config:kind==='F'?discConfig():configuration(0,9,'front',OLMOS)})).reverse();
 const compact=full.map(({game,ordinal})=>({game,ordinal,...(order[ordinal-1]==='F'?{displayGame:'frolf' as const}:{})}));
 expect(matchGameMix(compact)).toBe(label);
 expect(matchGameMix(full)).toBe(label);
 expect(full[0].ordinal).toBe(order.length);
});
it('requires the shared transport and a valid Bradley round when settings are present',()=>{
 const wrongCourse={...discConfig(),course:OLMOS};
 const wrongVersion={...discConfig(),version:'ptown-golf/1'};
 expect(matchGameMix([child('hill-country',{config:wrongCourse}),child('hill-country',{ordinal:2,config:wrongVersion}),
  child('darts',{ordinal:3,config:discConfig()})])).toBe('2x P-Town Links, Bullseye');
});
it('summarizes the complete current lineup in ordinal order, including completed games',()=>{
 const lineup=[child('ptown-words',{ordinal:5}),child('run21',{ordinal:2,terminal:true}),child('tri-towers',{ordinal:3}),child('run21',{ordinal:1}),child('tri-towers',{ordinal:4})];
 const original=lineup.map(c=>c.ordinal);
 expect(matchGameMix(lineup)).toBe('2x Run21, 2x Tri-Towers, P-Town Words');
 expect(lineup.map(c=>c.ordinal)).toEqual(original);
 expect(matchGameMix([...lineup,child('chess',{ordinal:6})])).toContain(', P-Town Chess');
 expect(matchGameMix(lineup.filter(c=>c.game!=='tri-towers'))).toBe('2x Run21, P-Town Words');
 expect(matchGameMix([])).toBe('');
});

it('orders only my playable turns by their own deadlines, with stable ties and unchanged other status groups',()=>{
 const own=(id:string,ordinal:number,ms:number,patch:Partial<ChildSummary>={})=>child('run21',{id,ordinal,actor:'a',playable:true,playableDeadline:new Date(now+ms).toISOString(),...patch});
 const items=[child('boxdrop',{id:'waiting',ordinal:1}),own('later',2,90000),own('sooner',3,30000),own('tied',4,30000),own('untimed',5,0,{untimed:true}),
 child('tri-towers',{id:'review',ordinal:6,terminal:true,viewed:false}),child('take-two',{id:'done',ordinal:7,terminal:true,viewed:true}),
 own('sealed',8,20000,{actor:null,flowVersion:'delayed/sealed/1',opponentPlayableDeadline:new Date(now+999999).toISOString()}),
 child('quintzee',{id:'waiting2',ordinal:9})];
 const match=home(items),before=items.map(c=>c.id);
 expect(orderedLobbyGames(match,'a',now).map(c=>c.id)).toEqual(['sealed','sooner','tied','later','untimed','review','waiting','waiting2','done']);
 expect(items.map(c=>c.id)).toEqual(before);
});
