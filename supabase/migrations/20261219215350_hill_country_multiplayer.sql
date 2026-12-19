-- Admin Hill Country. The only browser-readable record is a per-user wake-up nonce.
-- IDs used by the financial system are independent, server-generated identifiers.
create table private.hill_matches (
 id uuid primary key, session_id uuid not null default gen_random_uuid() unique,
 dealer_id uuid not null default gen_random_uuid() unique,
 round_id uuid not null default gen_random_uuid() unique,
 inviter uuid not null references auth.users, opponent uuid not null references auth.users,
 mode text not null check(mode in ('live','async')), stake integer not null default 5 check(stake=5),
 revision bigint not null default 0, state jsonb not null, recovery jsonb not null,
 due_ms bigint, accepted_ms bigint, created_ms bigint not null, predecessor uuid references private.hill_matches,
 check(inviter<>opponent and state->>'id'=id::text and state->>'mode'=mode
   and state#>>'{h,rules}'='ptown-golf/1' and state->>'phase' in ('invitation','expired','play','complete')
   and state->'users'=case when accepted_ms is null then jsonb_build_array(inviter) else jsonb_build_array(inviter,opponent) end),
 check(jsonb_typeof(recovery)='array' and (due_ms is null)=(jsonb_array_length(recovery)=0))
);
create unique index hill_single_offer on private.hill_matches(least(inviter,opponent),greatest(inviter,opponent),mode)
 where state->>'phase' in ('invitation','play');
create index hill_recoverable on private.hill_matches(due_ms) where due_ms is not null;
create table private.hill_receipts(
 match_id uuid primary key references private.hill_matches, terminal_revision bigint not null,
 winner uuid, reason text not null, cards jsonb not null, recorded_at timestamptz not null default clock_timestamp()
);
alter table private.hill_matches enable row level security;
alter table private.hill_receipts enable row level security;
revoke all on private.hill_matches,private.hill_receipts from public,anon,authenticated,service_role;

create table public.hill_match_signal(user_id uuid primary key references auth.users on delete cascade,
 nonce uuid not null default gen_random_uuid());
alter table public.hill_match_signal enable row level security;
revoke all on public.hill_match_signal from public,anon,authenticated,service_role;
grant select on public.hill_match_signal to authenticated;
create policy hill_signal_self on public.hill_match_signal for select to authenticated
 using (user_id=(select auth.uid()) and (select public.is_admin(auth.uid())) and (select private.account_enabled(auth.uid())));
alter publication supabase_realtime add table public.hill_match_signal;

-- Neither legacy results nor ledger channels are Golf replay endpoints, even for administrators.
create function private.hill_shared(sid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from private.hill_matches where session_id=sid)
$$;
revoke all on function private.hill_shared(uuid) from public,anon,authenticated,service_role;
grant execute on function private.hill_shared(uuid) to anon,authenticated,service_role;
create policy hill_conceal on public.games as restrictive for all to anon,authenticated using (private.hill_shared(id));
create policy hill_conceal on public.players as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.dealer_games as restrictive for all to anon,authenticated using (private.hill_shared(session_id));
create policy hill_conceal on public.rounds as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.game_results as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.gameplay_transfer_batches as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.session_player_snapshots as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.session_events as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.game_state_debug_log as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.debug_events as restrictive for all to anon,authenticated using (private.hill_shared(game_id));
create policy hill_conceal on public.delayed_match_updates as restrictive for all to anon,authenticated using (private.hill_shared(match_id));
create policy hill_conceal on public.platform_notifications as restrictive for all to anon,authenticated using (private.hill_shared(match_id));
create policy hill_conceal on public.player_transactions as restrictive for all to anon,authenticated using (private.hill_shared(source_game_id));
create policy hill_conceal on public.insert_audit_log as restrictive for all to anon,authenticated using (private.hill_shared(case when metadata->>'game_id' ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then (metadata->>'game_id')::uuid end));

