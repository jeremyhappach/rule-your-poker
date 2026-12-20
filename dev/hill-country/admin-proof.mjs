// Disposable local qualification clone only. No contact with hosted accounts.
import assert from 'node:assert/strict'
import {installLinks} from './qualification.mjs'
import {pathToFileURL} from 'node:url'
import {randomUUID as uuid,randomBytes} from 'node:crypto'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
import {proof} from './admin-rollback.mjs'
const {default:pg}=await import(pathToFileURL(process.env.PTOWN_LOCAL_PG))
const local={host:'127.0.0.1',port:15439,user:'tri_test'}
const database='links_solo_'+uuid().replaceAll('-','')
const manager=new pg.Client({...local,database:'postgres'})
await manager.connect()
await manager.query('create database '+database+' template backgammon_20261219_3372')
const db=new pg.Client({...local,database})
await db.connect()
const sql=(text,...args)=>db.query(text,args)
const one=async(...args)=>(await sql(...args)).rows[0]
async function reject(fn,pattern){
  await sql('savepoint denied')
  try{await assert.rejects(fn,pattern)}finally{await sql('rollback to denied')}
}
const readCounts=()=>one(`select (select count(*) from public.games) games,(select count(*) from public.players) players,
  (select count(*) from public.game_results) results,(select count(*) from public.session_player_snapshots) snapshots,
  (select count(*) from public.gameplay_transfer_batches) batches,
  (select count(*) from private.delayed_matches) delayed`)
