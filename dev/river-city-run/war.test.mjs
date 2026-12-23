import fs from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRun,applyIntent,recoverRun,projectRun} from '../../src/lib/riverCityRun/authority.mjs';
import {synchronizeRiver} from '../../server/riverCityRun/service.mjs';
import {WAR_ID,layoutFor,scoreFor,step,freshState,obstacleX,LANE_WIDTH} from '../../src/lib/riverCityRun/core.mjs';
import {createWarScene} from '../../src/lib/riverCityRun/warScenery.mjs';
const paths=JSON.parse(fs.readFileSync(new URL('war-paths.json',import.meta.url)));
function arrival(path){
 let run=createRun('run','actor',0,WAR_ID);
 for(const input of paths[path])run=applyIntent(run,{type:'input',...input},input.at*1000+100);
 return recoverRun(run,188000);
}
for(const [name,score] of [['raised',15372],['street',7572]])test('Westbound full replay '+name,()=>{
 const run=arrival(name);
 assert.equal(run.config.id,WAR_ID);
 assert.equal(run.road.distance,2722.5);
 assert.equal(run.road.t,186);
 assert.deepEqual(run.road.hitEvents,[]);
 assert.equal(run.road.collected.includes('flatbed-bag'),name==='raised');
 assert.equal(scoreFor(run.road).total,score);
 assert.equal(applyIntent(run,{type:'bank'},188100).score,score);
});
test('Video blackjack keeps private cards and the points-only settlement',()=>{
 let r=applyIntent(arrival('raised'),{type:'inside'},188100);
 r=applyIntent(r,{type:'deal',wager:250},188200,()=>['10','10','Q','8'].map(rank=>({rank,suit:'S'})));
 r=recoverRun(r,190000);
 const view=projectRun(r,190000);
 assert.deepEqual(view.casino.dealer[1],{hidden:true});
 assert.ok(!('shoe' in view.casino));
 r=applyIntent(r,{type:'stand'},190100);
 r=recoverRun(r,200000);
 assert.equal(applyIntent(r,{type:'leave'},200100).score,15622);
});
test('Road and moving hazards use the same position and keep a clear lane',()=>{
 const {COURSE}=layoutFor(WAR_ID);
 for(const o of COURSE.filter(o=>o.turn||o.cross)){
  assert.notEqual(obstacleX(o,o.at-1),obstacleX(o,o.at));
  for(const lane of [o.lane,-o.lane]){
   const s=Object.assign(freshState(WAR_ID),{phase:'running',lane,t:o.at-.05});
   step(s,.05);
   assert.equal(s.hitEvents.some(e=>e.source===o.id),lane===o.lane);
  }
 }
});
test('Recovery initializes the admitted course, rejects cross-course state and banks one crash',async()=>{
 const row={id:'run',game:'river-city-run',user_id:'actor',created_at:new Date(0).toISOString(),server_at:60000,status:'active',ruleset:'river-city-run/1',config:{id:WAR_ID,version:'river-city-run/1'}};
 const rpc=async(name,args)=>{
  assert.equal(name,'arcade_river_commit');assert.equal(args.p_token,'dispatch');
  return {record:{...row,status:args.p_state.status,state:args.p_state},outcome:'committed'};
 };
 const result=await synchronizeRiver(rpc,row,null,'dispatch');
 assert.equal(result.state.road.courseId,WAR_ID);
 assert.equal(result.status,'completed');assert.equal(result.state.road.resultKind,'crash');
 await assert.rejects(synchronizeRiver(rpc,{...row,state:createRun('run','actor',0)},null),/wrong_game/);
 assert.throws(()=>createRun('run','actor',0,'unrecognized'),/invalid_course/);
});
test('Survey runs west from the bluff with both landmarks south of the road',()=>{
 const {route,buildings,junctions}=JSON.parse(fs.readFileSync(new URL('../../src/lib/riverCityRun/warSurvey.json',import.meta.url)));
 const [emo,finish]=[63874780,63839280].map(id=>buildings.find(b=>b[4]===id));
 const [prospect,commercial]=[236813868,236801340].map(id=>junctions.find(j=>j[2]===id)[0]);
 assert.ok(route.every(([x],i)=>!i||x<route[i-1][0]));
 assert.ok(route[131][2]-route[0][2]>48&&route[131][2]-route[272][2]>14);
 assert.ok(emo[1]<0&&finish[1]<0&&emo[0]<prospect&&prospect<commercial&&commercial<finish[0]);
 assert.equal(finish[0],2722.5);
 const cars=layoutFor(WAR_ID).COURSE.filter(o=>o.cross);
 for(const car of cars)assert.ok(junctions.some(([m])=>Math.abs(m-car.at*15)<.2));
});
test('War Drive draws each storefront on its surveyed side and faces the entrance on arrival',()=>{
 const survey=JSON.parse(fs.readFileSync(new URL('../../src/lib/riverCityRun/warSurvey.json',import.meta.url)));
 const {buildings,diamonds}=survey;
 const noOp=()=>{},sprites=[];
 // No image decoding in Node. Capture the same world-space calls the camera gets.
 const street=createWarScene(survey,{},{
  box:noOp,plane:noOp,polygon:noOp,worldText:noOp,glow:noOp,
  sprite:(_,x,y,z,w,h)=>sprites.push({x,y,z,w,h})
 });
 const sites=buildings.filter(b=>b[5]);
 assert.deepEqual(sites.map(b=>b[5]),["Emo's",'Walgreens','Alwan & Sons','LaGondola','Crusens']);
 for(const [at,r,,,,name] of sites){
  sprites.length=0;
  street.begin(at-40);
  street.roadside();
  const front=sprites.find(s=>s.z===40&&s.y===0);
  assert.ok(front&&Math.sign(front.x)===Math.sign(r)&&Math.abs(front.x)-front.w/2>4.35,name);
  if(name==='LaGondola'||name==='Crusens'){
   const sign=sprites.find(s=>s.y>0);
   assert.ok(sign&&sign.x<0&&sign.x>front.x&&sign.z>front.z,name);
  }
 }
 const finish=sites.at(-1)[0];
 assert.equal(diamonds.length,2);
 for(const [,outline] of diamonds)assert.ok(outline.every(([,r])=>r>0)&&outline.some(([s])=>s<finish));
 sprites.length=0;
 street.begin(finish);
 street.roadside();
 const entrance=sprites.find(s=>s.z===0&&s.y===0);
 const [x,,z]=street.project(entrance.x,0,0);
 assert.ok(Math.abs(x)<.01&&z>0);
});
