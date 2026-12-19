// Run only in a disposable clone of the canonical qualification database, never against hosted data.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {randomUUID as uuid} from 'node:crypto'
import assert from 'node:assert/strict'
import {create,apply} from '../../server/hillCountry/game.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const db=new pg.Client({user:'tri_test',host:'127.0.0.1',port:15439,database:'hill_country_20261219'})
await db.connect()
const sql=(s,...values)=>db.query(s,values)
const one=async(s,...v)=>(await sql(s,...v)).rows[0]
const before=await one('select count(*) n from public.game_results')
try {
  await sql('BEGIN')
  await sql(readFileSync('dev/hill-country/local.sql','utf8'))
  await sql(readFileSync('supabase/hill-country/settlement.sql','utf8'))
  // Extend only the fixture's type allowlist within this rollback. Keep all money triggers active.
  const {def}=await one("select pg_get_constraintdef(oid) def from pg_constraint where conrelid='private.delayed_children'::regclass and conname='delayed_children_game_type_check'")
  await sql("alter table private.delayed_children drop constraint delayed_children_game_type_check, add constraint delayed_children_game_type_check check (game_type='hill-country' OR "+def.slice(6)+")")
  const users=[uuid(),uuid()]
  for(const u of users){
    await sql('insert into auth.users(id) values($1)',u)
    await sql('update public.account_access set enabled=true,ever_enabled=true where user_id=$1',u)
    await sql('insert into public.profiles(id,username,is_active) values($1,$2,true) on conflict(id) do update set is_active=true',u,'Golf proof '+u)
  }
  await sql("select set_config('request.jwt.claim.role','service_role',true)")
  await sql(`create function pg_temp.injection() returns trigger language plpgsql as $$
    begin
    if current_setting('hill.inject',true)='yes' AND exists(select from public.players where game_id=new.game_id and chips not in(100,0)) then
      raise exception 'after_transfer';
    end if;
    return new;end $$;
    create trigger proof_inject before insert on public.session_player_snapshots for each row execute function pg_temp.injection()`)
  for(const mode of ['live','async'])for(const money of [false,true])for(const scenario of [0,1,null,...(mode==='async'?['expired','neither']:[])]){
    const [a,b]=users,g=uuid(),d=uuid(),round=uuid(),id=uuid()
    const s=create(id,a,mode,hill,0,0,Date.now()-180000000)
    apply(s,b,{id,op:'accept',join:s.invite,key:uuid()},s.created+1)
    const config={course:s.h.hash,ante_amount:5}
    if(mode==='live'){
      await sql("insert into public.games(id,status,real_money,game_type,ante_amount,dealer_position,pot,is_paused,pending_session_end) values($1,'in_progress',$2,'hill-country',5,1,0,false,$3)",g,money,scenario===1)
      await sql("insert into public.dealer_games(id,session_id,dealer_user_id,game_type,config) values($1,$2,$3,'hill-country',$4)",d,g,a,config)
      await sql("update public.games set current_game_uuid=$1 where id=$2",d,g)
      for(const [i,u] of users.entries())await sql("insert into public.players(id,user_id,game_id,position,chips,is_bot,status) values($1,$2,$3,$4,100,false,'active')",uuid(),u,g,i+1)
      await sql("insert into public.rounds(id,game_id,dealer_game_id,round_number,cards_dealt,status) values($1,$2,$3,1,0,'betting')",round,g,d)
    }else{
      await sql("insert into private.delayed_matches(id,organizer,opponent,status,real_money,offer,offer_hash,accepted_at) values($1,$2,$3,'active',$4,$5,$6,now())",g,a,b,money,JSON.stringify([config]),uuid())
      await sql("insert into private.delayed_children(id,match_id,ordinal,game_type,stake,config) values($1,$2,1,'hill-country',5,$3)",d,g,config)
    }
    await sql('insert into hill.matches(id,state) values($1,$2)',id,s)
    await sql('insert into hill.binding values($1,$2,$3,$4,$5,5,$6,$7,$8)',id,g,mode==='live'?d:null,mode==='live'?round:null,mode==='async'?d:null,a,b,money)
    const expired=typeof scenario==='string'
    const winner=expired?scenario==='expired'?0:null:scenario
    s.phase='complete'
    s.cards.forEach((c,i)=>{c.done=!expired||winner===i;c.score=c.done?(winner===null||winner===i?4:5):2})
    s.result={reason:winner===null?'draw':expired?'timeout_forfeit':'normal',winner}
    const write=()=>sql('update hill.matches set state=$1,revision=revision+1 where id=$2 and revision=0',s,id)
    if(scenario===0){
      await sql('SAVEPOINT bad_stake')
      await sql('update hill.binding set stake=6 where match_id=$1',id)
      await assert.rejects(write,/golf:(live|child)/)
      await sql('rollback to bad_stake')
      await sql("savepoint fault;set local hill.inject='yes'")
      await assert.rejects(write,/after_transfer/)
      await sql('rollback to fault')
      assert.equal((await one('select count(*) n from public.game_results where game_id=$1',g)).n,'0')
      assert.equal((await one('select count(*) n from hill.results where id=$1',id)).n,'0')
      assert.equal((await one('select count(*) n from public.players where game_id=$1 and chips<>100',g)).n,'0')
    }
    assert.equal((await write()).rowCount,1)
    await sql('set constraints all immediate; set constraints all deferred')
    assert.equal((await write()).rowCount,0)
    const changes=winner===null?[0,0]:winner===0?[5,-5]:[-5,5]
    const base=mode==='live'?100:0
    for(const [i,user] of users.entries()){
      assert.equal((await one('select chips from public.players where game_id=$1 and user_id=$2',g,user)).chips,base+changes[i])
      assert.equal((await one('select chips from public.session_player_snapshots where game_id=$1 and user_id=$2',g,user)).chips,base+changes[i])
    }
    const ledger=await one("select count(*) n,bool_and(unmatched_deltas='{}') balanced from public.gameplay_transfer_batches where game_id=$1",g)
    assert.equal(Number(ledger.n),winner===null?0:1)
    if(winner!==null)assert.equal(ledger.balanced,true)
    assert.equal((await one('select count(*) n from public.game_results where game_id=$1',g)).n,'1')
    assert.equal((await one('select status from public.games where id=$1',g)).status,mode==='async'||scenario===1?'session_ended':'game_over')
    if(mode==='async')assert.equal((await one('select status from private.delayed_matches where id=$1',g)).status,'settled')
    console.log(mode,money?'real fixture':'fake fixture',scenario,'passed')
  }
}finally{
  await sql('ROLLBACK')
  assert.deepEqual(await one('select count(*) n from public.game_results'),before)
  assert.equal((await one("select to_regclass('hill.results') t")).t,null)
  await db.end()
  console.log('Rolled back')
}