const uid=uuid(),stranger=uuid(),admin2=uuid()
const rpc=async(name,v)=>{
  assert.equal(name,'arcade_hill_country')
  return (await one('select public.arcade_hill_country($1,$2,$3,$4,$5,$6,$7) payload',
    v.p_actor,v.p_action,v.p_run,v.p_version,v.p_revision,v.p_state,v.p_expiry)).payload
}
const practiceKey=randomBytes(32)
const play=(cmd,actor=uid)=>hillArcade(rpc,actor,cmd,practiceKey)
try {
  await sql('begin')
  await installLinks(sql)
  for(const user of [uid,stranger,admin2]){
    await sql('insert into auth.users(id) values ($1)',user)
    await sql('update public.account_access set enabled=true,ever_enabled=true where user_id=$1',user)
    if(user!==stranger)await sql("insert into public.user_roles(user_id,role) values ($1,'admin')",user)
  }
  const before=await readCounts()
  await sql(proof)
  if(process.env.GOLF_BROWSER==='1'){
    const tester=uuid()
    await sql('insert into auth.users(id) values ($1)',tester)
    await sql('update public.account_access set enabled=true,ever_enabled=true where user_id=$1',tester)
    await sql("insert into public.user_roles(user_id,role) values ($1,'admin')",tester)
    const {adminBrowser}=await import('./admin-browser.mjs')
    await adminBrowser(play,tester,stranger)
  }
  for(const role of ['anon','authenticated']){
    const access=await one(`select has_function_privilege($1,'public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)','EXECUTE') rpc,
      has_table_privilege($1,'private.hill_arcade_runs','SELECT,INSERT,UPDATE,DELETE') runs,
      has_table_privilege($1,'private.hill_arcade_scores','SELECT,INSERT,UPDATE,DELETE') scores`,role)
    assert.deepEqual(access,{rpc:false,runs:false,scores:false})
  }
  assert.deepEqual(await play({op:'access'},stranger),{enabled:true,practice:false})
  await sql("set local role service_role")
  assert.equal((await play({op:'access'})).enabled,true)
  for(const cmd of [{op:'open'},{op:'accept'},{op:'lobby',stake:1},{op:'create',mode:'live',id:uuid(),key:uuid(),course:hill.hash}]){
    await assert.rejects(()=>play(cmd),/invalid_action/)
  }
  const id=uuid()
  const create={op:'create',id,key:uuid(),mode:'arcade',course:hill.hash,tee:0,pin:0}
  const state=await play(create)
  const practice={practice:true,op:'practice',id:uuid(),key:uuid(),spot:'10'}
  await reject(()=>play(practice,stranger),/invalid_action/)
  for(const spot of ['tee','fairway','rough','sand','pitch','good','settled','flat','sloped','tiered','downhill','1','3','10','30','100','200']){
    const {card,h,me}=await play({...practice,spot})
    assert.equal(h.practice,spot)
    assert.equal(me.score,0)
    assert.ok(card)
  }
  const drill=await play(practice)
  const pkg=structuredClone(hill)
  delete pkg.hash
  pkg.id='test-golf';pkg.name='Test Golf'
  const upload={practice:true,op:'preview',id:uuid(),key:uuid(),package:pkg,tee:0,pin:0}
  await reject(()=>play(upload,stranger),/invalid_action/)
  const preview=await play(upload)
  assert.equal(preview.h.course,pkg.name)
  assert.equal(preview.h.practice,'preview')
  await assert.rejects(()=>play({...upload,package:{...pkg,meterMs:1}}))
  await assert.rejects(()=>play({...upload,op:'publish'}))
  const fetchDrill={practice:true,op:'read',id:practice.id,card:drill.card}
  await assert.rejects(()=>play(fetchDrill,admin2))
  await assert.rejects(()=>play({...fetchDrill,card:drill.card+' '}))
  await assert.rejects(()=>play({...fetchDrill,card:drill.card.replace('"score":0','"score":1')}))
  await assert.rejects(()=>play({...fetchDrill,op:'begin',key:uuid(),seq:0,club:0,aim:10}))
  await assert.rejects(()=>play({...fetchDrill,id}))
  await assert.rejects(()=>play({...fetchDrill,op:'accept'}))
  await assert.rejects(()=>play({...practice,stake:1}))
  await assert.rejects(()=>play({...practice,spot:'unlisted'}))
  await assert.rejects(()=>play({...fetchDrill,practice:false}))
  await reject(()=>play({op:'read',id:practice.id}),/no rows/)
  const swing={...fetchDrill,op:'begin',key:uuid(),aim:2,club:5,seq:0}
  const attempt=await play(swing)
  // Allow for the tier's left break and uphill roll over ten feet.
  const practiceResult=await play({...fetchDrill,card:attempt.card,op:'finish',key:uuid(),attempt:swing.key,powerTap:490})
  assert.equal(practiceResult.me.done,true)
  assert.equal(practiceResult.me.score,1)
  assert.equal(practiceResult.board,undefined)
  assert.ok(practiceResult.me.shots.every(e=>!Object.hasOwn(e,'powerTap')))
  assert.deepEqual((await play({...fetchDrill,card:practiceResult.card})).me,practiceResult.me)
  assert.deepEqual((await play({op:'read',id})).me,state.me)
  assert.deepEqual((await play({op:'lobby'})).board,[])
  assert.equal((await play({...create,id:uuid()})).id,id)
  assert.equal(state.h.hash,hill.hash);assert.equal(state.h.tee.yards,386)
  await reject(()=>play({op:'read',id},admin2),/no rows/)
  await sql('reset role')
  await sql('delete from public.user_roles where user_id=$1',uid)
  await reject(()=>play(fetchDrill),/invalid_action/)
  assert.deepEqual((await play({op:'read',id})).me,state.me)
  await sql('update public.account_access set enabled=false where user_id=$1',uid)
  await reject(()=>play({op:'read',id}),/access_disabled/)
  await sql('update public.account_access set enabled=true where user_id=$1',uid)
  await sql("insert into public.user_roles(user_id,role) values ($1,'admin')",uid)
  const begin={op:'begin',key:uuid(),id,club:0,aim:0,seq:0}
  const first=await play(begin)
  assert.equal(first.revision,1)
  assert.equal((await play(begin)).revision,1)
  await assert.rejects(()=>play({...begin,key:uuid()}))
  await reject(()=>rpc('arcade_hill_country',{p_actor:uid,p_run:id,p_action:'commit',p_version:hill.hash,p_revision:0}),/stale/)
  await new Promise(r=>setTimeout(r,1900))
  const cmd={op:'finish',key:uuid(),id,attempt:begin.key,powerTap:1130,accuracyTap:2256}
  const after=await play(cmd)
  assert.equal(after.me.score,1)
  assert.deepEqual((await play(cmd)).me,after.me)
  assert.deepEqual((await play({op:'read',id})).me.ball,after.me.ball)
  await assert.rejects(()=>play({...cmd,key:uuid()}))
  await assert.rejects(()=>play({...begin,key:uuid(),club:4,seq:1}),/Outside play window/)
  await new Promise(r=>setTimeout(r,after.me.ready-after.now+80))
  const abandoned=await play({...begin,key:uuid(),club:4,seq:1})
  assert.ok(abandoned.me.attempt)
  await new Promise(r=>setTimeout(r,3100))
  await sql("select private.hill_arcade_expire(null::uuid)")
  const next=await play({op:'read',id})
  assert.equal(next.me.score,2);assert.deepEqual(next.me.ball,after.me.ball)
  // A second admin plays four out-of-bounds shots to the cap.
  const another=await play({...create,id:uuid()},admin2)
  let last
  for(let i=0;i<4;i++){
    const attempt=uuid()
    await play({...begin,id:another.id,key:attempt,seq:i,aim:90},admin2)
    await new Promise(r=>setTimeout(r,1900))
    last={...cmd,id:another.id,attempt,key:uuid()}
    const result=await play(last,admin2)
    if(i<3)await new Promise(r=>setTimeout(r,result.me.ready-result.now+80))
    else {assert.equal(result.phase,'complete');assert.equal(result.me.score,8);assert.equal(result.board[0].best,8)
      assert.deepEqual(result.board[0].entries,[{current:true,mine:true,place:1,score:8,top:true}])}
  }
  assert.equal((await play(last,admin2)).me.score,8)
  const scores=(await play({op:'lobby'})).board
  assert.equal(scores[0].best,null)
  assert.deepEqual(scores[0].entries,[{current:null,mine:false,place:1,score:8,top:true}])
  assert.equal((await one('select count(*) n from private.hill_arcade_scores')).n,'1')
  await reject(()=>sql('update private.hill_arcade_runs set revision=revision+1 where id=$1',another.id),/immutable/)
  assert.deepEqual(await readCounts(),before)
  console.log('PASS · admin access, revocation, ownership, races, retry, timeout, cap, immutable score and financial/session isolation')
}finally{
  await sql('rollback')
  assert.equal((await one("select to_regclass('private.hill_arcade_runs') t")).t,null)
  await db.end()
  await manager.query('drop database '+database)
  await manager.end()
}
