-- Run only in an enclosing transaction. All inserts are synthetic. Unwind and verify before ROLLBACK.
create function pg_temp.hill_ok(ok boolean, why text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Golf proof: %',why;end if;end $$;
create function pg_temp.hill_service(who uuid,op text,run uuid,peer uuid default null,rev bigint default null,
 s jsonb default null,plan jsonb default null,prev uuid default null) returns jsonb language plpgsql as $$
declare v jsonb;
begin
 perform set_config('request.jwt.claim.role','service_role',true);
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 perform set_config('request.jwt.claim.sub','',true);
 set local role service_role;
 v:=public.hill_country_match(who,op,run,peer,rev,s,plan,prev);
 reset role;
 return v;
end $$;
create function pg_temp.hill_fail() returns trigger language plpgsql as $$
begin
 if current_setting('hill.inject',true)='yes' and exists(select from public.players where game_id=new.game_id and chips not in (0,100))
    and exists(select from public.game_results where game_id=new.game_id) then raise exception 'hill_after_chips';end if;
 return new;
end $$;
create trigger hill_rollback before insert on public.session_player_snapshots for each row execute function pg_temp.hill_fail();

create function pg_temp.hill_reader(who uuid, g uuid, child uuid, is_async boolean, extended boolean) returns void language plpgsql as $$
declare expect_signal boolean; query_i text; failed boolean; audit_ids uuid[];
begin
 select exists(select from public.hill_match_signal where user_id=who) into expect_signal;
 select array_agg(id) into audit_ids from public.insert_audit_log where record_id in (select id from public.game_results where game_id=g);
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'role','authenticated')::text,true);
 set local role authenticated;
 if auth.uid() is distinct from who then raise exception 'Golf reader identity';end if;
 if expect_signal and not exists(select from public.hill_match_signal where user_id=who) then raise exception 'Missing player signal';end if;
 if exists(select from public.games where id=g) or exists(select from public.players where game_id=g)
 or exists(select from public.dealer_games where session_id=g) or exists(select from public.game_results where game_id=g)
 or exists(select from public.rounds where dealer_game_id=child and game_id=g) or exists(select from public.gameplay_transfer_batches where game_id=g)
 or exists(select from public.session_player_snapshots where game_id=g)
 or exists(select from public.insert_audit_log where id=any(audit_ids))
 or exists(select from public.delayed_match_updates where match_id=g)
 or exists(select from public.platform_notifications where match_id=g)
 or exists(select from public.hill_match_signal where user_id<>who)
 then raise exception 'Golf direct read leak';end if;
 foreach query_i in array array['select public.read_session_frame($1)','select public.get_hand_history($1)',
  'select public.hill_country_match($3,''lobby'')','select * from private.hill_matches',
  'select * from private.hill_receipts']||
  case when is_async then array['select public.delayed_home($1)','select public.delayed_history_detail($1)',
   'select public.delayed_match_record($1,$2)','select public.delayed_reviews($2)'] else array[]::text[] end loop
  failed:=false;
  begin execute query_i using g,child,who;
  exception when insufficient_privilege then failed:=true;end;
  if not failed then raise exception 'Golf API leak %',query_i;end if;
 end loop;
 if is_async and extended then
  if (public.delayed_history(who,null,null)||public.delayed_archive_page(who,null,null)||public.delayed_list(null,null)
    ||public.delayed_lobby()||public.platform_notification_center())::text like '%'||g::text||'%'
  then raise exception 'Golf list leak';end if;
 end if;
 reset role;
 perform set_config('request.jwt.claim.role','service_role',true);
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 perform set_config('request.jwt.claim.sub','',true);
end $$;

do $gate$
declare
 u uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()]; g uuid; d uuid; run uuid;
 fixture_games uuid[]:='{}'; ids uuid[]:='{}'; m private.hill_matches; v jsonb; s jsonb; offered jsonb; plan jsonb; t bigint;
 card jsonb:='{"score":0,"shots":[],"done":false,"attempt":null,"review":"sealed","offset":0}';
 mode_i text; i int; step int; seat int; expected int; initial int; actor uuid; winner_i uuid; delta jsonb;
 a uuid; b uuid; prev uuid; event_i jsonb; failed boolean; injected boolean; rev bigint; key_i uuid;
 started bigint; timed boolean; putt jsonb; latest jsonb; stale jsonb; base_card jsonb; child_rev bigint;
 extended boolean:=to_regclass('private.push_episodes') is not null;
