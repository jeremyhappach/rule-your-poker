import {connect} from '../async-words/local.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const template=JSON.parse(readFileSync('qualification.local/tri-fast/context.json','utf8')).database;
if(!/^tri_fast_\d+$/.test(template))throw Error('Local fixture only');
const database='tri_fast_'+Date.now(),root=await connect('postgres');
await root.query('CREATE DATABASE '+database+' TEMPLATE '+template);process.env.TRI_FAST_DATABASE=database;
const {c,rpc,rpcFor,a,b,val}=await import('./proof');
const {arcade,arcadeReady,live,liveReady}=await import('./admin-proof');
const peer=await connect(database),other=rpcFor(peer),checks:string[]=[];
try{
 await c.query('BEGIN');
 for(const who of [a,b]){
  await c.query('INSERT INTO auth.users(id) VALUES($1)',[who]);
  await c.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[who]);
  await c.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Race fixture',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[who]);
 }
 for(const kind of ['arcade','live'] as const){
  if(kind==='live')await c.query('BEGIN');
  let id:string,who=a;
  if(kind==='arcade'){id=await arcade('friendly_fast');await arcadeReady(id,true);}
  else{const f=await live('friendly_fast');id=f.dealer;who=(await liveReady(id,true)).who;}
  const open=await rpc('tri_local_open',{p_kind:kind,p_session:id,p_actor:who});await c.query('COMMIT');
  const args={p_kind:kind,p_session:id,p_actor:who,p_round:open.id,p_actions:[{type:'draw'}]};
  await Promise.all([rpc('tri_local_checkpoint',args),other('tri_local_checkpoint',args)]);
  assert.equal((await val('SELECT actions v FROM private.tri_local_rounds WHERE id=$1',[open.id])).length,1);
  const outcomes=await Promise.allSettled([
   rpc('tri_local_checkpoint',{...args,p_actions:[...args.p_actions,{type:'draw'}]}),
   other('tri_local_checkpoint',{...args,p_actions:[...args.p_actions,{type:'take_score'}]})
  ]);
  assert.equal(outcomes.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await val('SELECT actions v FROM private.tri_local_rounds WHERE id=$1',[open.id])).length,2);
  checks.push(kind+': independent connections serialize duplicates and reject divergent action journals');
 }
 writeFileSync('qualification.local/tri-fast/all-race-evidence.json',JSON.stringify({checks},null,2));console.log(checks);
}finally{await c.end();await peer.end();await root.query('DROP DATABASE '+database);await root.end();}
