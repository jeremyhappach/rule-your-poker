import {drop357Journal,drop357State} from '../drop357Fast.js';
import {charlieOperation,synchronizeCharlie} from '../charliesChallenge/service.js';
import {createSoloRun,advanceSolo,applySolo,nextDue,soloProjection} from '../../src/lib/arcade/run21.js';
import {run21Batch} from '../run21/batch.js';
import {fiveAliveArcadeOperation} from '../fiveAlive/arcade.js';
import {riverOperation,synchronizeRiver} from '../riverCityRun/service.mjs';
import {megaOperation,synchronizeMega,type MegaRecord} from '../megaCardGolf/service.js';
import {isUuid} from '../../src/lib/run21/model.js';
import type {ArcadeIntent,RunRecord} from '../../src/lib/arcade/model.js';
export type Rpc=(name:string,args:Record<string,unknown>)=>Promise<any>;
// A routing hint only. arcade_tri_step independently verifies the stored game,
// ownership/access, frozen revision/round and immutable receipt under its lock.
export function triShortcut(body:Record<string,any>){return body.game==='tri-towers'&&body.presentationVersion===4&&isUuid(body.runId)&&(body.op==='state'||body.op==='action'&&isUuid(body.requestId)&&Number.isSafeInteger(body.revision)&&typeof body.roundId==='string'&&body.intent&&['remove','draw','take_score','abandon'].includes(body.intent.type)&&(body.intent.type!=='remove'||Number.isInteger(body.intent.index)));}
// The stored game and all authorization/receipt checks remain in the locked RPC.
const validQuintzeeCommand=(body:Record<string,any>)=>isUuid(body.requestId)&&Number.isSafeInteger(body.revision)&&typeof body.roundId==='string'&&body.intent&&['start','roll','score','score_zero','abandon'].includes(body.intent.type)&&Array.isArray(body.intent.items)&&body.intent.items.every((i:unknown)=>Number.isInteger(i)&&Number(i)>=0&&Number(i)<(['score','score_zero'].includes(body.intent.type)?12:5))&&(['score','score_zero'].includes(body.intent.type)?body.intent.items.length===1:['start','abandon'].includes(body.intent.type)?body.intent.items.length===0:body.intent.items.length<=5&&new Set(body.intent.items).size===body.intent.items.length);
export function quintzeeShortcut(body:Record<string,any>){return body.game==='quintzee'&&body.presentationVersion===1&&isUuid(body.runId)&&(body.op==='state'||body.op==='action'&&validQuintzeeCommand(body));}
async function quintzeeStep(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
 const result=await rpc('arcade_quintzee_step',{p_actor:userId,p_run:id,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.items}:{})});
 if(result.outcome==='stale')throw Error('arcade:stale_action');return result.projection;
}
const validBoxdropCommand=(body:Record<string,any>)=>isUuid(body.requestId)&&Number.isSafeInteger(body.revision)&&typeof body.roundId==='string'&&body.intent&&['place','recycle','take_score','abandon'].includes(body.intent.type)&&(!['place','recycle'].includes(body.intent.type)||Array.isArray(body.intent.items)&&body.intent.items.length===(body.intent.type==='place'?2:1)&&body.intent.items.every((i:unknown)=>Number.isInteger(i)&&Number(i)>=0&&Number(i)<=2147483647));
export function boxdropShortcut(body:Record<string,any>){return body.game==='boxdrop'&&body.presentationVersion===1&&isUuid(body.runId)&&(body.op==='state'||body.op==='action'&&validBoxdropCommand(body));}
async function boxdropStep(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
 const result=await rpc('arcade_boxdrop_step',{p_actor:userId,p_run:id,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:['place','recycle'].includes(body.intent.type)?body.intent.items:null}:{})});
 if(result.outcome==='stale')throw Error('arcade:stale_action');return result.projection;
}
const validTripFlipCommand=(body:Record<string,any>)=>isUuid(body.requestId)&&Number.isSafeInteger(body.revision)&&typeof body.roundId==='string'&&body.intent&&['move','take_score','abandon'].includes(body.intent.type)&&(body.intent.type!=='move'||Array.isArray(body.intent.items)&&body.intent.items.length===3&&body.intent.items.every((i:unknown)=>Number.isInteger(i)&&Number(i)>=0&&Number(i)<=53));
export function tripFlipShortcut(body:Record<string,any>){return body.game==='trip-flip'&&body.presentationVersion===1&&isUuid(body.runId)&&(body.op==='state'||body.op==='action'&&validTripFlipCommand(body));}
async function tripFlipStep(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
 const result=await rpc('arcade_trip_flip_step',{p_actor:userId,p_run:id,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.type==='move'?body.intent.items:null}:{})});
 if(result.outcome==='stale')throw Error('arcade:stale_action');return result.projection;
}
const validTakeTwoCommand=(body:Record<string,any>)=>isUuid(body.requestId)&&Number.isSafeInteger(body.revision)&&typeof body.roundId==='string'&&body.intent&&['pair','draw','take_score','abandon'].includes(body.intent.type)&&(body.intent.type!=='pair'||Array.isArray(body.intent.items)&&body.intent.items.length===2&&body.intent.items.every((i:unknown)=>Number.isInteger(i)&&Number(i)>=-1&&Number(i)<=32));
export function takeTwoShortcut(body:Record<string,any>){return body.game==='take-two'&&body.presentationVersion===1&&isUuid(body.runId)&&(body.op==='state'||body.op==='action'&&validTakeTwoCommand(body));}
async function takeTwoStep(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
 const result=await rpc('arcade_take_two_step',{p_actor:userId,p_run:id,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.type==='pair'?body.intent.items:null}:{})});
 if(result.outcome==='stale')throw Error('arcade:stale_action');return result.projection;
}
async function showdownStep(rpc:Rpc,actor:string,id:string,body:Record<string,any>){
  const command=body.op==='action';
  if(command){
    const intent=body.intent;
    if(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||
      !intent||!['press','bank','fold','stay','abandon'].includes(intent.type)||
      (intent.type==='press'? !Number.isInteger(intent.level)||intent.level<1||intent.level>7 : intent.level!=null))
      throw Error('arcade:invalid_command');
  }
  if(body.presentationVersion!==3){
    const stored=await rpc('arcade_load',{p_actor:actor,p_run:id,p_request:null});
    if(stored.config?.version==='chucky-showdown/3'||stored.config?.version==='chucky-showdown/2'&&body.presentationVersion!==2)throw Error('arcade:refresh_required');
  }
  const response=await rpc('arcade_chucky_showdown_step',{p_actor:actor,p_run:id,...(command?{
    p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_level:body.intent.level??null
  }:{})});
  if(response.outcome==='stale')throw Error('arcade:stale_action');
  return response.projection;
}
async function cribLabStep(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
  const action=body.op==='action';
  if(action&&(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||
    !body.intent||typeof body.intent.type!=='string'||!Array.isArray(body.intent.items)||body.intent.items.length>4||
    !body.intent.items.every((item:unknown)=>Number.isInteger(item)&&Number(item)>=0&&Number(item)<=5)))throw Error('arcade:invalid_command');
  const result=await rpc('arcade_crib_lab_step',{p_actor:userId,p_run:id,...(action?{
    p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.items
  }:{})});
  if(result.outcome==='stale')throw Error('arcade:stale_action');
  return result.projection;
}
async function shipCapVoyageStep(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
 const action=body.op==='action';
 if(action&&(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||!body.intent||!['roll','bank','next_round','abandon'].includes(body.intent.type)||!Array.isArray(body.intent.items)||body.intent.items.length!==0))throw Error('arcade:invalid_command');
 const value=await rpc('arcade_ship_cap_voyage_step',{p_actor:userId,p_run:id,...(action?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.items}:{})});
 if(value.outcome==='stale')throw Error('arcade:stale_action');return value.projection;
}
async function horsesBlitzStep(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
 const action=body.op==='action';
 if(action&&(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||!body.intent||!['roll','bank','next_round','abandon'].includes(body.intent.type)||!Array.isArray(body.intent.items)||(body.intent.type==='roll'?body.intent.items.length>5||new Set(body.intent.items).size!==body.intent.items.length:body.intent.items.length!==0)||body.intent.items.some((i:unknown)=>!Number.isInteger(i)||Number(i)<0||Number(i)>4)))throw Error('arcade:invalid_command');
 const value=await rpc('arcade_horses_blitz_step',{p_actor:userId,p_run:id,...(action?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.items}:{})});
 if(value.outcome==='stale')throw Error('arcade:stale_action');return value.projection;
}
async function drop357Step(rpc:Rpc,userId:string,id:string,body:Record<string,any>){
 const action=body.op==='action';
 if(action&&(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||!body.intent||!['place','pass','carry','abandon'].includes(body.intent.type)||!Array.isArray(body.intent.items)||(body.intent.type==='place'?![1,2].includes(body.intent.items.length):body.intent.type==='carry'?![2,3].includes(body.intent.items.length):body.intent.items.length!==0)||body.intent.items.some((i:unknown)=>!Number.isInteger(i)||Number(i)<0||Number(i)>6)))throw Error('arcade:invalid_command');
 if(action&&body.intent.type==='place'&&body.intent.items[0]>2)throw Error('arcade:invalid_command');
 if(action&&body.intent.type==='carry'&&body.intent.items[0]>1)throw Error('arcade:invalid_command');
 const value=await rpc('arcade_drop357_step',{p_actor:userId,p_run:id,...(action?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.items}:{})});
 if(value.outcome==='stale')throw Error('arcade:stale_action');
 const fast=await drop357State(rpc,userId,'arcade',id,value.projection);
 return fast?{...value.projection,...fast}:value.projection;
}
export async function synchronize(rpc:Rpc,input:RunRecord,actor:string|null,token:string|null=null):Promise<RunRecord>{
 if(input.game==='ship-cap-voyage')return (await rpc('arcade_ship_cap_voyage_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='horses-blitz')return (await rpc('arcade_horses_blitz_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='357-drop')return (await rpc('arcade_drop357_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='crib-lab')return (await rpc('arcade_crib_lab_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='chucky-showdown')return (await rpc('arcade_chucky_showdown_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='charlies-challenge')return await synchronizeCharlie(rpc,input,actor,token) as unknown as RunRecord;
 if(input.game==='river-city-run')return await synchronizeRiver(rpc,input,actor,token) as unknown as RunRecord;
 if(input.game==='mega-card-golf')return await synchronizeMega(rpc,input as unknown as MegaRecord,actor,token) as unknown as RunRecord;
 if(input.game==='quintzee')return (await rpc('arcade_quintzee_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='boxdrop')return (await rpc('arcade_boxdrop_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='trip-flip')return (await rpc('arcade_trip_flip_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='take-two')return (await rpc('arcade_take_two_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='royal-flash')return (await rpc('arcade_royal_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='eleven-up')return (await rpc('arcade_eleven_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 if(input.game==='tri-towers')return (await rpc('arcade_tri_step',{p_actor:actor,p_run:input.id,p_token:token})).record;
 let row=input;
 for(let attempt=0;attempt<3;attempt++){
  if(row.status!=='active')return row;
  const state=row.state??createSoloRun(row,Date.parse(row.created_at));
  const next=advanceSolo(state,Number(row.server_at));
  if(row.state&&JSON.stringify(next)===JSON.stringify(row.state))return row;
  const value=await rpc('arcade_commit',{p_actor:actor,p_run:row.id,p_revision:row.revision,p_state:next,p_due:nextDue(next),p_token:token});
  row={...value.record,server_at:row.server_at};
  if(value.outcome!=='conflict')return row;
 }
 throw Error('arcade:concurrent_action');
}
export async function arcadeOperation(rpc:Rpc,userId:string,name:string|Promise<string>,body:Record<string,any>){
 if(body.game==='357-drop'&&['open','checkpoint','finish'].includes(body.op))return drop357Journal(rpc,userId,'arcade',body);
 if(body.op==='fast_actions'&&body.game==='run21')return run21Batch(body.actions,a=>a.op==='action'&&a.game==='run21'&&a.fast===true&&a.runId===body.runId&&isUuid(a.requestId),a=>arcadeOperation(rpc,userId,name,a));
 if(body.game==='five-alive'&&body.op!=='leaderboard')return fiveAliveArcadeOperation(rpc,userId,body);
 if(body.game==='charlies-challenge')return charlieOperation(rpc,userId,body);
 if(body.game==='river-city-run')return riverOperation(rpc,userId,body);
 if(body.game==='mega-card-golf')return megaOperation(rpc,userId,body);
 if(body.game==='chucky-showdown'&&body.op==='start'&&body.presentationVersion!==3)throw Error('arcade:refresh_required');
 if(body.game==='chucky-showdown'&&body.op==='history'){
  if(body.before!=null&&!isUuid(body.before))throw Error('arcade:invalid_request');
  return rpc('arcade_chucky_showdown_history',{p_actor:userId,p_before:body.before??null});
 }
 if(body.op==='leaderboard')return rpc('arcade_leaderboard',{p_actor:userId,p_game:body.game,p_window:body.window,p_result:body.result??null,...(body.ruleset?{p_ruleset:body.ruleset}:{})});
 if(!['start','state','action'].includes(body.op))throw Error('arcade:invalid_operation');
 if(body.op==='start'&&!isUuid(body.requestId))throw Error('arcade:invalid_request');
 if(body.op!=='start'&&!isUuid(body.runId))throw Error('arcade:invalid_run');
 if(body.game==='chucky-showdown'&&body.op!=='start')return showdownStep(rpc,userId,body.runId,body);
 // The locked step checks the stored game and actor before projecting any cards.
 if(body.game==='ship-cap-voyage'&&body.op!=='start')return shipCapVoyageStep(rpc,userId,body.runId,body);
 if(body.game==='horses-blitz'&&body.op!=='start')return horsesBlitzStep(rpc,userId,body.runId,body);
 if(body.game==='357-drop'&&body.op!=='start')return drop357Step(rpc,userId,body.runId,body);
 if(body.game==='crib-lab'&&body.op!=='start')return cribLabStep(rpc,userId,body.runId,body);
 if(quintzeeShortcut(body))return quintzeeStep(rpc,userId,body.runId,body);
 if(boxdropShortcut(body))return boxdropStep(rpc,userId,body.runId,body);
 if(tripFlipShortcut(body))return tripFlipStep(rpc,userId,body.runId,body);
 if(takeTwoShortcut(body))return takeTwoStep(rpc,userId,body.runId,body);
 if(triShortcut(body)){
  const result=await rpc('arcade_tri_step',{p_actor:userId,p_run:body.runId,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_index:body.intent.type==='remove'?body.intent.index:null}:{})});
  if(result.outcome==='stale')throw Error('arcade:stale_action');return result.projection;
 }
 let row:RunRecord&{receipt?:{fingerprint:string;run_id:string}}=body.op==='start'?
  body.game==='quintzee'?await rpc('arcade_quintzee_start',{p_actor:userId,p_request:body.requestId,p_theme:body.theme??'modern'}):await rpc('arcade_start',{p_actor:userId,p_request:body.requestId,p_game:body.game}):
  await rpc('arcade_load',{p_actor:userId,p_run:body.runId,p_request:body.op==='action'?body.requestId:null});
 if(row.game==='chucky-showdown')return showdownStep(rpc,userId,row.id,body);
 if(row.game==='ship-cap-voyage')return shipCapVoyageStep(rpc,userId,row.id,body);
 if(row.game==='horses-blitz')return horsesBlitzStep(rpc,userId,row.id,body);
 if(row.game==='357-drop')return drop357Step(rpc,userId,row.id,body);
 if(row.game==='crib-lab')return cribLabStep(rpc,userId,row.id,body);
 if(row.game==='quintzee'){
  if(body.presentationVersion!==1)throw Error('arcade:refresh_required');
  if(body.op==='action'&&!validQuintzeeCommand(body))throw Error('arcade:invalid_command');
  return quintzeeStep(rpc,userId,row.id,body);
 }
 if(row.game==='boxdrop'){
  if(body.presentationVersion!==1)throw Error('arcade:refresh_required');
  if(body.op==='action'&&!validBoxdropCommand(body))throw Error('arcade:invalid_command');
  return boxdropStep(rpc,userId,row.id,body);
 }
 if(row.game==='trip-flip'){
  if(body.presentationVersion!==1)throw Error('arcade:refresh_required');
  if(body.op==='action'&&!validTripFlipCommand(body))throw Error('arcade:invalid_command');
  return tripFlipStep(rpc,userId,row.id,body);
 }
 if(row.game==='take-two'){
  if(body.presentationVersion!==1)throw Error('arcade:refresh_required');
  if(body.op==='action'&&!validTakeTwoCommand(body))throw Error('arcade:invalid_command');
  return takeTwoStep(rpc,userId,row.id,body);
 }
 if(row.game==='royal-flash'){
  if(body.presentationVersion!==1)throw Error('arcade:refresh_required');
  if(body.op==='action'&&(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||!body.intent||!['place','take_score','abandon'].includes(body.intent.type)||body.intent.type==='place'&&(!Number.isInteger(body.intent.index)||body.intent.index<0||body.intent.index>24)))throw Error('arcade:invalid_command');
  const result=await rpc('arcade_royal_step',{p_actor:userId,p_run:row.id,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.type==='place'?[body.intent.index]:null}:{})});
  if(result.outcome==='stale')throw Error('arcade:stale_action');return result.projection;
 }
 if(row.game==='eleven-up'){

  if(body.presentationVersion!==1)throw Error('arcade:refresh_required');
  if(body.op==='action'&&(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||!body.intent||!['group','pass','take_score','abandon'].includes(body.intent.type)||body.intent.type==='group'&&(!Array.isArray(body.intent.items)||body.intent.items.some((item:unknown)=>!Number.isInteger(item)))))throw Error('arcade:invalid_command');
  const result=await rpc('arcade_eleven_step',{p_actor:userId,p_run:row.id,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_items:body.intent.type==='group'?body.intent.items:null}:{})});
  if(result.outcome==='stale')throw Error('arcade:stale_action');
  return result.projection;
 }
 if(row.game==='tri-towers'){
  if((['tri-towers/4','tri-towers/5'].includes(row.ruleset)&&body.presentationVersion!==4||row.ruleset==='tri-towers/3'&&![3,4].includes(body.presentationVersion)))throw Error('arcade:refresh_required');
  if(body.op==='action'&&(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string'||!body.intent||!['remove','draw','take_score','abandon'].includes(body.intent.type)||body.intent.type==='remove'&&!Number.isInteger(body.intent.index)))throw Error('arcade:invalid_command');
  const result=await rpc('arcade_tri_step',{p_actor:userId,p_run:row.id,...(body.op==='action'?{p_revision:body.revision,p_round:body.roundId,p_request:body.requestId,p_action:body.intent.type,p_index:body.intent.type==='remove'?body.intent.index:null}:{})});
  if(result.outcome==='stale')throw Error('arcade:stale_action');
  return result.projection;
 }
 if(row.game==='charlies-challenge')return charlieOperation(rpc,userId,{...body,game:'charlies-challenge'});
 if(row.game==='river-city-run')return riverOperation(rpc,userId,{...body,game:'river-city-run'});
 if(row.game==='mega-card-golf')return megaOperation(rpc,userId,{...body,game:'mega-card-golf'});
 const receipt=row.receipt;
 row=await synchronize(rpc,row,userId);
 if(body.op==='action'){
  if(!isUuid(body.requestId)||!Number.isSafeInteger(body.revision)||typeof body.roundId!=='string')throw Error('arcade:invalid_command');
  const intent=body.intent as ArcadeIntent;
  if(!intent||!['place','pass','collect','abandon'].includes(intent.type))throw Error('arcade:invalid_action');
  if(body.fast&&row.run21_mode!=='friendly_fast')throw Error('arcade:invalid_command');
  const fingerprint=JSON.stringify([body.runId,body.revision,body.roundId,intent.type,intent.type==='place'?intent.column:null,...(body.fast?['fast']:[])]);
  if(receipt){
   if(receipt.run_id!==row.id||receipt.fingerprint!==fingerprint)throw Error('arcade:request_conflict');
  }else{
   if((body.fast?row.state?.board.revision:row.revision)!==body.revision||row.state?.roundId!==body.roundId)throw Error('arcade:stale_action');
   const state=applySolo(row.state!,intent,Number(row.server_at));
   const committed=await rpc('arcade_commit',{p_actor:userId,p_run:row.id,p_revision:row.revision,p_state:state,p_due:nextDue(state),p_request:body.requestId,p_fingerprint:fingerprint});
   if(committed.outcome==='deadline'){
    await synchronize(rpc,committed.record,userId);
    throw Error('arcade:stale_action');
   }
   if(committed.outcome==='conflict')throw Error('arcade:stale_action');
   row={...committed.record,server_at:row.server_at};
  }
 }
 return {...soloProjection(row,await name,Number(row.server_at)),...(body.op==='action'?{requestId:body.requestId}:{})};
}
export async function recoverArcade(rpc:Rpc,token:string){
 const runs:RunRecord[]=await rpc('arcade_recovery_claim',{p_token:token});
 let failure:string|null=null;
 try{for(const run of runs)await synchronize(rpc,run,null,token);}
 catch{failure='arcade:recovery_failed';}
 await rpc('arcade_recovery_complete',{p_token:token,p_failure:failure});
 if(failure)throw Error(failure);
 return runs.length;
}

