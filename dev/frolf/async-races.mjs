// Disposable loopback clone with the Links migrations and candidate installed.
// Reuse the rollback fixture's users, cards, offers and actual financial triggers.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {discConfig} from '../../src/lib/frolf/identity.mjs'

const database=process.env.LINKS_TEST_DB
assert.match(database,/^links_table_20261221_\d+$/)
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const clients=Array.from({length:3},()=>new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database}))
const [db,...workers]=clients
const proof=execFileSync(process.execPath,['dev/frolf/async-proof.mjs'],{encoding:'utf8'}).replaceAll('\r','')
const one=async(sql,args)=>(await db.query(sql,args)).rows[0]
try{
 await Promise.all(clients.map(c=>c.connect()))
 await db.query("update private.delayed_words_health set last_tick=clock_timestamp();update private.game_recovery_dispatch_state set last_completed_at=clock_timestamp(),last_outcome='completed'")
 const fixtures=proof.split('savepoint links_async;\n').filter(s=>s.startsWith('-- Run inside'))
 assert.equal(fixtures.length,2)
 for(const [idx,fixture] of fixtures.entries()){
   const cash=idx===1,stake=cash?13:9
   const setup=fixture.slice(0,fixture.indexOf('create function pg_temp.links_submit')).replaceAll('create function','create or replace function')
   if(idx)await db.query('drop table pg_temp.links_test_people')
   await db.query(setup)
   const {a,b}=await one('select * from pg_temp.links_test_people')
   const config=discConfig(3,'back')
   const {m}=await one("select pg_temp.links_new($1,'accept') m",[JSON.stringify([{game:'hill-country',stake,config}])])
   const {id,config:frozen}=await one('select id,config from private.delayed_children where match_id=$1',[m])
   const {version,course,tee,pin,...rules}=frozen
   const commit="select public.delayed_sealed_commit($1,$2,$3,$4,'action',$5,true,$6,$7)->>'outcome' outcome"
   for(let round=1;round<=3;round++)for(const user of [a,b]){
     const {r}=await one('select private.delayed_sealed_record(c,$2) r from private.delayed_children c where id=$1',[id,user])
     assert.equal(r.state.round,round)
     const ms=Date.now(),score=user===a?3:4
     const shots=Array.from({length:score},(_,i)=>({seq:i+1,score:i+1,penalty:0,holed:i+1===score,ms:900}))
     const board={card:{rules:version,done:true,score,shots},h:{hash:course,rules:version,number:9+round,teeIndex:tee,round:rules}}
     r.state.attempts.push({actor:user,round,score,at:ms,board})
     const args=[id,user,r.revision,r.state,ms,randomUUID(),{segment:r.segment,revision:r.revision}]
     const replies=await Promise.all(workers.map(c=>c.query(commit,args)))
     assert.deepEqual(replies.map(v=>v.rows[0].outcome).sort(),['committed','duplicate'])
     const {n}=await one('select count(*)::int n from private.delayed_settlements where match_id=$1',[m])
     assert.equal(n,Number(round===3&&user===b))
   }
   const {results,batches,snaps,spread}=await one(`select
     (select count(*)::int from public.game_results where game_id=$1) results,
     (select count(*)::int from public.gameplay_transfer_batches where game_id=$1 and unmatched_deltas='{}') batches,
     count(*)::int snaps,max(chips)-min(chips) spread from public.session_player_snapshots where game_id=$1`,[m])
   assert.deepEqual([results,batches,snaps,Number(spread)],[1,1,2,2*stake])
   const postings=await db.query("select amount::int delta from public.player_transactions where source_game_id=$1 and transaction_type='SessionResult' order by amount",[m])
   assert.deepEqual(postings.rows.map(p=>p.delta),cash?[-stake,stake]:[])
   console.log('PASS six races, one balanced settlement',{cash,stake})
 }
}finally{await Promise.all(clients.map(c=>c.end()))}
