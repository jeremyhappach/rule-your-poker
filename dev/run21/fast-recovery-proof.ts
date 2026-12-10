import {c,rpc,scalar,users,seed,live,negative} from './fast-proof';
import {fixture,ready,state,command} from './fast-async-proof';
import {arcadeOperation,synchronize} from '../../server/arcade/service';
import {delayedOperation} from '../../server/delayed/service';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const checks:string[]=[];const pass=(s:string)=>{checks.push(s);console.log('PASS',s);};
try{
 await c.query('BEGIN');await seed();await c.query("UPDATE private.run21_play_default SET mode='friendly_fast'");
 for(const kind of ['async','arcade','live']){
  await c.query('SAVEPOINT recovery_case');let snapshot:any,call:(body:any)=>Promise<any>,batch:(actions:any[])=>Promise<any>,base:any,read:()=>Promise<any>,expire:()=>Promise<void>,f:any;
  if(kind==='async'){
   const a=await fixture('friendly_fast');snapshot=await ready(a.child,users[0]);
   base={...command(snapshot,{type:'place',column:0}),fast:true,revision:snapshot.board.revision};
   call=body=>delayedOperation(rpc,users[0],body);batch=actions=>call({op:'fast_actions',game:'run21',childId:a.child,actions});read=()=>state(a.child,users[0]);
   // A peer changes the shared child revision after this player's wire was saved.
   await ready(a.child,users[1]);
   expire=async()=>{await c.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[a.child,users[0]]);};
  }else if(kind==='arcade'){
   snapshot=await arcadeOperation(rpc,users[0],'Proof',{op:'start',game:'run21',requestId:randomUUID()});
   await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,startedAt}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-3000)) WHERE id=$1",[snapshot.id]);
   read=()=>arcadeOperation(rpc,users[0],'Proof',{op:'state',game:'run21',runId:snapshot.id});snapshot=await read();
   base={op:'action',game:'run21',fast:true,runId:snapshot.id,roundId:snapshot.view.roundId,revision:snapshot.view.boards[users[0]].revision};
   call=body=>arcadeOperation(rpc,users[0],'Proof',body);batch=actions=>call({op:'fast_actions',game:'run21',runId:snapshot.id,actions});
   expire=async()=>{await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[snapshot.id]);};
  }else{
   f=await live(false,false,true,true);await f.authority.recoverOne(f.game);const row=await f.read(),round=row.state.rounds.at(-1),pid=round.active_player_id,who=users[f.players.indexOf(pid)];f.setClock(round.boards[pid].startedAt);
   snapshot=await f.authority.read(f.game,who);read=()=>f.authority.read(f.game,who);
   base={identity:row.state.identity,playerId:pid,roundId:round.id,revision:round.boards[pid].revision};
   call=body=>f.authority.act(f.game,who,body);batch=actions=>f.authority.fast(f.game,who,actions);
   expire=async()=>{f.setClock(round.boards[pid].deadline+1);await f.authority.recoverOne(f.game);};
  }
  const actions=[0,1,99].map((column,i)=>({...base,revision:base.revision+i,requestId:randomUUID(),intent:{type:'place',column},score:999999,at:0}));
  const response=await batch(actions);assert.deepEqual(response.acceptedRequestIds,actions.slice(0,2).map(a=>a.requestId));assert(response.batchError);
  const duplicate=await batch(actions);assert.deepEqual(duplicate.acceptedRequestIds,response.acceptedRequestIds);assert.equal(duplicate.revision,response.revision);
  await negative(()=>call({...actions[0],intent:{type:'pass'}}),/request_conflict/);
  const changed=await read();const board=kind==='async'?changed.board:changed.view.boards[changed.view.viewerId];assert.equal(board.revision,base.revision+2);assert.equal(board.result,null);
  await expire();const late={...base,revision:board.revision,requestId:randomUUID(),intent:{type:'place',column:2}};
  await negative(()=>call(late),/stale|round_complete|not_your_turn|result_presentation/);
  const timed=await read();const result=kind==='async'?timed.ownResults[0].result:timed.view.boards[timed.view.viewerId].result;
  assert.equal(result.reason,'timeout');assert.equal(result.score,0);
  pass(kind+': partial batch exact accepted prefix, duplicate/lost-response replay, changed-ID payload denied, peer/stale safety, deadline rejects pending move, timeout zero');
  if(kind==='arcade'){
   // No client: the worker invokes this exact synchronizer with server time.
   await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{presentation,endsAt}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1000000)),due_at=floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1000000 WHERE id=$1",[snapshot.id]);
   const row=await rpc('arcade_load',{p_actor:users[0],p_run:snapshot.id,p_request:null});
   const final=await synchronize(rpc,row,users[0]);assert.equal(final.status,'completed');assert.equal(final.state.results.length,3);assert.equal(final.state.score,0);
   assert.equal(await scalar('SELECT count(*)::int v FROM private.arcade_results WHERE run_id=$1',[snapshot.id]),1);
   pass('Arcade zero-client recovery completes three untouched rounds at zero with one immutable result');
  }
  f?.authority.dispose();await c.query('ROLLBACK TO recovery_case');
 }
 for(const submitted of [false,true]){
  const f=await fixture('friendly_fast');if(submitted){const s=await ready(f.child,users[0]);await delayedOperation(rpc,users[0],command(s,{type:'collect'}));}
  await c.query("UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '80 hours' WHERE id=$1",[f.child]);
  await state(f.child,users[1]);const row=await scalar('SELECT to_jsonb(c) v FROM private.delayed_children c WHERE id=$1',[f.child]);assert.equal(row.terminal,true);
  const result=await scalar('SELECT to_jsonb(r) v FROM private.delayed_outcomes r WHERE child_id=$1',[f.child]);
  assert.equal(result.reason,submitted?'timeout_forfeit':'draw');
  pass('Async availability expiry: '+(submitted?'submitted player wins timeout forfeit':'neither submitted produces draw'));
 }
 await c.query('SAVEPOINT frozen_defaults');
 const original=await live(false,false,true,true);await original!.authority.recoverOne(original!.game);
 const solo:any=await arcadeOperation(rpc,users[0],'Proof',{op:'start',game:'run21',requestId:randomUUID()});
 await c.query("UPDATE private.run21_play_default SET mode='server_enforced'");
 assert.equal((await original!.read()).run21_mode,'friendly_fast');
 assert.equal(await scalar("SELECT config->>'run21Mode' v FROM public.dealer_games WHERE id=$1",[original!.dg]),'friendly_fast');
 assert.equal(await scalar('SELECT run21_mode v FROM private.arcade_runs WHERE id=$1',[solo.id]),'friendly_fast');
 await negative(()=>c.query("UPDATE public.dealer_games SET config=jsonb_set(config,'{run21Mode}','\"server_enforced\"') WHERE id=$1",[original!.dg]),/immutable_mode|configuration_frozen/);
 await negative(()=>c.query("UPDATE private.arcade_runs SET run21_mode='server_enforced' WHERE id=$1",[solo.id]),/immutable_mode/);
 const fresh=await live(false,false,false,true);await fresh!.authority.recoverOne(fresh!.game);assert.equal((await fresh!.read()).run21_mode,'server_enforced');
 const freshSolo:any=await arcadeOperation(rpc,users[1],'Proof',{op:'start',game:'run21',requestId:randomUUID()});assert.equal(freshSolo.run21Mode,'server_enforced');
 original!.authority.dispose();fresh!.authority.dispose();await c.query('ROLLBACK TO frozen_defaults');
 pass('Live and Arcade defaults change new admissions only; active mode/config cannot be changed');
 await live(true,false,true,false,true);
 pass('Real-money terminal session and atomic financial failure/retry passed');
 await c.query('ROLLBACK');writeFileSync('qualification.local/run21-fast/recovery.json',JSON.stringify(checks,null,2));
}finally{await c.query('ROLLBACK');await c.end();}
