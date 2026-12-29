import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWarScene,createMainScene} from '../../src/lib/riverCityRun/warScenery.mjs';

function scene(course){
 const survey=JSON.parse(readFileSync(new URL('../../src/lib/riverCityRun/'+course+'Survey.json',import.meta.url)));
 const skip=()=>{},fronts=new Map();
 const draw={
  box:skip,plane:skip,polygon:skip,worldText:skip,glow:skip,paintFront:name=>name,
  sprite:(name,x,y,z,w)=>{if(name)fronts.set(name,{x,y,z,w});}
 };
 const street=course==='main'?createMainScene(survey,{},draw,3600):createWarScene(survey,{},draw);
 const view=distance=>{fronts.clear();street.begin(distance);street.roadside();};
 return {street,survey,fronts,view};
}

test('Downtown frontages match the westbound blocks, stay off the road and do not duplicate shells',()=>{
 const {street,survey,fronts,view}=scene('main');
 const downtown=survey.sites.filter(([at])=>at<840);
 const expected=[
  ['Apollo',-1],['Courthouse',1],['416 Main',1],['Becker',-1],
  ['Père Marquette',-1],['Madison',1],['Hoops',1],['Neon Bison',-1],['Intuition',1]
 ];
 assert.deepEqual(downtown.map(([,r,,name])=>[name,Math.sign(r)]),expected);
 for(const [at,r,id,name] of downtown){
  assert.ok(!survey.buildings.some(b=>b[4]===id),name);
  view(at-45);
  const {x,y,z,w}=fronts.get(name);
  assert.equal(z,45);
  assert.equal(y,0);
  assert.ok(Math.sign(x)===Math.sign(r)&&Math.abs(x)-w/2>4.35,name);
 }
 view(131);
 assert.equal(street.caption,'← Becker · 416 Main →');
 view(321);
 assert.equal(street.caption,'Hoops →');
 view(705);
 assert.equal(street.caption,'');
});

test('War Drive turns the road and horizon together with Washington School on the right before Grand',()=>{
 const {street,survey,fronts,view}=scene('war');
 const {school,junctions}=survey;
 assert.equal(school.way,64330504);
 assert.ok(school.offset>0&&school.station<junctions.find(([,name])=>name==='Grand Blvd')[0]);
 view(1035);
 const pan=street.pan;
 assert.equal(street.caption,'');
 view(1115);
 assert.equal(street.caption,'Washington School →');
 const {x,z,w}=fronts.get('Washington School');
 assert.ok(x-w/2>4.35&&street.project(x,0,z)[0]>0);
 const [cx,,cz]=street.project(0,0,z);
 const [rx,,rz]=street.project(4,0,z);
 assert.ok(cx<0&&rx>cx&&rz>cz,'outer lane follows the left bend');
 assert.ok(Math.abs(Math.hypot(rx-cx,rz-cz)-4)<1e-6);
 assert.ok(street.pan<pan);
 view(1237);
 assert.ok(street.pan<pan-.2);
 assert.equal(street.caption,'');
 assert.ok(!fronts.has('Washington School'));
});
