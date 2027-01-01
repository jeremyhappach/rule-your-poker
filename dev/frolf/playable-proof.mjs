// The qualified Frolf settlement suite with real, service-built lock and
// expiry cards. Never commit its synthetic identities or activation.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {create,apply,recover,due} from '../../server/hillCountry/game.mjs'
import {bradley} from '../../server/frolf/competition.mjs'
import {COMMITTED_FLIGHT,starterBag} from '../../src/lib/frolf/discs.mjs'
import {LOWER_910} from '../../src/lib/frolf/identity.mjs'
const previous=execFileSync(process.execPath,['dev/throw-tuning/balance-proof.mjs'],{encoding:'utf8'}).replaceAll('\r','')
const migration=process.argv.includes('--candidate')?readFileSync('supabase/migrations/20270101172143_frolf_playable_throws.sql','utf8'):''
const user=randomUUID(),id=randomUUID(),key=randomUUID()
const game=create(id,user,'arcade',bradley,0,0,0,9,{rounds:3,side:'back',difficulty:'hard',discFlight:COMMITTED_FLIGHT,woods:LOWER_910,loft:'angle/1',putt:'fixed/2'})
const club={disc:'panther',style:'backhand',shotMode:'approach',angle:0,loft:0,bag:starterBag.map(d=>d==='roc'?'panther':d)}
apply(game,user,{id,op:'begin',key,seq:0,club,aim:0,hole:10,powerTap:800},1000)
const attempt=JSON.stringify(game.cards[0].attempt)
recover(game,due(game))
const fallback=game.cards[0]
assert.equal(fallback.shots[0].error,-1)
assert(!fallback.done)
const lock=(at)=>`('${attempt}'::jsonb||jsonb_build_object('due',${at}))`
const scored=at=>`jsonb_set('${JSON.stringify(fallback)}'::jsonb,'{shots,0,at}',to_jsonb(${at}))||jsonb_build_object('ready',${at}+${fallback.shots[0].ms})`
let games=previous.slice(previous.indexOf('savepoint links_live;'),previous.lastIndexOf('rollback;')).replaceAll('bag/7','bag/8')
// The Async paired-review migration seals an unplayed hole even after a
// timeout. Prove the installed review contract without changing its policy.
const review="  if scenario<>5 then\n   select id into strict e from private.delayed_current_review_events"
assert.equal(games.split(review).length,2)
games=games.replace(review,`  if scenario=4 and to_regprocedure('private.frolf_async_round(jsonb)') is not null then
   select id into strict e from private.delayed_current_review_events where child_id=d and actor=a and round=1 and kind='attempt';
   rejected:=false;
   begin perform public.delayed_review_begin(e);
   exception when insufficient_privilege then rejected:=true;end;
   perform pg_temp.links_ok(rejected and not exists(select from jsonb_array_elements(public.delayed_reviews(d)->'events') t
     where t->>'kind'='attempt') and public.delayed_home(m)#>'{lineup,0,holeResults}'='[]','timeout cannot unlock unplayed hole');
  elsif scenario<>5 then
   select id into strict e from private.delayed_current_review_events`)
const arcade='    outrow:=public.arcade_hill_country(u,\'commit\',rid,v,rev,next_state,s);'
const asyncStart='    req:=gen_random_uuid(); rev:=rev+2;'
assert(games.includes(arcade)&&games.includes(asyncStart)&&games.includes('late replay after fresh consent'))
games=games.replace(arcade,`
    begin
      next_state:=jsonb_set(s,'{cards,0,attempt}',${lock('ms+3000')});
      missed:=jsonb_set(s,'{cards,0}',${scored('ms+3000')});
      begin
        perform public.arcade_hill_country(u,'commit',rid,v,rev,next_state,s);
        raise exception 'accepted empty fallback';
      exception when others then if sqlerrm<>'frolf:invalid_power_lock' then raise;end if;end;
      perform public.arcade_hill_country(u,'commit',rid,v,rev,next_state,missed);
      update private.hill_arcade_runs set due_ms=0,revision=revision+1 where id=rid;
      outrow:=public.arcade_hill_country(u,'read',rid,v,null,null,null);
      perform pg_temp.links_assert(outrow->'state'=missed and (outrow->>'revision')::bigint=rev+3,'offline stroke');
      perform pg_temp.links_assert(public.arcade_hill_country(u,'read',rid,v,null,null,null)->'state'=missed,'single expiry');
      raise exception sqlstate 'PT001';
    exception when sqlstate 'PT001' then null;end;
    next_state:=jsonb_set(s,'{cards,0,attempt}',jsonb_build_object('key',gen_random_uuid(),'due',ms+3000,'at',ms,'club',0,'aim',0));
${arcade}`).replace(asyncStart,`
    req:='${key}'; rev:=rev+2;
    pending:=jsonb_set(original,'{card,attempt}',${lock('ms')})||jsonb_build_object('deadline',ms,'timeout',
      original||jsonb_build_object('card',${scored('ms')},'score',1));
    fp:=jsonb_build_object('child',child,'revision',rev,'segment',r->'segment','intent',jsonb_build_object('type','begin','key',req));
    result:=public.delayed_sealed_commit(child,person,rev,jsonb_set(s,'{board}',pending),'action',ms,false,req,fp);
    perform pg_temp.links_ok(result->>'outcome'='committed','sealed power');
    s:=jsonb_set(result#>'{record,state}','{board}',public.delayed_board_core('hill-country','reduce',r->'config',0,pending,'tick',null,ms));
    result:=public.delayed_sealed_commit(child,person,rev+1,s,'tick',ms,false);
    perform pg_temp.links_ok(result->>'outcome'='committed' and result#>>'{record,state,board,card,score}'='1','sealed expiry');
    raise exception sqlstate 'PT001';
  exception when sqlstate 'PT001' then null;end;
  begin
    rev:=(r->>'revision')::bigint;
${asyncStart}`)
console.log(`begin;
set local statement_timeout='55s';
set local jit=off;
${migration}
update private.links_admission set committed_throws=true where singleton;
${previous.slice(previous.indexOf('do $levels$'),previous.indexOf('end $levels$;')+13).replaceAll('bag/7','bag/8').replaceAll('bag/6','bag/7')}
${games}
rollback;
select 'PASS' as playable_throws;`)
