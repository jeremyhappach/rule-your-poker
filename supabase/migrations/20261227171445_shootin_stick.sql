-- Acquire both constraint locks before changing admission metadata. Abort
-- promptly if a live request holds either table, without waiting in a cycle.
set local lock_timeout='1500ms';
lock table private.delayed_children in access exclusive mode;
lock table private.hill_matches in access exclusive mode nowait;

-- One release switch. Existing racks retain their version and can finish after closure.
alter table private.links_admission add column if not exists stick_enabled boolean not null default false;
insert into public.game_defaults(game_type,ante_amount,presentation_mode)
 values('shootin-stick',5,'fullscreen') on conflict(game_type) do nothing;

create or replace function public.stick_capabilities(p_session_id uuid default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',1,'user_id',auth.uid(),'session_id',p_session_id,'enabled',
  exists(select from private.links_admission where singleton and stick_enabled)
  and private.account_enabled(auth.uid()) and not private.account_is_kid(auth.uid())
  and (p_session_id is null or exists(select from public.players p join public.games g on p.game_id=g.id
    where g.id=p_session_id and g.real_money and p.user_id=auth.uid() and p.status='active' and not p.is_bot)))
$$;
revoke all on function public.stick_capabilities(uuid) from public,anon;
grant execute on function public.stick_capabilities(uuid) to authenticated;

create or replace function private.stick_rules() returns jsonb language sql immutable set search_path='' as $$
 select '{"version":"shootin-stick/1","variant":"8-ball","bindingRoutes":true}'::jsonb
$$;
create or replace function private.stick_initial(id uuid,kind text,users jsonb) returns jsonb
language sql volatile set search_path='' as $$
 select jsonb_build_object('id',id,'game','shootin-stick','rules',private.stick_rules(),'mode',kind,
  'seed',gen_random_uuid(),'users',users,'turn',0,'visit',1,'phase','play','open','[]'::jsonb,
  'last','[]'::jsonb,'cards','[null,null]'::jsonb)
$$;
revoke all on function private.stick_rules(),private.stick_initial(uuid,text,jsonb) from public,anon,authenticated;
create table if not exists private.stick_commands(
 mode text not null, rack uuid not null, actor uuid not null, request_id uuid not null,
 revision bigint not null, visit integer not null, fingerprint jsonb not null, shot jsonb,
 primary key(mode,rack,actor,request_id),unique(mode,rack,revision)
);
create table if not exists private.stick_practice(
 id uuid primary key, owner_id uuid not null unique, revision bigint not null default 0, state jsonb not null
);
create table if not exists private.stick_review(
 rack uuid not null, viewer uuid not null, visit integer not null, watched integer not null,
 primary key(rack,viewer,visit)
);
alter table private.stick_commands enable row level security;
alter table private.stick_practice enable row level security;
alter table private.stick_review enable row level security;
revoke all on private.stick_commands,private.stick_practice,private.stick_review from public,anon,authenticated,service_role;

-- Preserve installed checks on all other titles and fail on unexpected definitions.
do $constraints$
declare expr text;
begin
 select pg_get_expr(conbin,conrelid) into strict expr from pg_constraint
  where conrelid='private.hill_matches'::regclass and conname='hill_matches_check';
 if strpos(expr,'shootin-stick')=0 then
  alter table private.hill_matches drop constraint hill_matches_check;
  execute format($q$alter table private.hill_matches add constraint hill_matches_check check(
    case when state->>'game'='shootin-stick' then coalesce(mode='live' and table_seats is not null and inviter<>opponent
     and state->>'id'=id::text and state->>'mode'=mode and state->'users'=jsonb_build_array(inviter,opponent)
     and state->>'phase' in ('play','complete') and state#>>'{rules,version}'='shootin-stick/1'
     and state->>'turn' in ('0','1'),false) else (%s) end)$q$,expr);
 end if;
 select pg_get_expr(conbin,conrelid) into strict expr from pg_constraint
  where conrelid='private.delayed_children'::regclass and conname='delayed_children_game_type_check';
 if strpos(expr,'shootin-stick')=0 then
  alter table private.delayed_children drop constraint delayed_children_game_type_check;
  execute format('alter table private.delayed_children add constraint delayed_children_game_type_check check(game_type=''shootin-stick'' or (%s))',expr);
 end if;
