-- Run inside BEGIN / ROLLBACK only, after the candidate or installed migration.
create temporary table links_test_people as select gen_random_uuid() a,gen_random_uuid() b,gen_random_uuid() stranger;
insert into auth.users(id) select unnest(array[a,b,stranger]) from links_test_people;
update public.account_access set enabled=true,ever_enabled=true where user_id in(select unnest(array[a,b,stranger]) from links_test_people);
update public.profiles set is_active=true,username='Links proof '||id where id in(select unnest(array[a,b,stranger]) from links_test_people);

create function pg_temp.links_ok(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Links failed: %',reason;end if;end $$;
create function pg_temp.links_user(person uuid) returns void language sql as $$
 select set_config('request.jwt.claim.sub',coalesce(person::text,''),true)
$$;
create function pg_temp.links_new(games jsonb,action text) returns uuid language plpgsql as $$
declare a uuid;b uuid;parent uuid;req uuid:=gen_random_uuid();hash text;res jsonb;
begin
 select p.a,p.b into a,b from links_test_people p;
 perform pg_temp.links_user(a);
 parent:=public.delayed_create(req,b,false,games);
 perform pg_temp.links_ok(public.delayed_create(req,b,false,games)=parent,'offer retry');
 perform pg_temp.links_user(b);
 perform pg_temp.links_ok(exists(select from private.async_match_attention(b,parent) where invitation)
  and exists(select from public.platform_notifications where match_id=parent and user_id=b and kind='invitation' and actionable)
  and public.delayed_lobby()::text like '%'||parent::text||'%','incoming invite, notification and badge');
 if action='cancel' then perform pg_temp.links_user(a);end if;
 select offer_hash into strict hash from private.delayed_matches where id=parent;
 req:=gen_random_uuid();
 res:=public.delayed_respond(parent,req,hash,action);
 perform pg_temp.links_ok(public.delayed_respond(parent,req,hash,action)=res,'response replay');
 if action='accept' then
  perform pg_temp.links_ok((select bool_and(private.delayed_sealed(c) and private.delayed_sealed_can_play(c,a)
   and private.delayed_sealed_can_play(c,b) and c.expires_at-c.available_at=interval '48 hours')
   from private.delayed_children c where match_id=parent and game_type='hill-country'),'simultaneous 48h');
  perform pg_temp.links_ok((select count(*)=2 from public.platform_notifications where match_id=parent and kind='turn' and actionable),'both turns');
 else
  perform pg_temp.links_ok(not exists(select from private.delayed_matches where id=parent and status in ('invited','active')),'no lingering offer');
 end if;
 return parent;
end $$;
create function pg_temp.links_submit(child uuid,person uuid,strokes int,request uuid,original jsonb default null)
returns jsonb language plpgsql as $$
declare r jsonb; s jsonb; ms bigint; card jsonb; shot_list jsonb; fp jsonb; response jsonb; rev bigint;
begin
 perform pg_temp.links_user(null);
 perform set_config('request.jwt.claim.role','service_role',true);
 set local role service_role;
 r:=public.delayed_sealed_load(child,person,request);
 s:=r->'state';ms:=(r->>'server_at')::bigint;
 select jsonb_agg(jsonb_build_object('seq',i,'score',i,'penalty',0,'holed',i=strokes,'ms',900) order by i)
  into shot_list from generate_series(1,strokes) i;
 card:=jsonb_build_object('done',true,'shots',shot_list,'score',strokes);
 s:=jsonb_set(s,'{attempts}',(s->'attempts')||jsonb_build_array(jsonb_build_object(
  'actor',person,'round',1,'score',strokes,'at',ms,'board',jsonb_build_object('card',card,
  'h',jsonb_build_object('hash',r#>>'{config,course}','rules',r#>>'{config,version}')))));
 fp:=coalesce(original,jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','finish','attempt',request)));
 rev:=(fp->>'revision')::bigint;
 response:=public.delayed_sealed_commit(child,person,rev,s,'action',ms,true,request,fp);
 reset role;
 perform pg_temp.links_ok(response->>'outcome'=case when original is null then 'committed' else 'duplicate' end,'commit/duplicate');
 return fp;
end $$;

create function pg_temp.links_inject() returns trigger language plpgsql as $$
begin
 if current_setting('links.failure',true)='yes' and exists(select from public.players where game_id=new.game_id and chips<>0)
  and exists(select from public.game_results where game_id=new.game_id)
 then raise exception 'links:proof_after_chips';end if;
 return new;
end $$;
create trigger links_failure before insert on public.session_player_snapshots for each row execute function pg_temp.links_inject();

do $proof$
declare a uuid;b uuid;outsider uuid; m uuid;d uuid;next_m uuid;req uuid;fp jsonb;answer jsonb;r jsonb;
 e uuid;final_event uuid;rev bigint;rejected boolean;delta int;scenario int;
 games jsonb:='[{"game":"hill-country","stake":5}]';mixed jsonb; other uuid; viewer uuid;
begin
 select p.a,p.b,p.stranger into a,b,outsider from links_test_people p;
 perform pg_temp.links_user(a);
 perform pg_temp.links_ok(public.delayed_capabilities()->'games' @> '[{"id":"hill-country","stake":5,"realQualified":false}]','picker');
 perform pg_temp.links_ok(not has_function_privilege('authenticated','public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)','execute'),'no direct commit');
 for scenario in 1..3 loop
  rejected:=false;
  begin
   perform public.delayed_create(gen_random_uuid(),b,scenario=1,case scenario when 1 then games
     when 2 then '[{"game":"hill-country","stake":6}]'::jsonb else '[{"game":"hill-country","stake":5,"config":{"pin":9}}]'::jsonb end);
  exception when others then if sqlerrm not in ('delayed:links_play_chips_only','delayed:unsupported_configuration') then raise;end if;rejected:=true;end;
  perform pg_temp.links_ok(rejected,'money, stake and config rejection');
 end loop;
 perform pg_temp.links_new(games,'cancel');
 perform pg_temp.links_new(games,'decline');
 for scenario in 1..6 loop
  mixed:=case when scenario=6 then games||'[{"game":"run21","stake":3}]'::jsonb else games end;
  m:=pg_temp.links_new(mixed,'accept');
  select id into strict d from private.delayed_children where match_id=m and ordinal=1;
  req:=gen_random_uuid();
  rejected:=false;
  begin perform public.delayed_sealed_load(d,outsider);
  exception when insufficient_privilege then rejected:=true;end;
  perform pg_temp.links_ok(rejected,'outsider');
  delta:=case scenario when 2 then -5 when 3 then 0 when 5 then 0 else 5 end;
  if scenario<>5 then
   fp:=pg_temp.links_submit(d,a,case when scenario=2 then 5 else 3 end,req);
   perform pg_temp.links_submit(d,a,3,req,fp);
   perform pg_temp.links_user(b);
   perform pg_temp.links_ok(public.delayed_reviews(d)->'events'='[]'::jsonb and public.delayed_home(m)#>>'{lineup,0,playable}'='true'
     and not exists(select from private.async_match_attention(a,m) where d::text||':1'=any(turn_keys))
     and not exists(select from private.delayed_outcomes where child_id=d),'independent submission and privacy');
  end if;
  if scenario=1 then
   rejected:=false;
   begin
    perform set_config('links.failure','yes',true);
    perform pg_temp.links_submit(d,b,4,gen_random_uuid());
   exception when others then if sqlerrm<>'links:proof_after_chips' then raise;end if;rejected:=true;end;
   perform pg_temp.links_ok(rejected and not exists(select from private.delayed_outcomes where child_id=d)
    and not exists(select from public.games where id=m) and not exists(select from public.players where game_id=m)
    and not exists(select from public.game_results where game_id=m) and not exists(select from public.gameplay_transfer_batches where game_id=m)
    and not exists(select from public.session_player_snapshots where game_id=m),'rollback after transfer');
  end if;
  if scenario in(4,5) then
   update private.delayed_children set available_at=clock_timestamp()-interval '49 hours' where id=d;
   perform pg_temp.links_user(null);
   set local role service_role;
   r:=public.delayed_sealed_load(d,b,null,true);
   answer:=public.delayed_sealed_commit(d,b,(r->>'revision')::bigint,r->'state','tick',floor(extract(epoch from (r->>'expires_at')::timestamptz)*1000)::bigint,false);
   reset role;
   perform pg_temp.links_ok(answer->>'outcome'='committed','zero browser recovery');
  else
   perform pg_temp.links_submit(d,b,case when scenario=3 then 3 else 4 end,gen_random_uuid());
  end if;
  if scenario=6 then
   perform pg_temp.links_ok(not exists(select from private.delayed_settlements where match_id=m),'no early sibling payout');
   select id,revision into strict other,rev from private.delayed_children where match_id=m and ordinal=2;
   perform private.delayed_record_outcome(other,rev,'draw',null,'{}');
  end if;
  set constraints all immediate;
  perform pg_temp.links_ok((select count(*)=2 and sum(chips)=0 and bool_and(chips=case user_id when a then delta else -delta end) from public.players where game_id=m)
    and (select count(*)=2 and bool_and(chips=case user_id when a then delta else -delta end) from public.session_player_snapshots where game_id=m)
    and (select count(*)=abs(sign(delta)) and coalesce(bool_and(unmatched_deltas='{}' and transfers#>>'{0,amount}'='5'
     and dealer_game_id=(select dealer_game_id from public.game_results where game_id=m)
     and transfers#>>'{0,from,playerId}'=(select id::text from public.players where game_id=m and chips=-5)
     and transfers#>>'{0,to,playerId}'=(select id::text from public.players where game_id=m and chips=5)),true)
     from public.gameplay_transfer_batches where game_id=m)
    and (select count(*)=1 from public.game_results where game_id=m)
    and (select count(*)=1 from private.delayed_settlements where match_id=m and organizer_delta=delta and opponent_delta=-delta)
    and exists(select from public.games where id=m and status='session_ended' and not real_money)
    and not exists(select from public.player_transactions where source_game_id=m),'canonical balances and ledger case '||scenario);
  set constraints all deferred;
  perform pg_temp.links_user(b);
  perform pg_temp.links_ok(public.delayed_home(m)->>'receipt' is null and public.delayed_home(m)#>>'{lineup,0,result}' is null
   and not private.links_financial_visible(m) and exists(select from private.async_match_attention(b,m) where cardinality(result_keys)>0),'sealed totals');
  if scenario<>5 then
   select id into strict e from private.delayed_current_review_events where child_id=d and actor=a;
   perform pg_temp.links_ok(public.delayed_reviews(d)#>>'{events,0,score}' is null and public.delayed_reviews(d)::text not like '%organizerDelta%','hidden until replay');
   perform pg_temp.links_ok(public.delayed_reviews(d)::text not like '%"shots"%' and
    jsonb_array_length(public.delayed_review_begin(e)#>'{board,shots}')>0,'explicit open required');
   perform public.delayed_review_checkpoint(e,320);
   perform pg_temp.links_ok(public.delayed_review_begin(e)->>'elapsed'='320','playback resume');
   perform public.delayed_review_ack(e);perform public.delayed_review_ack(e);
  end if;
  select id into strict final_event from private.delayed_current_review_events where child_id=d and kind='child';
  perform public.delayed_review_ack(final_event);
  perform pg_temp.links_user(a);
  perform pg_temp.links_ok(public.delayed_home(m)#>>'{lineup,0,viewed}'='false','independent review');
  perform public.delayed_skip_final(m,d,final_event);
  if scenario<>6 then
   perform public.delayed_finale_ack(m);perform public.delayed_finale_ack(m);
   perform pg_temp.links_ok(public.delayed_match_record(m,d)#>>'{home,id}'=m::text and public.delayed_archive_page(a,null,null)::text like '%'||m::text||'%','history');
  end if;
  if scenario=1 then
   next_m:=pg_temp.links_new(games,'accept');
   perform pg_temp.links_submit(d,a,3,req,fp);
   perform pg_temp.links_ok(next_m<>m and not exists(select from private.delayed_settlements where match_id=next_m)
    and (select count(*)=1 from public.game_results where game_id=m),'late replay after fresh consent');
  end if;
 end loop;
end $proof$;
select 'PASS Links invitations, privacy, review, expiry, recovery, ledger, retry, mixed lineup, history and continuation' as result;
