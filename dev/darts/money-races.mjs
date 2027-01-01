// Independent connections to a disposable loopback clone. Never use hosted data.
import {randomUUID as id} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {dartsMatch} from '../../server/arcade/dartsMatch.mjs'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {throwsFor} from './money-proof.mjs'
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const database=process.env.LINKS_TEST_DB
assert.match(database,/^links_table_20261221_[0-9]+$/)
const clients=Array.from({length:3},()=>new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database}))
const [db,left,right]=clients
const sql=async(q,p)=>(await db.query(q,p)).rows[0]
const a=id(),b=id()
const timed=process.argv.includes('--meters')
function play(c,actor,mode,d,cmd){
 if(mode==='arcade'){
  return arcadeThrows(async(name,p)=>{
   assert.equal(name,'arcade_throw_step')
   const params=['p_actor','p_game','p_op','p_run','p_request','p_revision','p_input','p_state'].map(k=>p[k]??null)
   return (await c.query('select public.arcade_throw_step($1,$2,$3,$4,$5,$6,$7,$8) v',params)).rows[0].v
  },actor,{game:'darts',controls:timed?3:2,id:d,...cmd})
 }
 return dartsMatch(async(name,p)=>{
  assert.equal(name,'darts_step')
  const params=['p_actor','p_mode','p_id','p_op','p_revision','p_request','p_input','p_play'].map(k=>p[k]??null)
  return (await c.query('select public.darts_step($1,$2,$3,$4,$5,$6,$7,$8) v',params)).rows[0].v
 },actor,{game:'darts',mode,controls:timed?3:2,id:d,...cmd})
}
async function start(mode){
 await sql("select set_config('request.jwt.claim.sub',$1,false)",[a])
 if(mode==='arcade'){
  const {id:d}=await play(left,a,mode,null,{op:'start',variant:'301',requestId:id()})
  return {first:a,d}
 }
 if(mode==='live'){
  const gid=id(),x=id(),y=id()
  await sql("update private.game_recovery_dispatch_state set last_completed_at=clock_timestamp(),last_outcome='completed' where singleton")
  await sql("insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end) values($1,'game_selection',true,4,clock_timestamp()+interval '10 minutes',0,false,false)",[gid])
  await sql("insert into public.players(id,game_id,user_id,position,chips,is_bot) values($1,$3,$4,4,0,false),($2,$3,$5,2,0,false)",[x,y,gid,a,b])
  const {d}=await sql("select public.links_configure(id,$2,4,'darts',$3,config_deadline)#>>'{dealer_game,id}' d from public.games where id=$1",[gid,x,{ante_amount:9,variant:'301'}])
  await sql("select set_config('request.jwt.claim.sub',$1,false)",[b])
  await sql("select public.submit_ante_decision($1,$2,$3,'ante_up')",[gid,d,y])
  return {gid,d,first:a}
 }
 await sql("update private.delayed_words_health set last_tick=clock_timestamp(),enabled=true")
 const {cfg}=await sql("select private.darts_rules('301') cfg")
 const {gid}=await sql("select public.delayed_create($1,$2,true,$3) gid",[id(),b,JSON.stringify([{game:'darts',stake:9,config:cfg}])])
 await sql("select set_config('request.jwt.claim.sub',$1,false)",[b])
 await sql("select public.delayed_respond(id,$2,offer_hash,'accept') from private.delayed_matches where id=$1",[gid,id()])
 return {gid,...await sql('select id d,actor first from private.delayed_children where match_id=$1',[gid])}
}
try{
 await Promise.all(clients.map(c=>c.connect()))
 await db.query("update private.arcade_rulesets set enabled=$1 where id='darts/3'",[timed])
 await sql("update private.links_admission set darts_real=true")
 for(const uid of [a,b]){
  await sql('insert into auth.users(id) values($1)',[uid])
  await sql("update public.account_access set enabled=true,ever_enabled=true where user_id=$1",[uid])
  await sql("update public.profiles set is_active=true,username='Darts race '||id where id=$1",[uid])
 }
 await Promise.all(clients.map((c,i)=>c.query("select set_config('request.jwt.claim.role',$1,false)",[i?'service_role':'authenticated'])))
 if(process.argv.includes('--browser'))await (await import('./money-browser.mjs')).checkHandoff({start,play,left,right,a,b,timed})
 else {
  for(const mode of ['live','async','arcade']){
   const {first,d}=await start(mode)
   let {seq}=await play(left,first,mode,d,{op:'state'})
   if(timed){
    const arm={op:'arm',seq,requestId:id(),input:{x:1,y:-1}}
    const armed=await Promise.all([left,right].map(c=>play(c,first,mode,d,arm)))
    assert.deepEqual(armed.map(v=>v.seq),[seq+1,seq+1])
    seq++
   }
   const locks=[0,1].map(verticalMs=>({op:'height',seq,requestId:id(),input:{x:1,y:-1,verticalMs}}))
   const results=await Promise.allSettled([left,right].map((c,i)=>play(c,first,mode,d,locks[i])))
   const winner=results.findIndex(r=>r.status==='fulfilled')
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
   const view=await play(left,first,mode,d,{op:'state'})
   assert.equal(view.seq,seq+1)
   assert.deepEqual(view.heightLock,locks[winner].input)
   assert.equal(view.card.darts,0)
   await assert.rejects(play(right,first,mode,d,{...locks[1-winner],seq:view.seq}))
   if(mode!=='arcade')assert.equal((await play(right,first===a?b:a,mode,d,{op:'state'})).heightLock,undefined)
   if(timed){
    const table={arcade:'arcade_runs',live:'hill_matches',async:'delayed_children'}[mode]
    await sql("update private."+table+" set state=jsonb_set(state,'{meter,at}',to_jsonb((state#>>'{meter,at}')::bigint-(state#>>'{meter,closeMs}')::int)) where id=$1",[d])
    await Promise.all([left.query("select private.hill_recover($1)",[d]),play(right,first,mode,d,{op:'state'})])
    const miss=await play(left,first,mode,d,{op:'state'})
    assert.equal(miss.seq,seq+2)
    assert.equal(miss.card.darts,1)
    assert.equal(miss.open[0].timedOut,true)
    const sight={x:0,y:-130}
    const armed=await play(left,first,mode,d,{op:'arm',seq:miss.seq,requestId:id(),input:sight})
    const height={...sight,verticalMs:0}
    const locked=await play(left,first,mode,d,{op:'height',seq:armed.seq,requestId:id(),input:height})
    const taps=[0,1].map(horizontalMs=>({op:'throw',seq:locked.seq,requestId:id(),input:{...height,horizontalMs}}))
    const race=await Promise.allSettled([left,right].map((c,i)=>play(c,first,mode,d,taps[i])))
    const accepted=race.filter(r=>r.status==='fulfilled')
    assert.equal(accepted.length,1)
    const saved=await play(right,first,mode,d,{op:'state'})
    assert.equal(saved.seq,locked.seq+1)
    assert.equal(saved.card.darts,2)
    assert.equal(saved.open[1].key,taps[race.indexOf(accepted[0])].requestId)
    assert(!saved.open[1].timedOut)
    console.log('PASS',mode,'competing aim taps consume one dart')
   }
   console.log('PASS',mode,'one of two competing heights committed')
  }
  for(const mode of ['live','async']){
  for(const timeout of [false,true]){
   const {gid,d,first}=await start(mode)
   const users=first===a?[a,b]:[b,a]
   if(timeout){
    await sql(mode==='live'?'update private.hill_matches set due_ms=0 where id=$1':"update private.delayed_children set available_at=now()-interval '73 hours' where id=$1",[d])
    await Promise.all([left,right].map(c=>c.query('select private.hill_recover($1)',[d])))
   }else{
    for(const {side,input,review,play:expected} of throwsFor('301').cmds){
     const user=users[side]
     const view=await play(left,user,mode,d,{op:'state'})
     assert.equal(!!view.replay,!!review)
     if(review)assert.equal(view.replay.length,3)
     await sql(mode==='live'?"update private.hill_matches set due_ms=due_ms-4000,state=state-'lastAt' where id=$1":
      "update private.delayed_children set available_at=available_at-interval '4 seconds',state=state-'lastAt' where id=$1",[d])
     let seq=view.seq
     if(!review){
      if(timed){
       const {x,y}=input
       input.verticalMs=Math.round(520-y*520/196)
       input.horizontalMs=Math.round(470+x*470/196)
       await play(left,user,mode,d,{op:'arm',seq,requestId:id(),input:{x,y}})
       seq++
       await age(input.verticalMs)
      }
      const {horizontalMs,...height}=input
      const lock={op:'height',seq,requestId:id(),input:height}
      const saved=await Promise.all([left,right].map(c=>play(c,user,mode,d,lock)))
      for(const s of saved){
       assert.equal(s.seq,seq+1)
       assert.deepEqual(s.heightLock,JSON.parse(JSON.stringify(height))) // JSON normalizes -0
       assert.deepEqual(s.card,view.card)
      }
      seq++
      if(timed)await age(horizontalMs)
     }
     async function age(elapsed){
      const table=mode==='live'?'hill_matches':'delayed_children'
      await sql("update private."+table+" set state=jsonb_set(state,'{meter,at}',to_jsonb((state#>>'{meter,at}')::bigint-$2::int)) where id=$1",[d,elapsed])
     }
     const cmd={op:review?'review':'throw',seq,requestId:id(),input}
     const copies=await Promise.all([left,right].map(c=>play(c,user,mode,d,cmd)))
     for(const copy of copies){
      assert.equal(copy.seq,copies[0].seq)
      if(expected)assert.deepEqual(copy.card,expected.card)
      assert.equal(copy.waiting,!!expected?.end&&!expected.shot.finish)
      if(review)assert(!copy.replay&&!copy.last.length&&!copy.open.length)
     }
    }
   }
   const v=await play(right,users[timeout?1:0],mode,d,{op:'state'})
   assert.equal(v.result,'You won')
   const {balances,batches,results,snapshots,accounts}=await sql(`select
    (select array_agg(chips::int order by chips) from public.players where game_id=$1) balances,
    (select count(*)::int from public.gameplay_transfer_batches where game_id=$1) batches,
    (select count(*)::int from public.game_results where game_id=$1) results,
    (select array_agg(chips::int order by chips) from public.session_player_snapshots where game_id=$1) snapshots,
    (select array_agg(amount::int order by amount) from public.player_transactions where source_game_id=$1 and transaction_type='SessionResult') accounts`,[gid])
   assert.deepEqual([balances,batches,results,snapshots,accounts],[[-9,9],1,1,[-9,9],mode==='async'?[-9,9]:null])
   console.log('PASS',mode,timeout?'concurrent expiry':'duplicate final delivery',balances)
  }
 }
 }
}finally{await Promise.all(clients.map(c=>c.end()))}
