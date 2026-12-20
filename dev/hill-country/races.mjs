// Only a disposable, local qualification clone. The shared SQL proof also runs on hosted Postgres.
import {installLinks} from './qualification.mjs'
import {readFileSync} from 'node:fs'
import {randomUUID as id} from 'node:crypto'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {hillMatch} from '../../server/hillCountry/matches.mjs'
import {dist} from '../../src/lib/hillCountry/rules.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const name='hill_race_'+id().replaceAll('-','')
const client=database=>new pg.Client({host:'127.0.0.1',port:15439,user:'tri_test',database})
const manager=client('postgres'),pool=[client(name),client(name),client(name)]
const [db,c1,c2]=pool
const row=async(c,q,args)=>(await c.query(q,args)).rows[0]
const [a,b,other]=[id(),id(),id()]
const action=(c,user,body)=>hillMatch(async(name,args)=>{
  assert.equal(name,'hill_country_match')
  const params=['p_actor','p_action','p_id','p_peer','p_revision','p_state','p_plan','p_previous']
    .map(k=>k==='p_plan'?JSON.stringify(args[k]):args[k]??null)
  return (await row(c,'select public.hill_country_match($1,$2,$3,$4,$5,$6,$7,$8) answer',params)).answer
},user,{game:'hill-country',multiplayer:true,...body})
const race=async(user,cmd)=>Promise.all([c1,c2].map(c=>action(c,user,cmd)))
const sql=q=>db.query(q)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
// Four unmodified cards from the public tee. Use only projected player
// information and submit timed shot intents through the service adapter.
async function wholeHole(mode){
 const run=id()
 const play=(who,op,fields={})=>action(who===a?c1:c2,who,{op,id:run,key:id(),...fields})
 await play(a,'create',{mode,course:hill.hash,peer:b,tee:0,pin:0})
 await play(b,'accept')
 let actor=a
 for(let n=0;n<6;n++){
  let v=await play(actor,'read')
  if(mode==='live'&&!v.mine){actor=actor===a?b:a;v=await play(actor,'read')}
  const seq=v.me.shots.length
  const putt=seq===2
  const ball=v.me.ball
  const club=[0,3,5][seq]
  let aim=[-1.2,-1.5][seq],powerTap=[1190,860][seq]
  if(putt){
   assert.equal(ball.ground,'green')
   // The two possible fairway lies leave different lengths on the same slope.
   const short=dist(ball.p,v.h.pin)<2
   aim=short?-21.5:-4
   powerTap=short?260:615
  }
  const attempt=(await play(actor,'begin',{seq,club,aim})).me.attempt.key
  await sleep(putt?powerTap:1950)
  const result=await play(actor,'finish',{attempt,powerTap,...(putt?{}:{accuracyTap:2256})})
  const restored=await play(actor,'read')
  assert.deepEqual(restored.me,result.me)
  assert.equal(restored.me.done,putt)
  if(mode==='async')assert(!restored.other&&!restored.result)
  if(putt)actor=actor===a?b:a
  await sleep(result.me.ready-result.now+60)
 }
 if(mode==='async'){
  const opened=await play(a,'open')
  assert.equal(opened.other.shots.length,3)
  assert(!opened.result&&opened.other.shots.every(s=>s.score===undefined))
  await play(a,'checkpoint',{offset:1500})
  assert.equal((await play(a,'read')).offset,1500)
  await play(a,'viewed')
  assert.equal((await play(b,'read')).review,'sealed')
 }
 const end=await play(a,'read')
 assert.equal(end.result.reason,'draw')
 assert.equal(end.me.score,3)
 assert.equal(end.other.score,3)
 console.log(mode,'two full cards, saved lies and birdies passed')
}
async function paidRace(mode){
 const run=id(),cmd=(op,fields={})=>({op,id:run,key:id(),...fields})
 await action(c1,a,cmd('create',{mode,course:hill.hash,peer:b,tee:0,pin:0}))
 await action(c2,b,cmd('accept'))
 const {state,session_id}=await row(db,'select state,session_id from private.hill_matches where id=$1',[run])
 // Terminal lie fixture. A has holed out, B needs one actual putt to finish.
 const [first,last]=state.cards
 first.score=1;first.done=true;first.shots=[{seq:1,score:1,holed:true,penalty:0,ms:1}]
 last.score=7;last.shots=Array.from({length:7},(_,i)=>({seq:i+1,score:i+1,penalty:0,ms:1}))
 const {rest}=await import('../../src/lib/hillCountry/rules.mjs')
 last.ball=rest(state.h,[state.h.pin[0],state.h.pin[1]-1],()=>0)
 if(mode==='live')state.turn=1
 await db.query('update private.hill_matches set state=$2 where id=$1',[run,state])
 const begin=cmd('begin',{club:5,aim:0,seq:7})
 await action(c2,b,begin)
 const finish=cmd('finish',{attempt:begin.key,powerTap:155})
 const copies=await race(b,finish)
 assert(copies.every(v=>v.phase==='complete'&&v.me.shots.length===8))
 const ledger=await row(db,`select
 (select count(*) from public.game_results where game_id=$1) results,
 (select count(*) from public.gameplay_transfer_batches where game_id=$1 and unmatched_deltas='{}') batches,
 (select count(*) from public.session_player_snapshots where game_id=$1) snapshots,
 (select max(chips)-min(chips) from public.players where game_id=$1) spread`,[session_id])
 assert.deepEqual(ledger,{results:'1',batches:'1',snapshots:'2',spread:10})
 console.log(mode,'paid terminal putt race passed',ledger)
}
async function check(mode){
 const run=id(),cmd=(op,fields={})=>({op,id:run,key:id(),...fields})
 const offer=cmd('create',{mode,course:hill.hash,peer:b,tee:0,pin:0})
 await assert.rejects(action(c1,a,{...offer,stake:500}))
 await assert.rejects(action(c1,a,{...offer,real_money:true}))
 await assert.rejects(action(c2,other,cmd('read')))
 await assert.rejects(action(c1,a,{...offer,peer:other}))
 const [v]=await race(a,offer)
 assert.equal(v.phase,'invitation');assert(!v.invite)
 await assert.rejects(action(c1,a,cmd('accept')))
 const [start]=await race(b,cmd('accept'))
 assert.equal(start.phase,'play')
 if(mode==='live'){
  assert((await action(c1,a,cmd('pause'))).paused)
  assert(!(await action(c2,b,cmd('resume'))).paused)
  await assert.rejects(action(c2,b,cmd('begin',{club:0,aim:0,seq:0})))
 }
 const m=await row(db,'select session_id,revision from private.hill_matches where id=$1',[run])
 const begin=cmd('begin',{club:0,aim:0,seq:0})
 const [x,y]=await race(a,begin)
 assert.deepEqual(x.me.attempt,y.me.attempt)
 if(mode==='async')assert.equal((await action(c2,b,cmd('read'))).other,undefined)
 const finish=cmd('finish',{attempt:begin.key,powerTap:150,accuracyTap:1300})
 await sleep(850)
 const [shot,copy]=await race(a,finish)
 assert.equal(shot.me.shots.length,1)
 assert.deepEqual(shot.me,copy.me)
 assert.deepEqual(shot.me,(await action(c1,a,cmd('read'))).me)
 // Accelerate the precomputed no-input plan in this clone. Keep all financial owners and triggers intact.
 const {recovery}=await row(db,'select recovery from private.hill_matches where id=$1',[run])
 const t=Date.now()-(mode==='async'?48*3600000+5000:1000)
 await db.query('update private.hill_matches set due_ms=$2,recovery=$3,accepted_ms=$4,created_ms=$4::bigint-1 where id=$1',
   [run,t,JSON.stringify(recovery.map((e,i)=>({...e,at:t+i}))),t])
 await Promise.all([c1,c2].map(async c=>{await c.query('reset role');await c.query('select private.hill_recover($1)',[run]);await c.query('set role service_role')}))
 const closed=await action(c1,a,cmd('read'))
 assert.equal(closed.phase,'complete')
 assert.equal((await action(c1,a,finish)).me.shots.length,closed.me.shots.length)
 if(mode==='async'){
  assert(!closed.result&&!closed.other&&!closed.revision)
  assert.equal((await action(c2,b,cmd('open'))).other.shots.length,1)
  assert.equal((await action(c2,b,cmd('viewed'))).review,'viewed')
  assert.equal((await action(c1,a,cmd('read'))).review,'sealed')
 }
 const count=await row(db,'select (select count(*) from private.hill_receipts where match_id=$1) receipts,(select count(*) from public.game_results where game_id=$2) results,(select count(*) from public.session_player_snapshots where game_id=$2) snapshots',[run,m.session_id])
 assert.deepEqual(count,{receipts:'1',results:'1',snapshots:'2'})
 console.log(mode,'race passed',count)
}
await manager.connect()
try{
 await manager.query('create database '+name+' template backgammon_20261219_3372')
 await Promise.all(pool.map(c=>c.connect()))
 await installLinks(sql)
 await sql('begin')
 await sql((await import('./admin-rollback.mjs')).proof)
 await sql(readFileSync('supabase/hill-country/multiplayer-proof.sql','utf8'))
 await sql('rollback')
 console.log('PASS: player Arcade, nine matches, privacy and settlement')
 for(const user of [a,b,other]){
  await db.query('insert into auth.users(id) values($1)',[user])
  await db.query('update public.account_access set enabled=true,ever_enabled=true where user_id=$1',[user])
  await db.query("update public.profiles set username='Golf race '||id,is_active=true where id=$1",[user])
  if(user===other)await db.query('update public.account_access set enabled=false where user_id=$1',[user])
 }
 for(const c of pool)await c.query("select set_config('request.jwt.claim.role','service_role',false)")
 for(const c of [c1,c2])await c.query('set role service_role')
 if(process.env.HILL_PHONE==='1'){
  const {phone}=await import('./match-browser.mjs')
  await phone({action,c1,c2,a,b,db})
 }
 for(const mode of ['live','async']){await check(mode);await paidRace(mode)}
 if(process.env.HILL_FULL==='1')await Promise.all(['live','async'].map(wholeHole))
}finally{
 await Promise.allSettled(pool.map(c=>c.end()))
 await manager.query('drop database if exists '+name)
 await manager.end()
}