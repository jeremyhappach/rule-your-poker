-- A start is unique per human and playable instance. An undated legacy start
-- prevents the next turn of an old game from being reported as a new start.
create table private.usage_starts (
  mode text not null check (mode in ('Arcade','Async','Live')),
  instance_id uuid not null,
  user_id uuid not null,
  game_id text not null,
  started_at timestamptz,
  primary key (mode,instance_id,user_id)
);
create index usage_start_time on private.usage_starts(started_at desc);
create table private.usage_coverage (
  singleton boolean primary key default true check(singleton),
  since timestamptz not null
);
alter table private.usage_starts enable row level security;
alter table private.usage_coverage enable row level security;
revoke all on private.usage_starts,private.usage_coverage from public,anon,authenticated,service_role;

-- Neither browser metadata nor display names establish account identity.
create view private.usage_humans with (security_invoker=true) as
select u.id, p.username from auth.users u join public.profiles p on p.id=u.id
where coalesce(u.raw_app_meta_data->>'mega_synthetic','false') <> 'true'
  and not exists (select from private.mega_test_accounts t where t.user_id=u.id);
revoke all on private.usage_humans from public,anon,authenticated,service_role;

create function private.usage_game(game text, course text)
returns text language sql stable set search_path='' as $$
  select case when game='hill-country' and private.frolf_course(course) then 'frolf'
    when game='holm' then 'holm-game' when game in ('357','3-5-7-game') then '3-5-7'
    else game end
$$;

