-- Close new real-money starts until the installed financial proof and client pass.
-- Existing accepted rounds must still finish if the switch closes again.
alter table private.links_admission
 add column if not exists links_real boolean not null default false,
 add column if not exists darts_real boolean not null default false;

create or replace function pg_temp.money_patch(fn regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');
begin
 if strpos(src,replacement)>0 then return; end if;
 if cardinality(string_to_array(src,needle))<>2 then
  raise exception 'Unexpected definition of % near %',fn, left(needle,100);
 end if;
 execute replace(src,needle,replacement);
end $$;

-- Frolf shares the transport. Only the active Mount Hawley course qualifies.
create or replace function private.links_real_course(cfg jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(cfg->>'course'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'
  and coalesce(cfg->>'version','ptown-golf/1')='ptown-golf/1',false)
$$;
revoke all on function private.links_real_course(jsonb) from public,anon,authenticated;

select pg_temp.money_patch('public.links_capabilities(uuid)',
 $a$exists(select from private.links_admission where enabled)$a$,
 $b$exists(select from private.links_admission l join public.games g on g.id=p_session_id
  where l.singleton and l.enabled and (g.real_money=false or l.links_real))$b$);

-- Bullseye uses the same two-human dealer offer, consent and terminal owners.
-- Distinct game identity and a frozen version select the rules.
create or replace function private.darts_rules(format_id text) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if format_id is null or format_id not in ('501','301','Cricket') then raise exception 'darts:format';end if;
 return jsonb_build_object('version','darts/2','variant',format_id);
end $$;
revoke all on function private.darts_rules(text) from public,anon,authenticated;

create or replace function public.darts_capabilities(p_session_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',1,'user_id',auth.uid(),'session_id',p_session_id,'enabled',
  exists(select from private.links_admission where singleton and darts_real)
  and private.account_enabled(auth.uid()) and not private.account_is_kid(auth.uid())
  and exists(select from public.players p join public.games g on p.game_id=g.id where g.id=p_session_id and g.real_money
    and p.user_id=auth.uid() and p.status='active' and not p.is_bot))
$$;
revoke all on function public.darts_capabilities(uuid) from public,anon;
grant execute on function public.darts_capabilities(uuid) to authenticated;
insert into public.game_defaults(game_type,ante_amount,presentation_mode) values('darts',5,'fullscreen')
 on conflict(game_type) do nothing;

create or replace function private.darts_initial(identity_id uuid,kind text,users jsonb,cfg jsonb)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('game','darts','id',identity_id,'mode',kind,'users',users,'rules',cfg,'turn',0,
   'phase','play','cards','[null,null]'::jsonb,'visit',1,'open','[]'::jsonb,'last','[]'::jsonb,'review',false)
$$;
revoke all on function private.darts_initial(uuid,text,jsonb,jsonb) from public,anon,authenticated;

do $live$
declare setup regprocedure:='public.links_configure(uuid,uuid,integer,text,jsonb,timestamptz)';
begin
 perform pg_temp.money_patch(setup,$a$IF p_game_type IS DISTINCT FROM 'hill-country' THEN$a$,
 $b$IF p_game_type IS NULL OR p_game_type NOT IN ('hill-country','darts') THEN$b$);
 perform pg_temp.money_patch(setup,$a$IF (p_config-ARRAY['ante_amount','tee','pin','course','rounds','side'])$a$,
 $b$IF p_game_type='darts' THEN
   IF g.real_money IS DISTINCT FROM true OR p_config-ARRAY['ante_amount','variant']<>'{}'::jsonb
    THEN RAISE EXCEPTION 'darts:configuration';END IF;
   PERFORM private.darts_rules(p_config->>'variant');
 ELSIF (p_config-ARRAY['ante_amount','tee','pin','course','rounds','side'])$b$);
 perform pg_temp.money_patch(setup,
 $a$IF g.real_money IS DISTINCT FROM false THEN RAISE EXCEPTION 'links:play_money_only'; END IF;$a$,
 $b$IF g.real_money IS NULL OR (g.real_money AND p_game_type='hill-country' AND NOT private.links_real_course(p_config))
 THEN RAISE EXCEPTION 'links:play_money_only'; END IF;$b$);
 perform pg_temp.money_patch(setup,
 $a$FROM private.links_admission WHERE singleton AND enabled$a$,
 $b$FROM private.links_admission WHERE singleton AND CASE WHEN p_game_type='darts' THEN darts_real ELSE enabled AND (NOT g.real_money OR links_real) END$b$);
 perform pg_temp.money_patch(setup,
 $a$jsonb_build_object('ante_amount',stake_i,'rules',private.links_round(p_config,false))$a$,
 $b$jsonb_build_object('ante_amount',stake_i,'realMoney',g.real_money,'rules',case when p_game_type='darts' then private.darts_rules(p_config->>'variant') else private.links_round(p_config,false) end)$b$);
end $live$;

select pg_temp.money_patch('private.links_begin(uuid,uuid)',
 $a$or g.real_money is distinct from false$a$,
 $b$or g.real_money is distinct from coalesce((dg.config->>'realMoney')::boolean,false)
  or (g.game_type='hill-country' and g.real_money and not private.links_real_course(dg.config->'rules'))$b$);
select pg_temp.money_patch('public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)',
 $a$and not is_paused and not real_money and ante_amount=m.stake$a$,
 $b$and not is_paused and exists(select from public.dealer_games dg where dg.id=m.id and dg.session_id=m.session_id
     and games.real_money=coalesce((dg.config->>'realMoney')::boolean,false)
     and (not games.real_money or private.links_real_course(dg.config->'rules')))
   and ante_amount=m.stake$b$);
select pg_temp.money_patch('private.links_settle(private.hill_matches)',
 $a$or g.real_money is distinct from false$a$,
 $b$or not exists(select from public.dealer_games dg where dg.id=m.id and dg.session_id=g.id
    and g.real_money=coalesce((dg.config->>'realMoney')::boolean,false)
    and (case when g.game_type='darts' then g.real_money and dg.game_type='darts' and dg.config->'rules'=m.state->'rules' else not g.real_money or private.links_real_course(dg.config->'rules') end))$b$);
select pg_temp.money_patch('private.links_financial(private.hill_matches)',
 $a$'stake',m.stake,'hostUserId'$a$, $b$'stake',m.stake,'realMoney',g.real_money,'hostUserId'$b$);

-- Preserve the single fixed stake, sealed coordinator, offer fingerprint and
-- parent-only account posting. The release switch covers create and acceptance.
select pg_temp.money_patch('public.delayed_capabilities()',
 $a$'id','hill-country','stake',5,'fixedStake',true,'realQualified',false$a$,
 $b$'id','hill-country','stake',5,'fixedStake',true,'realQualified',
 exists(select from private.links_admission where singleton and links_real)$b$);
select pg_temp.money_patch('public.delayed_create(uuid,uuid,boolean,jsonb)',
 $a$IF p_real_money OR (item->>'stake')::int<>5$a$,
 $b$IF (p_real_money AND (NOT private.links_real_course(item->'config')
     OR NOT EXISTS(SELECT FROM private.links_admission WHERE singleton AND links_real)))
    OR (item->>'stake')::int<>5$b$);
select pg_temp.money_patch('public.delayed_respond(uuid,uuid,text,text)',
 $a$IF m.real_money OR c.stake<>5 OR m.policy_version<>'delayed/sealed/1'$a$,
 $b$IF (m.real_money AND (NOT private.links_real_course(c.config)
      OR NOT EXISTS(SELECT FROM private.links_admission WHERE singleton AND links_real)))
     OR c.stake<>5 OR m.policy_version<>'delayed/sealed/1'$b$);
select pg_temp.money_patch('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
 $a$IF m.real_money OR c.stake<>5 OR round_i NOT BETWEEN$a$,
 $b$IF (m.real_money AND NOT private.links_real_course(c.config)) OR c.stake<>5 OR round_i NOT BETWEEN$b$);


-- Use explicit checks for the two types of matches in the two-player store.
do $constraints$
declare def text;
begin
 select pg_get_expr(conbin,conrelid) into strict def from pg_constraint where conrelid='private.hill_matches'::regclass and conname='hill_matches_check';
 if strpos(def,'''darts''')=0 then
  alter table private.hill_matches drop constraint hill_matches_check;
  execute format($stmt$alter table private.hill_matches add constraint hill_matches_check check(
   case when state->>'game'='darts' then
    coalesce(mode='live' and table_seats is not null and inviter<>opponent and state->>'id'=id::text
     and state->>'mode'=mode and state->'users'=jsonb_build_array(inviter,opponent)
     and state->>'phase' in ('play','complete') and state#>>'{rules,version}'='darts/2'
     and state->>'turn' in ('0','1') and jsonb_array_length(state->'cards')=2,false)
   else (%s) end)$stmt$,def);
 end if;
 select pg_get_expr(conbin,conrelid) into strict def from pg_constraint where conrelid='private.delayed_children'::regclass and conname='delayed_children_game_type_check';
 if strpos(def,'''darts''')=0 then
  alter table private.delayed_children drop constraint delayed_children_game_type_check;
  execute format('alter table private.delayed_children add constraint delayed_children_game_type_check check(game_type=''darts'' or (%s))',def);
 end if;
end $constraints$;

select pg_temp.money_patch('private.advance_ante_phase_exact(uuid,uuid,timestamptz,timestamptz)',
 $a$WHEN v_game.game_type='hill-country' THEN$a$, $b$WHEN v_game.game_type IN ('hill-country','darts') THEN$b$);
select pg_temp.money_patch('private.megatouch_frozen_stake()',
 $a$'hill-country','crib-lab','chucky-showdown'$a$, $b$'hill-country','darts','crib-lab','chucky-showdown'$b$);

create or replace function pg_temp.money_pair(fn regprocedure,first_part text,opening text,last_part text,closing text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');
begin
 if strpos(src,opening)>0 and strpos(src,closing)>0 then return;end if;
 if cardinality(string_to_array(src,first_part))<>2 or cardinality(string_to_array(src,last_part))<>2
 then raise exception 'Unexpected block in %',fn;end if;
 execute replace(replace(src,first_part,opening),last_part,closing);
end $$;

do $begin$
declare fn regprocedure:='private.links_begin(uuid,uuid)';
begin
 perform pg_temp.money_pair(fn,$a$tee:=(dg.config#>>'{rules,tee}')::int;$a$,
 $b$if dg.game_type='darts' then
   if g.real_money is distinct from true or dg.config->'rules' is distinct from private.darts_rules(dg.config#>>'{rules,variant}')
    then raise exception 'darts:identity'; end if;
 else
  tee:=(dg.config#>>'{rules,tee}')::int;$b$,$a$if g.current_game_uuid is distinct from did$a$,
 $b$end if;
 if g.current_game_uuid is distinct from did$b$);
 perform pg_temp.money_patch(fn,$a$or g.game_type is distinct from 'hill-country' or dg.game_type$a$,
 $b$or g.game_type not in ('hill-country','darts') or dg.game_type$b$);
 perform pg_temp.money_patch(fn,$a$or dg.config->'rules' is distinct from private.links_round(dg.config->'rules',true) or dg.config#>>'{rules,course}' is distinct from tpl#>>'{hole,hash}'$a$,
 $b$or (g.game_type='hill-country' and (dg.config->'rules' is distinct from private.links_round(dg.config->'rules',true)
    or dg.config#>>'{rules,course}' is distinct from tpl#>>'{hole,hash}'))$b$);
 perform pg_temp.money_pair(fn,$a$s:=private.links_shift(tpl->'initial',ms,0)||frozen;$a$,
 $b$if g.game_type='darts' then
  s:=private.darts_initial(did,'live',frozen->'users',dg.config->'rules');
  plan:=jsonb_build_array(jsonb_build_object('at',ms+259200000));
 else
  s:=private.links_shift(tpl->'initial',ms,0)||frozen;$b$,$a$insert into private.hill_matches(id,session_id$a$,
 $b$end if;
 insert into private.hill_matches(id,session_id$b$);
end $begin$;

-- Pause shifts the visit deadline in the same trigger. No dart is thrown on pause.
drop trigger if exists darts_pause on public.games;
create trigger darts_pause after update of is_paused on public.games for each row
 when(new.game_type='darts' and new.is_paused is distinct from old.is_paused) execute function private.links_pause();
select pg_temp.money_patch('private.links_shift(jsonb,bigint,bigint)',
 $a$foreach k in array array['turnDue','notBefore']$a$,
 $b$if s is null or s->>'game'='darts' then return s;end if;
 foreach k in array array['turnDue','notBefore']$b$);

-- Keep one match lock, one receipt and one canonical transfer/snapshot transaction.
-- Darts supplies the server reducer's checkout or an authoritative timeout.
do $settle$
declare fn regprocedure:='private.links_settle(private.hill_matches)';
begin
 perform pg_temp.money_patch(fn,$a$or g.game_type is distinct from 'hill-country' or g.ante_amount$a$,
 $b$or g.game_type is distinct from coalesce(m.state->>'game','hill-country') or g.ante_amount$b$);
 perform pg_temp.money_patch(fn,$a$and game_type='hill-country'
   and config#>>'{rules,course}'=m.state#>>'{h,hash}'$a$,
 $b$and game_type=g.game_type
   and (g.game_type='darts' or config#>>'{rules,course}'=m.state#>>'{h,hash}')$b$);
 perform pg_temp.money_pair(fn,$a$a:=private.hill_score(cards->0,true);$a$,
 $b$if g.game_type='darts' then
   winner_i:=(m.state->>'winner')::uuid;
   reason_i:=m.state->>'reason';
   if winner_i is null or winner_i not in (m.inviter,m.opponent)
    or not coalesce((reason_i='normal' and winner_i=(m.state->'users'->>(m.state->>'turn')::int)::uuid
     and m.state#>>'{last,-1,finish}'='true') or (reason_i='timeout_forfeit'
     and winner_i<>(m.state->'users'->>(m.state->>'turn')::int)::uuid),false)
    then raise exception 'darts:outcome';end if;
  else
  a:=private.hill_score(cards->0,true);$b$,$a$insert into private.hill_receipts(match_id,terminal_revision$a$,
 $b$end if;
 insert into private.hill_receipts(match_id,terminal_revision$b$);
 perform pg_temp.money_patch(fn,$a$'hill_country_terminal','hill-country',winner_id$a$,
 $b$case when g.game_type='darts' then 'darts_terminal' else 'hill_country_terminal' end,g.game_type,winner_id$b$);
 perform pg_temp.money_patch(fn,$a$'Golf · '||a||' / '||b$a$,
 $b$case when g.game_type='darts' then 'Bullseye · '||(m.state#>>'{rules,variant}')||case when reason_i='timeout_forfeit' then ' · Forfeit' else '' end else 'Golf · '||a||' / '||b end$b$);
 perform pg_temp.money_patch(fn,$a$last_round_result='Golf complete'$a$,
 $b$last_round_result=case when g.game_type='darts' then 'Bullseye complete' else 'Golf complete' end$b$);
 perform pg_temp.money_patch('private.links_finish(uuid)',$a$g.game_type is distinct from 'hill-country'$a$,
 $b$g.game_type is distinct from coalesce(m.state->>'game','hill-country')$b$);
 foreach fn in array array['private.links_finish(uuid)'::regprocedure,'private.links_financial(private.hill_matches)'::regprocedure] loop
  perform pg_temp.money_patch(fn,$a$settlement_key='hill_country_terminal'$a$,
  $b$settlement_key=case when m.state->>'game'='darts' then 'darts_terminal' else 'hill_country_terminal' end$b$);
 end loop;
end $settle$;


-- Alternate complete visits, including at mixed-game tables. No sealed-pair
-- coordinator or per-dart clock. The shared turn trigger sets Last Call and expiry.
do $async$
declare make regprocedure:='public.delayed_create(uuid,uuid,boolean,jsonb)';
 accept regprocedure:='public.delayed_respond(uuid,uuid,text,text)';
begin
 perform pg_temp.money_patch('public.delayed_capabilities()',
 $a$'rules',private.links_rules())))$a$,
 $b$'rules',private.links_rules())) ||
 case when exists(select from private.links_admission where singleton and darts_real)
 then jsonb_build_array(jsonb_build_object('id','darts','stake',5,'realQualified',true,'realOnly',true,'rules',private.darts_rules('501')))
 else '[]'::jsonb end)$b$);
 perform pg_temp.money_patch(make,$a$'357-drop','hill-country') OR coalesce(item$a$,
  $b$'357-drop','hill-country','darts') OR coalesce(item$b$);
 perform pg_temp.money_patch(make,$a$WHEN 'hill-country' THEN$a$,
 $b$WHEN 'darts' THEN
   IF NOT p_real_money OR NOT EXISTS(SELECT FROM private.links_admission WHERE singleton AND darts_real)
    THEN RAISE EXCEPTION 'darts:closed';END IF;
   PERFORM private.require_account_enabled(actor_i);
   PERFORM private.require_account_enabled(p_opponent);
   cfg:=private.darts_rules(item#>>'{config,variant}');
  WHEN 'hill-country' THEN$b$);
 perform pg_temp.money_patch(accept,$a$'357-drop','hill-country') THEN RAISE EXCEPTION 'delayed:scope_closed'$a$,
 $b$'357-drop','hill-country','darts') THEN RAISE EXCEPTION 'delayed:scope_closed'$b$);
 perform pg_temp.money_patch(accept,$a$UPDATE private.delayed_children SET state=dealt,starter=first_actor$a$,
 $b$IF c.game_type='darts' THEN
     IF NOT m.real_money OR NOT EXISTS(SELECT FROM private.links_admission WHERE singleton AND darts_real)
       OR c.config IS DISTINCT FROM private.darts_rules(c.config->>'variant') THEN RAISE EXCEPTION 'darts:closed';END IF;
     PERFORM private.require_account_enabled(m.organizer);
     PERFORM private.require_account_enabled(m.opponent);
     dealt:=private.darts_initial(c.id,'async',jsonb_build_array(first_actor,case when first_actor=m.organizer then m.opponent else m.organizer end),c.config);
    END IF;
    UPDATE private.delayed_children SET state=dealt,starter=first_actor$b$);
end $async$;

create table if not exists private.darts_commands(
 match_id uuid not null, actor uuid not null, request_id uuid not null,
 revision bigint not null, fingerprint jsonb not null,
 primary key(match_id,actor,request_id), unique(match_id,revision)
);
alter table private.darts_commands enable row level security;
revoke all on private.darts_commands from public,anon,authenticated,service_role;

-- One revision and request identity for each throw or replay acknowledgement.
-- p_play is produced only by the authenticated service's shared darts/2 engine.
create or replace function public.darts_step(p_actor uuid,p_mode text,p_id uuid,p_op text,
 p_revision bigint default null,p_request uuid default null,p_input jsonb default null,p_play jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m private.hill_matches; g public.games; child private.delayed_children; parent private.delayed_matches;
 receipt private.darts_commands; fp jsonb; s jsonb; rev bigint; turn_i int; winner_id uuid;
 ms bigint; cutoff bigint; held boolean; ended boolean; advance boolean:=false; shot jsonb; visit jsonb;
 when_i timestamptz; result jsonb; side int; last_at bigint;
begin
 if coalesce(nullif(current_setting('request.jwt.claim.role',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role') is distinct from 'service_role' or p_actor is null or p_id is null or p_mode is null or p_mode not in ('live','async')
  or p_op is null or p_op not in ('state','throw','review') then raise exception 'darts:request' using errcode='42501';end if;
 perform private.require_account_enabled(p_actor);
 if p_mode='live' then
  select games.* into strict g from public.games games join private.hill_matches h on h.session_id=games.id
    where h.id=p_id and h.table_seats is not null and h.state->>'game'='darts' and p_actor in(h.inviter,h.opponent) for update of games;
  select * into strict m from private.hill_matches where id=p_id for update;
  if not m.finished and (g.current_game_uuid is distinct from m.id or g.game_type is distinct from 'darts' or
    g.real_money is distinct from true or g.ante_amount is distinct from m.stake or
    (m.close_ms is null and g.status<>'in_progress')) then raise exception 'darts:binding';end if;
  if m.paused_ms is null and (m.due_ms<=floor(extract(epoch from clock_timestamp())*1000)
     or (not m.finished and m.close_ms<=floor(extract(epoch from clock_timestamp())*1000))) then
   perform private.hill_recover(p_id);
   select * into strict m from private.hill_matches where id=p_id;
  end if;
  s:=m.state;rev:=m.revision;cutoff:=m.due_ms;held:=m.paused_ms is not null;ended:=m.close_ms is not null;
 else
  perform pg_advisory_xact_lock_shared(731907241);
  select * into strict parent from private.delayed_matches where id=(select match_id from private.delayed_children where id=p_id and game_type='darts')
   and p_actor in(organizer,opponent) and real_money and status in('active','settled') for update;
  select * into strict child from private.delayed_children where id=p_id for update;
  held:=private.delayed_held(parent.id);
  if not held and not child.terminal and child.expires_at<=clock_timestamp() then
   perform private.delayed_expire(child.id,child.segment,child.expires_at);
   select * into strict child from private.delayed_children where id=p_id;
  end if;
  s:=child.state;rev:=child.revision;cutoff:=floor(extract(epoch from child.expires_at)*1000);ended:=child.terminal;
  if child.config is distinct from s->'rules' or child.actor is distinct from (s->'users'->>(s->>'turn')::int)::uuid
   or (not ended and parent.status<>'active') then raise exception 'darts:binding';end if;
 end if;
 turn_i:=(s->>'turn')::int;
 side:=case p_actor when (s#>>'{users,0}')::uuid then 0 when (s#>>'{users,1}')::uuid then 1 end;
 if side is null or s->>'id' is distinct from p_id::text or s#>>'{rules,version}' is distinct from 'darts/2'
   or s->>'mode' is distinct from p_mode or turn_i not in (0,1) or turn_i is null then raise exception 'darts:identity';end if;
 when_i:=clock_timestamp();ms:=floor(extract(epoch from when_i)*1000);
 if p_op<>'state' then
  if p_revision is null or p_request is null then raise exception 'darts:identity';end if;
  fp:=jsonb_build_array(p_op,p_revision,p_input);
  select * into receipt from private.darts_commands where match_id=p_id and actor=p_actor and request_id=p_request;
  if found then
   if receipt.fingerprint is distinct from fp then raise exception 'darts:conflict';end if;
  else
   if side<>turn_i or rev<>p_revision or held or ended or cutoff is null or ms>=cutoff or s->>'phase'<>'play' then
    raise exception 'darts:stale';end if;
   if p_op='review' then
    if s->>'review' is distinct from 'true' or p_input is not null then raise exception 'darts:review';end if;
    s:=s||jsonb_build_object('review',false,'lastAt',ms);
   else
    shot:=p_play->'shot';
    last_at:=greatest((s->>'lastAt')::bigint,cutoff-259200000);
    if s->>'review' is distinct from 'false' or shot is null or p_play->'card' is null
     or jsonb_typeof(p_play->'end') is distinct from 'boolean'
     or (p_input->>'verticalMs')::bigint+(p_input->>'horizontalMs')::bigint>ms-last_at
     or (shot->>'dart')::int is distinct from 1+jsonb_array_length(s->'open')
     or (p_play#>>'{card,darts}')::int is distinct from 1+coalesce((s->'cards'->turn_i->>'darts')::int,0)
     then raise exception 'darts:invalid_throw';end if;
    shot:=shot||jsonb_build_object('key',p_request,'seq',rev+1);
    visit:=(s->'open')||jsonb_build_array(shot);
    s:=jsonb_set(s,array['cards',turn_i::text],p_play->'card')||jsonb_build_object('open',visit,'lastAt',ms);
    if (p_play->>'end')::boolean then
     s:=s||jsonb_build_object('last',visit,'open','[]'::jsonb);
     if (shot->>'finish')::boolean then
      winner_id:=p_actor;
      s:=s||jsonb_build_object('phase','complete','winner',winner_id,'reason','normal');
     else
      advance:=true;cutoff:=ms+259200000;
      s:=s||jsonb_build_object('turn',1-turn_i,'review',true,'visit',(s->>'visit')::bigint+1);
     end if;
    elsif jsonb_array_length(visit)>=3 or (shot->>'finish')::boolean then raise exception 'darts:visit';end if;
   end if;
   insert into private.darts_commands values(p_id,p_actor,p_request,rev,fp);
   if p_mode='live' then
    update private.hill_matches set state=s,revision=revision+1,due_ms=case when winner_id is null then cutoff end,
     recovery=case when winner_id is not null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('at',cutoff)) end
     where id=p_id returning * into m;
    if winner_id is not null then perform private.links_settle(m);end if;
    insert into public.hill_match_signal(user_id) values((s->'users'->>(1-side))::uuid) on conflict(user_id) do update set nonce=gen_random_uuid();
   else
    update private.delayed_children set state=s,revision=revision+1,
      actor=(s->'users'->>(s->>'turn')::int)::uuid,segment=segment+advance::int,
      started_at=case when advance then null else coalesce(started_at,when_i) end,
      available_at=case when advance then when_i else available_at end
      where id=p_id returning * into child;
    if winner_id is not null then
     perform private.delayed_record_outcome(p_id,child.revision,'normal',winner_id,jsonb_build_object('rules',child.config,'last',s->'last'));
    elsif advance then
     update private.delayed_matches set revision=revision+1 where id=parent.id;
     perform private.delayed_notify(parent.id);
    end if;
   end if;
  end if;
 end if;
 if p_mode='live' then
  select * into strict m from private.hill_matches where id=p_id;
  result:=jsonb_build_object('state',m.state,'revision',m.revision,'table',private.links_financial(m),'deadline',m.due_ms);
 else
  select * into strict child from private.delayed_children where id=p_id;
  result:=jsonb_build_object('state',child.state,'revision',child.revision,'matchId',parent.id,'stake',child.stake,
    'deadline',floor(extract(epoch from child.expires_at)*1000),'outcome',private.delayed_child_record(child)->'outcome');
 end if;
 return result||jsonb_build_object('paused',held,'serverAt',ms,'side',side,'delivery',shot);
end $$;
revoke all on function public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb) to service_role;


-- Both modes recover without a browser. A stopped turn forfeits one stake.
-- The normal Async expiry owner holds the parent lock and settles mixed lineups.
create or replace function private.darts_expire_live(m private.hill_matches)
returns void language plpgsql set search_path='' as $$
declare w uuid;
begin
 if m.state->>'game' is distinct from 'darts' or m.paused_ms is not null or m.close_ms is not null
   or m.due_ms is null or m.due_ms>floor(extract(epoch from clock_timestamp())*1000) then raise exception 'darts:not_due';end if;
 w:=(m.state->'users'->>(1-(m.state->>'turn')::int))::uuid;
 update private.hill_matches set revision=revision+1,due_ms=null,recovery='[]',
  state=state||jsonb_build_object('phase','complete','reason','timeout_forfeit','winner',w)
  where id=m.id and revision=m.revision and close_ms is null returning * into strict m;
 perform private.links_settle(m);
 insert into public.hill_match_signal(user_id) select unnest(array[m.inviter,m.opponent]) order by 1
  on conflict(user_id) do update set nonce=gen_random_uuid();
end $$;
revoke all on function private.darts_expire_live(private.hill_matches) from public,anon,authenticated,service_role;

select pg_temp.money_patch('private.hill_recover(uuid)',
 $a$m:=private.hill_advance(m,null,'timeout'$a$,
 $b$if m.state->>'game'='darts' then perform private.darts_expire_live(m);exit;end if;
    m:=private.hill_advance(m,null,'timeout'$b$);
select pg_temp.money_patch('public.delayed_recovery_claim(uuid)',
 $a$AND c.game_type NOT IN($a$,$b$AND c.game_type NOT IN('darts',$b$);
select pg_temp.money_patch('private.hill_recover(uuid)',
 $a$for m in select * from private.hill_matches where not finished$a$,
 $b$if target is null or exists(select from private.delayed_children where id=target and game_type='darts') then
  declare due record;
  begin
   for due in select c.id,c.segment,c.expires_at from private.delayed_children c
    join private.delayed_matches d on d.id=c.match_id where c.game_type='darts' and (target is null or c.id=target) and not c.terminal and d.status='active'
     and c.expires_at<=statement_timestamp() and not private.delayed_held(d.id) order by c.expires_at limit 32 loop
    begin
     perform private.delayed_expire(due.id,due.segment,due.expires_at);
    exception when others then raise warning 'Bullseye recovery failed for % (%)',due.id,sqlstate;end;
   end loop;
  end;
 end if;
 for m in select * from private.hill_matches where not finished$b$);
