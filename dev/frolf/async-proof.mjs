// Reuse Links' sealed-card, recovery and atomic ledger assertions verbatim
// except for the frozen Bradley card, variable amount and real postings.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {discConfig} from '../../src/lib/frolf/identity.mjs'

const read=path=>readFileSync(path,'utf8').replaceAll('\r','')
const migration=read('supabase/migrations/20270101172729_frolf_async_stakes_and_hole_review.sql')
const activate=read('supabase/hill-country/activate-frolf-async.sql')
const fixture=read('supabase/hill-country/mount-hawley-rollback.sql')
const cfg=discConfig(3,'back')
function cases(cash,stake){
  let sql=fixture.slice(fixture.indexOf('savepoint links_async;'),fixture.lastIndexOf('rollback;'))
  function patch(anchor,replacement){
    assert.equal(sql.split(anchor).length,2,'Check Links fixture near '+anchor)
    sql=sql.replace(anchor,()=>replacement)
  }
  function section(start,end,text){
    const i=sql.indexOf(start),j=sql.indexOf(end,i)
    assert(i>=0&&j>i)
    patch(sql.slice(i,j),text)
  }
  section("games jsonb:='","';mixed jsonb","games jsonb:='"+JSON.stringify([{game:'hill-country',stake,config:cfg}]))
  patch("card:=jsonb_build_object('done'","card:=jsonb_build_object('rules','ptown-frolf/1','done'")
  section("'teeIndex',1,'round',",";\n fp:=",
    "'teeIndex',0,'round',(r->'config')-array['version','course','tee','pin'])))))")
  section("perform pg_temp.links_ok(public.delayed_capabilities()", "perform pg_temp.links_ok(not has_function_privilege",`
 perform pg_temp.links_ok(public.delayed_capabilities()->'games' @> '[{"id":"hill-country","stake":5,"fixedStake":true,"frolfAsync":true}]'
   and not private.links_real_course(games#>'{0,config}'),'separate Async capability, Live excluded');
 `)
  section('for scenario in 1..3 loop',"perform pg_temp.links_new(games,'cancel')",`
 for scenario in 1..5 loop
   rejected:=false;
   begin
     perform public.delayed_create(gen_random_uuid(),b,${cash},case scenario
       when 1 then jsonb_set(games,'{0,stake}','0')
       when 2 then jsonb_set(games,'{0,stake}','10000')
       when 3 then jsonb_set(games,'{0,stake}','2.5')
       when 4 then jsonb_set(games,'{0,config,version}','"ptown-golf/1"')
       else '[{"game":"hill-country","stake":6}]'::jsonb end);
   exception when others then
     if sqlerrm not in ('delayed:invalid_child','delayed:links_play_chips_only','delayed:unsupported_configuration','links:course') then raise;end if;
     rejected:=true;
   end;
   perform pg_temp.links_ok(rejected,'bad stake, identity or variable Links');
 end loop;
 `)
  section("perform pg_temp.links_ok((select config#>>'{flight,version}'","req:=gen_random_uuid();",`
  perform pg_temp.links_ok((select stake=${stake} and config#>>'{discFlight}'='bag/7' and config->>'woods'='park/lower-910'
    and private.links_round(config,true)=config from private.delayed_children where id=d),'frozen terms');
  if scenario=1 then update private.links_admission set frolf_async=false where singleton;end if;
  `)
  section("perform pg_temp.links_ok(public.delayed_review_begin(e)#>'{board,h,round,flight}'","perform public.delayed_review_checkpoint(e,320);",`
     perform pg_temp.links_ok(public.delayed_review_begin(e)#>>'{board,h,round,discFlight}'='bag/7','paired frozen replay');
     `)
  patch("next_m:=pg_temp.links_new(games,'accept');",`
   update private.links_admission set frolf_async=true where singleton;
   next_m:=pg_temp.links_new(jsonb_set(games,'{0,stake}','17'),'accept');`)
  patch("when 2 then -5 when 3 then 0 when 5 then 0 else 5",`when 2 then -${stake} when 3 then 0 when 5 then 0 else ${stake}`)
  patch("transfers#>>'{0,amount}'='5'",`transfers#>>'{0,amount}'='${stake}'`)
  for(const sign of ['-',''])patch('chips='+sign+'5','chips='+sign+stake)
  if(cash){
    sql=sql.replaceAll('delayed_create(req,b,false,games)','delayed_create(req,b,true,games)')
    patch("status='session_ended' and not real_money","status='session_ended' and real_money")
    patch("and not exists(select from public.player_transactions where source_game_id=m)",`
    and (select count(*)=2 and sum(amount)=0 and bool_and(amount=case profile_id when a then delta when b then -delta end)
         from public.player_transactions where source_game_id=m and transaction_type='SessionResult')`)
  }
  return sql
}
const candidate=process.argv.includes('--candidate')
console.log(`begin;
set local statement_timeout='50s';
set local jit=off;
${candidate?migration:''}
do $guard$
declare cfg jsonb:='${JSON.stringify(cfg)}';
begin
 if ${candidate} and (select frolf_async from private.links_admission where singleton) then raise exception 'premature activation';end if;
 update private.links_admission set frolf_async=false where singleton;
 if private.async_course_offer(cfg,5,true) or private.async_course_offer(cfg,7,false)
   or not private.async_course_offer(cfg,5,false) then raise exception 'closed offer';end if;
end $guard$;
${activate}
${cases(false,9)}
${cases(true,13)}
rollback;
select 'PASS' as frolf_async,to_regprocedure('private.frolf_async_round(jsonb)') is not null as installed,
 (select count(*) from public.profiles where username like 'Links proof %') as proof_users;`)
