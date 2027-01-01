import {BRADLEY,isBradleyRound} from '../../src/lib/frolf/identity.mjs';
import {drop357State} from '../drop357Fast.js';
import {transition,project,gameplayDue,type Child,type Rpc,type Intent,type Transition} from './adapter.js';
import {triFastEnvelope} from './triFast.js';
type Row=Child&{receipt?:{child_id:string;fingerprint:unknown}|null};
const canonical=(value:unknown):unknown=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):value;
const same=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const due=(r:Row)=>{const board=r.state?gameplayDue(r.state):null;return r.game_type==='quintzee'&&board!==null?board:Math.min(Date.parse(r.expires_at),board??Infinity);};
export async function synchronizeSealed(rpc:Rpc,input:Row,viewer:string):Promise<Row>{
 let row=input;
 for(let guard=0;guard<128;guard++){
  if(row.terminal&&!row.bonusAvailable||row.held||row.actor!==viewer||due(row)>Number(row.server_at))return row;
  const next=await transition(row,{type:'tick'},rpc);
  const result=await rpc('delayed_sealed_commit',{p_child:row.id,p_actor:viewer,p_revision:row.revision,p_state:next.state,p_event:'tick',p_at:next.at,p_advanced:next.advanced});
  row=result.record;
 }
 throw Error('delayed:recovery_incomplete');
}
/** Each player carries an independent board and command history. A peer-only
 * revision change may be retried; a change to this player's state never is. */
async function sealedOperationCore(rpc:Rpc,userId:string,body:Record<string,any>,loaded?:Row){
 if(['tri-towers','quintzee','chucky-showdown','357-drop'].includes(loaded?.game_type??body.game)){
  const value=await rpc('delayed_sealed_board_step',{p_child:body.childId,p_actor:userId,...(body.op==='action'?{p_request:body.requestId,p_revision:body.revision,p_segment:body.segment,p_intent:body.intent}:{})});
  if(value.error)throw Error(value.error);
  return project(value.record,userId,rpc,value);
 }
 let row=loaded??await rpc('delayed_sealed_load',{p_child:body.childId,p_actor:userId,p_request:body.op==='action'?body.requestId:null}) as Row;
 if(!row.sealed)throw Error('delayed:wrong_flow');
 const fast=body.fast===true&&row.game_type==='run21';
 if(body.fast&&!fast||fast&&row.run21_mode!=='friendly_fast')throw Error('delayed:invalid_command');
 const fingerprint={child:body.childId,revision:body.revision,segment:body.segment,intent:body.intent,...(fast?{fast:true}:{})};
 if(row.receipt){if(row.receipt.child_id!==body.childId||!same(row.receipt.fingerprint,fingerprint))throw Error('delayed:request_conflict');return project(row,userId,rpc);}
 row=await synchronizeSealed(rpc,row,userId);
 if(body.op==='state')return project(row,userId,rpc);
 const intent=body.intent as Intent;
 // A peer-only commit can race a validated finish. Reuse the exact outcome
 // and admission time, including its random lie. Never roll a second shot.
 let finish:Transition|undefined;
 for(let attempt=0;attempt<5;attempt++){
  if(row.held||row.terminal&&!row.bonusAvailable||row.actor!==userId||row.segment!==body.segment||
    (fast?body.revision!==row.state?.board?.revision:body.revision>row.revision||body.revision<(row.partRevision??row.revision)))throw Error('delayed:stale_action');
  const bonus=intent.type==='bonus_play'||intent.type==='bonus_skip';
  if(bonus&&(row.state?.optionalBonus?.actor!==userId||row.state.optionalBonus.choice!=='pending'))throw Error('delayed:bonus_unavailable');
  const next:Transition=finish??(bonus?{
   state:{...row.state!,optionalBonus:{actor:userId,choice:intent.type==='bonus_play'?'play':'skip'}},
   at:Number(row.server_at),advanced:false,forfeit:false,
  }:await transition(row,intent,rpc));
  if(row.game_type==='hill-country'&&(intent.type==='finish'||intent.type==='stroke'))finish=next;
  const result=await rpc('delayed_sealed_commit',{p_child:row.id,p_actor:userId,p_revision:row.revision,p_state:next.state,p_event:'action',p_at:next.at,p_advanced:next.advanced,p_request:body.requestId,p_fingerprint:fingerprint});
  if(result.outcome==='committed'||result.outcome==='duplicate')return project(result.record,userId,rpc,undefined,intent.type==='mega_steps'?intent.hole:undefined);
  const prior=row;
  row=await synchronizeSealed(rpc,result.record,userId);
  if(finish){
   if(!row.state||row.partRevision!==prior.partRevision||row.segment!==prior.segment||
      row.state.round!==prior.state?.round||!same(row.state.board,prior.state.board))throw Error('delayed:stale_action');
   // Keep the peer's newly submitted attempts and totals. The original
   // finish owns only this player's board and (on hole-out) one new result.
   const own=finish.state;
   finish={...finish,state:{...row.state,board:own.board,segmentStartedAt:own.segmentStartedAt,
    totals:{...row.state.totals,[userId]:own.totals[userId]},
    attempts:finish.advanced?[...row.state.attempts,own.attempts.at(-1)!]:row.state.attempts}};
  }
 }
 throw Error('delayed:stale_action');
}
export async function recoverSealed(rpc:Rpc,row:Child){
 for(const viewer of [row.organizer,row.opponent]){
  const loaded=await rpc('delayed_sealed_load',{p_child:row.id,p_actor:viewer,p_recovery:true});
  if(!loaded.terminal||loaded.bonusAvailable)await synchronizeSealed(rpc,loaded,viewer);
 }
 return row;
}
export async function sealedOperation(rpc:Rpc,userId:string,body:Record<string,any>,loaded?:Row){
 const value=await sealedOperationCore(rpc,userId,body,loaded);
 // A course shot needs the score of each prior hole and at most the latest
 // completed card for a lost hole-out. Replay stays on the review RPC.
 if(body.linksCard===true&&value.game==='hill-country'&&((value.config as {version?:string}).version==='ptown-golf/1'||isBradleyRound(value.config))){
  const ownResults=value.ownResults.map(({round,score,board},i)=>({round,score,...(i===value.ownResults.length-1?{board}:{})}));
  return {...value,ownResults};
 }
 // A scorecard read uses the same viewer-specific projection as a turn.
 // Do not download a round of flight traces or start another hole.
 if(body.op==='state'&&body.scorecard===true&&value.game==='hill-country'&&(value.config as {course?:string}).course===BRADLEY){
  const {id,matchId,game,config,revision,reviewRevision,round,terminal,held,holeResults,pendingResults}=value;
  const current=(value.board as {card?:{score:number;done:boolean}}|null)?.card;
  return {id,matchId,game,config,revision,reviewRevision,round,terminal,held,holeResults,pendingResults,
   partial:!terminal&&current&&!current.done?current.score:0};
 }
 if(value.game==='357-drop'){
  const fast=await drop357State(rpc,userId,'async',body.childId,value.board);
  if(fast)return {...value,verifiedRounds:fast.verifiedRounds,board:fast.fastRound?{...value.board as object,fastRound:fast.fastRound}:value.board};
 }
 if(value.game==='tri-towers'&&value.triMode==='friendly_fast'&&(value.board as {phase?:string}|null)?.phase==='playing'){
  const fast=await triFastEnvelope(rpc,body.childId,userId);
  if(fast)return {...value,fast};
 }
 return value.game==='run21'&&body.op==='action'?{...value,requestId:body.requestId}:value;
}