begin
 perform pg_temp.hill_ok(not has_function_privilege('anon','public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)','execute')
   and not has_function_privilege('authenticated','public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)','execute')
   and not has_function_privilege('authenticated','private.hill_recover(uuid)','execute'),'restricted grants');
 perform pg_temp.hill_ok(exists(select from cron.job where active and jobname='ptown-hill-country-match-recovery' and schedule='5 seconds'),'recovery registration');
 begin
 for i in 1..4 loop
  insert into auth.users(id) values(u[i]);
  update public.account_access set enabled=true,ever_enabled=true where user_id=u[i];
  update public.profiles set is_active=true,username='Hill proof '||u[i] where id=u[i];
  if i=4 then insert into public.user_roles(user_id,role) values(u[i],'admin');end if;
 end loop;
 update public.account_access set enabled=false where user_id=u[3];
 failed:=false;
 begin perform pg_temp.hill_service(u[3],'lobby',null);
 exception when insufficient_privilege then failed:=true;end;
 perform pg_temp.hill_ok(failed,'disabled account');
 perform set_config('request.jwt.claim.sub',u[4]::text,true);
 update public.account_access set enabled=true,kid=true where user_id=u[3];
 failed:=false;
 begin perform pg_temp.hill_service(u[3],'lobby',null);
 exception when insufficient_privilege then failed:=true;end;
 perform pg_temp.hill_ok(failed,'kids account');
 v:=pg_temp.hill_service(u[1],'lobby',null);
 perform pg_temp.hill_ok((v->'peers') @> jsonb_build_array(jsonb_build_object('id',u[2]))
   and not exists(select from jsonb_array_elements(v->'peers') peer where peer->>'id' in (u[1]::text,u[3]::text)),
   'ordinary opponent only');
 failed:=false;
 begin perform pg_temp.hill_service(u[1],'create',gen_random_uuid(),u[3]);
 exception when insufficient_privilege then failed:=true;end;
 perform pg_temp.hill_ok(failed,'ineligible peer');
 perform set_config('request.jwt.claim.sub',u[4]::text,true);
 update public.account_access set kid=false where user_id=u[3];
 foreach mode_i in array array['live','async'] loop
  prev:=null;
  for step in 1..(case mode_i when 'async' then 5 else 4 end) loop
   -- 1 and 2 win in opposite directions. 3 ties. 4 recovers without a client. 5 is a double timeout.
   run:=gen_random_uuid();ids:=array_append(ids,run);timed:=step>=4;
   t:=(pg_temp.hill_service(u[1],'clock',null)->>'now')::bigint;
   offered:=jsonb_build_object('id',run,'mode',mode_i,'users',jsonb_build_array(u[1]),'phase','invitation','created',t,
      'cards','[]'::jsonb,'receipts','{}'::jsonb,'expires',t+86400000,'h','{"rules":"ptown-golf/1","hash":"proof","meterMs":1200}'::jsonb);
   plan:=jsonb_build_array(jsonb_build_object('at',t+86400000,'state',offered||'{"phase":"expired"}'));
   if step=1 then
    failed:=false;
    begin perform pg_temp.hill_service(u[1],'create',run,u[2],null,offered||'{"real_money":true}',plan);
    exception when others then if sqlerrm<>'golf:offer' then raise;end if;failed:=true;end;
    perform pg_temp.hill_ok(failed,'real money rejected');
    failed:=false;
    begin perform pg_temp.hill_service(u[1],'create',run,u[2],null,offered||'{"stake":6}',plan);
    exception when others then if sqlerrm<>'golf:offer' then raise;end if;failed:=true;end;
    perform pg_temp.hill_ok(failed,'stake tampering');
   end if;
   v:=pg_temp.hill_service(u[1],'create',run,u[2],null,offered,plan,prev);
   perform pg_temp.hill_ok(v->'state'=offered and (v->>'revision')::int=0,'new invitation');
   perform pg_temp.hill_ok((pg_temp.hill_service(u[1],'create',run,u[2],null,offered,plan,prev)->>'revision')::int=0,'duplicate offer');
   failed:=false;
   begin perform pg_temp.hill_service(u[4],'read',run);
   exception when no_data_found then failed:=true;end;
   perform pg_temp.hill_ok(failed,'other admin cannot join');
   if prev is not null then
    perform pg_temp.hill_ok(pg_temp.hill_service(u[1],'finish',prev,null,rev,latest,'[]')->>'retry'='true','late replay after successor');
    perform pg_temp.hill_ok((select count(*)=1 from private.hill_receipts where match_id=prev),'late replay unchanged');
   end if;
   started:=(pg_temp.hill_service(u[1],'clock',null)->>'now')::bigint;
   s:=offered||jsonb_build_object('users',jsonb_build_array(u[1],u[2]),'phase','play','accepted',started,
    'cards',jsonb_build_array(card,card),'turn',0,'turnDue',started+35000,'expires',case when mode_i='async' then started+172800000 end);
   plan:=jsonb_build_array(jsonb_build_object('at',case when mode_i='async' then started+172800000 else started+35000 end,'state',s));
   v:=pg_temp.hill_service(u[2],'accept',run,null,0,s,plan);
   select * into strict m from private.hill_matches where id=run;g:=m.session_id;d:=m.dealer_id;fixture_games:=array_append(fixture_games,g);
   perform pg_temp.hill_ok(m.accepted_ms=started and m.stake=5 and m.state->'h'=offered->'h' and
    m.created_ms+86400000=(offered->>'expires')::bigint and m.predecessor is not distinct from prev,'consent, identity and conditions');
   if mode_i='live' then
    perform pg_temp.hill_ok((select count(*)=2 and bool_and(chips=100) from public.players where game_id=g),'opening chips');
    failed:=false;
    begin perform pg_temp.hill_service(u[2],'begin',run,null,1,jsonb_set(s,'{cards,1,attempt}','{}'),plan);
    exception when others then if sqlerrm<>'golf:turn' then raise;end if;failed:=true;end;
    perform pg_temp.hill_ok(failed,'wrong turn');
   end if;
   -- Test the actual write boundary using small deterministic terminal shot logs.
   expected:=case when step=1 or step=4 then 5 when step=2 then -5 else 0 end;
   winner_i:=case when expected=5 then u[1] when expected=-5 then u[2] end;
   initial:=case mode_i when 'live' then 100 else 0 end;
   for seat in 0..(case when timed then case when step=4 then 0 else -1 end else 1 end) loop
    actor:=u[seat+1];rev:=(v->>'revision')::bigint;
    s:=jsonb_set(s,array['cards',seat::text,'attempt'],jsonb_build_object('key',gen_random_uuid(),'club',5));
    v:=pg_temp.hill_service(actor,'begin',run,null,rev,s,plan);
    perform pg_temp.hill_ok(pg_temp.hill_service(actor,'read',run)->'state'=s,'resume same attempted shot');
    rev:=(v->>'revision')::bigint;
    i:=case when winner_i is not null and actor<>winner_i then 2 else 1 end;
    putt:=jsonb_build_object('seq',1,'holed',true,'score',i,'penalty',i-1,'club',5);
    s:=jsonb_set(s,array['cards',seat::text],card||jsonb_build_object('shots',jsonb_build_array(putt),'score',i,'done',true));
    if seat=0 then
     s:=s||'{"turn":1}';
     v:=pg_temp.hill_service(actor,'finish',run,null,rev,s,plan);
     perform pg_temp.hill_ok(pg_temp.hill_service(actor,'finish',run,null,rev,s,plan)->>'retry'='true','duplicate shot');
     perform pg_temp.hill_ok(not exists(select from public.game_results where game_id=g),'no partial result');
    end if;
   end loop;
   if timed then
    if mode_i='live' then
     s:=jsonb_set(s,'{cards,1}',card||'{"done":true,"score":8,"shots":[{"seq":1,"whiff":true,"penalty":0,"score":1},{"seq":2,"whiff":true,"penalty":0,"score":8,"pickup":true}]}');
    end if;
    started:=started-case mode_i when 'async' then 172801000 else 73000 end;
    s:=s||jsonb_build_object('accepted',started,'expires',case when mode_i='async' then started+172800000 end);
   end if;
   latest:=s||jsonb_build_object('phase','complete','result',jsonb_build_object('reason',
    case when expected=0 then 'draw' when timed and mode_i='async' then 'timeout_forfeit' else 'normal' end,
    'winner',case when expected=5 then 0 when expected=-5 then 1 end));
   if timed then
    update private.hill_matches set accepted_ms=started,created_ms=started-1,due_ms=t-1,
     recovery=jsonb_build_array(jsonb_build_object('at',t-1,'state',latest)),
     state=state||jsonb_build_object('accepted',started,'expires',latest->'expires') where id=run;
   else
    failed:=false;
    begin perform pg_temp.hill_service(actor,'finish',run,null,rev,latest||'{"result":{"reason":"normal","winner":15}}','[]');
    exception when others then if sqlerrm<>'golf:outcome' then raise;end if;failed:=true;end;
    perform pg_temp.hill_ok(failed,'wrong winner rejected');
   end if;
   if step in (1,4) then
    injected:=false;
    begin
     perform set_config('hill.inject','yes',true);
     if timed then perform private.hill_recover(run);
     else perform pg_temp.hill_service(actor,'finish',run,null,rev,latest,'[]');end if;
    exception when others then if sqlerrm<>'hill_after_chips' then raise;end if;injected:=true;end;
    perform pg_temp.hill_ok(injected and not exists(select from public.game_results where game_id=g)
      and not exists(select from public.players where game_id=g and chips<>initial)
      and not exists(select from private.hill_receipts where match_id=run)
      and not exists(select from private.delayed_matches where id=g)
      and not exists(select from public.session_player_snapshots where game_id=g)
      and not exists(select from public.gameplay_transfer_batches where game_id=g)
      and (select state->>'phase'='play' from private.hill_matches where id=run),'rollback after transfer');
   end if;
   if timed then
    perform private.hill_recover(run);perform private.hill_recover(run);
   else
    v:=pg_temp.hill_service(actor,'finish',run,null,rev,latest,'[]');
    perform pg_temp.hill_ok(pg_temp.hill_service(actor,'finish',run,null,rev,latest,'[]')->>'retry'='true','duplicate settlement');
   end if;
   set constraints all immediate;set constraints all deferred;
   select id into strict a from public.players where game_id=g and user_id=u[1];
   select id into strict b from public.players where game_id=g and user_id=u[2];
   delta:=jsonb_build_object(a,expected,b,-expected);
   perform pg_temp.hill_ok((select count(*)=2 and sum(chips)=2*initial and bool_and(chips=initial+(delta->>id::text)::int)
     from public.players where game_id=g),'exact closing chips');
   perform pg_temp.hill_ok((select count(*)=2 and bool_and(chips=initial+(delta->>player_id::text)::int)
     from public.session_player_snapshots where game_id=g),'closing snapshots');
   perform pg_temp.hill_ok((select count(*)=1 and bool_and(player_chip_changes=delta and is_chopped=(expected=0)
     and pot_won=abs(expected) and winner_player_id is not distinct from case when expected=5 then a when expected=-5 then b end)
     from public.game_results where game_id=g),'one linked result');
   perform pg_temp.hill_ok((select count(*)=abs(sign(expected)) and coalesce(bool_and(unmatched_deltas='{}' and
     dealer_game_id=(select dealer_game_id from public.game_results where game_id=g)
     and transfers::text like '%'||a::text||'%' and transfers::text like '%'||b::text||'%'
     and transfers#>>'{0,amount}'='5'),true) from public.gameplay_transfer_batches where game_id=g),'canonical transfer endpoints and amount');
   perform pg_temp.hill_ok((select count(*)=1 and bool_and(winner is not distinct from winner_i and cards=latest->'cards')
      from private.hill_receipts where match_id=run) and not exists(select from public.player_transactions where source_game_id=g)
      and exists(select from public.games where id=g and status='session_ended' and not real_money and pot=0)
      and (select due_ms is null and state=latest from private.hill_matches where id=run),'atomic closure, no cash');
   if mode_i='async' then
    perform pg_temp.hill_ok(exists(select from private.delayed_children where id=d and terminal and expires_at-available_at=interval '48 hours')
      and exists(select from private.delayed_settlements where match_id=g and organizer_delta=expected and opponent_delta=-expected)
      and not exists(select from public.platform_notifications where match_id=g)
      and not exists(select from public.delayed_match_updates where match_id=g),'sealed parent');
    if extended then perform pg_temp.hill_ok(not exists(select from private.async_match_attention(u[1],g))
       and not exists(select from private.push_episodes where match_id=g),'no notification disclosure');end if;
   end if;
   if step=1 then for i in 1..4 loop perform pg_temp.hill_reader(u[i],g,d,mode_i='async',extended);end loop;end if;
   if mode_i='async' then
    v:=pg_temp.hill_service(u[1],'read',run);
    v:=pg_temp.hill_service(u[1],'open',run,null,(v->>'revision')::bigint,jsonb_set(latest,'{cards,0,review}','"opened"'),'[]');
    v:=pg_temp.hill_service(u[1],'viewed',run,null,(v->>'revision')::bigint,jsonb_set(v->'state','{cards,0,review}','"viewed"'),'[]');
    perform pg_temp.hill_ok(v#>>'{state,cards,0,review}'='viewed' and v#>>'{state,cards,1,review}'='sealed','independent review');
    if step=1 then perform pg_temp.hill_reader(u[2],g,d,true,extended);end if;
   end if;
   prev:=run;
  end loop;
 end loop;

 -- Existing non-Golf child keeps its timer, result, notification and history semantics.
 g:=gen_random_uuid();fixture_games:=array_append(fixture_games,g);d:=gen_random_uuid();
 insert into private.delayed_matches(id,organizer,opponent,status,real_money,offer,offer_hash,accepted_at)
 values(g,u[1],u[2],'active',false,'[{"game":"run21","stake":5}]',gen_random_uuid()::text,clock_timestamp());
 insert into private.delayed_children(id,match_id,ordinal,game_type,stake,config,available_at)
 values(d,g,1,'run21',5,'{}',clock_timestamp()) returning revision into child_rev;
 perform private.delayed_record_outcome(d,child_rev,'normal',u[1],'{}');
 perform pg_temp.hill_ok(private.hill_shared(g) and exists(select from private.delayed_children where id=d and
    expires_at-available_at=interval '72 hours') and exists(select from public.delayed_match_updates where match_id=g),'legacy child');
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claim.sub',u[2]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u[2],'role','authenticated')::text,true);
 set local role authenticated;
 if (select count(*) from public.players where game_id=g)<>2 or not exists(select from public.game_results where game_id=g)
    or public.delayed_reviews(d)#>>'{events,0,receipt,opponentDelta}' is distinct from '-5' then raise exception 'legacy result regression';end if;
 if extended and ((public.delayed_home(g)->>'net') is distinct from '-5'
   or not exists(select from jsonb_array_elements(public.delayed_history(u[2],null,null)) item where item->>'id'=g::text and item->>'net'='-5'))
 then raise exception 'legacy history regression';end if;
 reset role;
 raise sqlstate 'PT902' using message='unwind Golf gate';
 exception when sqlstate 'PT902' then if sqlerrm<>'unwind Golf gate' then raise;end if;
 end;
 perform pg_temp.hill_ok(cardinality(ids)=9 and cardinality(fixture_games)=10
  and not exists(select from auth.users where id=any(u))
  and not exists(select from public.user_roles where user_id=any(u))
  and not exists(select from private.hill_matches where id=any(ids))
  and not exists(select from private.hill_receipts where match_id=any(ids))
  and not exists(select from public.hill_match_signal where user_id=any(u))
  and not exists(select from private.delayed_matches where id=any(fixture_games))
  and not exists(select from private.delayed_outcomes where match_id=any(fixture_games))
  and not exists(select from private.delayed_settlements where match_id=any(fixture_games))
  and not exists(select from public.games where id=any(fixture_games))
  and not exists(select from public.players where game_id=any(fixture_games))
  and not exists(select from public.game_results where game_id=any(fixture_games))
  and not exists(select from public.gameplay_transfer_batches where game_id=any(fixture_games))
  and not exists(select from public.session_player_snapshots where game_id=any(fixture_games))
  and not exists(select from public.player_transactions where source_game_id=any(fixture_games)),'rollback cleanup');
end $gate$;
select 'PASS' as financial_and_privacy, to_regclass('private.push_episodes') is not null as hosted_channels, 9 as matches, 0 as retained;
