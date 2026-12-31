// Candidate and installed proof. All changes, including the release switches,
// synthetic accounts and injected failure, stay inside the same rollback.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {linksProof} from '../hill-country/real-money-proof.mjs'
import {deliver,start,winner} from '../../src/lib/darts/precision.mjs'
import {sectors} from '../../src/lib/darts/board.mjs'

export function aim(n,r=103){
 const angle=sectors.indexOf(n)*Math.PI/10
 const x=Math.round(Math.sin(angle)*r),y=Math.round(-Math.cos(angle)*r)
 return {x,y,verticalMs:Math.round(520+Math.abs(y)*520/196),horizontalMs:Math.round(470+Math.abs(x)*470/196)}
}

export function throwsFor(variant){
 const plan=variant==='501'?[...Array(7).fill(aim(20)),aim(19),aim(12,166)]:
   variant==='301'?[...Array(4).fill(aim(20)),aim(11,70),aim(20,182),aim(25,0)]:
   [...[20,19,18,17,16,15].map(n=>aim(n)),aim(25,0),aim(20,10)]
 return visits(variant,plan,[])
}

export function scoreVisits(variant){
 // Same opening for all formats. Include a one-dart 301 bust before checkout.
 const opening=[aim(20,70),aim(20),aim(19,70)]
 const rest=variant==='Cricket'?[...[19,18,17,16,15].map(n=>aim(n)),aim(25,0),aim(20,10)]:
  variant==='301'?[...Array(4).fill(aim(20)),aim(11,166)]:
  [...Array(6).fill(aim(20)),aim(2,70),aim(20,166)]
 const reply=[aim(5),aim(20,70),aim(20)]
 const result=visits(variant,[...opening,...rest],reply)
 const third=result.cmds[2].play.card
 assert.equal(third.score,{Cricket:20,301:202,501:402}[variant])
 if(variant==='Cricket')assert.deepEqual(third.marks,[3,1,0,0,0,0,0])
 return {...result,scoreProof:true}
}

function visits(variant,plan,reply){
 const cards=[start(variant),start(variant)],cmds=[]
 let side=0
 while(plan.length){
  const input=side?reply.shift()??aim(20,185):plan.shift()
  const play=deliver(variant,cards[side],cards[1-side],input)
  cards[side]=play.card
  cmds.push({side,input,play})
  if(play.end&&plan.length){side=1-side;cmds.push({side,review:true})}
 }
 assert.equal(winner(variant,cards),0)
 return {variant,cmds}
}
export const migration='supabase/migrations/20261231152145_bullseye_height_lock.sql'
const scoreMigration='supabase/migrations/20261231190154_bullseye_async_scores.sql'
export function proof(candidate){
 const scores=process.argv.includes('--scores')
 const cases=['301','501','Cricket'].map(scores?scoreVisits:throwsFor)
 return ['begin;', "set local lock_timeout='1500ms';set local statement_timeout='30s';",
  candidate?readFileSync(scores?scoreMigration:migration,'utf8'):'',
  // Exercise the original height/score contracts in their own frozen version.
  "update private.arcade_rulesets set enabled=false where id='darts/3';",
  process.argv.includes('--height')||scores?'':linksProof(),readFileSync('supabase/hill-country/darts-money-rollback.sql','utf8').replace('DART_CASES',JSON.stringify(cases)),
  "rollback; select 'PASS' as links_and_darts, to_regprocedure('public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)') is not null as installed, (select count(*) from public.profiles where username like 'Darts proof %' or username like 'Links proof %') as proof_users;"].join('\n')
}
if(import.meta.main){
 const candidate=process.argv.includes('--candidate')
 const sql=proof(candidate)
 if(process.argv.includes('--height')){
  const {arcadeProof}=await import('../arcade-throws/proof.mjs')
  // Use one transaction for the candidate, both money modes and nonfinancial Arcade.
  console.log(sql.slice(0,sql.lastIndexOf('rollback;'))+
   arcadeProof.slice(arcadeProof.indexOf('do $proof$'),arcadeProof.indexOf('rollback;'))+
   "rollback;select 'PASS' as bullseye_height,(select count(*) from public.profiles where username like 'Darts proof %' or username like 'Throws proof %') as proof_users,to_regprocedure('private.darts_height_input(jsonb)') is not null as installed;")
 }else if(process.argv.includes('--scores')){
  console.log(sql.slice(0,sql.lastIndexOf('rollback;'))+
   "rollback;select 'PASS' as bullseye_scores,(select count(*) from public.profiles where username like 'Darts proof %') as proof_users, strpos(pg_get_functiondef('public.delayed_home(uuid)'::regprocedure),'The completed card')>0 as installed;")
 }else console.log(sql)
}
