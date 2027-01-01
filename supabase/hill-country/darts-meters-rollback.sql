-- Only synthetic IDs supplied by the transaction's fixture helpers.
create function pg_temp.age_meter(kind text,d uuid,elapsed int) returns void language plpgsql as $$
begin
 if kind='live' then
  update private.hill_matches set state=jsonb_set(state,'{meter,at}',to_jsonb((state#>>'{meter,at}')::bigint-elapsed)) where id=d;
 elsif kind='async' then
  update private.delayed_children set state=jsonb_set(state,'{meter,at}',to_jsonb((state#>>'{meter,at}')::bigint-elapsed)) where id=d;
 else
  update private.arcade_runs set state=jsonb_set(state,'{meter,at}',to_jsonb((state#>>'{meter,at}')::bigint-elapsed)) where id=d;
 end if;
end $$;
do $solo$
declare a uuid:=gen_random_uuid(); d uuid; item jsonb; cmd jsonb; r jsonb; before_r jsonb;
 v text; rev bigint; req uuid; next_state jsonb; visit jsonb; ht jsonb; original jsonb;
begin
 insert into auth.users(id) values(a);
 insert into public.account_access(user_id,enabled,ever_enabled) values(a,true,true)
  on conflict(user_id) do update set enabled=true,ever_enabled=true;
 insert into public.profiles(id,username,is_active) values(a,'Throws proof '||a,true) on conflict(id) do update set is_active=true;
 perform pg_temp.dart_actor(a);
 set local role authenticated;
 begin
 update public.game_defaults set darts_meter_speed=51 where game_type='darts';
 if found then raise exception 'player changed meter';end if;
 exception when insufficient_privilege then null;end;
 reset role;
 begin
  update public.game_defaults set darts_meter_speed=201 where game_type='darts';
  raise exception 'speed range';
 exception when check_violation then null;end;
 for item in select value from jsonb_array_elements($cases$SOLO_CASES$cases$) loop
  v:=item->>'variant';
  r:=public.arcade_throw_step(a,'darts','start',null,gen_random_uuid(),null,jsonb_build_object('variant',v),item->'start');
  d:=(r->>'id')::uuid;
  original:=r->'config';
  update public.game_defaults set darts_meter_speed=200 where game_type='darts';
  perform pg_temp.assert_darts(original->>'meterSpeed'='100' and private.darts_rules(v)->>'heightMs'='520'
   and private.darts_frozen(original),'default only affects new games');
  for cmd in select value from jsonb_array_elements(item->'cmds') loop
   rev:=(r->>'revision')::bigint;
   req:=gen_random_uuid();
   ht:=(cmd->'input')-'horizontalMs';
   r:=public.arcade_throw_step(a,'darts','arm',d,req,rev,ht-'verticalMs',null);
   before_r:=public.arcade_throw_step(a,'darts','arm',d,req,rev,ht-'verticalMs',null);
   perform pg_temp.assert_darts(r#>>'{state,meter,duration}'='2080' and r->'state'=before_r->'state'
    and r->'config'=original,'durable arm');
   rev:=rev+1;
   if cmd->>'timeout'='height' then
    perform pg_temp.age_meter('arcade',d,(r#>>'{state,meter,closeMs}')::int);
    perform private.hill_recover(d);
    r:=public.arcade_throw_step(a,'darts','state',d,null,null,null,null);
    perform pg_temp.assert_darts(r#>>'{state,open,0,timedOut}'='true','solo expired height');
   else
    perform pg_temp.age_meter('arcade',d,case when (cmd->>'delayed')::boolean then 2200 else (ht->>'verticalMs')::int end);
    r:=public.arcade_throw_step(a,'darts','height',d,gen_random_uuid(),rev,ht,null);
    rev:=rev+1;
    if cmd->>'timeout'='aim' then
     -- A service loss after reservation cannot park a run indefinitely.
     perform pg_temp.age_meter('arcade',d,2000);
     r:=public.arcade_throw_step(a,'darts','state',d,gen_random_uuid(),rev,cmd->'input',null);
     perform pg_temp.assert_darts(r#>'{state,meter,pending,input}'=cmd->'input','solo pending before disconnect');
     perform pg_temp.age_meter('arcade',d,3000);
     perform private.hill_recover(d);
     r:=public.arcade_throw_step(a,'darts','state',d,null,null,null,null);
     perform pg_temp.assert_darts(r#>>'{state,last,-1,timedOut}'='true','solo expired aim');
    else
     req:=gen_random_uuid();
     perform pg_temp.age_meter('arcade',d,case when (cmd->>'delayed')::boolean then 2000 else (cmd#>>'{input,horizontalMs}')::int end);
     r:=public.arcade_throw_step(a,'darts','state',d,req,rev,cmd->'input',null);
     if (cmd->>'delayed')::boolean then
      perform pg_temp.age_meter('arcade',d,1200);
      perform private.hill_recover(d);
      before_r:=public.arcade_throw_step(a,'darts','state',d,req,rev,cmd->'input',null);
      perform pg_temp.assert_darts(r#>'{state,meter,pending}'=before_r#>'{state,meter,pending}'
        and r#>'{state,meter,closeMs}'=before_r#>'{state,meter,closeMs}','solo reservation stable');
     end if;
     visit:=(r#>'{state,open}')||jsonb_build_array(cmd#>'{play,shot}');
     next_state:=((r->'state')-'meter'-'heightLock')||jsonb_build_object('card',cmd#>'{play,card}',
       'complete',cmd#>'{play,shot,finish}','open',visit);
     if (cmd#>>'{play,end}')::boolean then next_state:=next_state||jsonb_build_object('last',visit,'open','[]'::jsonb);end if;
     r:=public.arcade_throw_step(a,'darts','throw',d,req,rev,cmd->'input',next_state);
    end if;
   end if;
   perform pg_temp.assert_darts(r#>'{state,card}'=cmd#>'{play,card}' and not (r->'state' ?| array['meter','heightLock'])
    and (r->>'revision')::bigint=rev+1,'one saved dart');
  end loop;
  perform pg_temp.assert_darts(r->>'status'='completed' and exists(select from private.arcade_results where run_id=d and ruleset='darts/3')
    and not exists(select from public.players where user_id=a),'solo finished without finances');
  update public.game_defaults set darts_meter_speed=100 where game_type='darts';
 end loop;
end $solo$;
