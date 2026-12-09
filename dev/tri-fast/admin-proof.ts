import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {c,rpc,a,b,outsider,val,suite,clearOrder,database} from './proof';
import {triLocalOperation} from '../../server/triFast';
import {openFastEnvelope} from '../../src/lib/triTowers/fastCrypto';
const migration=readFileSync('supabase/migrations/20261209175912_tri_towers_admin_fast_all_modes.sql','utf8').replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');
const checks:string[]=[];
const pass=(s:string)=>{checks.push(s);console.log('PASS',s);};
const actor=async(id:string)=>{await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[id]);};
async function reject(fn:()=>Promise<unknown>,pattern:RegExp){await c.query('SAVEPOINT negative');try{await assert.rejects(fn,pattern);}finally{await c.query('ROLLBACK TO negative');}}
async function defaults(mode:string){await c.query('UPDATE private.tri_play_default SET mode=$1 WHERE singleton',[mode]);}
const deck=()=>{const d=Array.from({length:52},(_,i)=>i);clearOrder.forEach((x,i)=>d[x]=i+1);d[28]=0;d[29]=29;return d;};
async function arcade(mode:string){
 await defaults(mode);
 await c.query("UPDATE private.arcade_rulesets SET enabled=(id='tri-towers/5') WHERE game='tri-towers'");
 await c.query("UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp() WHERE singleton");
 const run=await rpc('arcade_start',{p_actor:a,p_request:randomUUID(),p_game:'tri-towers'});
 await rpc('arcade_tri_step',{p_actor:a,p_run:run.id});
 return run.id;
}
async function arcadeReady(id:string,clear=false){
 await c.query("UPDATE private.arcade_runs SET state=jsonb_set(jsonb_set(state,'{board,phase}','\"ready\"'),'{board,deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint+30000)) WHERE id=$1",[id]);
 if(clear)await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,deck}',$2::jsonb) WHERE id=$1",[id,JSON.stringify(deck())]);
 if(clear)await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,waste}','0') WHERE id=$1",[id]);
 const row=await val('SELECT to_jsonb(r) v FROM private.arcade_runs r WHERE id=$1',[id]);
 return (await rpc('arcade_tri_step',{p_actor:a,p_run:id,p_revision:row.revision,p_round:row.state.roundId,p_request:randomUUID(),p_action:'draw'})).projection;
}
async function live(mode:string){
 await defaults(mode);const id=randomUUID(),p=[randomUUID(),randomUUID()],due=new Date(Date.now()+600000).toISOString();
 await c.query("UPDATE private.tri_towers_release SET enabled=true,admission_enabled=true");
 await c.query("INSERT INTO public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end) VALUES($1,'game_selection',false,2,$2,0,false,false)",[id,due]);
 for(let i=0;i<2;i++)await c.query("INSERT INTO public.players(id,game_id,user_id,position,chips) VALUES($1,$2,$3,$4,0)",[p[i],id,[a,b][i],2-i]);
 await actor(a);
 const setup=await rpc('tri_towers_configure',{p_game_id:id,p_dealer_player_id:p[0],p_expected_dealer_position:2,p_game_type:'tri-towers',p_config:{ante_amount:5},p_expected_config_deadline:due});
 await c.query("UPDATE public.players SET ante_decision='ante_up' WHERE game_id=$1",[id]);
 await c.query('SELECT private.megatouch_begin($1,$2)',[id,setup.dealer_game.id]);
 return {id,dealer:setup.dealer_game.id,players:p};
}
async function liveReady(id:string,clear=false){
 await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(jsonb_set(state,'{phase}','\"ready\"'),'{deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint+30000)) WHERE dealer_game_id=$1",[id]);
 if(clear)await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(state,'{deck}',$2::jsonb) WHERE dealer_game_id=$1",[id,JSON.stringify(deck())]);
 if(clear)await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(state,'{waste}','0') WHERE dealer_game_id=$1",[id]);
 const row=await val('SELECT to_jsonb(m) v FROM private.tri_towers_matches m WHERE dealer_game_id=$1',[id]);
 const who=row.state.players[row.state.turnIndex].userId;await actor(who);
 const projection=await rpc('tri_towers_present_celebration',{p_dealer_game_id:id,p_revision:row.revision,p_request_id:randomUUID(),p_action:'draw'});
 return {who,projection};
}
async function finishLocal(kind:'arcade'|'live',id:string,who:string,clear=false){
 const e=await triLocalOperation(rpc,who,{op:'open',kind,sessionId:id});assert(e);
 const opened=await openFastEnvelope(e);assert.equal(opened.board.rules.version,'tri-towers/5');
 const actions=clear?clearOrder.map(index=>({type:'remove',index})):[{type:'take_score'}];
 const args={op:'checkpoint',kind,sessionId:id,roundId:e.roundId,actions};
 const result=await triLocalOperation(rpc,who,args);assert.equal(result.ack,actions.length);
 const duplicate=await triLocalOperation(rpc,who,args);assert.equal(duplicate.snapshot.revision,result.snapshot.revision);
 await reject(()=>triLocalOperation(rpc,who,{...args,actions:[{type:'draw'}]}),/journal_conflict/);
 return {result,args};
}
async function finishServer(kind:'arcade'|'live',id:string,who:string){
 let command:any;let revision:number;
 for(const index of clearOrder){
  if(kind==='arcade'){const row=await val('SELECT to_jsonb(r) v FROM private.arcade_runs r WHERE id=$1',[id]);command={p_actor:who,p_run:id,p_revision:row.revision,p_round:row.state.roundId,p_request:randomUUID(),p_action:'remove',p_index:index};revision=(await rpc('arcade_tri_step',command)).projection.revision;}
  else{await actor(who);const row=await val('SELECT to_jsonb(r) v FROM private.tri_towers_matches r WHERE dealer_game_id=$1',[id]);command={p_dealer_game_id:id,p_revision:row.revision,p_request_id:randomUUID(),p_action:'remove',p_index:index};revision=(await rpc('tri_towers_present_celebration',command)).revision;}
 }
 const duplicate=await rpc(kind==='arcade'?'arcade_tri_step':'tri_towers_present_celebration',command);assert.equal((duplicate.projection??duplicate).revision,revision!);
}
async function allModes(){
 await suite(); // Existing Async v5 replay, recovery, bonus and actual financial qualification.
 pass('Async existing regression and financial suite');
 await actor(a);await reject(()=>rpc('tri_towers_play_default',{}),/admin_required/);
 await c.query("INSERT INTO public.user_roles(user_id,role) VALUES($1,'admin') ON CONFLICT DO NOTHING",[a]);
 let settings=await rpc('tri_towers_play_default',{});settings=await rpc('tri_towers_play_default',{p_mode:'server_enforced',p_revision:settings.revision});
 await reject(()=>rpc('tri_towers_play_default',{p_mode:'friendly_fast',p_revision:settings.revision-1}),/settings_changed/);
 await actor(b);await reject(()=>rpc('tri_towers_play_default',{p_mode:'friendly_fast',p_revision:settings.revision}),/admin_required/);
 assert.equal(await val("SELECT has_function_privilege('authenticated','public.tri_local_open(text,uuid,uuid)','EXECUTE') v"),false);
 assert.equal(await val("SELECT has_function_privilege('anon','public.tri_local_checkpoint(text,uuid,uuid,uuid,jsonb)','EXECUTE') v"),false);
 pass('admin-only reads/writes and concurrent settings CAS');
 await actor(a);
 const forced=await rpc('delayed_create',{p_request:randomUUID(),p_opponent:b,p_real_money:false,p_lineup:[{game:'tri-towers',stake:7,triMode:'friendly_fast'}]});
 assert.equal(await val('SELECT tri_mode v FROM private.delayed_children WHERE match_id=$1',[forced]),'server_enforced');
 await defaults('friendly_fast');assert.equal(await val('SELECT tri_mode v FROM private.delayed_children WHERE match_id=$1',[forced]),'server_enforced');
 pass('Async ignores player overrides and retains admission snapshot');
 for(const mode of ['server_enforced','friendly_fast']){
  const id=await arcade(mode);let v=await arcadeReady(id,true);assert.equal(v.triMode,mode);assert(!('deck' in v.view));
  await defaults(mode==='friendly_fast'?'server_enforced':'friendly_fast');
  assert.equal(await val('SELECT tri_mode v FROM private.arcade_runs WHERE id=$1',[id]),mode);
  await reject(()=>c.query("UPDATE private.arcade_runs SET tri_mode=$2 WHERE id=$1",[id,mode==='friendly_fast'?'server_enforced':'friendly_fast']),/immutable_mode/);
  await reject(()=>rpc('tri_local_open',{p_kind:'arcade',p_session:id,p_actor:outsider}),/not_found/);
  if(mode==='server_enforced'){
   assert.equal(await rpc('tri_local_open',{p_kind:'arcade',p_session:id,p_actor:a}),null);
   await finishServer('arcade',id,a);
   for(let i=2;i<=3;i++){
    await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[id]);
    await rpc('arcade_tri_step',{p_actor:a,p_run:id});await arcadeReady(id,true);await finishServer('arcade',id,a);
   }
   assert.equal(await val('SELECT status v FROM private.arcade_runs WHERE id=$1',[id]),'completed');
   assert.equal(Number(await val('SELECT count(*) v FROM private.arcade_results WHERE run_id=$1',[id])),1);
  }else{
   const e=await triLocalOperation(rpc,a,{op:'open',kind:'arcade',sessionId:id});assert(e);
   for(const actions of [[{}],[{type:'remove',index:'18'}],[{type:'remove',index:0}],[{type:'draw',score:999}],[{type:'take_score',deck:deck()}],[{type:'draw',at:0}]]){
    await reject(()=>triLocalOperation(rpc,a,{op:'checkpoint',kind:'arcade',sessionId:id,roundId:e.roundId,actions}),/illegal_move|invalid_action/);
   }
   const row=await val('SELECT to_jsonb(r) v FROM private.arcade_runs r WHERE id=$1',[id]);
   await reject(()=>rpc('arcade_tri_step',{p_actor:a,p_run:id,p_revision:row.revision,p_round:row.state.roundId,p_request:randomUUID(),p_action:'draw'}),/journal_required/);
   await finishLocal('arcade',id,a,true);
   for(let i=2;i<=3;i++){
    await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[id]);
    await rpc('arcade_tri_step',{p_actor:a,p_run:id});await arcadeReady(id,true);await finishLocal('arcade',id,a,true);
   }
   assert.equal(await val('SELECT status v FROM private.arcade_runs WHERE id=$1',[id]),'completed');
   assert.equal(Number(await val('SELECT count(*) v FROM private.arcade_results WHERE run_id=$1',[id])),1);
   const result=await val('SELECT final_state v FROM private.arcade_results WHERE run_id=$1',[id]);
   assert(result.results.every((r:any)=>r.stockBonus>0&&r.timeBonus>0));assert.equal(result.results.length,3);
  }
  pass('Arcade '+mode+': admission stability, hidden cards, owner access, replay and result flow');
 }
 for(const mode of ['server_enforced','friendly_fast']){
  const f=await live(mode);let first=await liveReady(f.dealer,true);
  assert.equal(first.projection.triMode,mode);assert(!('deck' in first.projection));
  await defaults(mode==='friendly_fast'?'server_enforced':'friendly_fast');
  if(mode==='server_enforced'){
   assert.equal(await rpc('tri_local_open',{p_kind:'live',p_session:f.dealer,p_actor:first.who}),null);
   for(let n=0;n<6;n++){
    const ready=n===0?first:await liveReady(f.dealer,true);await finishServer('live',f.dealer,ready.who);
    await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(state,'{deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE dealer_game_id=$1",[f.dealer]);await c.query('SELECT private.tri_towers_recover()');
   }
   assert.equal(Number(await val("SELECT count(*) v FROM public.game_results WHERE dealer_game_id=$1 AND settlement_key='tri_towers_terminal'",[f.dealer])),1);
  }else{
   await reject(()=>rpc('tri_local_open',{p_kind:'live',p_session:f.dealer,p_actor:outsider}),/participant_required/);
   let replay:any;
   for(let n=0;n<6;n++){
    const ready=n===0?first:await liveReady(f.dealer,true);
    const done=await finishLocal('live',f.dealer,ready.who,true);replay={who:ready.who,args:done.args};
    await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(state,'{deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE dealer_game_id=$1",[f.dealer]);
    await c.query('SELECT private.tri_towers_recover()');
   }
   assert.equal(await val('SELECT state->>\'phase\' v FROM private.tri_towers_matches WHERE dealer_game_id=$1',[f.dealer]),'complete');
   assert.equal(Number(await val("SELECT count(*) v FROM public.game_results WHERE dealer_game_id=$1 AND settlement_key='tri_towers_terminal'",[f.dealer])),1);
   assert.equal(Number(await val('SELECT sum(chips) v FROM public.players WHERE game_id=$1',[f.id])),0);
   await triLocalOperation(rpc,replay.who,replay.args);
   assert.equal(Number(await val("SELECT count(*) v FROM public.game_results WHERE dealer_game_id=$1 AND settlement_key='tri_towers_terminal'",[f.dealer])),1);
  }
  pass('Live '+mode+': authority, hidden deck, continuation, earned bonus and replay-safe canonical settlement');
 }
 const winner=await live('friendly_fast');
 for(let n=0;n<6;n++){
  const state=await val('SELECT state v FROM private.tri_towers_matches WHERE dealer_game_id=$1',[winner.dealer]);if(state.phase==='complete')break;
  const who=state.players[state.turnIndex].userId,ready=await liveReady(winner.dealer,who===a);
  await finishLocal('live',winner.dealer,ready.who,who===a);
  await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(state,'{deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE dealer_game_id=$1",[winner.dealer]);
  await c.query('SELECT private.tri_towers_recover()');
 }
 const chips=(await c.query('SELECT user_id,chips FROM public.players WHERE game_id=$1',[winner.id])).rows;
 assert.equal(Number(chips.find((p:any)=>p.user_id===a).chips),5);assert.equal(Number(chips.find((p:any)=>p.user_id===b).chips),-5);
 await c.query('SET CONSTRAINTS ALL IMMEDIATE');pass('live winner changes actual canonical chips +5/-5 with balanced financial constraints');
}
if(process.argv[1]?.endsWith('admin-proof.ts'))try{
 if(!process.argv.includes('--installed')){await c.query('BEGIN');await c.query(migration);await allModes();await c.query('ROLLBACK');
 await c.query('BEGIN');await c.query(migration);await c.query('COMMIT');}
 await c.query('BEGIN');await allModes();await c.query('ROLLBACK');
 writeFileSync('qualification.local/tri-fast/admin-sql-evidence.json',JSON.stringify({database,checks},null,2));
}finally{await c.query('ROLLBACK');await c.end();}

export {arcade,arcadeReady,live,liveReady,actor,finishLocal,allModes};
