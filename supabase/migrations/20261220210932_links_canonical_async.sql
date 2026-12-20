-- Links is a simultaneous Async child. Only the versioned shot reducer and
-- replay renderer belong to Links. No second invitation, clock or settlement.
create or replace function private.links_rules(tee int default 0,pin int default 0)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('version','ptown-golf/1','rounds',1,'tee',tee,'pin',pin,
   'course','80b069cac4283e9f1892f5f0200210af57f13efc6655f30829659f8027583b30')
$$;
revoke all on function private.links_rules(int,int) from public,anon,authenticated,service_role;

-- Extend the installed owners in place, preserving their grants, all unrelated
-- game versions and the currently deployed account and money-mode checks.
create or replace function pg_temp.links_extend(target regprocedure,anchor text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if strpos(src,anchor)=0 then raise exception 'Links: unexpected definition % (%)',target,anchor;end if;
 execute replace(src,anchor,replacement);
end $$;

create or replace function private.links_close_at(c private.delayed_children)
returns timestamptz language sql stable set search_path='' as $$
 select greatest(c.expires_at,to_timestamp((select max((v#>>'{board,deadline}')::bigint) from jsonb_each(c.state->'parts') p(k,v))/1000.0)+interval '1 millisecond')
$$;

-- Keep actual shots, including a partially played card on forfeit. The
-- timeout winner is still determined solely from submitted parts.
create or replace function private.links_close_round(s jsonb,ms bigint)
returns jsonb language plpgsql set search_path='' as $$
declare who text; b jsonb;
begin
 for who in select jsonb_array_elements_text(s->'players') loop
  b:=s#>array['parts',who,'board'];
  if jsonb_array_length(b#>'{card,shots}')>0 and not (s#>>array['parts',who,'submitted'])::boolean then
   s:=jsonb_set(s,'{attempts}',s->'attempts'||jsonb_build_array(jsonb_build_object(
    'actor',who,'board',b,'round',1,'score',b#>'{card,score}','at',ms)));
   s:=jsonb_set(s,array['totals',who],b#>'{card,score}');
  end if;
 end loop;
 return s||jsonb_build_object('round',2,'completed',true,'required','[]'::jsonb);
end $$;
revoke all on function private.links_close_at(private.delayed_children),private.links_close_round(jsonb,bigint) from public,anon,authenticated,service_role;

do $install$
declare fn regprocedure:='public.delayed_capabilities()'::regprocedure; src text; body text;
begin
 select trim(trim(trailing ';' from btrim(prosrc,E' \t\n\r'))) into strict body from pg_proc where oid=fn and prolang=(select oid from pg_language where lanname='sql');
 if strpos(body,'private.links_rules(')=0 then
  select pg_get_functiondef(fn) into src;
  execute replace(src,(select prosrc from pg_proc where oid=fn),format($wrap$
   select case when private.delayed_multi_enabled() and exists(select from private.delayed_sealed_release where singleton and enabled)
     then jsonb_set(caps,'{games}',(caps->'games')||jsonb_build_array(jsonb_build_object(
       'id','hill-country','stake',5,'fixedStake',true,'realQualified',false,'rules',private.links_rules())))
     else caps end from (%s) current_caps(caps)
  $wrap$,body));
 end if;
end $install$;

do $install$
declare make regprocedure:='public.delayed_create(uuid,uuid,boolean,jsonb)'::regprocedure;
 respond regprocedure:='public.delayed_respond(uuid,uuid,text,text)'::regprocedure;
 save regprocedure:='public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)'::regprocedure;
begin
 perform pg_temp.links_extend(make,$a$'chucky-showdown','357-drop')$a$,$a$'chucky-showdown','357-drop','hill-country')$a$);
 perform pg_temp.links_extend(make,$a$WHEN '357-drop' THEN$a$,$a$WHEN 'hill-country' THEN
   IF p_real_money OR (item->>'stake')::int<>5 OR NOT EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled)
   THEN RAISE EXCEPTION 'delayed:links_play_chips_only'; END IF;
   PERFORM private.require_account_enabled(actor_i);
   PERFORM private.require_account_enabled(p_opponent);
   cfg:=private.links_rules(coalesce((item#>>'{config,tee}')::int,0),coalesce((item#>>'{config,pin}')::int,0));
   IF cfg->>'tee' NOT IN('0','1') OR cfg->>'pin' NOT IN('0','1') THEN RAISE EXCEPTION 'delayed:unsupported_configuration';END IF;
  WHEN '357-drop' THEN$a$);
 -- Both the admission list and the simultaneous-board list end with 357 Drop.
 perform pg_temp.links_extend(respond,$a$'chucky-showdown','357-drop')$a$,$a$'chucky-showdown','357-drop','hill-country')$a$);
 perform pg_temp.links_extend(respond,$a$IF c.game_type='357-drop' AND$a$,$a$IF c.game_type='hill-country' THEN
    PERFORM private.require_account_enabled(m.organizer);
    PERFORM private.require_account_enabled(m.opponent);
    IF m.real_money OR c.stake<>5 OR m.policy_version<>'delayed/sealed/1'
      OR c.config IS DISTINCT FROM private.links_rules((c.config->>'tee')::int,(c.config->>'pin')::int)
      OR c.config->>'tee' NOT IN('0','1') OR c.config->>'pin' NOT IN('0','1')
    THEN RAISE EXCEPTION 'delayed:unsupported_configuration';END IF;
   END IF;
   IF c.game_type='357-drop' AND$a$);
 perform pg_temp.links_extend('private.delayed_sealed_eligible(private.delayed_children,jsonb,text,integer)',
   $a$WHEN 'mega-card-golf' THEN$a$,$a$WHEN 'hill-country' THEN round_i<=(cfg->>'rounds')::int
 WHEN 'mega-card-golf' THEN$a$);
 perform pg_temp.links_extend(save,$a$<>(c.game_type='mega-card-golf')$a$,$a$<>(c.game_type IN('mega-card-golf','hill-country'))$a$);
 perform pg_temp.links_extend(save,$a$IF c.game_type='mega-card-golf' THEN$a$,$a$IF c.game_type='hill-country' THEN
   IF m.real_money OR c.stake<>5 OR round_i<>1 THEN RAISE EXCEPTION 'delayed:invalid_links'; END IF;
   IF p_event='action' THEN PERFORM private.require_account_enabled(p_actor); END IF;
   b:=CASE WHEN p_advanced THEN attempt->'board' ELSE p_state->'board' END;
   IF b#>>'{h,hash}' IS DISTINCT FROM c.config->>'course' OR b#>>'{h,rules}' IS DISTINCT FROM c.config->>'version'
     OR (b#>'{card,shots}') IS NULL OR (b#>>'{card,done}')::boolean IS DISTINCT FROM p_advanced
     OR (p_advanced AND (private.hill_score(b->'card',false) IS NULL OR private.hill_score(b->'card',false) IS DISTINCT FROM (attempt->>'score')::int))
   THEN RAISE EXCEPTION 'delayed:invalid_links_card'; END IF;
  END IF;
  IF c.game_type='mega-card-golf' THEN$a$);
 -- A shot already in flight at 48 hours may finish. The reducer retains the
 -- original admission cutoff. Both the worker and a connected player see
 -- the same grace boundary and use the existing sealed compare-and-swap.
 perform pg_temp.links_extend('private.delayed_sealed_record(private.delayed_children,uuid)',
   $a$'sealed',true,'bonusAvailable'$a$,$a$'sealed',true,'expires_at',CASE WHEN c.game_type='hill-country' THEN private.links_close_at(c) ELSE c.expires_at END,'bonusAvailable'$a$);
 perform pg_temp.links_extend(save,$a$board_due:=CASE WHEN$a$,$a$IF c.game_type='hill-country' THEN c.expires_at:=private.links_close_at(c);END IF;
 board_due:=CASE WHEN$a$);
 perform pg_temp.links_extend(save,$a$SELECT a::uuid INTO winner FROM jsonb_array_elements_text(s->'required')$a$,
 $a$IF c.game_type='hill-country' THEN
    UPDATE private.delayed_children SET state=private.links_close_round(s,p_at) WHERE id=c.id;
   END IF;
   SELECT a::uuid INTO winner FROM jsonb_array_elements_text(s->'required')$a$);
 -- The worker already reduces due boards through this service-only RPC.
 -- The shot engine computes the miss while admitting the swing.
 perform pg_temp.links_extend('public.delayed_board_core(text,text,jsonb,bigint,jsonb,text,integer[],bigint)',
 $a$IF p_game='quintzee' THEN$a$,$a$IF p_game='hill-country' THEN
   IF p_operation='reduce' AND p_action='tick' AND p_at=(p_board->>'deadline')::bigint AND p_board ? 'timeout' THEN RETURN p_board->'timeout'; END IF;
   IF p_operation='visible' THEN RETURN p_board-'timeout'; END IF;
   RAISE EXCEPTION 'delayed:invalid_core_operation';
  END IF;
  IF p_game='quintzee' THEN$a$);
 perform pg_temp.links_extend('private.delayed_review_board(text,jsonb)',
 $a$WHEN 'mega-card-golf' THEN$a$,$a$WHEN 'hill-country' THEN jsonb_build_object('h',b->'h','shots',
    (select coalesce(jsonb_agg(shot-'score'-'at' order by n),'[]') from jsonb_array_elements(b#>'{card,shots}') with ordinality t(shot,n)))
 WHEN 'mega-card-golf' THEN$a$);
end $install$;

-- Preserve per-viewer playback in the existing receipt, including pauses
-- and reconnects. A checkpoint can neither begin nor acknowledge a review.
alter table private.delayed_review_playback add column if not exists offset_ms integer not null default 0;
create or replace function public.delayed_review_checkpoint(p_event uuid,p_offset integer)
returns void language sql security definer set search_path='' as $$
 update private.delayed_review_playback p set offset_ms=greatest(p.offset_ms,p_offset)
 from private.delayed_current_review_events e join private.delayed_children c on c.id=e.child_id
 join private.delayed_matches m on m.id=c.match_id
 where p.event_id=e.id and e.id=p_event and p.viewer=auth.uid() and e.actor<>p.viewer
 and c.game_type='hill-country' and c.terminal and e.kind='attempt'
 and p.viewer in (m.organizer,m.opponent) and p_offset between 0 and 600000
 and not exists(select from private.delayed_removals where match_id=m.id)
 and not exists(select from private.delayed_review_seen where event_id=e.id and viewer=p.viewer)
$$;
revoke all on function public.delayed_review_checkpoint(uuid,integer) from public,anon,service_role;
grant execute on function public.delayed_review_checkpoint(uuid,integer) to authenticated;

-- Raw financial rows must never bypass sealed playback. Turn notifications
-- and the ordinary Async views are separate from that financial surface.
create or replace function private.links_financial_visible(sid uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from private.hill_matches where session_id=sid)
 and not exists(select from private.delayed_children where match_id=sid and game_type='hill-country')
$$;
revoke all on function private.links_financial_visible(uuid) from public;
grant execute on function private.links_financial_visible(uuid) to anon,authenticated,service_role;

create or replace function private.links_pending(parent uuid,viewer uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from private.delayed_children c where c.match_id=parent and c.game_type='hill-country' and c.terminal
  and not exists(select from private.delayed_current_review_events e join private.delayed_review_seen v on v.event_id=e.id
    where e.child_id=c.id and e.kind='child' and v.viewer=viewer))
$$;
revoke all on function private.links_pending(uuid,uuid) from public,anon,authenticated,service_role;

do $views$
declare p record; home regprocedure:='public.delayed_home_before_reviews(uuid)'::regprocedure;
begin
 for p in select * from pg_policies where policyname='hill_conceal' and schemaname='public'
  and tablename not in('delayed_match_updates','platform_notifications') and qual like '%hill_shared(%' loop
  execute format('alter policy hill_conceal on public.%I using (%s)',p.tablename,replace(p.qual,'hill_shared(','links_financial_visible('));
 end loop;
 perform pg_temp.links_extend('public.read_session_frame(uuid)','private.hill_shared(p_game_id)','private.links_financial_visible(p_game_id)');
 perform pg_temp.links_extend('public.get_hand_history(uuid,uuid)','private.hill_shared(p_game_id)','private.links_financial_visible(p_game_id)');
 perform pg_temp.links_extend(home,$a$'net',net,$a$,$a$'net',case when private.links_pending(p_match,who) then 0 else net end,$a$);
 perform pg_temp.links_extend(home,$a$'receipt',(SELECT to_jsonb(s)$a$,$a$'receipt',(SELECT case when private.links_pending(p_match,who) then null else to_jsonb(s) end$a$);
 perform pg_temp.links_extend(home,$a$'scores',private.delayed_child_scores(c)$a$,$a$'scores',case when c.game_type='hill-country' and private.links_pending(p_match,who) then null else private.delayed_child_scores(c) end$a$);
 perform pg_temp.links_extend(home,$a$'result',CASE WHEN o.child_id IS NOT NULL$a$,$a$'result',CASE WHEN o.child_id IS NOT NULL and (c.game_type<>'hill-country' or exists(select from private.delayed_current_review_events e join private.delayed_review_seen v on v.event_id=e.id where e.child_id=c.id and e.kind='child' and v.viewer=who))$a$);
 perform pg_temp.links_extend('public.delayed_history(uuid,timestamptz,uuid)',
  $a$'net',CASE WHEN auth.uid()=m.organizer$a$,$a$'net',CASE WHEN private.links_pending(m.id,auth.uid()) THEN NULL WHEN auth.uid()=m.organizer$a$);
 perform pg_temp.links_extend('public.delayed_match_record(uuid,uuid)',
  $a$h:=public.delayed_history_detail(m.id);$a$,$a$IF private.links_pending(m.id,who) THEN RAISE EXCEPTION 'delayed:pending_round_reviews';END IF;
 h:=public.delayed_history_detail(m.id);$a$);
 -- Never disclose an opponent's numeric result or payout through prefetch.
 perform pg_temp.links_extend('public.delayed_reviews(uuid)',
 $a$RETURN jsonb_build_object('events',answer,$a$,$a$IF c.game_type='hill-country' THEN
    SELECT coalesce(jsonb_agg(case
     when item->>'kind'='attempt' and not (item->>'seen')::boolean then item-'score'-'board'
     when item->>'kind'='child' and exists(select from jsonb_array_elements(answer) a where a->>'kind'='attempt' and not (a->>'seen')::boolean)
      then jsonb_set(item,'{receipt}',jsonb_build_object('game',c.game_type))
     else item end order by n),'[]') into answer from jsonb_array_elements(answer) with ordinality t(item,n);
  END IF;
  RETURN jsonb_build_object('events',answer,$a$);
 perform pg_temp.links_extend('public.delayed_review_begin(uuid)',
 $a$'elapsed',CASE WHEN EXISTS$a$,$a$'elapsed',CASE WHEN e.receipt->>'game'='hill-country' THEN (select offset_ms from private.delayed_review_playback where event_id=e.id and viewer=who) WHEN EXISTS$a$);
 perform pg_temp.links_extend('public.delayed_review_begin(uuid)',
 $a$RETURN jsonb_build_object('elapsed',$a$,$a$RETURN case when e.kind='attempt' and e.receipt->>'game'='hill-country' and e.actor<>who then
     jsonb_build_object('board',(select board from private.delayed_review_boards where event_id=e.id))
    else '{}'::jsonb end || jsonb_build_object('elapsed',$a$);
end $views$;

-- Invitations have no clock until accepted. Keep the exact installed check
-- for every started child and every other game.
do $clock$
declare existing text;
begin
 select pg_get_expr(conbin,conrelid) into strict existing from pg_constraint
 where conrelid='private.delayed_children'::regclass and conname='delayed_children_check' and convalidated;
 if existing not like '%hill-country%' then raise exception 'Links: unknown clock';end if;
 if not exists(select from pg_constraint where conrelid='private.delayed_children'::regclass and conname='links_fixed_stake') then
  execute format($ddl$alter table private.delayed_children drop constraint delayed_children_check,
   add constraint delayed_children_check check((game_type='hill-country' and available_at is null and last_call_at is null and expires_at is null and state is null and not terminal) or (%s)),
   add constraint links_fixed_stake check(game_type<>'hill-country' or stake=5)$ddl$,existing);
 end if;
end $clock$;

-- Serialize the cutover against the old service and its no-input worker.
lock table private.hill_matches in share row exclusive mode;
do $retire$
declare old_rpc regprocedure:='public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)'::regprocedure;
begin
 perform pg_temp.links_extend(old_rpc,$a$if p_action='create' then$a$,$a$if p_action='create' and p_state->>'mode' is distinct from 'live' then raise exception 'golf:use_async';end if;
 if p_action='create' then$a$);
 perform pg_temp.links_extend(old_rpc,$a$where p_actor in (inviter,opponent) and state$a$,$a$where mode='live' and p_actor in (inviter,opponent) and state$a$);
 perform pg_temp.links_extend(old_rpc,$a$where id=p_id and p_actor in(inviter,opponent) for update$a$,
  $a$where id=p_id and mode='live' and p_actor in(inviter,opponent) for update$a$);
 perform pg_temp.links_extend('private.hill_recover(uuid)',$a$where due_ms<=$a$,$a$where mode='live' and due_ms<=$a$);
end $retire$;

create or replace function private.hill_shared(sid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from private.hill_matches where session_id=sid and mode='live')
$$;

-- Old completed children are immutable. Translate the saved shots on read,
-- never modify their terms, outcomes, receipts or balances.
create or replace function private.links_saved_state(c private.delayed_children,m private.delayed_matches,h private.hill_matches)
returns jsonb language plpgsql set search_path='' as $$
declare s jsonb:=private.delayed_sealed_initial(c,m); person text; card jsonb; b jsonb; i int; ms bigint;
begin
 for i in 0..1 loop
  person:=s->'players'->>i;card:=h.state->'cards'->i;
  b:=jsonb_build_object('h',h.state->'h','card',card,'score',card->'score','expires',h.state->'expires',
    'deadline',card#>'{attempt,due}','phase',case when (card->>'done')::boolean then 'stage_complete' else 'play' end);
  if card#>>'{attempt,due}' is not null then
   select b||jsonb_build_object('timeout',jsonb_build_object('h',h.state->'h','card',r->'state'->'cards'->i,
    'score',r->'state'->'cards'->i->'score','expires',h.state->'expires','phase',case when (r->'state'->'cards'->i->>'done')::boolean then 'stage_complete' else 'play' end))
   into strict b from jsonb_array_elements(h.recovery) r where r->>'at'=card#>>'{attempt,due}' limit 1;
  end if;
  ms:=coalesce((card#>>'{shots,-1,at}')::bigint,h.accepted_ms);
  if (card->>'done')::boolean then
   s:=jsonb_set(s,array['parts',person,'submitted'],'true');
   s:=jsonb_set(s,array['totals',person],card->'score');
   s:=jsonb_set(s,'{attempts}',s->'attempts'||jsonb_build_array(jsonb_build_object(
    'actor',person,'round',1,'at',ms,'score',card->'score','board',b)));
  else
   s:=jsonb_set(s,array['parts',person,'board'],b);
  end if;
 end loop;
 if c.terminal then s:=private.links_close_round(s,floor(extract(epoch from m.settled_at)*1000)::bigint);end if;
 return s;
end $$;
revoke all on function private.links_saved_state(private.delayed_children,private.delayed_matches,private.hill_matches) from public,anon,authenticated,service_role;

do $legacy$
declare h private.hill_matches; m private.delayed_matches; c private.delayed_children;
 cfg jsonb; offer_i jsonb; s jsonb; a jsonb; viewer uuid; i int; e uuid; hole jsonb;
begin
 for h in select * from private.hill_matches where mode='async' and state->>'phase'<>'expired' loop
  hole:=h.state->'h';
  cfg:=private.links_rules(case when hole->'tee'=hole->'tees'->0 then 0 else 1 end,case when hole->'pin'=hole->'pins'->0 then 0 else 1 end);
  if h.state->>'phase'<>'complete' then
   if exists(select from private.delayed_matches where id=h.session_id)
     or exists(select from private.delayed_requests where match_id=h.session_id) then continue;end if;
   if cfg->>'course' is distinct from hole->>'hash' then raise exception 'Links: unexpected legacy course';end if;
   offer_i:=jsonb_build_array(jsonb_build_object('game','hill-country','config',cfg,'stake',5));
   insert into private.delayed_matches(id,organizer,opponent,status,real_money,offer,offer_hash,created_at,expires_at,accepted_at)
   values(h.session_id,h.inviter,h.opponent,case when h.accepted_ms is null then 'invited' else 'active' end,false,offer_i,md5(offer_i::text),
    to_timestamp(h.created_ms/1000.0),to_timestamp((h.created_ms+86400000)/1000.0),to_timestamp(h.accepted_ms/1000.0)) returning * into m;
   insert into private.delayed_children(id,match_id,ordinal,game_type,stake,config)
   values(h.dealer_id,m.id,1,'hill-country',5,cfg) returning * into c;
   if m.status='active' then
    s:=private.links_saved_state(c,m,h);
    update private.delayed_children set starter=m.organizer,actor=m.organizer,state=s,revision=1,segment=1,
     available_at=m.accepted_at,gameplay_due_at=(select to_timestamp(min((value#>>'{board,deadline}')::bigint)/1000.0) from jsonb_each(s->'parts'))
     where id=c.id;
   end if;
  else
   select * into strict m from private.delayed_matches where id=h.session_id and status='settled' and not real_money;
   select * into strict c from private.delayed_children where id=h.dealer_id and match_id=m.id and terminal and game_type='hill-country';
   s:=private.links_saved_state(c,m,h);
   for a in select value from jsonb_array_elements(s->'attempts') loop
    insert into private.delayed_review_events(child_id,match_id,event_key,kind,actor,round,score,completed_at,receipt)
     values(c.id,m.id,c.id||':'||(a->>'actor')||':1','attempt',(a->>'actor')::uuid,1,(a->>'score')::int,
       to_timestamp((a->>'at')::bigint/1000.0),jsonb_build_object('game',c.game_type,'rules',cfg))
     on conflict(event_key) do nothing returning id into e;
    if e is not null then insert into private.delayed_review_boards values(e,private.delayed_review_board(c.game_type,a->'board'));end if;
   end loop;
   for i in 0..1 loop
    viewer:=case when i=0 then m.organizer else m.opponent end;
    if h.state->'cards'->i->>'review'='viewed' then
     insert into private.delayed_review_seen(event_id,viewer) select ev.id,viewer from private.delayed_current_review_events ev
      where ev.child_id=c.id and ev.actor is distinct from viewer on conflict do nothing;
    elsif h.state->'cards'->i->>'review'='opened' then
     insert into private.delayed_review_playback(event_id,viewer,offset_ms) select ev.id,viewer,(h.state->'cards'->i->>'offset')::int
      from private.delayed_current_review_events ev where ev.child_id=c.id and ev.actor<>viewer on conflict do nothing;
    end if;
   end loop;
  end if;
  perform private.delayed_notify(m.id);
 end loop;
end $legacy$;

do $legacy_views$
declare saved text:=$s$
  IF c.game_type='hill-country' AND c.terminal AND c.state IS NULL THEN
   SELECT private.links_saved_state(c,dm,hm) INTO STRICT c.state FROM private.hill_matches hm JOIN private.delayed_matches dm ON dm.id=hm.session_id WHERE hm.dealer_id=c.id;
  END IF;$s$;
begin
 perform pg_temp.links_extend('private.delayed_ordered_reviews(private.delayed_children)',
  'SELECT private.delayed_sealed(c) OR','SELECT private.delayed_sealed(c) OR c.game_type=''hill-country'' AND c.terminal OR');
 perform pg_temp.links_extend('public.delayed_home(uuid)',$a$WHERE id=(item->>'id')::uuid;$a$,$a$WHERE id=(item->>'id')::uuid;$a$||saved);
 perform pg_temp.links_extend('public.delayed_match_record(uuid,uuid)',$a$WHERE id=(item->>'id')::uuid AND match_id=m.id;$a$,$a$WHERE id=(item->>'id')::uuid AND match_id=m.id;$a$||saved);
end $legacy_views$;
