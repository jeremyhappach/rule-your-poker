// Generate real server commands, then replay them inside one hosted rollback.
// Run with Node 24, including the --candidate flag only before installation.
import {randomUUID as uuid} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {sectors} from '../../src/lib/darts/board.mjs'

const migration = readdirSync('supabase/migrations').find(f=>f.endsWith('_arcade_bullseye_ptown_roll.sql'))
const player=uuid()
const cases=[]
async function capture(game,variant,inputs,score) {
  const calls=[]
  let row
  const rpc=async(name,args)=>{
    assert.equal(name,'arcade_throw_step')
    if(args.p_op==='state')return row
    calls.push(args)
    row={id:row?.id??uuid(),game,user_id:player,ruleset:game+'/1',state:args.p_state,
      status:args.p_state.complete?'completed':'active',revision:row?row.revision+1:0}
    return row
  }
  await arcadeThrows(rpc,player,{op:'start',requestId:uuid(),game,variant})
  for (const [seq,input] of inputs.entries()) {
    await arcadeThrows(rpc,player,{op:'throw',requestId:uuid(),game,id:row.id,seq,input})
  }
  assert.equal(row.status,'completed')
  cases.push({game,variant,score,calls})
}
const strike={start:6,aim:2,powerMs:1070,hookMs:725}
const dart=(n,r=103)=>({x:Math.round(Math.sin(sectors.indexOf(n)*Math.PI/10)*r),
  y:Math.round(-Math.cos(sectors.indexOf(n)*Math.PI/10)*r),releaseMs:650})
await capture('bowling','Ten-pin',Array(12).fill(strike),300)
await capture('bowling','Ten-pin',Array(20).fill({...strike,aim:22}),0)
await capture('darts','501',[...Array(7).fill(dart(20)),dart(19),dart(12,166)],9)
await capture('darts','301',[...Array(4).fill(dart(20)),dart(11,70),dart(20,182),dart(25,0)],7)
await capture('darts','Cricket',[...[20,19,18,17,16,15].map(n=>dart(n)),dart(25,0),{x:0,y:10,releaseMs:650}],8)

console.log(`begin;
set local statement_timeout='25s';
${process.argv.includes('--candidate')?readFileSync('supabase/migrations/'+migration,'utf8'):''}
do $proof$
declare
  a uuid:='${player}'; b uuid:=gen_random_uuid(); who uuid;
  item jsonb; cmd jsonb; r jsonb; board jsonb; rid uuid; prior uuid;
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
        if rid=prior or (r->>'revision')::int<>0 then raise exception 'bad successor';end if;
        if public.arcade_throw_step(a,g,'start',null,req,null,cmd->'p_input',cmd->'p_state')<>r then raise exception 'start replay';end if;
        rejected:=false;
        begin perform public.arcade_throw_step(b,g,'state',rid,null,null,null,null);
        exception when others then rejected:=sqlerrm='arcade:not_found';end;
        if not rejected then raise exception 'wrong owner';end if;
        continue;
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
      if r is distinct from public.arcade_throw_step(a,g,'throw',rid,req,n,cmd->'p_input',cmd->'p_state')
        or r is distinct from public.arcade_throw_step(a,g,'state',rid,null,null,null,null)
        or (r->>'revision')::int<>n+1 then raise exception 'replay or reconnect';end if;
      rejected:=false;
      begin perform public.arcade_throw_step(a,g,'throw',rid,gen_random_uuid(),n,cmd->'p_input',cmd->'p_state');
      exception when others then rejected:=sqlerrm='arcade:stale_action';end;
      if not rejected then raise exception 'stale write';end if;
      n:=n+1;
    end loop;
    board:=public.arcade_throw_step(a,g,'leaderboard',rid,null,null,jsonb_build_object('variant',v,'window','all'),null);
    if (board#>>'{result,score}')::int is distinct from (item->>'score')::int or r->>'status'<>'completed'
      or (select count(*) from private.arcade_results where run_id=rid)<>1
      or (select count(*) from private.arcade_command_receipts where run_id=rid)<>n+1
      or (select revision from public.arcade_revisions where run_id=rid)<>n then raise exception 'terminal %',v;end if;
    if exists(select from public.players where user_id=a) or exists(select from public.game_results where dealer_game_id=rid)
      or exists(select from public.gameplay_transfer_batches where dealer_game_id=rid)
      or exists(select from public.session_player_snapshots where user_id=a) then raise exception 'financial contamination';end if;
    prior:=rid;total:=total+1;
  end loop;
  if total<>5 then raise exception 'missing game';end if;
  r:=public.arcade_throw_step(a,g,'start',null,gen_random_uuid(),null,jsonb_build_object('variant',v),
    jsonb_build_object('variant',v,'card','{}'::jsonb));
  rid:=(r->>'id')::uuid;
  perform public.arcade_throw_step(a,g,'throw',prior,req,n-1,cmd->'p_input',cmd->'p_state');
  if (select revision from private.arcade_runs where id=rid)<>0 then raise exception 'late replay';end if;
  perform public.arcade_throw_step(a,g,'abandon',rid,gen_random_uuid(),0,null,null);
  if exists(select from private.arcade_results where run_id=rid) then raise exception 'abandon';end if;
end $proof$;
rollback;
select 'passed' as throws_proof, (select count(*) from auth.users where id='${player}') as remaining_users,
  to_regprocedure('public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)') is not null as installed;`)
