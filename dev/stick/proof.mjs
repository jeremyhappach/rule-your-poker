import fs from 'node:fs'
import assert from 'node:assert/strict'
import {play,rack} from '../../src/lib/stick/engine.mjs'
export const migration='supabase/migrations/20261228213451_stick_seven_foot.sql'

// Synthetic table positions exercise both possible winners under the real reducer.
export function casesFor(mode){
 return ['clean','loss','expiry','abandoned'].map(kind=>{
  const balls=Array(16).fill(null)
  balls[0]=[500,500];balls[8]=[250,250];balls[12]=[760,1100]
  const before={balls,groups:['SOLIDS','STRIPES'],breaking:false,hand:null}
  const input={action:'shot',angle:-Math.PI*.75,power:.24,spin:[0,0],call:{ball:8,pocket:kind==='loss'?1:0,route:[8]}}
  const result=play(before,0,input,'12345678')
  assert.equal(result.won,kind==='loss'?1:0)
  const cmds=[{input,play:{...result,before}}]
  if(mode==='async'&&kind!=='abandoned')cmds.push({submit:true})
  return {kind,cmds,before}
 })
}
export function proof(candidate){
 const vectors=Object.fromEntries(['live','async'].map(m=>[m,casesFor(m)]))
 const start=rack('12345678'),input={action:'shot',angle:-Math.PI/2,power:1,spin:[0,0]}
 const practice={input,play:{before:start,...play(start,0,input,'12345678',true)}}
 return ['begin;', "set local lock_timeout='1500ms';set local statement_timeout='30s';",
  candidate?fs.readFileSync(migration,'utf8'):'',
  fs.readFileSync('dev/stick/activate-seven.sql','utf8'),
  fs.readFileSync('dev/stick/rollback.sql','utf8').replace('STICK_CASES',JSON.stringify(vectors)).replace('MIXED_CASES',JSON.stringify(vectors.async.slice(0,2))).replace('PRACTICE_CASE',JSON.stringify(practice))
   .replace('NEXT_RACK',JSON.stringify({input:{action:'rerack'},play:{before:practice.play.board,...play(practice.play.board,0,{action:'rerack'},'23456789',true)}})),
  "rollback; select 'PASS' as stick, to_regprocedure('public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)') is not null as installed, (select count(*) from public.profiles where username like 'Stick proof %') as proof_users;"].join('\n')
}
if(process.argv.includes('--candidate')||process.argv.includes('--installed'))console.log(proof(process.argv.includes('--candidate')))
