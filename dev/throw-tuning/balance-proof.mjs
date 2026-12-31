// Print one transaction for the hosted rollback, before and after installation.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
const read=p=>readFileSync(p,'utf8')
const fixture=path=>execFileSync(process.execPath,[path],{encoding:'utf8'}).replaceAll('\r','')
const previous=fixture('dev/frolf/shot-modes-proof.mjs')
const bowling=fixture('dev/arcade-throws/proof.mjs')
const migration=process.argv.includes('--candidate')?read('supabase/migrations/20261231224653_roll_frolf_balance.sql'):''
const activate=read('supabase/hill-country/activate-roll-frolf.sql')
const cut=previous.indexOf('savepoint links_live;')
assert(cut>0&&previous.includes('late replay after fresh consent')&&previous.includes('rollback;'))
const games=previous.slice(cut,previous.lastIndexOf('rollback;'))
  .replaceAll('bag/6','bag/7')
  .replaceAll("'difficulty','hard',",'')
  .replace('"difficulty":"hard","version":"ptown-frolf/1"','"version":"ptown-frolf/1"')
  .replace("outrow#>>'{state,h,round,difficulty}'='easy'","outrow#>>'{state,h,round,difficulty}'='hard'")
  .replace(" set local role authenticated;",`
 set local role authenticated;
 update public.game_defaults set frolf_difficulty='easy' where game_type='frolf';
 if found then raise exception 'non-admin difficulty change';end if;`)
const variant='Ten-pin',game='bowling',actor=randomUUID(),calls=[]
let row
async function rpc(_,cmd){
 if(cmd.p_op==='state')return row
 calls.push(cmd)
 row={id:row?.id??randomUUID(),game,user_id:actor,ruleset:cmd.p_state.ruleset,state:cmd.p_state,
   status:cmd.p_state.complete?'completed':'active',revision:calls.length-1}
 return row
}
const send=cmd=>arcadeThrows(rpc,actor,{game,requestId:randomUUID(),controls:3,...cmd})
await send({op:'start',variant})
while(row.status==='active'){
 assert(calls.length<=21)
 await send({op:'throw',id:row.id,seq:row.revision,input:{start:6,aim:15,powerMs:910,hookMs:824}})
}
const cases=[{game,variant,calls,version:'bowling/3',score:row.state.card.total}]
const harness=bowling.slice(bowling.indexOf('do $proof$'),bowling.indexOf('rollback;'))
assert(harness.includes('financial contamination')&&harness.includes('late replay'))
const current=harness.replace(/\$cases\$.*?\$cases\$/s,() => '$cases$'+JSON.stringify(cases)+'$cases$')
 .replaceAll("g||'/2'","g||'/3'").replace('total<>7','total<>1')
 .replace('  for item in select',`
  begin
    perform public.arcade_throw_step(a,'bowling','start',null,gen_random_uuid(),null,
      '{"variant":"Ten-pin"}','{"variant":"Ten-pin","ruleset":"bowling/2","card":{}}');
    raise exception 'legacy start';
  exception when others then if sqlerrm<>'arcade:stale_action' then raise;end if;end;
  for item in select`)
console.log(`begin;
set local statement_timeout='55s';
set local jit=off;
${migration}
do $closed$
begin
 if ${process.argv.includes('--candidate')} and
   ((select roller_flight from private.links_admission where singleton) or
    (select enabled from private.arcade_rulesets where id='bowling/3'))
 then raise exception 'migration opened admissions';end if;
end $closed$;
update private.links_admission set roller_flight=false where singleton;
update private.arcade_rulesets set enabled=false where id in ('bowling/3','darts/3');
savepoint earlier;
${harness}
rollback to earlier;
${previous.slice(previous.indexOf('update private.links_admission'),cut)}
${activate}
do $levels$
declare level text; saved jsonb; expected jsonb;
begin
 foreach level in array array['medium','easy','hard'] loop
   update public.game_defaults set frolf_difficulty=level where game_type='frolf';
   expected:=jsonb_build_object('difficulty',level,'discFlight','bag/7');
   if private.frolf_profile('{}',false)<>expected or private.frolf_profile('{"difficulty":"easy"}',false)<>expected
     or (saved is not null and private.frolf_profile(saved,true) is distinct from saved)
     or private.frolf_profile('{"discFlight":"bag/6","difficulty":"easy"}',true)->>'difficulty'<>'easy'
     then raise exception 'difficulty freeze';end if;
   saved:=expected;
 end loop;
 begin
   perform private.frolf_profile(saved,false);
   raise exception 'profile spoof';
 exception when others then if sqlerrm<>'frolf:profile' then raise;end if;end;
end $levels$;
${current}
${games}
rollback;
select 'PASS' as roll_frolf_balance,
 (select count(*) from auth.users where id='${actor}') as remaining_users;`)
