// Generate real server commands, then replay them inside one hosted rollback.
// Run with Node 24, including the --candidate flag only before installation.
import {randomUUID as uuid} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {sectors} from '../../src/lib/darts/board.mjs'

import * as originalDarts from '../../src/lib/darts/rules.mjs'
import * as originalBowling from '../../src/lib/bowling/rules.mjs'
const migration=readdirSync('supabase/migrations').find(f=>f.endsWith('_bullseye_height_lock.sql'))
const candidate=migration?'supabase/migrations/'+migration:'test-results/bullseye_height_lock.sql'
const player=uuid()
const cases=[]
async function capture(game,variant,inputs,score,legacy=false) {
  const calls=[]
  let row
  const rpc=async(name,args)=>{
    assert.equal(name,'arcade_throw_step')
    if(args.p_op==='state')return row
    calls.push(args)
    const state=args.p_op==='height'?{...row.state,heightLock:args.p_input}:args.p_state
    row={id:row?.id??uuid(),game,user_id:player,ruleset:row?.ruleset??state.ruleset??game+'/1',state,
      status:state.complete?'completed':'active',revision:row?row.revision+1:0}
    return row
  }
  if(legacy){
    const original=game==='bowling'?originalBowling:originalDarts
    await rpc('arcade_throw_step',{p_op:'start',p_request:uuid(),p_input:{variant},
      p_state:{variant,card:original.start(variant),open:[],last:[],complete:false}})
  }else await arcadeThrows(rpc,player,{op:'start',requestId:uuid(),game,variant,controls:2})
  for (const input of inputs) {
    if(game==='darts'&&!legacy){
      const {horizontalMs,...lock}=input
      await arcadeThrows(rpc,player,{op:'height',requestId:uuid(),game,id:row.id,seq:row.revision,input:lock,controls:2})
    }
    await arcadeThrows(rpc,player,{op:'throw',requestId:uuid(),game,id:row.id,seq:row.revision,input,controls:2})
  }
  assert.equal(row.status,'completed')
  assert.equal(row.ruleset,game+(legacy?'/1':'/2'))
  assert.equal(row.state.card.darts??row.state.card.total,score)
  cases.push({game,variant,score,calls,version:row.ruleset})
}
const strike={start:6,aim:2,powerMs:846,hookMs:515}
function dart(n,r=103){
  const angle=sectors.indexOf(n)*Math.PI/10
  const x=Math.round(Math.sin(angle)*r),y=Math.round(-Math.cos(angle)*r)
  return {x,y,verticalMs:Math.round(520+Math.abs(y)*520/196),horizontalMs:Math.round(470+Math.abs(x)*470/196)}
}
await capture('bowling','Ten-pin',Array(12).fill({...strike,powerMs:1070,hookMs:725}),300,true)
await capture('darts','301',[20,20,20,20,11,20,25].map((n,i)=>{
  const {x,y}=dart(n,[103,103,103,103,70,182,0][i])
  return {x,y,releaseMs:650}
}),7,true)
await capture('bowling','Ten-pin',Array(12).fill(strike),300)
await capture('bowling','Ten-pin',Array(20).fill({...strike,aim:22}),0)
await capture('darts','501',[...Array(7).fill(dart(20)),dart(19),dart(12,166)],9)
await capture('darts','301',[...Array(4).fill(dart(20)),dart(11,70),dart(20,182),dart(25,0)],7)
await capture('darts','Cricket',[...[20,19,18,17,16,15].map(n=>dart(n)),dart(25,0),dart(20,10)],8)