-- Only post-admission gameplay receipts confirm participation. Some games can
-- expire or even finish automatically without a single player action.
create function private.usage_arcade_action(fingerprint text)
returns boolean language plpgsql immutable strict set search_path='' as $$
declare f jsonb; kind text;
begin
  if left(fingerprint,1) not in ('[','{') then return false; end if;
  f:=fingerprint::jsonb;
  if jsonb_typeof(f->3)='array' then return jsonb_array_length(f->3)>0; end if;
  kind:=coalesce(f#>>'{intent,type}', f#>>'{3,type}', f->>3);
  return kind is not null and kind not in ('start','abandon','next_round','leave','ready','tick');
exception when invalid_text_representation then return false;
end $$;

create function private.usage_async_action(kind text)
returns boolean language sql immutable set search_path='' as $$
  select kind is not null and kind not in ('open','begin_turn','time_bank','bank',
    'resign','request_pause','cancel_pause_request','bonus_skip','bonus_play','tick')
$$;

-- Capture only the first accepted request per actor. The callback never writes
-- to the source game, advances its clocks, reads results, or changes its return.
create function private.usage_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  iid uuid; actor_id uuid; stream text; kind text;
begin
  if tg_table_name='arcade_command_receipts' then
    stream:='Arcade'; iid:=new.run_id; actor_id:=new.user_id;
  elsif tg_table_name='hill_arcade_runs' then
    stream:='Arcade'; iid:=new.id; actor_id:=new.owner_id;
  else
    stream:='Async'; actor_id:=new.actor;
    if tg_table_name in ('chess_requests','backgammon_requests') then
      if new.mode <> 'async' then return new; end if;
      iid:=new.match_id;
    else
      iid:=new.child_id;
    end if;
  end if;

  if exists (select from private.usage_starts s where s.mode=stream
             and s.instance_id=iid and s.user_id=actor_id) then return new; end if;
  if not exists (select from private.usage_humans where id=actor_id) then return new; end if;

  if tg_table_name='arcade_command_receipts' then
    if private.usage_arcade_action(new.fingerprint) then
      insert into private.usage_starts
        select stream,iid,actor_id,r.game,r.created_at from private.arcade_runs r
        where r.id=iid and r.user_id=actor_id on conflict do nothing;
    end if;
  elsif tg_table_name='hill_arcade_runs' then
    if new.state#>>'{cards,0,attempt}' is not null or jsonb_array_length(new.state#>'{cards,0,shots}')>0 then
      insert into private.usage_starts values
        (stream,iid,actor_id,private.usage_game('hill-country',new.state#>>'{h,hash}'),new.created_at)
        on conflict do nothing;
    end if;
  else
    case tg_table_name
      when 'delayed_word_commands' then
        if new.response ? 'error' then return new; end if;
        kind:=new.fingerprint->>'action';
      when 'backgammon_requests' then kind:=new.intent->>'type';
      when 'chess_requests' then kind:=new.fingerprint#>>'{intent,type}';
      else kind:=case when new.fingerprint ? 'actions' then 'batch'
                      else new.fingerprint#>>'{intent,type}' end;
    end case;
    if private.usage_async_action(kind) then
      insert into private.usage_starts
        select stream,iid,actor_id,private.usage_game(c.game_type,c.config->>'course'),statement_timestamp()
        from private.delayed_children c join private.delayed_matches m on m.id=c.match_id
        where c.id=iid and m.accepted_at is not null and actor_id in (m.organizer,m.opponent)
        on conflict do nothing;
    end if;
  end if;
  return new;
exception when others then
  raise warning 'usage: receipt capture failed on % (%)',tg_table_name,sqlstate;
  return new;
end $$;

-- One dealer game can span many hands and rounds. Only a server-created
-- round with an admitted, active human seat qualifies. Never count setup.
create function private.usage_live_round() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into private.usage_starts
    select 'Live',d.id,p.user_id,private.usage_game(d.game_type,d.config#>>'{rules,course}'),new.created_at
    from public.dealer_games d join public.players p on p.game_id=d.session_id
    join private.usage_humans h on h.id=p.user_id
    where d.id=new.dealer_game_id and d.session_id=new.game_id
      and d.game_type<>'delayed-head-to-head'
      and p.status='active' and not p.sitting_out and not coalesce(p.waiting,false) and not p.is_bot
      and not exists(select from private.mega_test_live t where t.game_id=d.session_id)
    on conflict do nothing;
  return new;
exception when others then
  raise warning 'usage: live capture failed (%)',sqlstate;
  return new;
end $$;

revoke all on function private.usage_game(text,text),private.usage_arcade_action(text),
  private.usage_async_action(text),private.usage_receipt(),private.usage_live_round()
  from public,anon,authenticated,service_role;

-- Apply the date range AFTER identifying the first starter, so the second
-- player's later Async turn cannot count the same game on a different day.
create function public.admin_usage_starts(p_from date, p_to date, p_zone text, p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare report jsonb;
begin
  if auth.uid() is null or not public.has_role(auth.uid(),'admin'::public.app_role) then
    raise exception 'usage:admin_required' using errcode='42501';
  end if;
  if p_to is null or p_from>p_to or not isfinite(p_to) or not isfinite(coalesce(p_from,p_to))
     or p_page is null or p_page<0 or p_zone is null or length(p_zone)>80
     or p_zone !~ '^[A-Za-z][A-Za-z0-9_+/-]*$' then
    raise exception 'usage:invalid_range' using errcode='22023';
  end if;
  with eligible as materialized (
    select s.*,h.username,
      row_number() over(partition by s.mode,s.instance_id order by s.started_at nulls first,s.user_id)=1 as first_start
    from private.usage_starts s join private.usage_humans h on h.id=s.user_id
    where not exists(select from private.run21_matches z where s.mode='Live'
      and z.dealer_game_id=s.instance_id and z.debug_harness<>'none')
  ), selected as materialized (
    select *, (started_at at time zone p_zone)::date as day from eligible
    where (p_from is null or started_at>=p_from::timestamp at time zone p_zone)
      and started_at<(p_to+1)::timestamp at time zone p_zone
  ), summary as (
    select day,count(distinct user_id) as players,
      count(distinct user_id) filter(where mode='Async') as async,
      count(distinct user_id) filter(where mode='Arcade') as arcade,
      count(distinct user_id) filter(where mode='Live') as live,
      count(*) filter(where first_start) as games
    from selected group by day
  ), detail as (
    select coalesce(nullif(username,''),'Player') as player,game_id as game,mode,started_at,
           instance_id,user_id
    from selected order by started_at desc,mode,instance_id,user_id
    limit 50 offset p_page::bigint*50
  )
  select jsonb_build_object(
    'since',(select since from private.usage_coverage),
    'undated',(select count(*) from eligible where started_at is null),
    'total',(select count(*) from selected),
    'daily',coalesce((select jsonb_agg(s order by day desc) from summary s),'[]'::jsonb),
    'history',coalesce((select jsonb_agg(jsonb_build_object('player',player,'game',game,
      'mode',mode,'started_at',started_at) order by started_at desc,mode,instance_id,user_id)
      from detail),'[]'::jsonb)
  ) into report;
  return report;
end $$;
revoke all on function public.admin_usage_starts(date,date,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.admin_usage_starts(date,date,text,integer) to authenticated;

-- Keep the triggers and historical import in the same transaction. Writers
-- already in flight finish before their source is scanned.
set local lock_timeout = '3s';
create trigger usage_arcade after insert on private.arcade_command_receipts
  for each row when (new.revision>0) execute function private.usage_receipt();
create trigger usage_hill after update of state on private.hill_arcade_runs
  for each row execute function private.usage_receipt();
create trigger usage_delayed after insert on private.delayed_commands
  for each row execute function private.usage_receipt();
create trigger usage_words after insert on private.delayed_word_commands
  for each row execute function private.usage_receipt();
create trigger usage_chess after insert on private.chess_requests
  for each row when (new.mode='async') execute function private.usage_receipt();
create trigger usage_backgammon after insert on private.backgammon_requests
  for each row when (new.mode='async') execute function private.usage_receipt();
create trigger usage_live after insert on public.rounds
  for each row when (current_user not in ('anon','authenticated') and new.dealer_game_id is not null)
  execute function private.usage_live_round();

insert into private.usage_coverage(since) values(clock_timestamp());

insert into private.usage_starts
select 'Arcade',r.id,r.user_id,r.game,r.created_at
from private.arcade_runs r join private.usage_humans h on h.id=r.user_id
where exists(select from private.arcade_command_receipts a
  where a.run_id=r.id and a.user_id=r.user_id and a.revision>0 and private.usage_arcade_action(a.fingerprint))
union all
select 'Arcade',r.id,r.owner_id,private.usage_game('hill-country',r.state#>>'{h,hash}'),r.created_at
from private.hill_arcade_runs r join private.usage_humans h on h.id=r.owner_id
where jsonb_array_length(r.state->'history')>0 or jsonb_array_length(r.state#>'{cards,0,shots}')>0
  or r.state#>>'{cards,0,attempt}' is not null
on conflict do nothing;

-- Async has one identity per child, including repeated titles. First-round
-- clocks can survive even when the child's mutable start marker was cleared.
-- Neither invitation, acceptance, deadline, nor result time is a start.
with receipts as (
  select child_id,actor from private.delayed_commands
    where fingerprint ? 'actions' or private.usage_async_action(fingerprint#>>'{intent,type}')
  union select child_id,actor from private.delayed_word_commands
    where not (response ? 'error') and private.usage_async_action(fingerprint->>'action')
  union select match_id,actor from private.chess_requests
    where mode='async' and private.usage_async_action(fingerprint#>>'{intent,type}')
  union select match_id,actor from private.backgammon_requests
    where mode='async' and private.usage_async_action(intent->>'type')
), clocks as (
  select c.id,a->>'actor' as actor,
    min(to_timestamp((a#>>'{board,startedAt}')::bigint/1000.0)) as ts
  from private.delayed_children c
  cross join lateral jsonb_array_elements(case when jsonb_typeof(c.state->'attempts')='array'
    then c.state->'attempts' else '[]'::jsonb end) a
  where a->>'round'='1' and a#>>'{board,startedAt}' ~ '^[0-9]{13}$'
    and a->>'at' ~ '^[0-9]{13}$' and (a#>>'{board,startedAt}') <= (a->>'at')
  group by 1,2
  union all
  -- Chess starts are the first accepted move by each color, never a board view.
  select c.id,c.state#>>array['players',case mv->>'color' when 'w' then '0' else '1' end,'userId'],
    min(to_timestamp((mv->>'at')::bigint/1000.0))
  from private.delayed_children c
  cross join lateral jsonb_array_elements(case when jsonb_typeof(c.state->'moves')='array'
    then c.state->'moves' else '[]'::jsonb end) mv
  where c.game_type='chess' and mv->>'color' in ('w','b') and mv->>'at' ~ '^[0-9]{13}$'
  group by 1,2
), verified as (
  select c.id,r.actor,private.usage_game(c.game_type,c.config->>'course') as game,m.accepted_at,
    coalesce(k.ts,case when c.state#>>array['parts',r.actor::text,'round']='1'
      and c.state#>>array['parts',r.actor::text,'segmentStartedAt'] ~ '^[0-9]{13}$'
      then to_timestamp((c.state#>>array['parts',r.actor::text,'segmentStartedAt'])::bigint/1000.0) end) as ts
  from receipts r join private.delayed_children c on c.id=r.child_id
  join private.delayed_matches m on m.id=c.match_id
  join private.usage_humans h on h.id=r.actor
  left join clocks k on k.id=c.id and k.actor=r.actor::text
  where m.accepted_at is not null and r.actor in (m.organizer,m.opponent)
)
insert into private.usage_starts
select 'Async',id,actor,game,case when ts between accepted_at and clock_timestamp() then ts end
from verified on conflict do nothing;

-- Live history must have both a dealer-game identity and an actual round.
-- Old imported rosters, settlement keys and session membership alone do not qualify.
with played_rounds as materialized (
  select r.id,r.game_id,r.dealer_game_id,r.hand_number,r.created_at,
         private.usage_game(d.game_type,d.config#>>'{rules,course}') as game
  from public.rounds r join public.dealer_games d on d.id=r.dealer_game_id and d.session_id=r.game_id
  where d.game_type<>'delayed-head-to-head'
    and not exists(select from private.mega_test_live t where t.game_id=r.game_id)
    and not exists(select from private.run21_matches z where z.dealer_game_id=d.id and z.debug_harness<>'none')
), player_evidence as (
  select round_id,player_id from public.player_actions
  union all select round_id,player_id from public.player_cards
  union all select round_id,player_id from public.cribbage_events
  union all select r.id,k::uuid from public.rounds r
    cross join lateral jsonb_object_keys(coalesce(r.horses_state,r.yahtzee_state)->'playerStates') k
    where pg_input_is_valid(k,'uuid')
), enrolled as (
  select r.dealer_game_id,r.game,p.user_id,r.created_at
    from player_evidence a join played_rounds r on r.id=a.round_id
    join public.players p on p.id=a.player_id and p.game_id=r.game_id and not p.is_bot
  union all
  select r.dealer_game_id,r.game,(a->>'userId')::uuid,r.created_at
    from private.history_hands hh join played_rounds r on r.game_id=hh.game_id
      and r.dealer_game_id=hh.dealer_game_id and r.hand_number=hh.hand_number
    cross join lateral jsonb_array_elements(hh.participants) a
    where hh.provenance='captured' and not exists(
      select from public.players p where p.id=(a->>'playerId')::uuid and p.is_bot)
)
insert into private.usage_starts
select 'Live',e.dealer_game_id,e.user_id,e.game,min(e.created_at)
from enrolled e join private.usage_humans h on h.id=e.user_id
group by e.dealer_game_id,e.user_id,e.game on conflict do nothing;
