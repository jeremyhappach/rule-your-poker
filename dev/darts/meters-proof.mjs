// Generate one rollback transaction for both sides of the release switch.
import {readFileSync,readdirSync} from 'node:fs'
import {throwsFor} from './money-proof.mjs'
import {arcadeProof} from '../arcade-throws/proof.mjs'
import {deliver} from '../../src/lib/darts/meters.mjs'
import {start,winner} from '../../src/lib/darts/rules.mjs'
import assert from 'node:assert/strict'

const dir='supabase/migrations/'
const migration=readFileSync(dir+readdirSync(dir).find(f=>f.endsWith('_bullseye_tap_delivery.sql')),'utf8')
const read=path=>readFileSync('supabase/hill-country/'+path,'utf8')
const formats=['301','501','Cricket']
function vectors(variant,solo=false){
 const rules={variant,heightMs:1040,aimMs:940}
 const plan=throwsFor(variant).cmds.filter(c=>c.input&&c.side===0).map(c=>c.input)
 const cmds=[],cards=[start(variant),start(variant)]
 let side=0
 while(plan.length){
  const timeout=cmds.length===0?'height':cmds.length===2?'aim':null
  // Replay the reported Cricket visit with a delayed third dart, using
  // synthetic identities and the shared scorer for all three adapters.
  const reproduce=variant==='Cricket' && !side && cards[0].visit===2
  const delayed=reproduce && cards[0].thrown===2
  const target=delayed?{x:0,y:-130}:timeout||side||cmds.length===1||reproduce?{x:0,y:185}:plan.shift()
  const {x,y}=target
  const lock={x,y,verticalMs:delayed?822:Math.round(520-y*520/196)}
  const input={...lock,horizontalMs:delayed?1418:Math.round(470+x*470/196)}
  const play=deliver(rules,cards[side],solo?undefined:cards[1-side],lock,input)
  cards[side]=play.card
  if(delayed)assert.deepEqual([play.shot.hit.label,play.shot.marks,play.shot.dart],['20',1,3])
  cmds.push({side,input,play,timeout,delayed})
  if(!solo&&play.end&&plan.length){side=1-side;cmds.push({side,review:true})}
 }
 assert.equal(winner(variant,cards),0)
 return {variant,cmds,start:{variant,ruleset:'darts/3',card:start(variant),complete:false,open:[],last:[]}}
}
const money=read('darts-money-rollback.sql')
const setup=money.slice(0,money.indexOf('do $test$'))
const timed=money.slice(money.indexOf('do $test$')).replace('DART_CASES',JSON.stringify(formats.map(v=>vectors(v))))
const solo=read('darts-meters-rollback.sql').replace('SOLO_CASES',JSON.stringify(formats.map(v=>vectors(v,true))))
export const proof=[
 "begin;set local statement_timeout='35s';set local lock_timeout='1500ms';",
 process.argv.includes('--candidate')?migration:'',
 "update private.arcade_rulesets set enabled=false where id in ('darts/3','bowling/3');",
 setup,solo.slice(0,solo.indexOf('do $solo$')),
 "update private.arcade_rulesets set enabled=true where id='darts/3';",
 "update public.game_defaults set darts_meter_speed=100 where game_type='darts';",timed,
 "update private.arcade_rulesets set enabled=false where id='darts/3';",
 arcadeProof.slice(arcadeProof.indexOf('do $proof$'),arcadeProof.indexOf('rollback;')),
 "update private.arcade_rulesets set enabled=true where id='darts/3';",
 solo.slice(solo.indexOf('do $solo$')),
 "rollback; select 'PASS' as bullseye_meters,(select count(*) from public.profiles where username like 'Darts proof %' or username like 'Throws proof %') as proof_users,(select enabled from private.arcade_rulesets where id='darts/3') as active;"
].join('\n')
if(import.meta.main)console.log(proof)
