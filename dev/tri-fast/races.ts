import {connect} from '../async-words/local.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const template=JSON.parse(readFileSync('qualification.local/tri-fast/context.json','utf8')).database;
if(!/^tri_fast_\d+$/.test(template))throw Error('Local fixture only');
const database='tri_fast_'+Date.now(),root=await connect('postgres');
await root.query('CREATE DATABASE '+database+' TEMPLATE '+template);
process.env.TRI_FAST_DATABASE=database;
const {c,rpc,rpcFor,a,b,fixture,playing,val}=await import('./proof');
const peer=await connect(database),other=rpcFor(peer),checks:string[]=[];
const pass=(s:string)=>{checks.push(s);console.log('PASS',s);};
try{
 assert.notEqual((await c.query('SELECT pg_backend_pid() pid')).rows[0].pid,(await peer.query('SELECT pg_backend_pid() pid')).rows[0].pid);
 await c.query('BEGIN');
 for(const who of [a,b]){
  await c.query('INSERT INTO auth.users(id) VALUES($1)',[who]);
  await c.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[who]);
  await c.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Race fixture',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[who]);
 }
 await c.query("UPDATE private.delayed_sealed_release SET enabled=true;UPDATE private.delayed_release SET admission_enabled=true,real_qualified=true;UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp()");
 const f=await fixture('friendly_fast',true);await c.query('COMMIT');
 let old:any;
 for(let round=1;round<=2;round++){
  const av:any=await playing(f.child,a,true),bv:any=await playing(f.child,b,true);
  const ac={p_child:f.child,p_actor:a,p_round:av.fast.roundId,p_actions:[{type:'remove',index:18}]};
  const bc={p_child:f.child,p_actor:b,p_round:bv.fast.roundId,p_actions:[{type:'draw'}]};
  await Promise.all([rpc('delayed_tri_fast_checkpoint',ac),other('delayed_tri_fast_checkpoint',bc)]);
  pass('round '+round+' simultaneous independent boards accept peer revision changes');
  const rev=await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]);
  await Promise.all([rpc('delayed_tri_fast_checkpoint',ac),other('delayed_tri_fast_checkpoint',ac)]);
  assert.equal(await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]),rev);
  pass('round '+round+' concurrent duplicates have no second mutation');
  const rejected=await Promise.allSettled([
   rpc('delayed_tri_fast_checkpoint',{...ac,p_actions:[...ac.p_actions,{type:'remove',index:19}]}),
   other('delayed_tri_fast_checkpoint',{...ac,p_actions:[...ac.p_actions,{type:'draw'}]})
  ]);
  assert.equal(rejected.filter(r=>r.status==='fulfilled').length,1);
  pass('round '+round+' divergent same-player journals serialize and reject the fork');
  const accepted=await val('SELECT actions v FROM private.tri_fast_rounds WHERE id=$1',[av.fast.roundId]);
  const finalA={...ac,p_actions:[...accepted,{type:'take_score'}]},finalB={...bc,p_actions:[...bc.p_actions,{type:'take_score'}]};
  await Promise.all([rpc('delayed_tri_fast_checkpoint',finalA),other('delayed_tri_fast_checkpoint',finalB)]);
  old=finalA;
 }
 assert.equal(await val('SELECT count(*)::int v FROM private.delayed_settlements WHERE match_id=$1',[f.match]),1);
 const before=await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]);
 await Promise.all([rpc('delayed_tri_fast_checkpoint',old),other('delayed_tri_fast_checkpoint',old)]);
 assert.equal(await val('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]),before);
 assert.equal(Number(await val('SELECT sum(chips) v FROM public.players WHERE game_id=$1',[f.match])),0);
 pass('concurrent final submissions settle once, balance canonical chips and permit immutable terminal replay');
 writeFileSync('qualification.local/tri-fast/race-evidence.json',JSON.stringify({checks},null,2));
}finally{await c.end();await peer.end();await root.query('DROP DATABASE '+database);await root.end();}
