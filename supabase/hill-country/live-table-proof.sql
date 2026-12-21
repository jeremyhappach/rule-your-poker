-- Run only inside BEGIN / ROLLBACK. Synthetic users, seats and terminal lie.
create or replace function pg_temp.links_login(who uuid) returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'role','authenticated')::text,true);
end $$;
create or replace function pg_temp.links_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Links proof: %',label;end if;end $$;
create or replace function pg_temp.links_failure() returns trigger language plpgsql as $$
begin
 if new.game_id::text=current_setting('links.fail',true) then
  if not exists(select from public.players where game_id=new.game_id and chips=-13) then raise exception 'before chips';end if;
  raise exception 'after chips';
 end if;
 return new;
end $$;
create trigger links_failure before insert on public.session_player_snapshots for each row execute function pg_temp.links_failure();

do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); who uuid;
 gid uuid; d uuid; x uuid; y uuid; deadline timestamptz; s jsonb; plan jsonb; v jsonb; rev bigint;
 n int; stake int; failed boolean; expected jsonb; rec private.hill_matches; before_state jsonb; successor uuid;
begin
 update private.links_admission set enabled=true;
 perform pg_temp.links_assert(not has_function_privilege('authenticated','private.links_settle(private.hill_matches)','execute')
  and not has_function_privilege('authenticated','public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)','execute')
  and not has_table_privilege('authenticated','private.hill_matches','select'),'service only');
 foreach who in array array[a,b,outsider] loop
  insert into auth.users(id) values(who);
  insert into public.account_access(user_id,enabled,ever_enabled) values(who,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true;
  insert into public.profiles(id,username,is_active) values(who,'Links proof '||who,true) on conflict(id) do update set is_active=true;
 end loop;
 for n in 1..3 loop
  gid:=gen_random_uuid(); x:=gen_random_uuid(); y:=gen_random_uuid(); deadline:=clock_timestamp()+interval '10 minutes'; stake:=case n when 1 then 13 when 2 then 7 else 21 end;
  insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end)
   values(gid,'game_selection',true,4,deadline,0,false,false);
  insert into public.players(id,game_id,user_id,position,chips,is_bot) values(x,gid,a,4,case when n=2 then -8 else 0 end,false),(y,gid,b,2,case when n=2 then 8 else 0 end,false);
  perform pg_temp.links_login(a);
  failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":5}',deadline);
  exception when others then if sqlerrm<>'links:play_money_only' then raise;end if;failed:=true;end;
  perform pg_temp.links_assert(failed,'real money');
  update public.games set real_money=false where id=gid;
  failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":0}',deadline);
  exception when others then if sqlerrm<>'links:config' then raise;end if;failed:=true;end;
  perform pg_temp.links_assert(failed,'invalid stake');
  perform pg_temp.links_login(outsider);failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":5}',deadline);
  exception when insufficient_privilege then failed:=true;end;
  perform pg_temp.links_assert(failed,'outsider');
  perform pg_temp.links_login(a);
  v:=public.links_configure(gid,x,4,'hill-country',jsonb_build_object('ante_amount',stake,'tee',n%2,'pin',n%2),deadline);
  d:=(v#>>'{dealer_game,id}')::uuid;
  perform pg_temp.links_assert((public.links_configure(gid,x,4,'hill-country',jsonb_build_object('ante_amount',stake,'tee',n%2,'pin',n%2),deadline)->>'deduped')::boolean,'duplicate setup');
  failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":3}',deadline);
  exception when others then if sqlerrm<>'links:setup_replay_conflict' then raise;end if;failed:=true;end;
  perform pg_temp.links_assert(failed and not exists(select from private.hill_matches where id=d),'fresh consent required');
  perform pg_temp.links_login(b);
  perform public.submit_ante_decision(gid,d,y,'ante_up');
  select * into strict rec from private.hill_matches where id=d;
  perform pg_temp.links_assert(rec.session_id=gid and rec.stake=stake and rec.state->'users'=jsonb_build_array(a,b)
    and rec.state#>'{cards,0,ball,p}'=rec.state#>'{h,tees}'->(n%2)->'at' and rec.state#>'{h,pin}'=rec.state#>'{h,pins}'->(n%2)
    and rec.state#>'{h,wind}'='[4.24264,4.24264]'::jsonb and private.hill_shared(gid) and private.links_financial_visible(gid)
    and (select sum(chips)=0 from public.players where game_id=gid),'binding and no starting chips');
  failed:=false;
  begin perform public.hill_country_match(outsider,'read',d);exception when no_data_found or insufficient_privilege then failed:=true;end;
  perform pg_temp.links_assert(failed,'nonparticipant read');
  failed:=false;
  begin update public.dealer_games set config=jsonb_set(config,'{ante_amount}','99') where id=d;
  exception when others then failed:=true;end;
  perform pg_temp.links_assert(failed,'frozen stake');
  update public.games set is_paused=true where id=gid;
  perform pg_temp.links_assert((select paused_ms is not null from private.hill_matches where id=d),'pause');
  update public.games set is_paused=false where id=gid;
  select * into strict rec from private.hill_matches where id=d;
  perform pg_temp.links_assert(rec.paused_ms is null and rec.due_ms=(rec.state->>'turnDue')::bigint and rec.due_ms=(rec.recovery#>>'{0,at}')::bigint,'resume');
  if n=3 then
   -- No clients. Advance only the stored no-input clock including both pickups.
   update public.games set pending_session_end=true where id=gid;
   select jsonb_agg(jsonb_build_object('at',(p->>'at')::bigint-200000,'state',private.links_shift(p->'state',-200000,0)) order by i)
    into plan from jsonb_array_elements(rec.recovery) with ordinality t(p,i);
   update private.hill_matches set due_ms=(plan#>>'{0,at}')::bigint,recovery=plan,state=private.links_shift(state,-200000,0) where id=d;
   perform private.hill_recover(d);perform private.hill_recover(d);
   expected:=jsonb_build_object(x,0,y,0);
  else
   -- Terminal shot from a synthetic final lie. Score is recomputed from the
   -- appended logs. Separate service tests earn the shots using the real reducer.
   s:=rec.state||'{"turn":1,"cards":[{"score":1,"done":true,"shots":[{"seq":1,"score":1,"holed":true,"penalty":0}]},{"score":1,"done":false,"attempt":{"key":"test"},"shots":[{"seq":1,"score":1,"penalty":0}]}]}'::jsonb;
   update private.hill_matches set state=s where id=d;
   s:=jsonb_set(s,'{cards,1}','{"score":2,"done":true,"attempt":null,"shots":[{"seq":1,"score":1,"penalty":0},{"seq":2,"score":2,"holed":true,"penalty":0}]}')||
       '{"phase":"complete","result":{"reason":"normal","winner":0}}'::jsonb;
   rev:=rec.revision;
   failed:=false;
   begin perform public.hill_country_match(a,'finish',d,null,rev,s,'[]');
   exception when others then if sqlerrm<>'golf:turn' then raise;end if;failed:=true;end;
   perform pg_temp.links_assert(failed,'wrong turn');
   if n=1 then
    perform set_config('links.fail',gid::text,true);failed:=false;
    begin perform public.hill_country_match(b,'finish',d,null,rev,s,'[]');
    exception when others then if sqlerrm<>'after chips' then raise;end if; failed:=true;end;
    perform set_config('links.fail','',true);
    perform pg_temp.links_assert(failed and (select bool_and(chips=0) from public.players where game_id=gid)
     and not exists(select from public.game_results where dealer_game_id=d) and not exists(select from private.hill_receipts where match_id=d)
     and not exists(select from public.gameplay_transfer_batches where dealer_game_id=d) and not exists(select from public.session_player_snapshots where dealer_game_id=d)
     and (select revision=rev from private.hill_matches where id=d),'atomic rollback');
   end if;
   v:=public.hill_country_match(b,'finish',d,null,rev,s,'[]');
   expected:=jsonb_build_object(x,stake,y,-stake);
   perform pg_temp.links_assert(v#>'{table,settlement}'=expected,'service result');
   perform pg_temp.links_assert((public.hill_country_match(b,'finish',d,null,rev,s,'[]')->>'retry')::boolean,'revision retry');
  end if;
  set constraints all immediate;
  select * into strict rec from private.hill_matches where id=d;
  perform private.links_settle(rec);
  perform pg_temp.links_assert((select count(*)=1 and bool_and(player_chip_changes=expected and is_chopped=(n=3)) from public.game_results where dealer_game_id=d)
   and (select count(*)=1 from private.hill_receipts where match_id=d),'one result');
  perform pg_temp.links_assert((select count(*)=2 and sum(chips)=0 and bool_and(chips=(expected->>id::text)::int+case when n<>2 then 0 when id=x then -8 else 8 end) from public.players where game_id=gid)
   and (select count(*)=2 and bool_and(snap.chips=p.chips) from public.session_player_snapshots snap join public.players p on p.id=snap.player_id where snap.dealer_game_id=d),'signed balances and snapshots');
  perform pg_temp.links_assert((select count(*)=case when n=3 then 0 else 1 end and coalesce(bool_and(unmatched_deltas='{}' and transfers#>>'{0,from,playerId}'=y::text and transfers#>>'{0,to,playerId}'=x::text and (transfers#>>'{0,amount}')::int=stake),true) from public.gameplay_transfer_batches where dealer_game_id=d),'balanced batch');
  set constraints all deferred;
  update private.hill_matches set close_ms=0 where id=d;
  perform private.hill_recover(d);perform private.links_finish(d);
  perform pg_temp.links_assert((select finished from private.hill_matches where id=d)
   and (select case when n=3 then status='session_ended' else status='game_selection' and current_game_uuid is null end from public.games where id=gid),'continuation');
  if n<>3 then
   select config_deadline, dealer_position into deadline,rev from public.games where id=gid;
   perform pg_temp.links_login(case when rev=4 then a else b end);
   successor:=(public.links_configure(gid,case when rev=4 then x else y end,rev::int,'hill-country',jsonb_build_object('ante_amount',stake,'tee',n%2,'pin',n%2),deadline)#>>'{dealer_game,id}')::uuid;
   perform pg_temp.links_assert(successor<>d and not exists(select from private.hill_matches where id=successor),'fresh run back');
   perform private.links_settle(rec);perform private.links_finish(d);
   perform pg_temp.links_assert((select current_game_uuid=successor and status='ante_decision' from public.games where id=gid)
    and (select count(*)=1 from public.game_results where dealer_game_id=d),'late replay');
  end if;
 end loop;
end $test$;
drop trigger links_failure on public.session_player_snapshots;
set constraints all immediate;
select 'PASS signed balances, consent, stake, atomicity, replay, terminal, recovery' as proof;
