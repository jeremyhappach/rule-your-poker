import {connect} from '../async-words/local.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {arcadeOperation as arcadeService} from '../../server/arcade/service';
import {delayedOperation} from '../../server/delayed/service';
import {Run21Authority,AuthorityError,type Store} from '../../server/run21/authority';
import {roundDeck} from '../../server/run21/harness';
import type {Command,Intent} from '../../src/lib/run21/model';
const {database}=JSON.parse(readFileSync('qualification.local/run21-fast/context.json','utf8'));
const c=await connect(database);
const arcadeOperation=(rpc:any,who:string,body:any)=>arcadeService(rpc,who,'Run21 proof',body);
const scalar=async(sql:string,args:any[]=[])=> (await c.query(sql,args)).rows[0]?.v;
const rpc=async(name:string,args:Record<string,any>)=>{const entries=Object.entries(args);return scalar('SELECT public.'+name+'('+entries.map(([k],i)=>k+'=>$'+(i+1)).join(',')+') v',entries.map(([,v])=>typeof v==='object'&&v!==null?JSON.stringify(v):v));};
const users=[randomUUID(),randomUUID(),randomUUID()],checks:string[]=[];
const pass=(s:string)=>{checks.push(s);console.log('PASS',s);};
async function negative(work:()=>Promise<unknown>,pattern:RegExp){await c.query('SAVEPOINT negative');try{await assert.rejects(work,pattern);}finally{await c.query('ROLLBACK TO negative');}}
async function actor(id:string){await c.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[id]);}
async function seed(){
 for(const [i,id] of users.entries()){
  await c.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
  await c.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[id]);
  await c.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,$2,true) ON CONFLICT(id) DO UPDATE SET is_active=true",[id,'Run21 fast proof '+i]);
 }
 await c.query("INSERT INTO private.run21_production_release VALUES(true,true) ON CONFLICT(singleton) DO UPDATE SET qualified=true");
 await c.query("INSERT INTO private.run21_recovery_state(singleton,last_completed_at) VALUES(true,clock_timestamp()) ON CONFLICT(singleton) DO UPDATE SET failure=NULL,last_completed_at=clock_timestamp()");
 await c.query("INSERT INTO public.game_defaults(game_type,decision_timer_seconds) VALUES('run21',30) ON CONFLICT(game_type) DO NOTHING");
 await c.query("CREATE SCHEMA IF NOT EXISTS cron;CREATE TABLE IF NOT EXISTS cron.job(jobname text,schedule text,active boolean)");
 await c.query("INSERT INTO cron.job(jobname,schedule,active) SELECT 'run21-recovery','5 seconds',true WHERE NOT EXISTS(SELECT FROM cron.job WHERE jobname='run21-recovery')");
 await c.query("UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp()");
 await c.query("UPDATE private.game_recovery_dispatch_state SET last_completed_at=clock_timestamp(),last_outcome='completed' WHERE singleton");
}
async function live(real=false,tie=false,fast=false,fixtureOnly=false,fault=false){
 await c.query("UPDATE private.game_recovery_dispatch_state SET last_completed_at=clock_timestamp(),last_outcome='completed' WHERE singleton;UPDATE private.run21_recovery_state SET last_completed_at=clock_timestamp(),failure=NULL");
 if(fast)await c.query("UPDATE private.run21_play_default SET mode='friendly_fast'");
 const game=randomUUID(),players=[randomUUID(),randomUUID()],due=new Date(Date.now()+600000).toISOString();
 await c.query("INSERT INTO public.games(id,name,status,real_money,current_host,dealer_position,config_deadline,pot,is_paused,pending_session_end) VALUES($1,'Run21 Fast rollback proof','configuring',$2,$3,1,$4,0,false,false)",[game,real,users[0],due]);
 for(let i=0;i<2;i++)await c.query("INSERT INTO public.players(id,game_id,user_id,position,chips,status,sitting_out,waiting,is_bot) VALUES($1,$2,$3,$4,0,'active',false,false,false)",[players[i],game,users[i],i+1]);
 await actor(users[0]);const setup=await rpc('run21_configure_local',{p_game_id:game,p_dealer_player_id:players[0],p_expected_dealer_position:1,p_game_type:'run21',p_config:{ante_amount:5},p_expected_config_deadline:due}),dg=setup.dealer_game.id;
 await c.query("UPDATE public.players SET ante_decision='ante_up' WHERE game_id=$1",[game]);
 await c.query('SELECT private.megatouch_begin($1,$2)',[game,dg]);
 if(fault)await c.query('UPDATE public.games SET pending_session_end=true WHERE id=$1',[game]);
 let now=Date.now();const load=async()=> (await rpc('run21_server_load_current',{p_game_id:game,p_after_sequence:0})).map((row:any)=>({...row,dealer_user_id:users[0]}));
 const commit=async(old:any,state:any,due:number|null,who?:string)=>{
  const delta=state?{...state,events:state.events.filter((e:any)=>e.sequence>(old.state?.eventSequence??0))}:null;
  const value=await rpc('run21_server_commit_admitted',{p_verified_user_id:who??users[0],p_dealer_game_id:dg,p_expected_revision:old.revision,p_state:delta,p_bot_due_at:due});
  if(value.outcome!=='committed')throw new AuthorityError('run21:concurrent_commit');return {...value.record,dealer_user_id:users[0]};
 };
 const store:Store={load,commit,confirm:(row,who)=>commit(row,null,row.bot_due_at,who),close:async()=>{}};
 let authority=new Run21Authority(store,()=>now,(identity,round)=>roundDeck(identity,round,'always_105'),undefined,false);
 const read=async()=> (await load())[0];
 if(fixtureOnly)return {authority,read,game,dg,players,store,setClock:(at:number)=>{now=at;},getClock:()=>now};
 let first:Command|null=null,firstWho='';
 for(let turns=0;turns<24;turns++){
  await authority.recoverOne(game);const row=await read();if(row.finished)break;
  const round=row.state.rounds.at(-1);
  if(round.scorePresentation){
   now=round.scorePresentation.endsAt;
   if(fault&&round.number===3&&Object.values(round.boards).every((b:any)=>b.result)){
    await c.query("CREATE FUNCTION pg_temp.reject_run21_transfer() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''proof_transfer_abort'';END';CREATE TRIGGER proof_run21_abort BEFORE INSERT ON public.gameplay_transfer_batches FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_run21_transfer()");
    await negative(()=>authority.recoverOne(game),/proof_transfer_abort/);
    assert.deepEqual((await read()).state,row.state);assert.equal(await scalar('SELECT count(*)::int v FROM private.run21_settlements WHERE dealer_game_id=$1',[dg]),0);
    assert.equal(await scalar('SELECT sum(abs(chips))::int v FROM public.players WHERE game_id=$1',[game]),0);
    await c.query('DROP TRIGGER proof_run21_abort ON public.gameplay_transfer_batches;DROP FUNCTION pg_temp.reject_run21_transfer()');
    await authority.recoverOne(game);
    pass('Live failed canonical transfer rolls back settlement/chips; retry settles once and preserves receipts');
   }
   continue;
  }
  const player=round.active_player_id,who=users[players.indexOf(player)];
  now=Math.max(now,round.boards[player].startedAt??now);
  const snapshot=await authority.read(game,who);
  assert.equal(!!snapshot.fastDeck,fast);
  if(fast){const other=await authority.read(game,users.find(u=>u!==who)!);assert.equal(other.fastDeck,undefined);}
  const intents:Intent[]=!tie&&who===users[0]?[{type:'collect'}]:[0,1,2,3,0,1,2,3,4,4,4].map(column=>({type:'place',column}));
  for(const intent of intents){
   const current=await read(),r=current.state.rounds.at(-1);
   const command:Command={identity:current.state.identity,playerId:player,roundId:r.id,revision:r.boards[player].revision,requestId:randomUUID(),intent};
   if(!first){first=command;firstWho=who;await negative(()=>authority.act(game,users[2],command),/participant_required/);}
   const answer=fast?await authority.fast(game,who,[command]):await authority.act(game,who,command);
   assert.equal(answer.requestId,command.requestId);
   assert.equal((await authority.receipt(game,who,command)).requestId,command.requestId);
   if(!(await read()).finished)assert.equal((await authority.act(game,who,command)).status,'duplicate');
  }
  if(tie&&turns>=4){const current=await read();if(current.state.rounds.at(-1).number>=4){pass('Live tied rounds continue without settlement');break;}}
 }
 const end=await read();
 if(!tie){
  assert.equal(end.finished,true);assert.equal(await scalar('SELECT count(*)::int v FROM private.run21_settlements WHERE dealer_game_id=$1',[dg]),1);
  assert.equal(await scalar('SELECT count(*)::int v FROM public.gameplay_transfer_batches WHERE game_id=$1',[game]),1);
  const chips=(await c.query('SELECT user_id,chips FROM public.players WHERE game_id=$1',[game])).rows;
  assert.equal(Number(chips.find((p:any)=>p.user_id===users[0]).chips),-5);assert.equal(Number(chips.find((p:any)=>p.user_id===users[1]).chips),5);
  const before=await scalar('SELECT to_jsonb(m) v FROM private.run21_matches m WHERE dealer_game_id=$1',[dg]);
  authority.dispose();authority=new Run21Authority(store,()=>now,undefined,undefined,false);
  assert.equal((await authority.receipt(game,firstWho,first!)).requestId,first!.requestId);
  await authority.recoverOne(game);assert.deepEqual(await scalar('SELECT to_jsonb(m) v FROM private.run21_matches m WHERE dealer_game_id=$1',[dg]),before);
  await negative(()=>authority.receipt(game,firstWho,{...first!,intent:{type:'pass'}}),/request_conflict/);
  if(fault)assert.equal(await scalar('SELECT status v FROM public.games WHERE id=$1',[game]),'session_ended');
 }
 authority.dispose();pass('Live '+(real?'real':'play')+' '+(tie?'tie':'winner')+' '+(fast?'Fast':'enforced')+': rules, owner-only deck, immutable retry, restart, terminal continuation and canonical chips');
}
async function arcade(fast=false){
 const body={op:'start',game:'run21',requestId:randomUUID()};
 await c.query("UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp()");
 let s:any=await arcadeOperation(rpc,users[0],body);
 assert.equal(s.run21Mode??'server_enforced',fast?'friendly_fast':'server_enforced');
 await negative(()=>arcadeOperation(rpc,users[2],{op:'state',game:'run21',runId:s.id}),/not_found/);
 let first:any;
 for(let round=1;round<=3;round++){
  await c.query("UPDATE private.arcade_runs SET state=jsonb_set(jsonb_set(state,'{board,startedAt}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-3000)),'{board,deadline}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint+100000)) WHERE id=$1",[s.id]);
  s=await arcadeOperation(rpc,users[0],{op:'state',game:'run21',runId:s.id});
  assert.equal(!!s.fastDeck,fast);
  const command={op:'action',game:'run21',runId:s.id,roundId:s.view.roundId,revision:fast?s.view.boards[users[0]].revision:s.revision,...(fast?{fast:true}:{}),requestId:randomUUID(),intent:{type:'collect'}};first??=command;
  s=await arcadeOperation(rpc,users[0],command);assert.equal(s.requestId,command.requestId);
  assert.equal((await arcadeOperation(rpc,users[0],command)).revision,s.revision);
  if(round<3){await c.query("UPDATE private.arcade_runs SET state=jsonb_set(state,'{presentation,endsAt}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)),due_at=floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1 WHERE id=$1",[s.id]);s=await arcadeOperation(rpc,users[0],{op:'state',game:'run21',runId:s.id});}
 }
 assert.equal(s.status,'completed');assert.equal((await arcadeOperation(rpc,users[0],first)).status,'completed');
 assert.equal(await scalar('SELECT count(*)::int v FROM private.arcade_results WHERE run_id=$1',[s.id]),1);
 pass('Arcade '+(fast?'Fast':'enforced')+': three production rounds, lost-response retry, immutable result, ownership and terminal replay');
}
async function suite(fast=false){
 await seed();await arcade(fast);for(const real of [false,true]){await live(real,false,fast);await live(real,true,fast);}
 if(fast)await live(true,false,true,false,true);
}
const migration=readFileSync('supabase/migrations/20261209230000_run21_admin_fast_default.sql','utf8').replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');
if(import.meta.main)try{
 await c.query('BEGIN');
 // Reconstruct the captured preimage inside this disposable rollback transaction.
 await c.query('DROP TRIGGER run21_dealer_play_mode ON public.dealer_games;DROP FUNCTION private.run21_dealer_play_mode();DROP FUNCTION private.run21_snapshot_play_mode() CASCADE;DROP FUNCTION public.run21_play_default(text,bigint);DROP TABLE private.run21_play_default;ALTER TABLE private.arcade_runs DROP COLUMN run21_mode;ALTER TABLE private.run21_matches DROP COLUMN run21_mode;ALTER TABLE private.delayed_children DROP COLUMN run21_mode;');
 await c.query(JSON.parse(readFileSync('dev/run21/async-commit.preimage.json','utf8')).definition);
 await suite();pass('Pre-migration production authority proof');
 // The seed is already present in this transaction; undo it before replaying.
 await c.query('ROLLBACK');await c.query('BEGIN');
 await c.query('DROP TRIGGER run21_dealer_play_mode ON public.dealer_games;DROP FUNCTION private.run21_dealer_play_mode();DROP FUNCTION private.run21_snapshot_play_mode() CASCADE;DROP FUNCTION public.run21_play_default(text,bigint);DROP TABLE private.run21_play_default;ALTER TABLE private.arcade_runs DROP COLUMN run21_mode;ALTER TABLE private.run21_matches DROP COLUMN run21_mode;ALTER TABLE private.delayed_children DROP COLUMN run21_mode;');
 await c.query(JSON.parse(readFileSync('dev/run21/async-commit.preimage.json','utf8')).definition);
 await c.query(migration);await suite(true);await c.query('ROLLBACK');pass('Full candidate migration and fixtures rolled back');
 await c.query('BEGIN');await suite(true);await c.query('ROLLBACK');
 writeFileSync('qualification.local/run21-fast/sql.json',JSON.stringify({database,checks},null,2));
}finally{await c.query('ROLLBACK');await c.end();}
export {c,rpc,scalar,users,actor,negative,seed,live,arcade,suite,database};