export const arcadeProof=`begin;
set local statement_timeout='25s';
update private.arcade_rulesets set enabled=false where id='darts/3';
${process.argv.includes('--candidate')?readFileSync(candidate,'utf8'):''}
do $proof$
declare
  a uuid:='${player}'; b uuid:=gen_random_uuid(); who uuid;
  item jsonb; cmd jsonb; r jsonb; board jsonb; rid uuid; prior uuid;
  locked jsonb; lock_id uuid; lock_rev bigint;
  g text; v text; req uuid; n int; rejected boolean; total int:=0;
  fn regprocedure:='public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)'::regprocedure;
begin
  if has_function_privilege('anon',fn,'execute') or has_function_privilege('authenticated',fn,'execute')
    or not has_function_privilege('service_role',fn,'execute') then raise exception 'grants'; end if;
  foreach who in array array[a,b] loop
    insert into auth.users(id) values(who);
    insert into public.account_access(user_id,enabled,ever_enabled) values(who,true,true)
      on conflict(user_id) do update set enabled=true,ever_enabled=true;
    insert into public.profiles(id,username,is_active) values(who,'Throws proof '||who,true)
      on conflict(id) do update set is_active=true;
  end loop;
  for item in select value from jsonb_array_elements($cases$${JSON.stringify(cases)}$cases$) loop
    g:=item->>'game'; v:=item->>'variant'; n:=0;
    for cmd in select value from jsonb_array_elements(item->'calls') loop
      req:=(cmd->>'p_request')::uuid;
      if cmd->>'p_op'='start' then
        r:=public.arcade_throw_step(a,g,'start',null,req,null,cmd->'p_input',cmd->'p_state');
        rid:=(r->>'id')::uuid;
        if rid=prior or (r->>'revision')::int<>0 or r->>'ruleset' is distinct from item->>'version' then raise exception 'bad successor';end if;
        board:=public.arcade_throw_step(a,g,'leaderboard',null,null,null,jsonb_build_object('variant',v,'ruleset',g||'/2','window','all'),null);
        if board#>>'{active,version}' is distinct from item->>'version' or board->>'version'<>g||'/2'
          or board->>'enabled'<>'true' then raise exception 'active version';end if;
        if item->>'version'=g||'/2' and total in (2,5) and exists(
          select from jsonb_array_elements(board->'rows') x where x->>'self'='true'
        ) then raise exception 'historical score leaked';end if;
        if item->>'version'=g||'/1' and public.arcade_throw_step(a,g,'start',null,gen_random_uuid(),null,
          cmd->'p_input',(cmd->'p_state')||jsonb_build_object('ruleset',g||'/2'))->>'id'<>rid::text
          then raise exception 'discarded original game';end if;
        if public.arcade_throw_step(a,g,'start',null,req,null,cmd->'p_input',cmd->'p_state')<>r then raise exception 'start replay';end if;
        rejected:=false;
        begin perform public.arcade_throw_step(b,g,'state',rid,null,null,null,null);
        exception when others then rejected:=sqlerrm='arcade:not_found';end;
        if not rejected then raise exception 'wrong owner';end if;
        continue;
      end if;
      if cmd->>'p_op'='height' then
        locked:=cmd->'p_input';lock_id:=req;lock_rev:=n;
        if n=0 then
          begin
            perform public.arcade_throw_step(a,g,'throw',rid,gen_random_uuid(),n,locked||'{"horizontalMs":0}',null);
            raise exception 'unlocked throw';
          exception when others then if sqlerrm<>'arcade:invalid_action' then raise;end if;end;
          begin
            perform public.arcade_throw_step(b,g,'height',rid,gen_random_uuid(),n,locked,null);
            raise exception 'wrong height owner';
          exception when others then if sqlerrm<>'arcade:not_found' then raise;end if;end;
        end if;
        board:=r;
        r:=public.arcade_throw_step(a,g,'height',rid,req,n,locked,null);
        if r#>'{state,heightLock}' is distinct from locked or r#>'{state,card}' is distinct from board#>'{state,card}'
          or r->'score' is distinct from board->'score' or (r->>'revision')::int<>n+1
          or r is distinct from public.arcade_throw_step(a,g,'height',rid,req,n,locked,null)
          or r is distinct from public.arcade_throw_step(a,g,'state',rid,null,null,null,null)
          then raise exception 'height recovery';end if;
        n:=n+1;
        begin
          perform public.arcade_throw_step(a,g,'height',rid,gen_random_uuid(),n,locked||'{"verticalMs":10}',null);
          raise exception 'relock';
        exception when others then if sqlerrm<>'arcade:invalid_action' then raise;end if;end;
        continue;
      end if;
      if item->>'version'='darts/2' then
        begin
          perform public.arcade_throw_step(a,g,'throw',rid,gen_random_uuid(),n,(cmd->'p_input')||'{"verticalMs":0}',cmd->'p_state');
          raise exception 'height replacement';
        exception when others then if sqlerrm<>'arcade:invalid_action' then raise;end if;end;
      end if;
      if n=0 or (item->>'version'='darts/2' and n=1) then
        rejected:=false;
        begin
          perform public.arcade_throw_step(a,g,'throw',rid,gen_random_uuid(),n,cmd->'p_input',
            (cmd->'p_state')||jsonb_build_object('ruleset',g||case when item->>'version'=g||'/1' then '/2' else '/1' end));
        exception when others then rejected:=sqlerrm='arcade:invalid_action';end;
        if not rejected then raise exception 'cross-version throw';end if;
      end if;
      if (cmd#>>'{p_state,complete}')::boolean then
        begin
          perform public.arcade_throw_step(a,g,'throw',rid,req,n,cmd->'p_input',cmd->'p_state');
          raise exception 'inject rollback' using errcode='P3030';
        exception when sqlstate 'P3030' then null;end;
        if exists(select from private.arcade_results where run_id=rid) or
          exists(select from private.arcade_command_receipts where user_id=a and request_id=req) then raise exception 'partial result';end if;
      end if;
      r:=public.arcade_throw_step(a,g,'throw',rid,req,n,cmd->'p_input',cmd->'p_state');
      if item->>'version'='darts/2' and (r#>'{state,heightLock}' is not null
        or r is distinct from public.arcade_throw_step(a,g,'height',rid,lock_id,lock_rev,locked,null))
        then raise exception 'late lock replay';end if;
      if r is distinct from public.arcade_throw_step(a,g,'throw',rid,req,n,cmd->'p_input',cmd->'p_state')
        or r is distinct from public.arcade_throw_step(a,g,'state',rid,null,null,null,null)
        or (r->>'revision')::int<>n+1 then raise exception 'replay or reconnect';end if;
      rejected:=false;
      begin perform public.arcade_throw_step(a,g,'throw',rid,gen_random_uuid(),n,cmd->'p_input',cmd->'p_state');
      exception when others then rejected:=sqlerrm='arcade:stale_action';end;
      if not rejected then raise exception 'stale write';end if;
      n:=n+1;
    end loop;
    board:=public.arcade_throw_step(a,g,'leaderboard',rid,null,null,jsonb_build_object('variant',v,'window','all','ruleset',g||'/2'),null);
    if board->>'version' is distinct from item->>'version' or not exists(
      select from jsonb_array_elements(board->'rows') x where x->>'self'='true'
    ) then raise exception 'incorrect edition for result';end if;
    if (board#>>'{result,score}')::int is distinct from (item->>'score')::int or r->>'status'<>'completed'
      or (select count(*) from private.arcade_results where run_id=rid)<>1
      or (select count(*) from private.arcade_command_receipts where run_id=rid)<>n+1+(case when item->>'version'=g||'/1' then 1 else 0 end)
      or (select revision from public.arcade_revisions where run_id=rid)<>n then raise exception 'terminal %',v;end if;
    if exists(select from public.players where user_id=a) or exists(select from public.game_results where dealer_game_id=rid)
      or exists(select from public.gameplay_transfer_batches where dealer_game_id=rid)
      or exists(select from public.session_player_snapshots where user_id=a) then raise exception 'financial contamination';end if;
    prior:=rid;total:=total+1;
  end loop;
  if total<>7 then raise exception 'missing game';end if;
  r:=public.arcade_throw_step(a,g,'start',null,gen_random_uuid(),null,jsonb_build_object('variant',v),
    jsonb_build_object('variant',v,'ruleset',g||'/2','card','{}'::jsonb));
  rid:=(r->>'id')::uuid;
  perform public.arcade_throw_step(a,g,'throw',prior,req,n-1,cmd->'p_input',cmd->'p_state');
  if (select revision from private.arcade_runs where id=rid)<>0 then raise exception 'late replay';end if;
  perform public.arcade_throw_step(a,g,'abandon',rid,gen_random_uuid(),0,null,null);
  if exists(select from private.arcade_results where run_id=rid) then raise exception 'abandon';end if;
end $proof$;
rollback;
select 'passed' as throws_proof, (select count(*) from auth.users where id='${player}') as remaining_users,
  (select count(*) from private.arcade_rulesets where id in ('darts/2','bowling/2') and enabled) as installed,
  (select max(version) from supabase_migrations.schema_migrations where name='bullseye_height_lock') as migration;`
if(import.meta.main)console.log(arcadeProof)