-- Allow only the new child to have a 48-hour window. Legacy timing remains byte-for-byte intact.
do $constraints$
declare kind text; window_i text;
begin
 select pg_get_expr(conbin,conrelid) into strict kind from pg_constraint where conrelid='private.delayed_children'::regclass and conname='delayed_children_game_type_check' and convalidated;
 select pg_get_expr(conbin,conrelid) into strict window_i from pg_constraint where conrelid='private.delayed_children'::regclass and conname='delayed_children_check' and convalidated;
 if position('hill-country' in kind)>0 or position('72:00:00' in window_i)=0 then raise exception 'golf:constraint_drift';end if;
 execute format($ddl$alter table private.delayed_children drop constraint delayed_children_game_type_check,
  add constraint delayed_children_game_type_check check(game_type='hill-country' or (%s)),
  drop constraint delayed_children_check,
  add constraint delayed_children_check check(case when game_type='hill-country'
    then available_at is not null and last_call_at is not null and expires_at is not null
     and last_call_at=available_at+interval '24 hours' and expires_at=available_at+interval '48 hours'
    else (%s) end)$ddl$,kind,window_i);
end $constraints$;

-- Fail closed on changes to any shared owner. CREATE OR REPLACE preserves ACL and identity.
do $extensions$
declare item record; src text;
begin
 for item in select * from (values
   ('public.read_session_frame(uuid)','ff65f99e0240cb1275112a555e8e41f1',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(p_game_id) THEN raise exception 'golf:private' using errcode='42501'; END IF;
$new$),
   ('public.get_hand_history(uuid,uuid)','e31e81a03c3636cc4f531c69770e6aef',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(p_game_id) THEN raise exception 'golf:private' using errcode='42501'; END IF;
$new$),
   ('public.delayed_home_before_reviews(uuid)','ae702b0012ef5301b40fa14ed2220c8b',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(p_match) THEN raise exception 'golf:private' using errcode='42501'; END IF;
$new$),
   ('public.delayed_match_record(uuid,uuid)','87b2649fc6dc4a2685195c436f4574e7',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(p_match) THEN raise exception 'golf:private' using errcode='42501'; END IF;
$new$),
   ('public.delayed_finale_ack(uuid)','3051542a7cea12c1f728b0794c19ceef',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(p_match) THEN raise exception 'golf:private' using errcode='42501'; END IF;
$new$),
   ('public.delayed_remove(uuid,uuid)','e661dfedb59d4f2d07ced6181da3b98c',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(p_match) THEN raise exception 'golf:private' using errcode='42501'; END IF;
$new$),
   ('private.delayed_notify(uuid)','c5d9343e4ded2233edfd49af7ad7c144',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(parent) THEN RETURN; END IF;
$new$),
   ('private.push_sync(uuid)','44d12ada7a9b3ec39d12b9f11f44b17a',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(parent) THEN RETURN; END IF;
$new$),
   ('private.delayed_signal()','c70ca6bff17a2fdf0c09265301a0a192',$old$
BEGIN
$old$,$new$
BEGIN
 IF NOT private.hill_shared(NEW.id) THEN RETURN NEW; END IF;
$new$),
   ('public.delayed_reviews(uuid)','033f7419f7622575b1ddb9ba9d94aa00',$old$WHERE id=c.match_id AND who$old$,$new$WHERE id=c.match_id AND private.hill_shared(c.match_id) AND who$new$),
   ('public.delayed_review_begin(uuid)','3621512bc44af2d72b526408fe532316',$old$WHERE id=e.match_id AND who$old$,$new$WHERE id=e.match_id AND private.hill_shared(e.match_id) AND who$new$),
   ('public.delayed_review_ack(uuid)','12b60398598d742ed9b5fabaca44ae6b',$old$WHERE id=e.match_id AND who$old$,$new$WHERE id=e.match_id AND private.hill_shared(e.match_id) AND who$new$),
   ('public.delayed_history(uuid,timestamp with time zone,uuid)','61bbfd34b5fe15ce0ba44d2e5c5973e3',$old$WHERE auth.uid() IN(candidate.organizer$old$,$new$WHERE private.hill_shared(candidate.id) AND auth.uid() IN(candidate.organizer$new$),
   ('public.delayed_archive_page(uuid,timestamp with time zone,uuid)','d31fd44e128207d70b772a75e985c517',$old$WHERE v.who=p_profile AND m.status='settled'$old$,$new$WHERE private.hill_shared(m.id) AND v.who=p_profile AND m.status='settled'$new$),
   ('public.delayed_list(timestamp with time zone,uuid)','d6a2edfcccdbd6ec7bcad5009adc9830',$old$WHERE NOT EXISTS(SELECT FROM private.delayed_removals r WHERE r.match_id=delayed_matches.id)$old$,$new$WHERE private.hill_shared(delayed_matches.id) AND NOT EXISTS(SELECT FROM private.delayed_removals r WHERE r.match_id=delayed_matches.id)$new$),
   ('public.delayed_lobby()','b390bf8a72f1c6eca6500eaf5212c946',$old$WHERE v.who IN(m.organizer,m.opponent) AND m.status$old$,$new$WHERE private.hill_shared(m.id) AND v.who IN(m.organizer,m.opponent) AND m.status$new$),
   ('public.delayed_opponent_page(text,text,jsonb)','a1a686fe0fd9da534656e40d38ffbd9f',$old$WHERE m.accepted_at IS NOT NULL AND (m.organizer=auth.uid()$old$,$new$WHERE private.hill_shared(m.id) AND m.accepted_at IS NOT NULL AND (m.organizer=auth.uid()$new$),
   ('private.async_match_attention(uuid,uuid)','9ced20e0e4dc0d7e89381e307f2eb065',$old$WHERE who IN(m.organizer,m.opponent) AND (parent IS NULL OR m.id=parent)$old$,$new$WHERE private.hill_shared(m.id) AND who IN(m.organizer,m.opponent) AND (parent IS NULL OR m.id=parent)$new$),
   ('private.delayed_turn_window()','3e1c6714f434b0ea44cdea3bd7e6b6eb',$old$
BEGIN
$old$,$new$
BEGIN
 IF NEW.game_type='hill-country' THEN
  NEW.last_call_at:=NEW.available_at+interval '24 hours';NEW.expires_at:=NEW.available_at+interval '48 hours';
  RETURN NEW;
 END IF;
$new$)
 ) as patches(signature,expected,needle,replacement) loop
  select replace(pg_get_functiondef(item.signature::regprocedure),chr(13),'') into strict src;
  if md5(src)<>item.expected or cardinality(string_to_array(src,item.needle))<>2 then raise exception 'golf:definition drift %',item.signature; end if;
  execute replace(src,item.needle,item.replacement);
 end loop;
end $extensions$;

create function private.hill_admin(person uuid) returns void language plpgsql set search_path='' as $$
begin
 perform private.require_account_enabled(person);
 perform 1 from public.user_roles where user_id=person and role='admin' for share;
 if not found then raise exception 'golf:forbidden' using errcode='42501';end if;
end $$;

create function private.hill_live_start(m private.hill_matches) returns void language plpgsql set search_path='' as $$
begin
 insert into public.games(id,name,status,real_money,current_host,game_type,ante_amount,dealer_position,pot,buy_in,is_paused,pending_session_end)
 values(m.session_id,'Hill Country','in_progress',false,m.inviter,'hill-country',m.stake,1,0,0,false,true);
 insert into public.dealer_games(id,session_id,dealer_user_id,game_type,config)
 values(m.dealer_id,m.session_id,m.inviter,'hill-country',jsonb_build_object('course',m.state#>>'{h,hash}','ante_amount',m.stake));
 update public.games set current_game_uuid=m.dealer_id where id=m.session_id;
 insert into public.players(id,user_id,game_id,position,chips,is_bot,status,sitting_out,waiting)
 values(gen_random_uuid(),m.inviter,m.session_id,1,100,false,'active',false,false),
       (gen_random_uuid(),m.opponent,m.session_id,2,100,false,'active',false,false);
 insert into public.rounds(id,game_id,dealer_game_id,round_number,cards_dealt,status)
 values(m.round_id,m.session_id,m.dealer_id,1,0,'betting');
end $$;

-- Score from the append-only shot log, including hazards, pickups and whiffs.
create function private.hill_score(card jsonb,live boolean) returns integer language plpgsql set search_path='' as $$
declare e jsonb; n int:=0; points int:=0; misses int:=0; done boolean:=false;
begin
 for e in select value from jsonb_array_elements(card->'shots') loop
  n:=n+1;
  if done or (e->>'seq')::integer is distinct from n or coalesce((e->>'penalty')::int,-1) not between 0 and 1
  then raise exception 'golf:sequence';end if;
  misses:=case when e->>'whiff'='true' then misses+1 else 0 end;
  points:=case when live and misses=2 then 8 else least(8,points+1+(e->>'penalty')::int) end;
  done:=points=8 or coalesce((e->>'holed')::boolean,false);
  if (e->>'score')::int is distinct from points then raise exception 'golf:points';end if;
 end loop;
 if (card->>'done')::boolean is distinct from done or (card->>'score')::int is distinct from points then raise exception 'golf:card';end if;
 return case when done then points end;
end $$;

create function private.hill_settle(m private.hill_matches) returns void language plpgsql set search_path='' as $$
declare cards jsonb:=m.state->'cards'; a int; b int; winner_i uuid; reason_i text; cfg jsonb;
 g public.games; first_id uuid; second_id uuid; winner_id uuid; loser_id uuid; deltas jsonb; child_rev bigint;
begin
 if m.stake<>5 or m.accepted_ms is null or m.state->>'phase'<>'complete' or jsonb_array_length(cards)<>2
 then raise exception 'golf:binding';end if;
 a:=private.hill_score(cards->0,m.mode='live'); b:=private.hill_score(cards->1,m.mode='live');
 if a is null or b is null then
  if m.mode<>'async' or m.accepted_ms+172800000>floor(extract(epoch from clock_timestamp())*1000) then raise exception 'golf:early';end if;
  winner_i:=case when a is not null then m.inviter when b is not null then m.opponent end;
  reason_i:=case when winner_i is null then 'draw' else 'timeout_forfeit' end;
 else
  winner_i:=case when a<b then m.inviter when a>b then m.opponent end;
  reason_i:=case when winner_i is null then 'draw' else 'normal' end;
 end if;
 if m.state->'result' is distinct from jsonb_build_object('reason',reason_i,'winner',case winner_i when m.inviter then 0 when m.opponent then 1 end)
 then raise exception 'golf:outcome';end if;
 insert into private.hill_receipts(match_id,terminal_revision,winner,reason,cards)
 values(m.id,m.revision,winner_i,reason_i,cards);

 if m.mode='async' then
  -- Golf owns the simultaneous clocks. Materialize the one-child financial parent
  -- only at close so the standard alternating-turn worker cannot forfeit either player.
  cfg:=jsonb_build_object('game','hill-country','course',m.state#>>'{h,hash}','stake',m.stake);
  insert into private.delayed_matches(id,organizer,opponent,status,real_money,offer,offer_hash,created_at,expires_at,accepted_at)
   values(m.session_id,m.inviter,m.opponent,'active',false,jsonb_build_array(cfg),md5(jsonb_build_array(cfg)::text),
     to_timestamp(m.created_ms/1000.0),to_timestamp((m.created_ms+86400000)/1000.0),to_timestamp(m.accepted_ms/1000.0));
  insert into private.delayed_children(id,match_id,ordinal,game_type,stake,config,available_at)
   values(m.dealer_id,m.session_id,1,'hill-country',m.stake,cfg,to_timestamp(m.accepted_ms/1000.0)) returning revision into child_rev;
  perform private.delayed_record_outcome(m.dealer_id,child_rev,reason_i,winner_i,jsonb_build_object('course',cfg->'course','revision',m.revision));
  if not exists(select from private.delayed_settlements where match_id=m.session_id and game_id=m.session_id and
    organizer_delta=case winner_i when m.inviter then m.stake when m.opponent then -m.stake else 0 end)
  then raise exception 'golf:missing_parent';end if;
 else
  select * into strict g from public.games where id=m.session_id for update;
  if g.current_game_uuid is distinct from m.dealer_id or g.real_money is distinct from false or g.is_paused or g.status<>'in_progress'
    or g.game_type is distinct from 'hill-country' or g.ante_amount is distinct from m.stake or g.pot<>0
    or not exists(select from public.dealer_games where id=m.dealer_id and session_id=g.id and game_type='hill-country'
        and config->>'course'=m.state#>>'{h,hash}' and (config->>'ante_amount')::int=m.stake)
  then raise exception 'golf:live_binding';end if;
  perform 1 from public.players where game_id=g.id order by id for update;
  if (select count(*) from public.players where game_id=g.id)<>2 then raise exception 'golf:seats';end if;
  select id into strict first_id from public.players where game_id=g.id and user_id=m.inviter and not is_bot and chips=100;
  select id into strict second_id from public.players where game_id=g.id and user_id=m.opponent and not is_bot and chips=100;
  winner_id:=case winner_i when m.inviter then first_id when m.opponent then second_id end;
  loser_id:=case winner_i when m.inviter then second_id when m.opponent then first_id end;
  deltas:=case when winner_i is null then jsonb_build_object(first_id,0,second_id,0)
    else jsonb_build_object(winner_id,m.stake,loser_id,-m.stake) end;
  insert into public.game_results(game_id,dealer_game_id,hand_number,settlement_key,game_type,winner_player_id,
    winner_username,winning_hand_description,pot_won,player_chip_changes,is_chopped)
   values(g.id,m.dealer_id,1,'hill_country_terminal','hill-country',winner_id,
     coalesce((select username from public.profiles where id=winner_i),'Tie'),'Golf · '||a||' / '||b,
     case when winner_i is null then 0 else m.stake end,deltas,winner_i is null);
  if winner_i is not null then
   perform public.settle_gameplay_chip_transfers(g.id,jsonb_build_array(jsonb_build_object(
     'from',jsonb_build_object('kind','player','playerId',loser_id),
     'to',jsonb_build_object('kind','player','playerId',winner_id),'amount',m.stake)),'win');
  end if;
  update public.rounds set status='completed',decision_deadline=null,current_turn_position=null
   where id=m.round_id and game_id=g.id and dealer_game_id=m.dealer_id and status='betting';
  if not found then raise exception 'golf:round';end if;
  insert into public.session_player_snapshots(game_id,dealer_game_id,player_id,user_id,username,chips,is_bot,hand_number)
   select g.id,m.dealer_id,p.id,p.user_id,pr.username,p.chips,false,1 from public.players p
   join public.profiles pr on pr.id=p.user_id where p.game_id=g.id;
  update public.games set status='session_ended',session_ended_at=clock_timestamp(),pending_session_end=false,
   game_over_at=clock_timestamp(),last_round_result='Golf complete',awaiting_next_round=false where id=g.id;
 end if;
 if exists(select from public.player_transactions where source_game_id=m.session_id) or
    (select count(*) from public.session_player_snapshots where game_id=m.session_id)<>2
 then raise exception 'golf:financial_boundary';end if;
end $$;

-- Every recovery entry is produced by the same reducer as a played shot.
-- Consume one overdue transition at a time under the match lock.
create function private.hill_advance(m private.hill_matches, actor uuid, op text, next_state jsonb, plan jsonb)
returns private.hill_matches language plpgsql set search_path='' as $$
declare ms bigint:=floor(extract(epoch from clock_timestamp())*1000); prior jsonb:=m.state;
 phase text:=prior->>'phase'; after_phase text:=next_state->>'phase'; seat int; j int;
 accepted bigint:=m.accepted_ms; next_due bigint:=(plan#>>'{0,at}')::bigint; notify_both boolean:=false;
begin
 if next_state->'h' is distinct from prior->'h' or next_state->>'id' is distinct from m.id::text
    or next_state->>'mode' is distinct from m.mode or next_state->'created' is distinct from prior->'created'
    or not ((next_state->'receipts') @> (prior->'receipts')) or jsonb_typeof(plan) is distinct from 'array'
 then raise exception 'golf:identity';end if;
 if actor is null then
  if op<>'timeout' or m.due_ms is null or ms<m.due_ms or next_state is distinct from m.recovery#>'{0,state}'
  then raise exception 'golf:not_due';end if;
 elsif actor not in (m.inviter,m.opponent) or op='timeout' or m.due_ms<=ms then raise exception 'golf:stale';end if;
 seat:=case when actor=m.inviter then 0 else 1 end;
 if phase='invitation' then
  if after_phase='play' and op='accept' and actor=m.opponent then
   perform private.hill_admin(m.inviter);
   accepted:=(next_state->>'accepted')::bigint;
   if accepted is null or accepted>ms or ms-accepted>15000 or accepted<m.created_ms or ms>=m.created_ms+86400000
    or jsonb_array_length(next_state->'cards')<>2 or next_state#>>'{cards,0,score}' is distinct from '0'
    or next_state#>>'{cards,1,score}' is distinct from '0'
    or (m.mode='async' and (next_state->>'expires')::bigint is distinct from accepted+172800000)
    or (m.mode='live' and (next_state->>'turnDue')::bigint is distinct from accepted+35000)
   then raise exception 'golf:conditions';end if;
  elsif after_phase is distinct from 'expired' or op not in ('cancel','decline','timeout')
    or (op='cancel' and actor<>m.inviter) or (op='decline' and actor<>m.opponent)
  then raise exception 'golf:invitation';end if;
  notify_both:=true;
 elsif phase='play' then
  if after_phase not in ('play','complete') or op not in ('begin','finish','timeout','pause','resume')
    or next_state->'expires' is distinct from prior->'expires' or next_state->'accepted' is distinct from prior->'accepted'
    or jsonb_array_length(next_state->'cards')<>2 then raise exception 'golf:phase';end if;
  if actor is not null then
   if op in ('pause','resume') then
    if m.mode<>'live' or next_state->'cards' is distinct from prior->'cards' or after_phase<>'play'
    then raise exception 'golf:pause';end if;
    update public.games set is_paused=op='pause' where id=m.session_id and not real_money and status='in_progress' and is_paused=(op='resume');
    if not found then raise exception 'golf:pause_state';end if;
   elsif (m.mode='live' and (prior->>'turn')::int is distinct from seat)
    or prior->'pausedAt' is not null
    or next_state->'cards'->(1-seat) is distinct from prior->'cards'->(1-seat)
    or ((prior->'cards'->seat)->>'done')::boolean
    or (op='begin' and ((next_state->'cards'->seat)-'attempt' is distinct from (prior->'cards'->seat)-'attempt'
      or (prior->'cards'->seat)->>'attempt' is not null or (next_state->'cards'->seat)->>'attempt' is null))
    or (op='finish' and ((prior->'cards'->seat)->>'attempt' is null or (next_state->'cards'->seat)->>'attempt' is not null
     or ((next_state->'cards'->seat)->'shots') - (-1) is distinct from (prior->'cards'->seat)->'shots'))
   then raise exception 'golf:turn';end if;
  end if;
  notify_both:=m.mode='live' or after_phase='complete';
 elsif phase='complete' and m.mode='async' and op in ('open','checkpoint','viewed') then
  if next_state-'receipts'-'cards' is distinct from prior-'receipts'-'cards'
    or next_state->'cards'->(1-seat) is distinct from prior->'cards'->(1-seat)
    or (next_state->'cards'->seat)-'offset'-'review' is distinct from (prior->'cards'->seat)-'offset'-'review'
    or jsonb_array_length(next_state->'cards')<>2
  then raise exception 'golf:immutable';end if;
 else raise exception 'golf:closed';end if;
 if (after_phase='play' and next_state->'pausedAt' is null) is distinct from (next_due is not null)
   or (next_due is not null and (next_due<=coalesce(case when actor is null then m.due_ms end,ms)
     or plan#>>'{0,state,id}' is distinct from m.id::text))
 then raise exception 'golf:recovery_plan';end if;
 update private.hill_matches set revision=m.revision+1,state=next_state,accepted_ms=accepted,due_ms=next_due,recovery=plan
   where id=m.id and revision=m.revision returning * into strict m;
 if m.mode='live' and phase='invitation' and after_phase='play' then perform private.hill_live_start(m);end if;
 if phase='play' and after_phase='complete' then perform private.hill_settle(m);end if;
 if notify_both then
   insert into public.hill_match_signal(user_id) select unnest(array[m.inviter,m.opponent]) order by 1
   on conflict(user_id) do update set nonce=gen_random_uuid();
 end if;
 return m;
end $$;

create function private.hill_recover(target uuid default null) returns void language plpgsql set search_path='' as $$
declare m private.hill_matches;
begin
 for m in select * from private.hill_matches where due_ms<=floor(extract(epoch from clock_timestamp())*1000)
  and (target is null or id=target) order by due_ms limit 32 for update skip locked loop
  begin
   while m.due_ms<=floor(extract(epoch from clock_timestamp())*1000) loop
    m:=private.hill_advance(m,null,'timeout',m.recovery#>'{0,state}',m.recovery-0);
   end loop;
  exception when others then
   if target is not null then raise;end if;
   raise warning 'Golf recovery failed for % (%)',m.id,sqlstate;
  end;
 end loop;
end $$;

create function public.hill_country_match(p_actor uuid,p_action text,p_id uuid default null,p_peer uuid default null,
 p_revision bigint default null,p_state jsonb default null,p_plan jsonb default null,p_previous uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m private.hill_matches; ms bigint; rows_i jsonb; peers jsonb; inserted int;
begin
 if p_actor is null then raise exception 'golf:forbidden';end if;
 perform private.hill_admin(p_actor);
 ms:=floor(extract(epoch from clock_timestamp())*1000);
 if p_action='clock' then return jsonb_build_object('now',ms);end if;
 if p_action='lobby' then
  select coalesce(jsonb_agg(jsonb_build_object('id',r.user_id,'name',pr.username) order by pr.username),'[]')
   into peers from public.user_roles r join public.profiles pr on pr.id=r.user_id
   where r.role='admin' and r.user_id<>p_actor and private.account_enabled(r.user_id) and not private.account_is_kid(r.user_id);
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'mode',mode,'name',state#>>'{h,course}',
    'phase',state->>'phase','incoming',opponent=p_actor,'peer',case when inviter=p_actor then opponent else inviter end,
    'expires',state->'expires','mine',state->>'turn'=idx::text,'done',state->'cards'->idx->'done',
    'review',state->'cards'->idx->'review')),'[]') into rows_i
   from (select *,case when inviter=p_actor then 0 else 1 end idx from private.hill_matches
     where p_actor in (inviter,opponent) and state->>'phase'<>'expired'
      and (state->>'phase'<>'invitation' or due_ms>ms)
      and (mode<>'live' or state->>'phase'<>'complete')
     order by state->>'phase'='complete',created_ms desc) q;
  return jsonb_build_object('now',ms,'peers',peers,'games',rows_i);
 end if;
 if p_id is null then raise exception 'golf:id';end if;
 if p_action='create' then
  if p_peer is null or p_peer=p_actor then raise exception 'golf:peer';end if;
  perform private.hill_admin(p_peer);
  if p_previous is not null and not exists(select from private.hill_matches prev where prev.id=p_previous
      and prev.state->>'phase'='complete' and prev.mode=p_state->>'mode' and p_actor in(prev.inviter,prev.opponent)
      and p_peer in(prev.inviter,prev.opponent) and prev.state->'h'=p_state->'h'
      and (prev.mode='live' or prev.state->'cards'->(case when p_actor=prev.inviter then 0 else 1 end)->>'review'='viewed'))
   then raise exception 'golf:predecessor';end if;
  if p_state->>'phase' is distinct from 'invitation' or p_state->>'id' is distinct from p_id::text
    or p_state->'users' is distinct from jsonb_build_array(p_actor) or p_state->'cards' is distinct from '[]'::jsonb
    or p_state ?| array['real_money','realMoney','stake','result']
    or (p_state->>'created')::bigint not between ms-15000 and ms
    or (p_state->>'expires')::bigint is distinct from (p_state->>'created')::bigint+86400000
    or p_plan#>>'{0,at}' is distinct from p_state->>'expires' or p_plan#>>'{0,state,phase}' is distinct from 'expired'
   then raise exception 'golf:offer';end if;
  perform private.hill_recover(id) from private.hill_matches where p_actor in(inviter,opponent) and due_ms<=ms;
  insert into private.hill_matches(id,inviter,opponent,mode,state,recovery,due_ms,created_ms,predecessor)
   values(p_id,p_actor,p_peer,p_state->>'mode',p_state,p_plan,(p_state->>'expires')::bigint,(p_state->>'created')::bigint,p_previous)
   on conflict do nothing;
  get diagnostics inserted=row_count;
  if inserted=1 then
   insert into public.hill_match_signal(user_id) values(p_peer) on conflict(user_id) do update set nonce=gen_random_uuid();
  end if;
 end if;
 select * into strict m from private.hill_matches where id=p_id and p_actor in(inviter,opponent) for update;
 perform private.hill_recover(p_id);
 select * into strict m from private.hill_matches where id=p_id;
 if p_action='create' and (m.inviter<>p_actor or m.opponent<>p_peer or m.mode<>p_state->>'mode'
    or m.state->'h' is distinct from p_state->'h' or m.predecessor is distinct from p_previous)
 then raise exception 'golf:identity';end if;
 if p_action not in ('create','read') then
  if m.revision is distinct from p_revision then return '{"retry":true}'::jsonb;end if;
  m:=private.hill_advance(m,p_actor,p_action,p_state,p_plan);
 end if;
 -- Service-only. The API must project through the per-viewer reducer before returning anything.
 return jsonb_build_object('state',m.state,'revision',m.revision,'peer',case when p_actor=m.inviter then m.opponent else m.inviter end,
   'incoming',p_actor=m.opponent,'now',floor(extract(epoch from clock_timestamp())*1000));
end $$;
revoke all on function private.hill_admin(uuid),private.hill_live_start(private.hill_matches),private.hill_score(jsonb,boolean),
 private.hill_settle(private.hill_matches),private.hill_advance(private.hill_matches,uuid,text,jsonb,jsonb),private.hill_recover(uuid),
 public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid) to service_role;
select cron.schedule('ptown-hill-country-match-recovery','5 seconds','select private.hill_recover()');
