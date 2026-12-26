// Exercise both money modes using the same sealed Async rollback scenarios.
import {readFileSync} from 'node:fs'
import {linksProof} from './real-money-proof.mjs'
import assert from 'node:assert/strict'

const migration='supabase/migrations/20261226210656_links_hole_review.sql'
const mode=process.argv[2]
assert.ok(['--candidate','--installed'].includes(mode))
const asyncPart=sql=>{
  const start=sql.indexOf('savepoint links_async;')
  const end=sql.indexOf('rollback to savepoint links_async;')
  assert.ok(start>=0&&end>start)
  return sql.slice(start,end)+'rollback to savepoint links_async;'
}
const play=asyncPart(readFileSync('supabase/hill-country/mount-hawley-rollback.sql','utf8'))
  .replace("private.links_saved_flight(r->'config')","jsonb_build_object('flight',r#>'{config,flight}')")
console.log([
 'begin;', "set local lock_timeout='1500ms'; set local statement_timeout='40s';",
 mode==='--candidate'?readFileSync(migration,'utf8'):'',
 'update private.links_admission set links_real=false,terrain_flight=true where singleton;',
 play,
 'update private.links_admission set links_real=true where singleton;',
 asyncPart(linksProof()),
 "rollback; select 'PASS' as both_money_modes,to_regprocedure('private.links_hole_paired(private.delayed_children,integer)') is not null as installed,(select count(*) from public.profiles where username like 'Links proof %') as proof_users;"
].join('\n'))
