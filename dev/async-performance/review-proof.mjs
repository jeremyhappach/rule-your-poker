// Print one rollback transaction. Reuse the canonical six settlement and
// replay scenarios for both courses, with their current admission versions.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'

const mode=process.argv[2]
assert.ok(['--candidate','--installed'].includes(mode))
const read=path=>readFileSync(path,'utf8')
const generate=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8'}).replaceAll('\r','')
function cases(sql,start){
  const first=sql.indexOf(start),last=sql.lastIndexOf('rollback;')
  assert.ok(first>=0&&first<last)
  return sql.slice(first,last)
}
const migration=mode==='--candidate'?read('supabase/migrations/20270101231000_async_review_latency.sql'):''
const links=cases(generate('dev/hill-country/hole-review-proof.mjs','--installed'),'update private.links_admission')
  .replaceAll("'terrain/2'","'terrain/7'")
const frolf=cases(generate('dev/frolf/async-proof.mjs'),'do $guard$')
  .replaceAll("'bag/7'","'bag/8'")
const ack='perform public.delayed_finale_ack(m);perform public.delayed_finale_ack(m);'
const fixtures=(links+'\n'+frolf).replaceAll(ack,`perform pg_temp.links_ok(exists(select from private.async_match_attention(a,m) where result_keys[1] like 'finale:%'),'unseen finale remains actionable');
   ${ack}
   perform pg_temp.links_ok(exists(select from private.async_match_attention(a,m) where cardinality(result_keys)=0),'seen finale clears after duplicate ack');`)
assert.equal(fixtures.split('unseen finale').length,5)
assert.doesNotMatch(fixtures,/^\s*(commit|rollback)\s*;/im)

console.log(`begin;
set local lock_timeout='1200ms';
set local statement_timeout='45s';
set local jit=off;
${migration}
${migration}
-- The Links fixture checks the older closed Frolf offer first. The Frolf
-- fixture then exercises its own closed and open gates in this transaction.
update private.links_admission set frolf_async=false where singleton;
${fixtures}
rollback;
select 'PASS' as both_courses_both_money_modes,
 (select count(*) from public.profiles where username like 'Links proof %') as proof_users;`)
