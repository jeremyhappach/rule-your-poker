import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {arrive,royal} from './ducks-fixture.mjs';
import {DUCKS_ID,courseClock,layoutFor,distanceAt,SPEED} from '../../src/lib/riverCityRun/core.mjs';
import {createRun,applyIntent,recoverRun,projectRun} from '../../src/lib/riverCityRun/authority.mjs';
import {createMainScene} from '../../src/lib/riverCityRun/warScenery.mjs';
import {evaluate} from '../../src/lib/riverCityRun/poker.mjs';
import {shuffledShoe} from '../../server/riverCityRun/shuffle.mjs';
import {synchronizeRiver} from '../../server/riverCityRun/service.mjs';
const survey=JSON.parse(readFileSync(new URL('../../src/lib/riverCityRun/mainSurvey.json',import.meta.url)));
const clock=courseClock(DUCKS_ID);
test('Adams, bluff, University, right turn, bend and stop follow the survey',()=>{
 const {sites,junctions,route}=survey;
 const station=name=>junctions.find(j=>j[1]===name)[0];
 assert.deepEqual(junctions.slice(0,6).map(j=>j[1]),['Adams St','Jefferson Ave','Madison Ave','Monroe St','Perry Ave','Glendale Ave']);
 assert.ok(route[50][0]<0&&route[50][1]>0&&route[145][2]-route[0][2]>34);
 assert.ok(route[305][0]<route[242][0]&&route[320][1]>route[305][1]+140);
 assert.ok(route[360][0]<route[340][0]-190&&route[360][2]<route[305][2]-20);
 const [one,bradley,ducks]=sites.slice(-3);
 assert.ok(one[0]<station('University St')&&one[1]>0&&bradley[0]>station('University St')&&bradley[1]<0);
 assert.ok(ducks[1]<0&&ducks[0]<station('Park Rd')&&ducks[0]===distanceAt(clock.end,DUCKS_ID));
 assert.equal(clock.drive*SPEED,3595.5);
 for(const o of layoutFor(DUCKS_ID).COURSE.filter(o=>o.cross))
  assert.ok(junctions.some(([s])=>Math.abs(o.at*SPEED-s)<.01));
 const noop=()=>{},sprites=[];
 const scene=createMainScene(survey,{},{
  box:noop,plane:noop,polygon:noop,glow:noop,worldText:noop,sprite:(_,x,y,z,w)=>sprites.push([x,z,w])
 },clock.drive*SPEED);
 scene.begin(2350);scene.roadside();
 assert.ok(sprites.some(([x,,w])=>x>0&&w===12)&&sprites.some(([x,,w])=>x<0&&w===21));
 scene.begin(3020);assert.ok(scene.project(0,0,68)[0]>30);
 scene.begin(3618);scene.roadside();
 const [x,z]=sprites.find(([,,w])=>w===16);
 assert.ok(x<0&&Math.abs(scene.project(x,0,z)[0])<.1&&scene.project(x,0,z)[2]>15);
});
for(const [name,score] of [['street',15018],['raised',20568]])test('Complete clean replay and bank on '+name,()=>{
 const run=arrive(name);
 assert.equal(run.road.t,245.7);
 assert.equal(run.decisionAt,245700);
 assert.equal(run.road.distance,3618);
 assert.deepEqual(run.road.hitEvents,[]);
 assert.equal(run.road.collected.includes('flatbed-bag'),name==='raised');
 assert.equal(applyIntent(run,{type:'bank'},248100).score,score);
 assert.equal(recoverRun(run,545701).status,'abandoned');
});
test('Jacks or Better, including ace-low straight and no wraparound',()=>{
 for(const [ranks,flush,category] of [
  ['TT632',false,0],['JJ632',false,1],['AAKKQ',false,2],['333AK',false,3],['A2345',false,4],
  ['QKA23',false,0],['AJ862',true,5],['44422',false,6],['2222Q',false,7],['23456',true,8],['TJQKA',true,9]
 ])assert.equal(evaluate([...ranks].map((v,i)=>({rank:v==='T'?'10':v,suit:flush?'♣':'♣♠♥♦♣'[i]}))),category);
 assert.equal(royal().score,20817);
});
const visit=()=>applyIntent(arrive(),{type:'inside'},248010);
const deck=()=>['♣','♠','♥','♦'].flatMap(suit=>['2','4','6','9','A','3','5','7','8','10','J','Q','K'].map(rank=>({rank,suit})));
test('Draw consumes only unheld positions, hides the pile and rejects repeat or illegal commands',()=>{
 const v=visit(),hand=applyIntent(v,{type:'deal',wager:.25},248100,shuffledShoe);
 assert.equal(new Set([...hand.casino.shoe,...hand.casino.cards].map(c=>c.rank+c.suit)).size,52);
 assert.ok(!('shoe' in projectRun(hand,248100).casino));
 for(const holds of [-1,32,2.5,'2',null])assert.throws(()=>applyIntent(hand,{type:'draw',holds},248200));
 for(const type of ['hit','double','stand','leave','deal'])assert.throws(()=>applyIntent(hand,{type},248200));
 for(const wager of [0,-1,.009,Infinity,'1',20569])assert.throws(()=>applyIntent(v,{type:'deal',wager},248100,deck));
 const after=applyIntent(hand,{type:'draw',holds:21},248200);
 assert.deepEqual(after.casino.cards,hand.casino.cards.map((c,i)=>i%2?hand.casino.shoe[(i-1)/2]:c));
 assert.throws(()=>applyIntent(after,{type:'draw',holds:0},248300));
 assert.equal(recoverRun(hand,548101).status,'abandoned');
});
test('Third deal and all-in loss recover to one terminal balance',()=>{
 let r=visit(),t=248100;
 for(let i=1;i<=3;i++){
  r=applyIntent(r,{type:'deal',wager:1},++t,deck);
  r=applyIntent(r,{type:'draw',holds:31},++t);
  if(i<3)r=applyIntent(r,{type:'again'},++t);
 }
 const closed=recoverRun(r,t+3001);
 assert.equal(closed.status,'completed');assert.equal(closed.score,20583);
 assert.deepEqual(recoverRun(closed,t+5000),closed);
 r=applyIntent(visit(),{type:'deal',wager:20568},248200,()=>{const cards=deck();[cards[0],cards[20]]=[cards[20],cards[0]];return cards;});
 r=recoverRun(applyIntent(r,{type:'draw',holds:31},248300),252000);
 assert.equal(r.status,'completed');assert.equal(r.score,0);
});
test('Zero-client crash and mismatched persisted road',async()=>{
 const row={id:'run',game:'river-city-run',user_id:'actor',created_at:new Date(0).toISOString(),server_at:60000,status:'active',ruleset:'river-city-run/1',config:arrive().config};
 const rpc=async(name,args)=>{
  assert.equal(name,'arcade_river_commit');assert.equal(args.p_token,'dispatch');
  return {record:{...row,status:args.p_state.status,state:args.p_state},outcome:'committed'};
 };
 const result=await synchronizeRiver(rpc,row,null,'dispatch');
 assert.equal(result.status,'completed');assert.equal(result.state.road.resultKind,'crash');
 await assert.rejects(synchronizeRiver(rpc,{...row,state:createRun('run','actor',0,'war-drive')},null),/wrong_game/);
});
