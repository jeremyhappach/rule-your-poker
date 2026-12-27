// Run from the checkout root. Disposable PostgreSQL clone only, always roll back.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {randomUUID as id} from 'node:crypto'
import assert from 'node:assert/strict'
import {hillMatch} from '../../../server/hillCountry/matches.mjs'
import {hillArcade} from '../../../server/hillCountry/arcade.mjs'
import {compactBoard} from '../../../server/hillCountry/async.mjs'
import {order,configuration} from '../../../src/lib/hillCountry/rounds.mjs'
import {hawley,mount,freeze,hill} from '../../../server/hillCountry/import.mjs'
import {asyncHole,swing} from './strokes.mjs'
import {bradley} from '../../../server/frolf/competition.mjs'
import {discConfig} from '../../../src/lib/frolf/identity.mjs'
const disc=process.env.LINKS_DISC==='1'
const course=disc?bradley:mount,tee=disc?0:3
const database=process.env.LINKS_TEST_DB
assert.match(database,/^links_table_20261221_[0-9]+$/)
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const db=new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database})
await db.connect()
const q=async(s,v)=>(await db.query(s,v)).rows
try{
 const migration=fs.readFileSync('supabase/migrations/20261221213037_links_mount_hawley_front.sql','utf8').replaceAll('\r','')
 const full=fs.readFileSync('supabase/migrations/20261221223645_links_mount_hawley_rounds.sql','utf8').replaceAll('\r','')
 const variants=['back','front'].flatMap(side=>[3,18,6,9].map(rounds=>disc?discConfig(rounds,side):configuration(3,rounds,side)))
 for(const scenario of (process.argv.slice(2).length?process.argv.slice(2):['legacy','v4','idle','arcade','async','live']))
 for(const cfg of ['legacy','v4'].includes(scenario)?[configuration(3)]:variants){
  const {side,rounds}=cfg,sequence=order(cfg)
  console.log(scenario,side,rounds)
  await q('begin')
  try{
   await q(migration)
   if(!['legacy','v4'].includes(scenario))await q(full)
   if(disc)await q(fs.readFileSync('supabase/migrations/20261222015502_frolf_bradley_rounds.sql','utf8').replaceAll('\r',''))
   const [a,b]=[id(),id()]
   const sql=q,one=async(s,p)=>(await q(s,p))[0]
   const play=(client,user,cmd)=>hillMatch(async(name,args)=>{
    assert.equal(name,'hill_country_match')
    const params=['p_actor','p_action','p_id','p_peer','p_revision','p_state','p_plan','p_previous'].map(k=>k==='p_plan'?JSON.stringify(args[k]):args[k]??null)
    return (await one('select public.hill_country_match($1,$2,$3,$4,$5,$6,$7,$8) v',params)).v
   },user,{game:'hill-country',multiplayer:true,...cmd})
   const left=db,right=db
   async function setup(legacy=false){
    const [g,x,y]=[id(),id(),id()]
    await sql("insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end) values($1,'game_selection',false,4,clock_timestamp()+interval '10 minutes',0,false,false)",[g])
    await sql('insert into public.players(id,game_id,user_id,position,chips,is_bot) values($1,$3,$4,4,0,false),($2,$3,$5,2,0,false)',[x,y,g,a,b])
    await sql("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[a])
    const {d}=await one(`select public.links_configure(id,$2,4,'hill-country',$3,config_deadline)#>>'{dealer_game,id}' d from public.games where id=$1`,[g,x,legacy?{ante_amount:13}:scenario==='v4'?{ante_amount:13,course:hawley.hash,tee:3,pin:0}:{ante_amount:13,course:course.hash,tee,pin:0,side,rounds}])
    await sql("select set_config('request.jwt.claim.sub',$1,false)",[b])
    await sql("select public.submit_ante_decision($1,$2,$3,'ante_up')",[g,d,y])
    const va=await play(left,a,{id:d,op:'read'}),vb=await play(right,b,{id:d,op:'read'})
    assert.deepEqual(va.h,legacy?JSON.parse(JSON.stringify(freeze(hill))):scenario==='v4'?freeze(hawley,3,0):freeze(course,tee,0,sequence[0]-1,cfg))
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

    await sql("update private.links_admission set enabled=true")

    for(const user of [a,b]){
     await sql("insert into auth.users(id) values($1)",[user])
     await sql("insert into public.account_access(user_id,enabled,ever_enabled) values($1,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true",[user])
     await sql("insert into public.profiles(id,username,is_active) values($1::uuid,'Links '||$1::uuid::text,true) on conflict(id) do update set is_active=true",[user])
    }
   if(['legacy','v4','idle'].includes(scenario)){
    const d=await setup(scenario==='legacy')
    if(scenario!=='idle'){await q(full);await q(full)}
    const shot={op:'begin',id:d,key:id(),hole:sequence[0],seq:0,club:disc?{disc:'mid',style:'backhand',angle:0}:0,aim:0}
    const v1=await play(db,a,shot)
    assert.equal(v1.me.attempt.key,shot.key)
    assert.equal((await play(db,a,shot)).revision,v1.revision)
    assert.equal(v1.h.number,sequence[0])
    await sql("update private.hill_matches set due_ms=due_ms-10000000,recovery=(select jsonb_agg(jsonb_build_object('at',(e->>'at')::bigint-10000000,'state',private.links_shift(e->'state',-10000000,0)) order by n) from jsonb_array_elements(recovery) with ordinality t(e,n)) where id=$1",[d])
    await sql("select private.hill_recover($1)",[d])
    const v9=await play(db,a,{op:'read',id:d})
    assert.equal(v9.h.number,scenario==='legacy'?1:sequence.at(-1))
    if(scenario==='v4')assert.equal(v9.h.hash,hawley.hash)
    assert.equal(v9.result.reason,'draw')
    assert.equal(v9.prior?.length??0,scenario==='legacy'?0:rounds-1)
    await verify(d,true)
   }else if(scenario==='live'){
    const d=await setup()
    const read=()=>play(db,a,{op:'read',id:d})
    await assert.rejects(play(db,b,{op:'begin',hole:sequence[0],id:d,key:id(),seq:0,aim:0,club:0}))
    await assert.rejects(play(db,a,{op:'begin',hole:7,id:d,key:id(),seq:0,aim:0,club:0}))
    for(let i=0;;i++){
     assert(i<=16*rounds)
     // Simulate time passing between inputs on this transaction's fresh test match.
     await q("update private.hill_matches set state=private.links_shift(state,$2,0) where id=$1 and state->>'phase'='play'",[d,disc?-21000:-5500])
     const v=await read()
     if(v.phase==='complete'){
      console.log('Live',v.prior,v.peerScores,v.result)
      assert.equal(v.h.number,sequence.at(-1));assert.equal(v.prior.length,rounds-1)
      assert.equal(v.result.won,true)
      await q('set constraints all immediate');await verify(d,false)
      break
     }
     assert.equal(v.h.number,sequence[v.prior.length])
     assert(!v.table.settlement)
     const who=v.mine?a:b,card=v.mine?v.me:v.other
     const ball=v.mine?v.me.ball:card.shots.at(-1)?.after
     const [start,stop]=swing(v.h,{ball:ball??(await one("select state#>'{cards,1,ball}' ball from private.hill_matches where id=$1",[d])).ball,shots:card.shots},!v.mine)
     const send=({type,...args})=>play(db,who,{...args,op:type,id:d,hole:v.h.number})
     const next=await send(start)
     if(!i)assert.equal((await send(start)).revision,next.revision)
     const age=Math.round(stop.accuracyTap??stop.powerTap)
     await q("update private.hill_matches set state=private.links_shift(state,-$2::bigint,0) where id=$1",[d,age])
     const shot={...stop,attempt:start.key}
     const complete=await send(shot)
     if(!i||complete.phase==='complete')assert.equal((await send(shot)).revision,complete.revision)
    }
   }else if(scenario==='arcade'){
    const run=id()
    const action=cmd=>hillArcade(async(name,args)=>{
     assert.equal(name,'arcade_hill_country')
     return (await one("select public.arcade_hill_country($1,$2,$3,$4,$5,$6,$7) v",
      ['p_actor','p_action','p_run','p_version','p_revision','p_state','p_expiry'].map(k=>args[k]))).v
    },a,{id:run,...disc?{frolf:true}:{},...cmd})
    let v=await action({op:'create',course:course.hash,tee,pin:0,rounds,side,key:id(),mode:'arcade'})
    let total=0
    assert.equal(v.h.number,sequence[0])
    for(let i=0;;i++){
     assert(i<=8*rounds)
     if(v.phase==='complete'){
      assert.equal(v.h.number,sequence.at(-1))
      assert.equal(v.prior.length,rounds-1)
      assert.equal(v.prior.reduce((s,x)=>s+x,v.me.score),total)
      assert.equal((await one('select strokes from private.hill_arcade_scores where run_id=$1',[run])).strokes,total)
      assert.equal((await one('select count(*)::int n from public.game_results where dealer_game_id=$1',[run])).n,0)
      break
     }
     await q("update private.hill_arcade_runs set state=jsonb_set(state #- '{cards,0,ready}','{notBefore}','0'),revision=revision+1 where id=$1",[run])
     v=await action({op:'read'})
     assert.equal(v.h.number,sequence[v.prior.length])
     const [start,stop]=swing(v.h,v.me)
     const send=({type,...args})=>action({...args,op:type,hole:v.h.number})
     await send(start)
     if(i===0&&rounds===3){
       // Drop the client mid-swing and consume the precomputed no-input state.
       await q("update private.hill_arcade_runs set due_ms=due_ms-6000,revision=revision+1 where id=$1",[run])
       v=await action({op:'read'})
       assert.equal(v.me.score,0)
       assert.equal(v.me.shots.length,0)
       assert.equal(v.me.attempt,null)
       continue
     }
     const age=Math.round(stop.accuracyTap??stop.powerTap)
     await q("update private.hill_arcade_runs set state=jsonb_set(state,'{cards,0,attempt,at}',to_jsonb((state#>>'{cards,0,attempt,at}')::bigint-$2::bigint)),revision=revision+1 where id=$1",[run,age])
     const shot={...stop,attempt:start.key}
     v=await send(shot)
     if(v.me.done)total+=v.me.score
     if(i===0||v.phase==='complete')assert.equal((await send(shot)).revision,v.revision)
    }
   }else{
    // Restore original projection definitions missing from the older local fixture.
    if(!(await one("select to_regprocedure('private.delayed_words_reveal_state(uuid,uuid)') is not null as present")).present){
     const reveal=fs.readFileSync('supabase/migrations/20261124164546_async_completed_results_latest_turn.sql','utf8').replaceAll('\r','')
     const first=reveal.indexOf('CREATE OR REPLACE FUNCTION private.delayed_words_reveal_state')
     await q(reveal.slice(first,reveal.indexOf('END$function$',first)+13))
     const regular=fs.readFileSync('supabase/migrations/20261201235035_async_regular_results_and_bonus_flow.sql','utf8').replaceAll('\r','')
     await q(regular.slice(regular.indexOf('CREATE OR REPLACE FUNCTION private.delayed_regular_rounds'),regular.indexOf('REVOKE ALL')))
    }
    await q("update private.delayed_words_health set last_tick=clock_timestamp(),enabled=true")
    await q("update private.delayed_release set admission_enabled=true;update private.delayed_recovery_state set enabled=true;update private.delayed_sealed_release set enabled=true")
    const claim=user=>q("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[user])
    await claim(a)
    const {mid}=await one("select public.delayed_create($1,$2,false,$3) mid",[id(),b,JSON.stringify([{game:'hill-country',stake:5,config:cfg}])])
    await claim(b)
    await q("select public.delayed_respond(id,$2,offer_hash,'accept') from private.delayed_matches where id=$1",[mid,id()])
    const {cid}=await one("select id cid from private.delayed_children where match_id=$1",[mid])
    for(let round=1;round<=rounds;round++){
     for(const user of [a,b]){
      const board=compactBoard(asyncHole(cfg,cid,user,round,user===b),cfg.tee)
      const {r}=await one('select private.delayed_sealed_record(c,$2) r from private.delayed_children c where id=$1',[cid,user])
      const {state:s,revision,segment}=r
      assert.equal(s.round,round)
      assert.equal(r.actor,user)
      const {ms}=await one("select floor(extract(epoch from clock_timestamp())*1000)::bigint ms")
      s.attempts.push({actor:user,round,score:board.score,at:Number(ms),board})
      const request=id(),args=[cid,user,revision,s,ms,request,{segment,revision}]
      const action="select public.delayed_sealed_commit($1,$2,$3,$4,'action',$5,true,$6,$7)->>'outcome' outcome"
      assert.equal((await one(action,args)).outcome,'committed')
      if(round===1||round===rounds)assert.equal((await one(action,args)).outcome,'duplicate')
      const status=await one("select terminal,state->'round' n, (select count(*)::int from private.delayed_current_review_events where child_id=$1 and kind='attempt' and round=$2) seen from private.delayed_children where id=$1",[cid,round])
      assert.equal(status.terminal,user===b&&round===rounds)
      assert.equal(status.n,round+Number(user===b))
      await claim(b)
      const {reviews}=await one('select public.delayed_reviews($1) reviews',[cid])
      const attempt=reviews.events.find(e=>e.kind==='attempt'&&e.round===round)
      if(user===a){assert(!attempt);assert.equal(status.seen,1)}
      else {
        assert.equal(status.seen,2)
        assert(attempt&&!attempt.board&&attempt.score===undefined)
        const {replay}=await one('select public.delayed_review_begin($1) replay',[attempt.id])
        assert.equal(replay.board.h.number,sequence[round-1])
        assert(replay.board.shots.length>0)
        await q('select public.delayed_review_checkpoint($1,500)',[attempt.id])
        assert.equal((await one('select public.delayed_review_begin($1) replay',[attempt.id])).replay.elapsed,500)
        await q('select public.delayed_review_ack($1)',[attempt.id])
      }
     }
    }
    assert((await one("select state->>'winner'=$2 first_won from private.delayed_children where id=$1",[cid,a])).first_won)
   }
   await q('set constraints all immediate')
   console.log(scenario,'passed')
  }finally{await q('rollback')}
 }
}finally{await db.end()}
