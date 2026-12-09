import {connect} from '../async-words/local.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {delayedOperation} from '../../server/delayed/service';
import {predictFastMove,fastVisible} from '../../src/lib/triTowers/fastRules';
import {openFastEnvelope} from '../../src/lib/triTowers/fastCrypto';
const database=process.env.TRI_FAST_DATABASE??JSON.parse(readFileSync('qualification.local/tri-fast/context.json','utf8')).database;
if(!/^tri_fast_\d+$/.test(database))throw Error('Local candidate required');
const c=await connect(database),checks:string[]=[];
const rpcFor=(db:any)=>async(name:string,args:any)=>{
 const entries=Object.entries(args);
 return (await db.query('SELECT public.'+name+'('+entries.map(([k],i)=>k+'=>$'+(i+1)).join(',')+') v',entries.map(([,v])=>v===null?null:typeof v==='object'?JSON.stringify(v):v))).rows[0].v;
};
const rpc=rpcFor(c),pass=(name:string)=>{checks.push(name);console.log('PASS',name);};
const val=async(sql:string,args:any[]=[])=> (await c.query(sql,args)).rows[0]?.v;
const migration=readFileSync('supabase/migrations/20261209011056_tri_towers_friendly_fast.sql','utf8');
const a=randomUUID(),b=randomUUID(),outsider=randomUUID();
async function fixture(mode='friendly_fast',real=false){
 if(await val("SELECT to_regclass('private.tri_play_default') IS NOT NULL v"))await c.query('UPDATE private.tri_play_default SET mode=$1 WHERE singleton',[mode]);
 await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[a]);
 const match=await rpc('delayed_create',{p_request:randomUUID(),p_opponent:b,p_real_money:real,p_lineup:[{game:'tri-towers',stake:7,triMode:mode}]});
 const hash=await val('SELECT offer_hash v FROM private.delayed_matches WHERE id=$1',[match]);
 await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[b]);
 await rpc('delayed_respond',{p_match:match,p_request:randomUUID(),p_offer_hash:hash,p_action:'accept'});
 const child=await val('SELECT id v FROM private.delayed_children WHERE match_id=$1',[match]);
 return {match,child};
}
async function state(child:string,who=a){return delayedOperation(rpc,who,{op:'state',childId:child,game:'tri-towers',flowVersion:'delayed/sealed/1'});}
async function action(child:string,who:string,type:string,index?:number){
 const row:any=await state(child,who);
 return delayedOperation(rpc,who,{op:'action',childId:child,game:'tri-towers',flowVersion:'delayed/sealed/1',requestId:randomUUID(),revision:row.revision,segment:row.segment,intent:{type,...(index===undefined?{}:{index})}});
}
const clearOrder=[...Array.from({length:10},(_,i)=>18+i),...Array.from({length:9},(_,i)=>9+i),...Array.from({length:6},(_,i)=>3+i),0,1,2];
async function playing(child:string,who=a,clear=false){
 await action(child,who,'start');
 // Only synthetic fixture clock moves; first action still goes through production admission.
 await c.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[child,who]);
 await state(child,who);
 if(clear){
  const deck=Array.from({length:52},(_,i)=>i);clearOrder.forEach((index,i)=>deck[index]=i+1);deck[28]=0;deck[29]=29;
  await c.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deck'],$3::jsonb) WHERE id=$1",[child,who,JSON.stringify(deck)]);
 }
 if(clear)await c.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','waste'],'0') WHERE id=$1",[child,who]);
 return action(child,who,'draw');
}
async function savepointReject(run:()=>Promise<unknown>,pattern:RegExp){
 await c.query('SAVEPOINT reject');try{await assert.rejects(run,pattern);}finally{await c.query('ROLLBACK TO reject');}
}
async function suite(){
 for(const who of [a,b,outsider]){
  await c.query('INSERT INTO auth.users(id) VALUES($1)',[who]);
  await c.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[who]);
  await c.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Fast fixture',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[who]);
 }
 await c.query("UPDATE private.delayed_sealed_release SET enabled=true;UPDATE private.delayed_release SET admission_enabled=true,real_qualified=true;UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp()");
 await c.query(`CREATE OR REPLACE FUNCTION pg_temp.fast_fault() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN
 IF current_setting('tri_fast.fail_settlement',true)='on' THEN
  IF (SELECT count(*) FROM public.players WHERE game_id=NEW.match_id)<>2 THEN RAISE EXCEPTION 'fault before canonical chips';END IF;
  RAISE EXCEPTION 'fast injected settlement failure';
 END IF;RETURN NEW;END $$;
 CREATE TRIGGER fast_fault AFTER INSERT ON private.delayed_settlements FOR EACH ROW EXECUTE FUNCTION pg_temp.fast_fault()`);
 const f=await fixture();
 assert.equal(await val('SELECT tri_mode v FROM private.delayed_children WHERE id=$1',[f.child]),'friendly_fast');
 await savepointReject(()=>c.query("UPDATE private.delayed_children SET tri_mode='server_enforced' WHERE id=$1",[f.child]),/immutable_mode/);
 await savepointReject(()=>rpc('delayed_tri_fast_open',{p_child:f.child,p_actor:outsider}),/not_authorized/);
 assert.equal(await val("SELECT has_function_privilege('authenticated','public.delayed_tri_fast_open(uuid,uuid)','execute') v"),false);
 pass('mode frozen by trusted invitation; membership, immutable mode and service-only key grants');
 const v:any=await playing(f.child),envelope=v.fast;assert(envelope);const boot=await openFastEnvelope(envelope);
 assert.equal(boot.board.rules.version,'tri-towers/5');assert(!('deck' in v.board));assert.equal(boot.board.deck.length,52);
 assert.equal(await rpc('delayed_tri_fast_open',{p_child:f.child,p_actor:b}),null);
 await savepointReject(()=>action(f.child,a,'draw'),/fast_journal_required/);
 pass('round-specific AES-GCM bundle restricted to own playing board; alternate action path refused');
 const enforced=await fixture('server_enforced');const secure:any=await playing(enforced.child);assert(!secure.fast);assert(!('deck' in secure.board));assert(secure.board.cards.some((x:any)=>x===null));
 assert.equal(await rpc('delayed_tri_fast_open',{p_child:enforced.child,p_actor:a}),null);
 await savepointReject(()=>rpc('delayed_tri_fast_checkpoint',{p_child:enforced.child,p_actor:a,p_round:envelope.roundId,p_actions:[{type:'draw'}]}),/fast_unavailable/);
 pass('Server-Enforced keeps deck/key private and cannot be downgraded by checkpoint payload');
 // Full reducer parity: exact v5 SQL, all draw/removal decisions and both finishing paths.
 for(let run=0;run<25;run++){
  let board=await rpc('delayed_tri_core',{p_operation:'deal',p_config:boot.board.rules,p_score:run===0?79000:0,p_at:1000000});
  board=await rpc('delayed_tri_core',{p_operation:'reduce',p_board:board,p_action:'draw',p_at:1002500});
  for(let step=0;step<52&&board.phase==='playing';step++){
   const visible=fastVisible(board),index=visible.cards.findIndex((card:any,i:number)=>card!==null&&!board.removed.includes(i)&&[1,12].includes(Math.abs(card%13-board.waste%13)));
   const intent:any=index>=0?{type:'remove',index}:board.cursor<52?{type:'draw'}:{type:'take_score'};
   const at=1003000+step*100;
   const local=predictFastMove(board,intent,at);
   const server=await rpc('delayed_tri_core',{p_operation:'reduce',p_board:board,p_action:intent.type,p_index:intent.index??null,p_at:at});
   assert.deepEqual(local,server);board=server;
  }
 }
 pass('25 full random boards match production v5 SQL: legal moves, draws, peaks, streaks, score floor, exhaustion, high-run and bonuses');
 const checkpoint=(actions:any[])=>rpc('delayed_tri_fast_checkpoint',{p_child:f.child,p_actor:a,p_round:envelope.roundId,p_actions:actions});
 await savepointReject(()=>checkpoint([{type:'remove',index:0}]),/illegal_move/);
 await savepointReject(()=>checkpoint([{type:'draw',score:999999}]),/invalid_journal/);
 await savepointReject(()=>checkpoint([{type:'draw',deck:[1,2]}]),/invalid_journal/);
 await savepointReject(()=>checkpoint([{type:'draw',at:1}]),/invalid_journal/);
 const first=await checkpoint([{type:'draw'}]);assert.equal(first.ack,1);
 const rev=await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]);
 assert.equal((await checkpoint([{type:'draw'}])).ack,1);
 assert.equal(await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]),rev);
 await savepointReject(()=>checkpoint([{type:'take_score'}]),/journal_conflict/);
 const reopened:any=await state(f.child);assert.equal(reopened.fast.roundId,envelope.roundId);assert.equal(reopened.fast.ack,1);
 assert.deepEqual((await openFastEnvelope(reopened.fast)).actions,[{type:'draw'}]);
 await checkpoint([{type:'draw'},{type:'take_score'}]);
 assert.equal((await checkpoint([{type:'draw'}])).ack,2);
 pass('illegal actions and score/deck/time tampering rejected; duplicate/lost-response/reload and late-prefix replay are idempotent');
 // Expired batches cannot backdate; worker/state reads retain timeout authority.
 const exp=await fixture(),expv:any=await playing(exp.child);
 await c.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[exp.child,a]);
 await savepointReject(()=>rpc('delayed_tri_fast_checkpoint',{p_child:exp.child,p_actor:a,p_round:expv.fast.roundId,p_actions:[{type:'draw'}]}),/journal_expired/);
 const expired:any=await state(exp.child);assert(expired.ownResults[0].result.reason==='timeout');
 pass('late journal rejected at server deadline; canonical zero-client timeout recovery still completes the round');
 for(const real of [false,true])for(const tie of [false,true]){
  const match=await fixture('friendly_fast',real);
  let replay:any,faults=0;
  for(let round=1;round<=3;round++)for(const who of [a,b]){
   if(round===3&&!tie&&who===b)continue;
   const start:any=await playing(match.child,who,tie||who===a);
   // Real canonical replay and commit, never client supplied results.
   const payload={p_child:match.child,p_actor:who,p_round:start.fast.roundId,p_actions:tie||who===a?clearOrder.map(index=>({type:'remove',index})):[{type:'take_score'}]};
   {
    const revision=await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[match.child]);
    const receipts=await val('SELECT count(*)::int v FROM private.delayed_settlements WHERE match_id=$1',[match.match]);
    await c.query("SELECT set_config('tri_fast.fail_settlement','on',true)");
    await c.query('SAVEPOINT fault');
    try{await rpc('delayed_tri_fast_checkpoint',payload);}
    catch(e){assert.match((e as Error).message,/fast injected settlement failure/);faults++;}
    finally{await c.query('ROLLBACK TO fault');}
    assert.equal(await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[match.child]),revision);
    assert.equal(await val('SELECT count(*)::int v FROM private.delayed_settlements WHERE match_id=$1',[match.match]),receipts);
    assert.deepEqual(await val('SELECT actions v FROM private.tri_fast_rounds WHERE id=$1',[start.fast.roundId]),[]);
    await c.query("SELECT set_config('tri_fast.fail_settlement','off',true)");
   }
   await rpc('delayed_tri_fast_checkpoint',payload);replay=payload;
  }
  assert(faults>0,'injected failure must exercise actual settlement');
  assert.equal(await val('SELECT status v FROM private.delayed_matches WHERE id=$1',[match.match]),'settled');
  assert.equal(await val('SELECT count(*)::int v FROM private.delayed_settlements WHERE match_id=$1',[match.match]),1);
  assert.equal(Number(await val('SELECT sum(chips) v FROM public.players WHERE game_id=$1',[match.match])),0);
  const chips=(await c.query('SELECT user_id,chips FROM public.players WHERE game_id=$1',[match.match])).rows;
  assert.equal(Number(chips.find((p:any)=>p.user_id===a).chips),tie?0:7);
  assert.equal(Number(chips.find((p:any)=>p.user_id===b).chips),tie?0:-7);
  const before=await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[match.child]);
  await rpc('delayed_tri_fast_checkpoint',replay);
  assert.equal(await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[match.child]),before);
  pass((real?'real':'play')+' money '+(tie?'tie':'winner')+': all-clear/stock/time bonuses, earned bonus round, canonical chips, settlement fault rollback, single settlement and late replay');
 }
}
if(/(^|[\\/])proof\.ts$/.test(process.argv[1]??''))try{
 await c.query('BEGIN');
 await c.query(migration);
 await suite();
 await c.query('ROLLBACK');
 await c.query(migration);
 // Rerun on installed candidate, all synthetic data rolls back.
 await c.query('BEGIN');await suite();await c.query('ROLLBACK');
 writeFileSync('qualification.local/tri-fast/sql-evidence.json',JSON.stringify({database,checks},null,2));
}catch(e){await c.query('ROLLBACK');throw e;}finally{await c.end();}
export {c,rpc,rpcFor,a,b,outsider,fixture,state,action,playing,val,suite,clearOrder,database};
