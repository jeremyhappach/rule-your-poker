// Use only with a disposable, schema-matched local template. No hosted URL support.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {randomUUID}=require('node:crypto');
const {Client}=require(process.env.PG_DRIVER||'pg');
const template=process.argv[2],port=Number(process.argv[3]);
assert(/^backgammon_[a-z0-9_]+$/.test(template)&&port>0);
const name='bg_race_'+randomUUID().replaceAll('-','');
const client=database=>new Client({host:'127.0.0.1',port,user:process.argv[4],database});
const migration=readFileSync('supabase/migrations/20261219185421_backgammon.sql','utf8');
const proof=['proof','rules','gameplay'].map(file=>readFileSync('supabase/backgammon/'+file+'.sql','utf8')).join('\n');
const row=async(c,text,args)=>(await c.query(text,args)).rows[0];
async function rollback(c,install){
  await c.query('BEGIN');
  try{
    if(install)await c.query(migration);
    await c.query(proof);
  }finally{await c.query('ROLLBACK');}
  const r=await row(c,`select to_regclass('private.backgammon_matches')::text as installed,
    count(*) filter(where game_type='backgammon') as fixtures from private.delayed_children`);
  assert.equal(r.fixtures,'0');assert.equal(!!r.installed,!install);
  console.log(install?'Pre-install':'Installed','rollback passed, no fixture children');
}
async function seed(c,real){
  const users=[randomUUID(),randomUUID()],players=[randomUUID(),randomUUID()],game=randomUUID();
  await c.query('BEGIN');
  try{
    await c.query(`UPDATE private.game_recovery_dispatch_state SET last_completed_at=clock_timestamp();
      UPDATE private.delayed_words_health SET last_tick=clock_timestamp(),enabled=true;
      UPDATE private.backgammon_release SET enabled=true,admission_enabled=true,async_enabled=true,real_qualified=true`);
    for(const [i,id] of users.entries()){
      await c.query('insert into auth.users(id) values($1)',[id]);
      await c.query('update public.account_access set enabled=true,ever_enabled=true where user_id=$1',[id]);
      await c.query('update public.profiles set is_active=true,username=$2 where id=$1',[id,'BG race '+i+' '+id]);
    }
    await c.query(`insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end,current_host)
      values($1,'game_selection',$2,2,clock_timestamp()+interval '10 minutes',0,false,false,$3)`,[game,real,users[0]]);
    for(const [i,id] of players.entries())await c.query(`insert into public.players(id,game_id,user_id,position,chips,is_bot)
      values($1,$2,$3,$4,100,false)`,[id,game,users[i],2-i]);
    await login(c,users[0]);
    const {id}=await row(c,`select public.backgammon_configure(id,$2,2,'backgammon','{"ante_amount":5}',config_deadline)#>>'{dealer_game,id}' id from public.games where id=$1`,[game,players[0]]);
    const {parent}=await row(c,`select public.delayed_create(gen_random_uuid(),$1,$2,'[{"game":"backgammon","stake":5}]') parent`,[users[1],real]);
    await c.query('RESET ROLE');
    const {offer_hash}=await row(c,'select offer_hash from private.delayed_matches where id=$1',[parent]);
    await login(c,users[1]);
    await c.query("select public.submit_ante_decision($1,$2,$3,'ante_up')",[game,id,players[1]]);
    await c.query("select public.delayed_respond($1,gen_random_uuid(),$2,'accept')",[parent,offer_hash]);
    await c.query('RESET ROLE');
    const {actor,revision}=await row(c,`update private.backgammon_matches set state=state||
       '{"turnIndex":0,"phase":"rolled","cube":4,"dice":[2,1],"board":[1,0,0,0,0,-15,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}'
       where dealer_game_id=$1 returning state#>>'{players,0,userId}' actor,revision`,[id]);
    const {child,rev}=await row(c,`update private.delayed_children set actor=$2,state=state||
       '{"turnIndex":1,"phase":"rolled","dice":[2,1],"board":[0,0,0,0,0,14,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,0,0]}'
       where match_id=$1 returning id child,revision rev`,[parent,users[1]]);
    // Like the Chess harness, only this independent disposable clone ever exposes
    // fixtures to other connections. Dropping the clone removes every test write.
    await c.query('COMMIT');
    return [{id,actor,revision,mode:'live',game,amount:60},{id:child,actor:users[1],revision:rev,mode:'async',parent,amount:5}];
  }catch(e){await c.query('ROLLBACK');throw e;}
}
async function login(c,user){
  await c.query(`select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)`,
    [user,JSON.stringify({sub:user,role:'authenticated'})]);
  await c.query('set local role authenticated');
}
async function race(admin,connections,fixture,real){
  const {mode,id,actor,revision,amount,game,parent}=fixture;
  const request=randomUUID(),[first,same,other]=connections;
  await Promise.all(connections.map(async c=>{await c.query("BEGIN;SET LOCAL statement_timeout='8s'");await login(c,actor);}));
  const play=(c,key)=>row(c,`select public.backgammon_turn($1,$2,$3,$4,'{"type":"play","steps":[[1,0,2]]}') as state`,[mode,id,revision,key]);
  const winner=await play(first,request);
  const attempt=async(c,key)=>{
    try{const result=await play(c,key);await c.query('COMMIT');return result;}
    catch(e){await c.query('ROLLBACK');throw e;}
  };
  const follow=Promise.allSettled([attempt(same,request),attempt(other,randomUUID())]);
  let waiting=0;
  for(let i=0;i<100&&waiting<2;i++){
    const r=await row(admin,`select count(*) n from unnest($1::int[]) pid where cardinality(pg_blocking_pids(pid))>0`,[[same.processID,other.processID]]);
    waiting=Number(r.n);
  }
  await first.query('COMMIT');
  const [dup,stale]=await follow;
  assert.equal(waiting,2);
  assert.equal(dup.status,'fulfilled');assert.equal(dup.value.state.replayed,true);
  assert.equal(stale.status,'rejected');assert.match(stale.reason.message,/stale_or_unauthorized/);
  const v=winner.state;
  assert.deepEqual(v.settlement,dup.value.state.settlement);
  assert.deepEqual(v.batch,dup.value.state.batch);
  assert.equal(v.settlement[v.viewerId],amount);
  if(mode==='live'){
    const b=v.batch;
    assert.equal(b.dealer_game_id,id);assert.equal(b.game_id,game);assert.equal(b.transfers.length,1);
    assert.equal(b.transfers[0].amount,60);assert.equal(b.transfers[0].to.playerId,v.viewerId);
    for(const p of v.players){
      assert.equal(b.opening_balances['player:'+p.id],100);
      assert.equal(b.closing_balances['player:'+p.id],100+v.settlement[p.id]);
      assert.equal(v.balances[p.id],100+v.settlement[p.id]);
    }
    const totals=await row(admin,`select (select count(*) from public.game_results where dealer_game_id=$1) results,
      (select count(*) from public.gameplay_transfer_batches where dealer_game_id=$1) batches,
      (select count(*) from public.session_player_snapshots where dealer_game_id=$1) snapshots`,[id]);
    assert.deepEqual(totals,{results:'1',batches:'1',snapshots:'2'});
  }else{
    assert.equal(v.reason,'single');
    const totals=await row(admin,`select (select count(*) from private.delayed_outcomes where child_id=$1) outcomes,
      (select count(*) from private.delayed_settlements where match_id=$2) settlements,
      (select coalesce(sum(abs(amount)),0)::int from public.player_transactions where source_game_id=$2 and transaction_type='SessionResult') ledger`,[id,parent]);
    assert.deepEqual(totals,{outcomes:'1',settlements:'1',ledger:real?10:0});
  }
  console.log({mode,real,waiting,amount,duplicate:dup.value.state.replayed,stale:stale.reason.message});
}
(async()=>{
 const owner=client('postgres'),admin=client(name),connections=[client(name),client(name),client(name)];
 await owner.connect();
 try{
  await owner.query('CREATE DATABASE '+name+' TEMPLATE '+template);
  try{
    await Promise.all([admin,...connections].map(c=>c.connect()));
    await rollback(admin,true);
    await admin.query('BEGIN');await admin.query(migration);await admin.query('COMMIT');
    await rollback(admin,false);
    for(const real of [false,true])for(const fixture of await seed(admin,real))await race(admin,connections,fixture,real);
  }finally{
    await Promise.allSettled([admin,...connections].map(c=>c.end()));
    await owner.query('DROP DATABASE '+name);
  }
 }finally{await owner.end();}
})().catch(e=>{console.error(e.message,e.where??'',e.detail??'');process.exitCode=1;});
