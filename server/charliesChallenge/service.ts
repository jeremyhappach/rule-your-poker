import {createRun,advance,applyIntent,project,type Run,type Intent} from '../../src/lib/charliesChallenge/core.js';
import {GAME,VERSION,CHASE_VERSION,LEGACY_VERSION,isVerticalRuleset,isRuleset,isDifficulty,configuration} from '../../src/lib/charliesChallenge/rules.js';
type Rpc=(name:string,args:Record<string,unknown>)=>Promise<any>;
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
function valid(row:any){if(row.game!==GAME||!isRuleset(row.ruleset)||row.config.version!==row.ruleset)throw Error('arcade:wrong_game');}
const initialized=(row:any):Run=>row.state??createRun(row.id,row.user_id,row.config.hero,row.config.difficulty,Date.parse(row.created_at),undefined,row.config.version,row.config.mathDifficulty);
const view=(row:any)=>project(row.state,Number(row.revision),Number(row.server_at));
export async function synchronizeCharlie(rpc:Rpc,input:any,actor:string|null,token:string|null=null){
 let row=input;valid(row);
 for(let attempt=0;attempt<3;attempt++){
  if(row.status!=='active')return row;
  if(row.state&&(row.due_at===null||Number(row.due_at)>Number(row.server_at)))return row;
  const next=advance(initialized(row),Number(row.server_at));
  if(row.state&&JSON.stringify(next)===JSON.stringify(row.state))return row;
  const result=await rpc('arcade_charlie_commit',{p_actor:actor,p_run:row.id,p_revision:row.revision,p_state:next,p_token:token});
  row=result.record;if(result.outcome!=='conflict')return row;
 }
 throw Error('arcade:concurrent_action');
}
export async function charlieOperation(rpc:Rpc,actor:string,body:Record<string,any>){
 if(body.op==='defaults')return rpc('arcade_charlie_defaults',{p_actor:actor});
 if(body.op==='leaderboard'){
  const version=body.version??LEGACY_VERSION;if(!isRuleset(version))throw Error('arcade:invalid_ruleset');
  return rpc(version===LEGACY_VERSION?'arcade_charlie_board':version===VERSION?'arcade_charlie_board_v4':version===CHASE_VERSION?'arcade_charlie_board_v3':'arcade_charlie_board_v2',{p_actor:actor,p_difficulty:body.gameplayDifficulty??body.difficulty??(version===VERSION?'standard':'simple'),...(version===VERSION?{p_math:body.mathDifficulty??'standard'}:{}),p_window:body.window??'30'});
 }
 if(!['start','state','action'].includes(body.op))throw Error('arcade:invalid_operation');
 const requestedVersion=body.version??LEGACY_VERSION;
 if(body.op==='start'){if(requestedVersion===VERSION&&(!isDifficulty(body.mathDifficulty)||!isDifficulty(body.gameplayDifficulty)))throw Error('arcade:invalid_settings');if(!uuid(body.requestId))throw Error('arcade:invalid_request');configuration(body.hero,requestedVersion===VERSION?body.gameplayDifficulty:body.difficulty,requestedVersion,body.mathDifficulty);}
 else if(!uuid(body.runId))throw Error('arcade:invalid_run');
 if(body.op==='action'&&(!uuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.phaseKey!=='string'))throw Error('arcade:invalid_request');
 let row=body.op==='start'?await rpc('arcade_charlie_start',{p_actor:actor,p_request:body.requestId,p_config:configuration(body.hero,requestedVersion===VERSION?body.gameplayDifficulty:body.difficulty,requestedVersion,body.mathDifficulty)}):await rpc('arcade_load',{p_actor:actor,p_run:body.runId,p_request:body.op==='action'?body.requestId:null});
 valid(row);if(body.op!=='action')return view(await synchronizeCharlie(rpc,row,actor));
 if(!body.intent||!['answer','jump','duck','move','dodge','attack','abandon'].includes(body.intent.type))throw Error('arcade:invalid_action');
 const intent:Intent=body.intent.type==='move'?{type:'move',direction:body.intent.direction}:body.intent.type==='answer'?{type:'answer',value:body.intent.value,questionId:body.intent.questionId}:isVerticalRuleset(row.ruleset)&&body.intent.type==='dodge'?{type:'dodge',direction:body.intent.direction,cycle:body.intent.cycle}:isVerticalRuleset(row.ruleset)&&body.intent.type==='attack'?{type:'attack',cycle:body.intent.cycle}:{type:body.intent.type};
 const fingerprint=JSON.stringify([row.id,body.revision,body.phaseKey,intent]);
 if(row.receipt){if(row.receipt.run_id!==row.id||row.receipt.fingerprint!==fingerprint)throw Error('arcade:request_conflict');return view(await synchronizeCharlie(rpc,row,actor));}
 if(row.revision!==body.revision||body.phaseKey!==`${row.state?.phase}:${row.state?.phaseAt}`)throw Error('arcade:stale_action');
 const next=applyIntent(initialized(row),intent,Number(row.server_at));
 const result=await rpc('arcade_charlie_commit',{p_actor:actor,p_run:row.id,p_revision:row.revision,p_state:next,p_request:body.requestId,p_fingerprint:fingerprint});
 if(result.outcome==='conflict')throw Error('arcade:stale_action');return view(result.record);
}
