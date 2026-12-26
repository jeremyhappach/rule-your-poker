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
 const cards=[start(variant),start(variant)],cmds=[]
 let side=0
 while(plan.length){
  const input=side?aim(20,185):plan.shift()
  const play=deliver(variant,cards[side],cards[1-side],input)
  cards[side]=play.card
  cmds.push({side,input,play})
  if(play.end&&plan.length){side=1-side;cmds.push({side,review:true})}
 }
 assert.equal(winner(variant,cards),0)
 return {variant,cmds}
}
export const migration='supabase/migrations/20261226182034_bullseye_links_real_money.sql'
export function proof(candidate){
 const cases=['301','501','Cricket'].map(throwsFor)
 return ['begin;', "set local lock_timeout='1500ms';set local statement_timeout='30s';",
  candidate?readFileSync(migration,'utf8'):'',
  linksProof(),readFileSync('supabase/hill-country/darts-money-rollback.sql','utf8').replace('DART_CASES',JSON.stringify(cases)),
  "rollback; select 'PASS' as links_and_darts, to_regprocedure('public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)') is not null as installed, (select count(*) from public.profiles where username like 'Darts proof %' or username like 'Links proof %') as proof_users;"].join('\n')
}
if(process.argv.includes('--candidate')||process.argv.includes('--installed'))console.log(proof(process.argv.includes('--candidate')))
