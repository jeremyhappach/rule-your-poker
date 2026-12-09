import assert from 'node:assert/strict';
import {c,rpc,a,b,fixture,playing,state,val} from './proof';
import {arcade,arcadeReady,live,liveReady} from './admin-proof';
try{
 await c.query('BEGIN');
 for(const id of [a,b]){
  await c.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
  await c.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[id]);
  await c.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Recovery fixture',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[id]);
 }
 await c.query("UPDATE private.delayed_sealed_release SET enabled=true;UPDATE private.delayed_release SET admission_enabled=true;UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp()");
 for(const kind of ['async','arcade','live']){
  let id:string,who=a,round:string;
  if(kind==='async'){id=(await fixture()).child;round=(await playing(id,who,true) as any).fast.roundId;}
  else if(kind==='arcade'){id=await arcade('friendly_fast');await arcadeReady(id,true);round=(await rpc('tri_local_open',{p_kind:kind,p_session:id,p_actor:who})).id;}
  else{const f=await live('friendly_fast');id=f.dealer;who=(await liveReady(id,true)).who;round=(await rpc('tri_local_open',{p_kind:kind,p_session:id,p_actor:who})).id;}
  const name=kind==='async'?'delayed_tri_fast_checkpoint':'tri_local_checkpoint';
  const args=kind==='async'?{p_child:id,p_actor:who,p_round:round}:{p_kind:kind,p_session:id,p_actor:who,p_round:round};
  const accepted=[{type:'remove',index:18}];
  await rpc(name,{...args,p_actions:accepted});
  const table=kind==='async'?'tri_fast_rounds':'tri_local_rounds';
  assert.equal((await val('SELECT actions v FROM private.'+table+' WHERE id=$1',[round])).length,1);
  if(kind==='async')await c.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[id,who]);
  else if(kind==='arcade')await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{board,deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[id]);
  else await c.query("UPDATE private.tri_towers_matches SET state=jsonb_set(state,'{deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE dealer_game_id=$1",[id]);
  await c.query('SAVEPOINT late');
  await assert.rejects(()=>rpc(name,{...args,p_actions:[...accepted,{type:'take_score'}]}),/journal_expired|stale_journal/);
  await c.query('ROLLBACK TO late');
  let result:any;
  if(kind==='async')result=(await state(id,who) as any).ownResults[0].result;
  else if(kind==='arcade')result=(await rpc('arcade_tri_step',{p_actor:who,p_run:id})).projection.view.result;
  else{await c.query('SELECT private.tri_towers_recover()');result=await val("SELECT state->'result' v FROM private.tri_towers_matches WHERE dealer_game_id=$1",[id]);}
  assert.equal(result.reason,'timeout');assert(result.score>0);assert.equal(result.timeBonus,0);assert.equal(result.stockBonus,0);
  assert.equal((await rpc(name,{...args,p_actions:accepted})).ack,1);
  assert.equal((await val('SELECT actions v FROM private.'+table+' WHERE id=$1',[round])).length,1);
  console.log('PASS',kind,'timeout keeps accepted score',result.score,'and rejects unsent completion; accepted replay remains idempotent');
 }
 await c.query('ROLLBACK');
}finally{await c.query('ROLLBACK');await c.end();}
