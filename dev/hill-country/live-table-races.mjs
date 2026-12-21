// Disposable loopback clone only. No connection strings or hosted writes.
import {randomUUID as id} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {hillMatch} from '../../server/hillCountry/matches.mjs'
import {opening} from './opening.mjs'
import {dist,rest} from '../../src/lib/hillCountry/rules.mjs'
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const database=process.env.LINKS_TEST_DB
assert.match(database,/^links_table_20261221_[0-9]+$/)
const clients=Array.from({length:3},()=>new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database}))
const [db,left,right]=clients
const [a,b]=[id(),id()]
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const sql=async(q,p)=>(await db.query(q,p)).rows
const one=async(q,p)=>(await sql(q,p))[0]
const play=(client,user,cmd)=>hillMatch(async(name,args)=>{
 assert.equal(name,'hill_country_match')
 const params=['p_actor','p_action','p_id','p_peer','p_revision','p_state','p_plan','p_previous']
  .map(k=>k==='p_plan'?JSON.stringify(args[k]):args[k]??null)
 return (await client.query('select public.hill_country_match($1,$2,$3,$4,$5,$6,$7,$8) v',params)).rows[0].v
},user,{game:'hill-country',multiplayer:true,...cmd})
async function setup(){
 const [g,x,y]=[id(),id(),id()]
 await sql("insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end) values($1,'game_selection',false,4,clock_timestamp()+interval '10 minutes',0,false,false)",[g])
 await sql('insert into public.players(id,game_id,user_id,position,chips,is_bot) values($1,$3,$4,4,0,false),($2,$3,$5,2,0,false)',[x,y,g,a,b])
 await sql("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[a])
 const {d}=await one(`select public.links_configure(id,$2,4,'hill-country','{"ante_amount":13}',config_deadline)#>>'{dealer_game,id}' d from public.games where id=$1`,[g,x])
 await sql("select set_config('request.jwt.claim.sub',$1,false)",[b])
 await sql("select public.submit_ante_decision($1,$2,$3,'ante_up')",[g,d,y])
 const va=await play(left,a,{id:d,op:'read'}),vb=await play(right,b,{id:d,op:'read'})
 assert.deepEqual(va.h,opening().hole)
 assert.deepEqual(va.h,vb.h)
 assert.equal(va.table.stake,13)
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
 for(const user of [a,b]){
  await sql("insert into auth.users(id) values($1)",[user])
  await sql("insert into public.account_access(user_id,enabled,ever_enabled) values($1,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true",[user])
  await sql("insert into public.profiles(id,username,is_active) values($1::uuid,'Links '||$1::uuid::text,true) on conflict(id) do update set is_active=true",[user])
 }
 const d=await setup()
 const {state}=await one("select state from private.hill_matches where id=$1",[d])
 const [first,last]=state.cards
 first.score=1;first.done=true;first.shots=[{seq:1,score:1,holed:true,penalty:0,ms:1}]
 last.score=7;last.shots=Array.from({length:7},(_,i)=>({seq:i+1,score:i+1,penalty:0,ms:1}))
 last.ball=rest(state.h,[state.h.pin[0],state.h.pin[1]-1],()=>0)
 state.turn=1
 await sql("update private.hill_matches set state=$2 where id=$1",[d,state])
 const begin={op:'begin',id:d,key:id(),club:5,aim:0,seq:7}
 await play(left,b,begin)
 const finish={id:d,key:id(),op:'finish',attempt:begin.key,powerTap:155}
 const copies=await Promise.all([left,right].map(c=>play(c,b,finish)))
 assert(copies.every(v=>v.phase==='complete'&&v.me.shots.length===8&&v.table.financial.batch))
 await verify(d,false)
 const zero=await setup()
 await sql(`update private.hill_matches set due_ms=due_ms-200000,state=private.links_shift(state,-200000,0),
 recovery=(select jsonb_agg(jsonb_build_object('at',(p->>'at')::bigint-200000,'state',private.links_shift(p->'state',-200000,0)) order by i)
 from jsonb_array_elements(recovery) with ordinality t(p,i)) where id=$1`,[zero])
 await Promise.all([left,right].map(c=>c.query('select private.hill_recover($1)',[zero])))
 await verify(zero,true)
 console.log('PASS two concurrent finishes and two concurrent recovery calls')
 if(process.env.HILL_PHONE==='1'){
  const {livePhone}=await import('./live-table-browser.mjs')
  await livePhone({action:play,c1:left,c2:right,a,b,d:await setup()})
 }
 const hole=await setup()
 for(let n=0;n<6;n++){
  let v=await play(left,a,{op:'read',id:hole})
  const [client,user]=v.mine?[left,a]:[right,b]
  if(!v.mine)v=await play(client,user,{op:'read',id:hole})
  const seq=v.me.shots.length,short=dist(v.me.ball.p,v.h.pin)<2
  const cmd={op:'begin',key:id(),id:hole,seq,club:[0,3,5][seq],aim:[-1.2,-1.5,short?-21.5:-4][seq]}
  await play(client,user,cmd)
  const powerTap=[1190,860,short?260:615][seq]
  await sleep(seq===2?powerTap:1900)
  const result=await play(client,user,{op:'finish',key:id(),id:hole,attempt:cmd.key,powerTap,...(seq===2?{}:{accuracyTap:2256})})
  const restored=await play(client,user,{op:'read',id:hole})
  assert.deepEqual(result.me,restored.me)
  if(n<5)await sleep(Math.max(0,result.notBefore-result.now+15))
  else assert.equal(result.me.score,3)
 }
 await verify(hole,true)
 await sleep(6500)
 await sql('select private.hill_recover($1)',[hole])
 assert.equal((await play(left,a,{op:'read',id:hole})).table.finished,true)
 console.log('PASS two complete dealer cards, equal weather, restored lies, 3–3 and continuation')
}finally{await Promise.all(clients.map(c=>c.end()))}