end $constraints$;

create or replace function pg_temp.stick_patch(fn regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Unexpected definition of % near %',fn,left(needle,90);end if;
 execute replace(src,needle,replacement);
end $$;

do $live$
declare setup regprocedure:='public.links_configure(uuid,uuid,integer,text,jsonb,timestamptz)';
 admit regprocedure:='private.links_begin(uuid,uuid)';
 settle regprocedure:='private.links_settle(private.hill_matches)';
 fn regprocedure;
begin
 foreach fn in array array[setup,admit,'private.advance_ante_phase_exact(uuid,uuid,timestamptz,timestamptz)'::regprocedure,
   'private.megatouch_frozen_stake()'::regprocedure] loop
  perform pg_temp.stick_patch(fn,$a$'hill-country','darts'$a$,$b$'hill-country','darts','shootin-stick'$b$);
 end loop;
 perform pg_temp.stick_patch(setup,$a$IF p_game_type='darts' THEN$a$,
 $b$IF p_game_type='shootin-stick' THEN
   IF g.real_money IS DISTINCT FROM true OR p_config-'ante_amount'<>'{}'::jsonb
    OR NOT (public.stick_capabilities(g.id)->>'enabled')::boolean THEN RAISE EXCEPTION 'stick:configuration';END IF;
 ELSIF p_game_type='darts' THEN$b$);
 perform pg_temp.stick_patch(setup,$a$WHEN p_game_type='darts' THEN darts_real$a$,
  $b$WHEN p_game_type='shootin-stick' THEN stick_enabled WHEN p_game_type='darts' THEN darts_real$b$);
 perform pg_temp.stick_patch(setup,$a$when p_game_type='darts' then private.darts_rules$a$,
  $b$when p_game_type='shootin-stick' then private.stick_rules() when p_game_type='darts' then private.darts_rules$b$);
 perform pg_temp.stick_patch(admit,$a$if dg.game_type='darts' then$a$,
 $b$if dg.game_type='shootin-stick' then
   if g.real_money is distinct from true or dg.config->'rules' is distinct from private.stick_rules()
    or not exists(select from private.links_admission where singleton and stick_enabled)
    or exists(select from public.players p where p.game_id=g.id and p.status='active'
      and (p.is_bot or not private.account_enabled(p.user_id) or private.account_is_kid(p.user_id)))
   then raise exception 'stick:identity';end if;
 elsif dg.game_type='darts' then$b$);
 perform pg_temp.stick_patch(admit,$a$if g.game_type='darts' then$a$,
 $b$if g.game_type='shootin-stick' then
  s:=private.stick_initial(did,'live',frozen->'users');
  plan:=jsonb_build_array(jsonb_build_object('at',ms+259200000));
 elsif g.game_type='darts' then$b$);
 perform pg_temp.stick_patch('private.links_shift(jsonb,bigint,bigint)',$a$s->>'game'='darts'$a$,
   $b$s->>'game' in ('darts','shootin-stick')$b$);
 perform pg_temp.stick_patch(settle,$a$when g.game_type='darts' then g.real_money and dg.game_type='darts'$a$,
  $b$when g.game_type in ('shootin-stick','darts') then g.real_money and dg.game_type=g.game_type$b$);
 perform pg_temp.stick_patch(settle,$a$g.game_type='darts' or config$a$,
  $b$g.game_type in ('darts','shootin-stick') or config$b$);
 perform pg_temp.stick_patch(settle,$a$if g.game_type='darts' then$a$,
 $b$if g.game_type='shootin-stick' then
   winner_i:=(m.state->>'winner')::uuid;
   reason_i:=m.state->>'reason';
   if winner_i is null or winner_i not in (m.inviter,m.opponent) or not coalesce(
    (reason_i='normal' and winner_i=(m.state->'users'->(m.state#>>'{last,-1,won}')::int #>> '{}')::uuid
      and m.state#>'{board,balls,8}'='null'::jsonb)
    or (reason_i='timeout_forfeit' and winner_i<>(m.state->'users'->>(m.state->>'turn')::int)::uuid),false)
   then raise exception 'stick:outcome';end if;
  elsif g.game_type='darts' then$b$);
 perform pg_temp.stick_patch(settle,$a$case when g.game_type='darts' then 'darts_terminal'$a$,
 $b$case when g.game_type='shootin-stick' then 'stick_terminal' when g.game_type='darts' then 'darts_terminal'$b$);
 perform pg_temp.stick_patch(settle,$a$case when g.game_type='darts' then 'Bullseye · '$a$,
 $b$case when g.game_type='shootin-stick' then 'Shootin’ Stick · '||reason_i when g.game_type='darts' then 'Bullseye · '$b$);
 perform pg_temp.stick_patch(settle,$a$case when g.game_type='darts' then 'Bullseye complete'$a$,
 $b$case when g.game_type='shootin-stick' then 'Shootin’ Stick complete' when g.game_type='darts' then 'Bullseye complete'$b$);
 foreach fn in array array['private.links_finish(uuid)'::regprocedure,'private.links_financial(private.hill_matches)'::regprocedure] loop
  perform pg_temp.stick_patch(fn,$a$case when m.state->>'game'='darts' then 'darts_terminal'$a$,
   $b$case when m.state->>'game'='shootin-stick' then 'stick_terminal' when m.state->>'game'='darts' then 'darts_terminal'$b$);
 end loop;
end $live$;
drop trigger if exists stick_pause on public.games;
create trigger stick_pause after update of is_paused on public.games for each row
 when(new.game_type='shootin-stick' and new.is_paused is distinct from old.is_paused) execute function private.links_pause();

do $async$
declare make regprocedure:='public.delayed_create(uuid,uuid,boolean,jsonb)';
 accept regprocedure:='public.delayed_respond(uuid,uuid,text,text)';
 fn regprocedure;
begin
 foreach fn in array array[make,accept] loop
  perform pg_temp.stick_patch(fn,$a$'hill-country','darts')$a$,$b$'hill-country','darts','shootin-stick')$b$);
 end loop;
 perform pg_temp.stick_patch('public.delayed_capabilities()',
  $a$case when exists(select from private.links_admission where singleton and darts_real)$a$,
  $b$case when (public.stick_capabilities(null)->>'enabled')::boolean
   then jsonb_build_array(jsonb_build_object('id','shootin-stick','stake',5,'realQualified',true,'realOnly',true,'rules',private.stick_rules()))
   else '[]'::jsonb end ||
 case when exists(select from private.links_admission where singleton and darts_real)$b$);
 perform pg_temp.stick_patch(make,$a$WHEN 'darts' THEN$a$,
 $b$WHEN 'shootin-stick' THEN
   IF NOT p_real_money OR NOT (public.stick_capabilities(null)->>'enabled')::boolean OR private.account_is_kid(p_opponent)
    THEN RAISE EXCEPTION 'stick:closed';END IF;
   PERFORM private.require_account_enabled(p_opponent);
   cfg:=private.stick_rules();
  WHEN 'darts' THEN$b$);
 perform pg_temp.stick_patch(accept,$a$IF c.game_type='darts' THEN$a$,
 $b$IF c.game_type='shootin-stick' THEN
     IF NOT m.real_money OR NOT (public.stick_capabilities(null)->>'enabled')::boolean
      OR private.account_is_kid(m.organizer) OR c.config IS DISTINCT FROM private.stick_rules()
      THEN RAISE EXCEPTION 'stick:closed';END IF;
     PERFORM private.require_account_enabled(m.organizer);
     dealt:=private.stick_initial(c.id,'async',jsonb_build_array(first_actor,case when first_actor=m.organizer then m.opponent else m.organizer end));
    ELSIF c.game_type='darts' THEN$b$);
end $async$;

-- Publish a closed visit only once, under the parent's lock. Shared by Submit and expiry.
create or replace function private.stick_submit(c private.delayed_children) returns void
language plpgsql set search_path='' as $$
declare s jsonb:=c.state; w uuid; next_i int;
begin
 if c.game_type<>'shootin-stick' or c.terminal or s->>'phase' is distinct from 'submit' then raise exception 'stick:closed';end if;
 w:=(s->>'winner')::uuid;
 next_i:=case when w is null then 1-(s->>'turn')::int else (s->>'turn')::int end;
 s:=s||jsonb_build_object('phase',case when w is null then 'play' else 'complete' end,'last',s->'open',
    'open','[]'::jsonb,'turn',next_i,'visit',(s->>'visit')::int+1);
 update private.delayed_children set state=s,revision=revision+1,actor=(s->'users'->>next_i)::uuid,
  segment=segment+(w is null)::int,started_at=null,available_at=case when w is null then clock_timestamp() else available_at end
  where id=c.id and revision=c.revision and not terminal returning * into strict c;
 if w is not null then
  perform private.delayed_record_outcome(c.id,c.revision,'normal',w,jsonb_build_object('rules',c.config,'last',s->'last'));
 else
  update private.delayed_matches set revision=revision+1 where id=c.match_id;
  perform private.delayed_notify(c.match_id);
 end if;
end $$;
revoke all on function private.stick_submit(private.delayed_children) from public,anon,authenticated,service_role;
select pg_temp.stick_patch('private.delayed_expire(uuid,bigint,timestamptz)',
 $a$-- An earlier active-game deadline$a$,
 $b$if c.game_type='shootin-stick' and c.state->>'phase'='submit' then
   perform private.stick_submit(c);return true;
 end if;
 -- An earlier active-game deadline$b$);
select pg_temp.stick_patch('public.delayed_recovery_claim(uuid)',
 $a$AND c.game_type NOT IN('darts',$a$,$b$AND c.game_type NOT IN('shootin-stick','darts',$b$);
select pg_temp.stick_patch('private.hill_recover(uuid)',
 $a$id=target and game_type='darts'$a$,$b$id=target and game_type in ('darts','shootin-stick')$b$);
select pg_temp.stick_patch('private.hill_recover(uuid)',
 $a$where c.game_type='darts' and (target$a$,$b$where c.game_type in ('darts','shootin-stick') and (target$b$);
select pg_temp.stick_patch('private.hill_recover(uuid)',
 $a$if m.state->>'game'='darts' then perform private.darts_expire_live$a$,
 $b$if m.state->>'game'='shootin-stick' then
    update private.hill_matches set revision=revision+1,due_ms=null,recovery='[]',
     state=state||jsonb_build_object('phase','complete','reason','timeout_forfeit',
      'winner',state->'users'->(1-(state->>'turn')::int))
     where id=m.id and revision=m.revision and paused_ms is null and close_ms is null
       and due_ms<=floor(extract(epoch from clock_timestamp())*1000) returning * into strict m;
    perform private.links_settle(m);
    insert into public.hill_match_signal(user_id) select unnest(array[m.inviter,m.opponent]) order by 1
     on conflict(user_id) do update set nonce=gen_random_uuid();
    exit;
   end if;
   if m.state->>'game'='darts' then perform private.darts_expire_live$b$);


-- Only the authenticated API may supply a simulation. End users have no
-- execute privilege and never submit a table, an outcome, or an actor ID.
create or replace function public.stick_step(p_actor uuid,p_mode text,p_id uuid,p_op text,
 p_revision bigint default null,p_request uuid default null,p_input jsonb default null,p_play jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 g public.games; m private.hill_matches; c private.delayed_children; parent private.delayed_matches;
 practice private.stick_practice; receipt private.stick_commands; fp jsonb; s jsonb; shot jsonb;
 turn_i int; side int; win_i int; winner_id uuid; rev bigint; cutoff bigint; held boolean:=false; ended boolean:=false;
 visit_i int; progress int:=0; watched_i int; now_ms bigint; result jsonb; outcome jsonb; handoff boolean;
begin
 if coalesce(nullif(current_setting('request.jwt.claim.role',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role')
  is distinct from 'service_role' or p_actor is null or p_mode is null or p_mode not in ('practice','live','async')
  or p_op is null or p_op not in ('state','play','submit','watch') then raise exception 'stick:request' using errcode='42501';end if;
 perform private.require_account_enabled(p_actor);
 if private.account_is_kid(p_actor) then raise exception 'stick:access';end if;
 if p_mode='practice' then
  if not exists(select from private.links_admission where singleton and stick_enabled) then raise exception 'stick:closed';end if;
  if p_id is null and p_op='state' then
   p_id:=gen_random_uuid();
   insert into private.stick_practice(id,owner_id,state)
    values(p_id,p_actor,private.stick_initial(p_id,p_mode,jsonb_build_array(p_actor))) on conflict(owner_id) do nothing;
   select id into strict p_id from private.stick_practice where owner_id=p_actor;
  end if;
  select * into strict practice from private.stick_practice where id=p_id and owner_id=p_actor for update;
  rev:=practice.revision;s:=practice.state;
 elsif p_mode='live' then
  select games.* into strict g from public.games games join private.hill_matches h on h.session_id=games.id
   where h.id=p_id and h.table_seats is not null and h.state->>'game'='shootin-stick'
   and p_actor in(h.inviter,h.opponent) for update of games;
  select * into strict m from private.hill_matches where id=p_id for update;
  if not m.finished and (g.current_game_uuid is distinct from m.id or g.game_type is distinct from 'shootin-stick' or
    g.real_money is distinct from true or g.ante_amount is distinct from m.stake or (m.close_ms is null and g.status<>'in_progress'))
   then raise exception 'stick:binding';end if;
  if m.paused_ms is null and not m.finished and coalesce(m.close_ms,m.due_ms)<=floor(extract(epoch from clock_timestamp())*1000) then
   perform private.hill_recover(p_id);
   select * into strict m from private.hill_matches where id=p_id;
  end if;
  rev:=m.revision;s:=m.state;cutoff:=m.due_ms;held:=m.paused_ms is not null;ended:=m.close_ms is not null;
 else
  perform pg_advisory_xact_lock_shared(731907241);
  select * into strict parent from private.delayed_matches where id=(select match_id from private.delayed_children
   where id=p_id and game_type='shootin-stick') and p_actor in(organizer,opponent) and real_money and status in('active','settled') for update;
  select * into strict c from private.delayed_children where id=p_id for update;
  held:=private.delayed_held(parent.id);
  if not held and not c.terminal and c.expires_at<=clock_timestamp() then
   perform private.delayed_expire(c.id,c.segment,c.expires_at);
   select * into strict c from private.delayed_children where id=p_id;
  end if;
  s:=c.state;rev:=c.revision;cutoff:=floor(extract(epoch from c.expires_at)*1000);ended:=c.terminal;
  if c.config is distinct from s->'rules' or c.actor is distinct from (s->'users'->>(s->>'turn')::int)::uuid
   or (not ended and parent.status<>'active') then raise exception 'stick:binding';end if;
 end if;
 turn_i:=(s->>'turn')::int;visit_i:=(s->>'visit')::int;
 side:=case p_actor when (s#>>'{users,0}')::uuid then 0 when (s#>>'{users,1}')::uuid then 1 end;
 if side is null or s->>'id' is distinct from p_id::text or s->'rules' is distinct from private.stick_rules()
  or s->>'mode' is distinct from p_mode or turn_i not in (0,1) or turn_i is null then raise exception 'stick:identity';end if;
 now_ms:=floor(extract(epoch from clock_timestamp())*1000);
 if p_mode='async' and s#>>'{last,0,actor}'<>p_actor::text then
  select coalesce(max(watched),0) into progress from private.stick_review where rack=p_id and viewer=p_actor and visit=visit_i-1;
  if p_op='watch' then
   watched_i:=(p_input->>'watched')::int;
   if watched_i is null or watched_i not between 1 and least(progress+1,jsonb_array_length(s->'last'))
    or p_revision is distinct from rev then raise exception 'stick:review';end if;
   insert into private.stick_review values(p_id,p_actor,visit_i-1,watched_i)
    on conflict(rack,viewer,visit) do update set watched=greatest(private.stick_review.watched,excluded.watched)
    returning watched into progress;
  end if;
 elsif p_op='watch' then raise exception 'stick:review';end if;
 if p_op in ('play','submit') then
  if p_revision is null or p_request is null then raise exception 'stick:identity';end if;
  fp:=jsonb_build_array(p_op,p_revision,p_input);
  select * into receipt from private.stick_commands where mode=p_mode and rack=p_id and actor=p_actor and request_id=p_request;
  if found then
   if receipt.fingerprint is distinct from fp then raise exception 'stick:conflict';end if;
  else
   if side<>turn_i or rev<>p_revision or held or ended or (p_mode<>'practice' and (cutoff is null or now_ms>=cutoff))
    or (p_mode='async' and s#>>'{last,0,actor}'<>p_actor::text and progress<jsonb_array_length(s->'last'))
    then raise exception 'stick:stale';end if;
   if p_op='submit' then
    if p_mode<>'async' or s->>'phase' is distinct from 'submit' or p_input is not null then raise exception 'stick:submit';end if;
    perform private.stick_submit(c);
   else
    if s->>'phase' is distinct from 'play' or jsonb_typeof(p_input) is distinct from 'object'
      or jsonb_typeof(p_play->'pass') is distinct from 'boolean'
      or jsonb_array_length(p_play#>'{board,balls}') is distinct from 16
      or jsonb_array_length(p_play#>'{before,balls}') is distinct from 16
      or (s?'board' and s->'board' is distinct from p_play->'before')
      or (p_mode<>'practice' and p_input->>'action' not in ('shot','accept','rerack','return'))
     then raise exception 'stick:invalid';end if;
    win_i:=(p_play->>'won')::int;
    if win_i is not null then
     if p_mode='practice' or win_i not in (0,1) or p_play#>'{board,balls,8}' is distinct from 'null'::jsonb
       or p_input->>'action' is distinct from 'shot' or p_play#>>'{before,breaking}' is distinct from 'false'
       or not exists(select from jsonb_array_elements(p_play->'events') e where e->>0='pot' and e->>1='8')
      then raise exception 'stick:terminal';end if;
     winner_id:=(s->'users'->>win_i)::uuid;
    end if;
    handoff:=(p_play->>'pass')::boolean;
    shot:=p_play||jsonb_build_object('actor',p_actor,'seq',rev+1,'key',p_request,'input',p_input,'visit',visit_i);
    s:=s||jsonb_build_object('board',p_play->'board','winner',winner_id,'reason',case when winner_id is not null then 'normal' end);
    if p_mode='async' then
     s:=s||jsonb_build_object('open',(s->'open')||jsonb_build_array(shot),
      'phase',case when handoff or winner_id is not null then 'submit' else 'play' end);
     update private.delayed_children set state=s,revision=revision+1,started_at=coalesce(started_at,clock_timestamp())
      where id=p_id returning * into c;
    elsif p_mode='live' then
     if handoff then cutoff:=now_ms+259200000;end if;
     s:=s||jsonb_build_object('last',jsonb_build_array(shot),'visit',visit_i+handoff::int,
      'turn',case when handoff then 1-turn_i else turn_i end,'phase',case when winner_id is null then 'play' else 'complete' end);
     update private.hill_matches set state=s,revision=revision+1,due_ms=case when winner_id is null then cutoff end,
      recovery=case when winner_id is null then jsonb_build_array(jsonb_build_object('at',cutoff)) else '[]'::jsonb end
      where id=p_id returning * into strict m;
     if winner_id is not null then perform private.links_settle(m);end if;
     insert into public.hill_match_signal(user_id) values((s->'users'->>(1-side))::uuid)
      on conflict(user_id) do update set nonce=gen_random_uuid();
    else
     update private.stick_practice set state=s,revision=revision+1 where id=p_id;
    end if;
   end if;
   insert into private.stick_commands values(p_mode,p_id,p_actor,p_request,rev,visit_i,fp,shot);
  end if;
  -- Read through the same membership check. Lost acknowledgements recover
  -- their original shot even when a newer revision has been committed.
  return public.stick_step(p_actor,p_mode,p_id,'state')||jsonb_build_object('delivery',coalesce(shot,receipt.shot));
 end if;
 if p_mode='async' then
  if ended then outcome:=private.delayed_child_record(c)->'outcome';end if;
  if side<>turn_i and not ended then
   s:=(s-array['open','board','winner','reason'])||jsonb_build_object('phase','waiting','board',s#>'{last,-1,board}');
  end if;
 end if;
 return jsonb_build_object('state',s,'side',side,'revision',rev,'paused',held,'deadline',cutoff,
  'table',case when p_mode='live' then private.links_financial(m) end,'matchId',parent.id,
  'stake',coalesce(m.stake,c.stake),'outcome',outcome,'watched',progress);
end $$;
revoke all on function public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb) to service_role;
