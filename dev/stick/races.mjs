// Run only in a disposable loopback clone with the candidate schema.
import assert from 'node:assert/strict'
import {randomUUID as id} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {stick} from '../../server/arcade/stick.mjs'
import {casesFor} from './proof.mjs'
import {visit} from './preview/positions.mjs'
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const database=process.env.LINKS_TEST_DB
assert.match(database,/^links_table_20261221_[0-9]+$/)
const clients=Array.from({length:3},()=>new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database}))
const [db,left,right]=clients
const sql=async(q,p)=>(await db.query(q,p)).rows[0]
const a=id(),b=id()
function play(client,actor,mode,rack,cmd){
 return stick(async (fn,p)=>{
  assert.equal(fn,'stick_step')
  const args=['p_actor','p_mode','p_id','p_op','p_revision','p_request','p_input','p_play'].map(k=>p[k]??null)
  return (await client.query('select public.stick_step($1,$2,$3,$4,$5,$6,$7,$8) v',args)).rows[0].v
 },actor,{game:'shootin-stick',stickVersion:'shootin-stick/2',mode,id:rack,...cmd})
}
async function start(mode,paid=true){
 await sql("select set_config('request.jwt.claim.sub',$1,false)",[a])
 if(mode==='live'){
  const gid=id(),x=id(),y=id()
  await sql("update private.game_recovery_dispatch_state set last_completed_at=clock_timestamp(),last_outcome='completed' where singleton")
  await sql("insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end) values($1,'game_selection',true,4,clock_timestamp()+interval '10 minutes',0,false,false)",[gid])
  await sql("insert into public.players(id,game_id,user_id,position,chips,is_bot) values($1,$3,$4,4,0,false),($2,$3,$5,2,0,false)",[x,y,gid,a,b])
  const {d}=await sql("select public.links_configure(id,$2,4,'shootin-stick',$3,config_deadline)#>>'{dealer_game,id}' d from public.games where id=$1",[gid,x,{ante_amount:9}])
  await sql("select set_config('request.jwt.claim.sub',$1,false)",[b])
  await sql("select public.submit_ante_decision($1,$2,$3,'ante_up')",[gid,d,y])
  return {gid,d,first:a}
 }
 await sql("update private.delayed_words_health set last_tick=clock_timestamp(),enabled=true")
 const {gid}=await sql("select public.delayed_create($1,$2,$3,$4) gid",[id(),b,paid,JSON.stringify([{game:'shootin-stick',stake:9}])])
 await sql("select set_config('request.jwt.claim.sub',$1,false)",[b])
 await sql("select public.delayed_respond(id,$2,offer_hash,'accept') from private.delayed_matches where id=$1",[gid,id()])
 return {gid,...await sql('select id d,actor first from private.delayed_children where match_id=$1',[gid])}
}
async function fixture(mode,d,board){
 const table=mode==='live'?'private.hill_matches':'private.delayed_children'
 await sql("update "+table+" set state=state||jsonb_build_object('board',$1::jsonb) where id=$2",[board,d])
}
async function handoff(){
 const {first,d,gid}=await start('async'),second=first===a?b:a
 const balls=Array(16).fill(null)
 balls[0]=[500,500];balls[3]=[250,250];balls[4]=[644.90766,144.90766];balls[8]=[670,1100];balls[1]=[250,1400]
 await fixture('async',d,{balls,breaking:false,hand:null,groups:null})
 const see=who=>play(left,who,'async',d,{op:'state'})
 let v=await see(first)
 for(const [ball,pocket] of [[3,0],[4,1],[1,4]]){
  const [x,y]=v.board.balls[0]
  const angle=ball===1?0:Math.atan2(v.board.balls[ball][1]-y,v.board.balls[ball][0]-x)
  const input={action:'shot',power:.19,spin:[0,0],angle,call:{ball,pocket,route:[ball]}}
  const cmd={op:'play',input,seq:v.seq,requestId:id()}
  const pair=await Promise.all([left,right].map(c=>play(c,first,'async',d,cmd)))
  assert.deepEqual(pair[0].board,pair[1].board)
  v=await see(first)
  assert.equal(v.submit,ball===1,JSON.stringify(pair[0].delivery))
  assert.equal(v.turn,0)
  assert.equal(v.board.groups[0],'SOLIDS')
  const hidden=await see(second)
  assert.equal(hidden.waiting,true);assert.equal(hidden.replay.length,0)
  assert.equal(hidden.shots,0);assert.equal(hidden.board.groups,null)
  await assert.rejects(play(left,first,'async',d,{...cmd,input:{...input,power:.28}}),/conflict/)
  await assert.rejects(play(left,first,'async',d,{...cmd,requestId:id()}),/stale/)
 }
 const submit={op:'submit',seq:v.seq,requestId:id()}
 await Promise.all([left,right].map(c=>play(c,first,'async',d,submit)))
 const review=await see(second)
 assert.equal(review.replay.length,3);assert.equal(review.waiting,false);assert.equal(review.visit,2)
 assert.deepEqual(review.replay.map(x=>x.input.call.ball),[3,4,1])
 assert.equal((await sql('select segment::int from private.delayed_children where id=$1',[d])).segment,2)
 assert.equal((await sql('select count(*) from public.game_results where game_id=$1',[gid])).count,'0')
 return {d,gid,first,second,review,see}
}
async function reviewVisit(kind){
 const {gid,d,first}=await start('async',false),second=first===a?b:a
 const seq=visit(kind)
 await fixture('async',d,seq[0].before)
 const read=actor=>play(right,actor,'async',d,{op:'state'})
 let v=await read(first)
 for(const shot of seq){
  assert.deepEqual(v.board,shot.before)
  v=await play(left,first,'async',d,{op:'play',input:shot.input,seq:v.seq,requestId:id()})
  assert.deepEqual(v.board,shot.board)
  assert.equal((await read(second)).replay.length,0)
 }
 assert.equal(v.submit,true)
 await play(left,first,'async',d,{op:'submit',seq:v.seq,requestId:id()})
 const review=await read(second)
 assert.equal(review.replay.length,seq.length)
 for(const [index,shot] of seq.entries()){
  const saved=review.replay[index]
  for(const key of ['before','board','input','label','events','won'])assert.deepEqual(saved[key],shot[key])
  const ack={op:'watch',seq:review.seq,requestId:id(),input:{watched:index+1}}
  await Promise.all([left,right].map(client=>play(client,second,'async',d,ack)))
  assert.equal((await read(second)).watched,index+1)
 }
 const ended=kind!=='run'
 assert.equal(review.result,!ended?null:kind==='win'?'Opponent won':'You won')
 const counts=await sql('select (select count(*)::int from public.game_results where game_id=$1) results,(select count(*)::int from public.gameplay_transfer_batches where game_id=$1) batches',[gid])
 assert.deepEqual(counts,{results:Number(ended),batches:Number(ended)})
 if(ended){
  await sql("select set_config('request.jwt.claim.sub',$1,false)",[second])
  const {card}=await sql("select public.delayed_home($1)#>'{lineup,0}' card",[gid])
  assert.equal(card.revision,review.seq)
  assert.equal(card.viewed,false)
  for(let i=0;i<2;i++)await sql('select public.delayed_review_ack($1)',[card.reviewId])
  const {seen}=await sql("select public.delayed_home($1)#>'{lineup,0,viewed}' seen",[gid])
  assert.equal(seen,true)
 }
 console.log('PASS persisted review',kind,seq.length,'shots, duplicate watch and result safety')
}
try{
 await Promise.all(clients.map(c=>c.connect()))
 await sql('update private.links_admission set stick_enabled=true')
 for(const uid of [a,b]){
  await sql('insert into auth.users(id) values($1)',[uid])
  await sql('update public.account_access set enabled=true,ever_enabled=true where user_id=$1',[uid])
  await sql("update public.profiles set is_active=true,username='Stick race '||id where id=$1",[uid])
 }
 await Promise.all(clients.map((c,i)=>c.query("select set_config('request.jwt.claim.role',$1,false)",[i?'service_role':'authenticated'])))
 if(process.argv.includes('--browser'))await (await import('./browser.mjs')).check({left,right,a,b,play,handoff,start,fixture})
 else{
  const {d,second,review,see}=await handoff()
  for(const watched of [1,2,3]){
   await play(right,second,'async',d,{op:'watch',seq:review.seq,requestId:id(),input:{watched}})
   assert.equal((await see(second)).watched,watched)
  }
  console.log('PASS three shots, one handoff, private saves and persistent review cursor')
  for(const kind of ['run','win','scratch','wrong'])await reviewVisit(kind)
  for(const [mode,paid] of [['live',true],['async',true],['async',false]])for(const expiry of [false,true]){
   const {gid,d,first}=await start(mode,paid)
   if(expiry){
    await sql(mode==='live'?'update private.hill_matches set due_ms=0 where id=$1':"update private.delayed_children set available_at=now()-interval '73 hours' where id=$1",[d])
    await Promise.all([left,right].map(c=>c.query('select private.hill_recover($1)',[d])))
   }else{
    const {before,cmds}=casesFor(mode)[0]
    await fixture(mode,d,before)
    let v=await play(left,first,mode,d,{op:'state'})
    for(const cmd of cmds){
     const request={requestId:id(),seq:v.seq,op:cmd.submit?'submit':'play',input:cmd.input}
     const pair=await Promise.all([left,right].map(c=>play(c,first,mode,d,request)))
     v=pair[0];assert.equal(v.seq,pair[1].seq)
     if(cmd.submit){
      assert.equal(v.seq,request.seq+2)
      assert.equal(v.finalShot.seq,request.seq)
      const restored=await play(right,first,mode,d,{op:'state'})
      assert.deepEqual(restored.finalShot,v.finalShot)
      assert.deepEqual(restored.replay,[])
      const other=await play(right,first===a?b:a,mode,d,{op:'state'})
      assert.equal(other.finalShot,undefined)
      assert.deepEqual(other.replay,[v.finalShot])
      const duplicate=await play(right,first,mode,d,request)
      assert.equal(duplicate.seq,v.seq)
      assert.equal(duplicate.result,v.result)
     }
    }
    assert.equal(v.result,'You won')
   }
   const counts=await sql('select (select array_agg(chips order by chips) from public.players where game_id=$1) balances,(select count(*)::int from public.game_results where game_id=$1) results,(select count(*)::int from public.gameplay_transfer_batches where game_id=$1) batches,(select array_agg(chips order by chips) from public.session_player_snapshots where game_id=$1) snapshots,(select array_agg(amount order by amount) from public.player_transactions where source_game_id=$1) accounts',[gid])
   assert.deepEqual(counts,{balances:[-9,9],results:1,batches:1,snapshots:[-9,9],accounts:mode==='async'&&paid?[-9,9]:null})
   console.log('PASS',mode,paid?'real':'fake',expiry?'expiry':'finish',counts)
  }
 }
}finally{await Promise.all(clients.map(c=>c.end()))}
