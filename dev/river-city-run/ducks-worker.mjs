// Replace only the installed River IIFE. Other live games have independent
// release baselines. The input is the exact source obtained from Supabase.
import {build,transform} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {arrive} from './ducks-fixture.mjs';
import {applyIntent,createRun,recoverRun} from '../../src/lib/riverCityRun/authority.mjs';
import {shuffledShoe} from '../../server/riverCityRun/shuffle.mjs';

const installed=readFileSync(process.argv[2],'utf8');
const start='var warRiver = (() => {',end='const {synchronizeRiver} = warRiver;';
const pos=installed.indexOf(start),stop=installed.indexOf(end);
assert.ok(pos>0&&pos===installed.lastIndexOf(start)&&stop>pos&&stop===installed.lastIndexOf(end));
const {outputFiles}=await build({
 stdin:{contents:"export {synchronizeRiver} from './server/riverCityRun/service.mjs'",resolveDir:process.cwd()},
 bundle:true,format:'iife',globalName:'warRiver',platform:'node',write:false
});
const block=outputFiles[0].text;
assert.ok(!block.includes('node:crypto'));
const candidate=installed.slice(0,pos)+block+'\n'+installed.slice(stop);
await transform(candidate,{format:'esm',loader:'ts'});
const recover=runInNewContext(block+'\n'+end+'\nsynchronizeRiver',{structuredClone});
const replay=async(state,server_at)=>{
 const row={id:state.id,user_id:state.owner,state,config:state.config,ruleset:state.ruleset,game:'river-city-run',created_at:new Date(0).toISOString(),status:'active',server_at};
 const result=await recover(async(name,p)=>{
  assert.equal(name,'arcade_river_commit');assert.equal(p.p_token,'test');
  return {record:{...row,status:p.p_state.status,state:p.p_state},outcome:'committed'};
 },row,null,'test');
 assert.equal(JSON.stringify(result.state),JSON.stringify(recoverRun(state,server_at)));
};
for(const course of ['the-boat','war-drive','main-ducks']){
 await replay(createRun('run','actor',0,course),60000);
 const file=course==='the-boat'?'approved-paths':course==='war-drive'?'war-paths':'ducks-paths';
 const paths=JSON.parse(readFileSync(new URL(file+'.json',import.meta.url)));
 for(const path of Object.values(paths)){
  let state=createRun('run','actor',0,course);
  for(const input of path)state=applyIntent(state,{...input,type:'input'},input.at*1000+1);
  await replay(state,248000);
 }
}
let state=applyIntent(arrive(),{type:'inside'},248100);
state=applyIntent(state,{type:'deal',wager:1},248200,shuffledShoe);
await replay(state,548201);
for(const [phase,wait] of [['payout',3],['playing',0]]){
 const pending=structuredClone(state);
 pending.casino.phase=phase;pending.casino.wait=wait;
 await replay(pending,251400);
}
writeFileSync(process.argv[3],candidate);
console.log('Recovery matches all three roads, six full paths and disconnected poker');
