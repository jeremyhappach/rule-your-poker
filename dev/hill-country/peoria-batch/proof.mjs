// Extend the Olmos rollback proof, including its live and async play-money
// and real-money fixtures. No synthetic session or change of flags survives.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {peoriaArea,OLMOS} from '../../../src/lib/hillCountry/rounds.mjs'

const sql=execFileSync(process.execPath,['dev/hill-country/olmos/proof.mjs'],{encoding:'utf8'})
const body=sql.slice(sql.indexOf('do $routes$'),sql.lastIndexOf('rollback;'))
assert(body.startsWith('do $routes$')&&body.includes('savepoint links_live;')&&body.includes('set links_real=true'))
const opening='private.peoria_area_opening(text,integer,jsonb,integer)'
console.log("begin; set local lock_timeout='1500ms'; set local statement_timeout='65s';")
if(process.argv.includes('--candidate'))console.log(readFileSync('supabase/migrations/20261229171448_links_peoria_four_courses.sql','utf8'))
// Each course can run in a separate rollback transaction within connector time limits.
const selected=process.argv.find(arg=>arg.startsWith('--course='))
const courses=selected?peoriaArea.filter(c=>c.id===selected.slice(9)):peoriaArea
assert(courses.length,'Unknown course')
for(const {hash,tee} of courses){
 const fixture=body.replaceAll(OLMOS,hash)
   .replaceAll('private.olmos_template(integer,integer)',opening)
   .replaceAll('private.olmos_opening(integer,jsonb,integer)',opening)
   .replaceAll('private.olmos_opening(0,',"private.peoria_area_opening('"+hash+"',0,")
   .replaceAll("'Blue'","'"+tee+"'").replaceAll('Invalid Blue','Invalid '+tee)
   .replaceAll("'terrain/4'","'terrain/5'")
   .replaceAll('ball_spin=true,links_real=false','ball_spin=true,putting_break=true,links_real=false')
 assert(!fixture.includes('private.olmos_'))
 console.log('savepoint course_proof;')
 console.log(fixture)
 console.log('rollback to savepoint course_proof;')
}
console.log("rollback; select 'PASS' as four_courses,to_regprocedure('"+opening+"') is not null as installed,count(*) as leaked_users from public.profiles where username like 'Links proof %';")
