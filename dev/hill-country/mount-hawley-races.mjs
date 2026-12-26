// Disposable loopback clone only. No connection strings or hosted writes.
import {randomUUID as id} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {hillMatch} from '../../server/hillCountry/matches.mjs'
import {freeze,mount} from '../../server/hillCountry/import.mjs'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {rest} from '../../src/lib/hillCountry/rules.mjs'
import {compactBoard} from '../../server/hillCountry/async.mjs'
import {asyncHole} from './mount-hawley/strokes.mjs'
import {bradley,discField} from '../../server/frolf/competition.mjs'
import {aimPower} from '../../src/lib/frolf/flight.mjs'
const disc=process.env.LINKS_DISC==='1',course=disc?bradley:mount
const real=process.env.LINKS_MONEY==='real'
assert(!(real&&disc))
const config={tee:disc?0:3,pin:0,rounds:3,side:'back',course:course.hash}
const club={disc:'putter',style:'backhand',angle:0}
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const database=process.env.LINKS_TEST_DB
assert.match(database,/^links_table_20261221_[0-9]+$/)
const clients=Array.from({length:3},()=>new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database}))
const [db,left,right]=clients
const [a,b]=[id(),id()]

const sql=async(q,p)=>(await db.query(q,p)).rows
const one=async(q,p)=>(await sql(q,p))[0]
const play=(client,user,cmd)=>hillMatch(async(name,args)=>{
 assert.equal(name,'hill_country_match')
 const params=['p_actor','p_action','p_id','p_peer','p_revision','p_state','p_plan','p_previous']
  .map(k=>k==='p_plan'?JSON.stringify(args[k]):args[k]??null)
 return (await client.query('select public.hill_country_match($1,$2,$3,$4,$5,$6,$7,$8) v',params)).rows[0].v
},user,{game:'hill-country',multiplayer:true,...cmd})
async function setup(){
 if(real)await sql("update private.game_recovery_dispatch_state set last_completed_at=clock_timestamp(),last_outcome='completed' where singleton")
 const [g,x,y]=[id(),id(),id()]
 await sql("insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end) values($1,'game_selection',$2,4,clock_timestamp()+interval '10 minutes',0,false,false)",[g,real])
 await sql('insert into public.players(id,game_id,user_id,position,chips,is_bot) values($1,$3,$4,4,0,false),($2,$3,$5,2,0,false)',[x,y,g,a,b])
 await sql("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[a])
 const {d}=await one(`select public.links_configure(id,$2,4,'hill-country',$3,config_deadline)#>>'{dealer_game,id}' d from public.games where id=$1`,[g,x,{...config,ante_amount:13}])
 await sql("select set_config('request.jwt.claim.sub',$1,false)",[b])
 await sql("select public.submit_ante_decision($1,$2,$3,'ante_up')",[g,d,y])
 const va=await play(left,a,{id:d,op:'read'}),vb=await play(right,b,{id:d,op:'read'})
 assert.deepEqual(va.h,freeze(course,config.tee,0,9,config))
 assert.deepEqual(va.h,vb.h)
 assert.equal(va.table.stake,13)
 if(real)assert.equal(va.table.realMoney,true)
 assert.deepEqual(va.table.players.map(p=>p.chips),[0,0])
 return d
}
async function verify(d,tie){
 const {results,batches,snaps,spread}=await one(`select
 (select count(*)::int from public.game_results where dealer_game_id=$1) results,
 (select count(*)::int from public.gameplay_transfer_batches where dealer_game_id=$1 and unmatched_deltas='{}') batches,
 count(*)::int snaps,max(chips)-min(chips) spread from public.session_player_snapshots where dealer_game_id=$1`,[d])
 assert.deepEqual([results,batches,snaps,Number(spread)],[1,tie?0:1,2,tie?0:26])
}
try{
 await Promise.all(clients.map(c=>c.connect()))
 await sql("update private.links_admission set enabled=true")
 if(real)await sql("update private.links_admission set links_real=true")
 for(const user of [a,b]){
  await sql("insert into auth.users(id) values($1)",[user])
  await sql("insert into public.account_access(user_id,enabled,ever_enabled) values($1,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true",[user])
  await sql("insert into public.profiles(id,username,is_active) values($1::uuid,'Links '||$1::uuid::text,true) on conflict(id) do update set is_active=true",[user])
 }
 const d=await setup()
 for(const hole of [10,11,12]){
  const {state}=await one("select state from private.hill_matches where id=$1",[d])
  assert.equal(state.h.number,hole)
  const [first,last]=state.cards
  first.score=1;first.done=true;first.shots=[{seq:1,score:1,holed:true,penalty:0,ms:1}]
  first.ready=Date.now()-100
  last.score=7;last.shots=Array.from({length:7},(_,i)=>({seq:i+1,score:i+1,penalty:0,ms:1}))
  const h=freeze(course,config.tee,0,hole-1,config)
  last.ball=disc?{p:[h.pin[0],h.pin[1]-1]}:rest(h,[h.pin[0],h.pin[1]-1],()=>0)
  state.turn=1;state.notBefore=Date.now()-100
  await sql("update private.hill_matches set state=$2 where id=$1",[d,state])
  const begin={op:'begin',id:d,hole,key:id(),club:disc?club:5,aim:0,seq:7}
  await play(left,b,begin)
  const finish={id:d,hole,key:id(),op:'finish',attempt:begin.key,powerTap:disc?aimPower(last.ball.p,discField(h))*1200:155}
  const copies=await Promise.all([left,right].map(c=>play(c,b,finish)))
  if(hole===12){
   assert(copies.every(v=>v.phase==='complete'&&v.me.shots.length===8&&v.table.financial.batch))
   await verify(d,false)
  }else assert.equal((await one('select count(*)::int n from public.game_results where dealer_game_id=$1',[d])).n,0)
 }
 const zero=await setup()
 await sql(`update private.hill_matches set due_ms=due_ms-1800000,state=private.links_shift(state,-1800000,0),
 recovery=(select jsonb_agg(jsonb_build_object('at',(p->>'at')::bigint-1800000,'state',private.links_shift(p->'state',-1800000,0)) order by i)
 from jsonb_array_elements(recovery) with ordinality t(p,i)) where id=$1`,[zero])
 await Promise.all([left,right].map(c=>c.query('select private.hill_recover($1)',[zero])))
 await verify(zero,true)
 console.log('PASS racing finishes on 10, 11 and 12, two concurrent recovery calls')
 const run=id()
 const arcade=(c,cmd)=>hillArcade(async(name,args)=>
   (await c.query("select public.arcade_hill_country($1,$2,$3,$4,$5,$6,$7) v",
    ['p_actor','p_action','p_run','p_version','p_revision','p_state','p_expiry'].map(k=>args[k]))).rows[0].v,
    a,{id:run,...disc?{frolf:true}:{},...cmd})
 const opened=await Promise.all([left,right].map(c=>arcade(c,{op:'create',mode:'arcade',key:id(),...config})))
 assert(opened.every(o=>o.id===run&&o.h.number===10))
 const start={op:'begin',hole:10,seq:0,club:disc?club:0,key:id(),aim:0}
 const races=await Promise.allSettled([left,right].map(c=>arcade(c,start)))
 assert(races.some(r=>r.status==='fulfilled'))
 const active=await arcade(db,{op:'read'})
 assert.equal(active.me.attempt.key,start.key)
 assert.equal(Number(active.revision),Number(opened[0].revision)+1)
 console.log('PASS racing Arcade admission and shot')
 // This isolated clone has no scheduled worker. Refresh its readiness timestamp.
 await sql("update private.delayed_words_health set last_tick=clock_timestamp(),enabled=true")
 await sql("update private.delayed_release set admission_enabled=true;update private.delayed_recovery_state set enabled=true;update private.delayed_sealed_release set enabled=true")
 const claim=user=>sql("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[user])
 await claim(a)
 const cfg={...config,version:course.rules}
 const {mid}=await one("select public.delayed_create($1,$2,$4,$3) mid",[id(),b,JSON.stringify([{game:'hill-country',stake:5,config:cfg}]),real])
 await claim(b)
 await sql("select public.delayed_respond(id,$2,offer_hash,'accept') from private.delayed_matches where id=$1",[mid,id()])
 const {cid}=await one("select id cid from private.delayed_children where match_id=$1",[mid])
 for(let round=1;round<=3;round++){
  for(const user of [a,b]){
   const board=compactBoard(asyncHole(cfg,cid,user,round,user===b),cfg.tee)
   const {r}=await one('select private.delayed_sealed_record(c,$2) r from private.delayed_children c where id=$1',[cid,user])
   const {state:s,revision,segment}=r
   assert.equal(s.round,round)
   const {ms}=await one("select floor(extract(epoch from clock_timestamp())*1000)::bigint ms")
   s.attempts.push({actor:user,round,score:board.score,at:Number(ms),board})
   const args=[cid,user,revision,s,ms,id(),{segment,revision}]
   const action="select public.delayed_sealed_commit($1,$2,$3,$4,'action',$5,true,$6,$7)->>'outcome' outcome"
   const results=await Promise.all([left,right].map(c=>c.query(action,args)))
   assert.deepEqual(results.map(v=>v.rows[0].outcome).sort(),['committed','duplicate'])
   const {n}=await one("select count(*)::int n from private.delayed_settlements where match_id=$1",[mid])
   assert.equal(n,Number(round===3&&user===b))
  }
 }
 const {results,batches,snaps,spread}=await one(`select
  (select count(*)::int from public.game_results where game_id=$1) results,
  (select count(*)::int from public.gameplay_transfer_batches where game_id=$1 and unmatched_deltas='{}') batches,
  count(*)::int snaps,max(chips)-min(chips) spread from public.session_player_snapshots where game_id=$1`,[mid])
 assert.deepEqual([results,batches,snaps,Number(spread)],[1,1,2,10])
 if(real)assert.deepEqual((await sql("select amount::int delta from public.player_transactions where source_game_id=$1 and transaction_type='SessionResult' order by amount",[mid])).map(r=>r.delta),[-5,5])
 console.log('PASS six racing Async submissions and one balanced transfer')
}finally{await Promise.all(clients.map(c=>c.end()))}
