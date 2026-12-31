-- Height is a move on the existing run/match, never a dart or an extra turn.
-- Both RPCs serialize on the same rows and journal the same request IDs as throws.
-- The sight determines sweep direction. Freeze it along with the painted frame.
create or replace function private.darts_height_input(v jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if jsonb_typeof(v) is distinct from 'object'
    or jsonb_typeof(v->'x') is distinct from 'number'
    or jsonb_typeof(v->'y') is distinct from 'number'
    or jsonb_typeof(v->'verticalMs') is distinct from 'number'
    or (v - 'x' - 'y' - 'verticalMs') <> '{}'::jsonb
    or v->>'x' !~ '^-?[0-9]+$' or v->>'y' !~ '^-?[0-9]+$'
    or v->>'verticalMs' !~ '^[0-9]+$'
    or (v->>'verticalMs')::numeric > 9007199254740991
    or (v->>'x')::numeric^2 + (v->>'y')::numeric^2 > 189^2
 then raise exception 'arcade:invalid_action';end if;
 return v;
end $$;
revoke all on function private.darts_height_input(jsonb) from public,anon,authenticated,service_role;

create or replace function public.arcade_throw_step(
  p_actor uuid, p_game text, p_op text, p_run uuid, p_request uuid, p_revision bigint,
  p_input jsonb, p_state jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  r private.arcade_runs; receipt private.arcade_command_receipts; rules private.arcade_rulesets;
  edition text; v text; fp text; done boolean; points bigint; board jsonb; recent jsonb; active jsonb;
begin
  if p_actor is null or p_game is null or p_game not in ('darts','bowling') then
    raise exception 'arcade:forbidden';
  end if;
  perform private.require_account_enabled(p_actor);
  if not private.arcade_allowed(p_actor) then raise exception 'arcade:forbidden'; end if;
  v:=p_input->>'variant';
  if p_op in ('start','leaderboard') then
    edition:=coalesce(case when p_op='start' then p_state->>'ruleset' else p_input->>'ruleset' end,p_game||'/1');
    if p_op='leaderboard' and p_run is not null then
      -- Results always compare to the same controls, including old deep links.
      select coalesce((select ruleset from private.arcade_results
        where run_id=p_run and user_id=p_actor and game=p_game and final_state->>'variant'=v),edition)
        into edition;
    end if;
    if edition not in (p_game||'/1',p_game||'/2') then raise exception 'arcade:invalid_action'; end if;
    select * into strict rules from private.arcade_rulesets where id=edition and game=p_game;
    if v is null or not ((rules.config->'variants') ? v) then raise exception 'arcade:invalid_format'; end if;
  end if;
  if p_op='leaderboard' then
    select jsonb_build_object('id',id,'variant',config->>'variant','seq',revision,'version',ruleset) into active
      from private.arcade_runs where user_id=p_actor and game=p_game and status='active';
    select jsonb_build_object('id',run_id,'score',score,'record',record,'card',final_state->'card') into recent
      from private.arcade_results where run_id=p_run and user_id=p_actor and game=p_game
      and ruleset=rules.id and final_state->>'variant'=v;
    with results as (
      select a.user_id,a.score,a.completed_at,a.run_id,p.username,
        case when p_game='darts' then a.score else -a.score end as ordering
      from private.arcade_results a join public.profiles p on p.id=a.user_id
      where a.game=p_game and a.ruleset=rules.id and a.final_state->>'variant'=v and p.is_active
        and (p_input->>'window'='all' or a.completed_at>=now()-interval '30 days')
    ), best as (
      select distinct on (user_id) * from results order by user_id,ordering,completed_at,run_id
    ), ranked as (
      select *,rank() over(order by ordering) as place,row_number() over(order by ordering,completed_at,run_id) as pos from best
    )
    select coalesce(jsonb_agg(jsonb_build_object('rank',place,'name',username,'score',score,'self',user_id=p_actor) order by pos),'[]')
    into board from ranked where pos<=10 or user_id=p_actor;
    return jsonb_build_object('active',active,'result',recent,'rows',board,'version',rules.id,
      'enabled',(select enabled from private.arcade_rulesets where game=p_game and id=
        case when p_input ? 'ruleset' then p_game||'/2' else p_game||'/1' end));
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_actor::text||p_game,0));
  if p_op is null or p_op not in ('start','state','height','throw','abandon') then raise exception 'arcade:invalid_action'; end if;
  if p_op<>'state' then
    if p_request is null then raise exception 'arcade:invalid_action'; end if;
    fp:=jsonb_build_array(p_game,p_run,p_revision,p_op,p_input)::text;
    select * into receipt from private.arcade_command_receipts where user_id=p_actor and request_id=p_request;
    if found then
      if receipt.fingerprint<>fp then raise exception 'arcade:request_conflict'; end if;
      select * into strict r from private.arcade_runs where id=receipt.run_id and user_id=p_actor and game=p_game;
      return to_jsonb(r);
    end if;
  end if;
  if p_op='start' then
    if not rules.enabled or (exists(select from public.system_settings where key='maintenance_mode' and value->>'enabled'='true')
      and not exists(select from public.profiles where id=p_actor and is_superuser))
      then raise exception 'arcade:maintenance'; end if;
    if p_state ? 'heightLock' or p_state->>'variant' is distinct from v or jsonb_typeof(p_state->'card') is distinct from 'object' then
      raise exception 'arcade:invalid_opening';
    end if;
    select * into r from private.arcade_runs where user_id=p_actor and game=p_game and status='active' for update;
    if not found then
      insert into private.arcade_runs(user_id,game,ruleset,config,state) values
        (p_actor,p_game,rules.id,jsonb_build_object('variant',v),p_state) returning * into r;
      insert into public.arcade_revisions values(r.id,p_actor,0);
    elsif r.config->>'variant'<>v then raise exception 'arcade:stale_action';
    end if;
  else
    select * into r from private.arcade_runs where id=p_run and user_id=p_actor and game=p_game and ruleset in (p_game||'/1',p_game||'/2') for update;
    if not found then raise exception 'arcade:not_found'; end if;
    if p_op='state' then return to_jsonb(r); end if;
    if r.status<>'active' or r.revision is distinct from p_revision then raise exception 'arcade:stale_action'; end if;
    if p_op='height' then
      if r.ruleset<>'darts/2' or r.state ? 'heightLock' or p_state is not null then
        raise exception 'arcade:invalid_action';
      end if;
      update private.arcade_runs
        set state=jsonb_set(state,'{heightLock}',private.darts_height_input(p_input)),
            revision=revision+1,updated_at=clock_timestamp()
        where id=p_run returning * into r;
    elsif p_op='abandon' then
      update private.arcade_runs set status='abandoned',revision=revision+1,ended_at=clock_timestamp(),updated_at=clock_timestamp()
        where id=p_run returning * into r;
    else
      if r.ruleset='darts/2' and (r.state->'heightLock' is null or p_state ? 'heightLock'
          or (p_input-'horizontalMs') is distinct from r.state->'heightLock'
          or jsonb_typeof(p_input->'horizontalMs') is distinct from 'number') then
        raise exception 'arcade:invalid_action';
      end if;
      if coalesce(p_state->>'ruleset',p_game||'/1')<>r.ruleset
        or p_state->>'variant' is distinct from r.config->>'variant' or jsonb_typeof(p_state->'card') is distinct from 'object'
        or jsonb_typeof(p_state->'complete') is distinct from 'boolean' then raise exception 'arcade:invalid_action'; end if;
      done:=(p_state->>'complete')::boolean;
      if p_game='bowling' then
        points:=(p_state#>>'{card,total}')::bigint;
        if points is null or points not between 0 and 300 or points<r.score or done is distinct from (p_state#>>'{card,complete}')::boolean
          or (done and jsonb_array_length(p_state#>'{card,frames}') is distinct from 10) then raise exception 'arcade:invalid_score'; end if;
      else
        points:=(p_state#>>'{card,darts}')::bigint;
        -- A height save advances revision, but only a delivery advances the score.
        if points is null or points is distinct from
          (case when r.ruleset='darts/2' then (r.state#>>'{card,darts}')::bigint else r.revision end)+1
          or done is distinct from
          (case when r.config->>'variant'='Cricket' then (p_state#>>'{card,closed}')::boolean else (p_state#>>'{card,score}')::int=0 end)
          then raise exception 'arcade:invalid_score'; end if;
      end if;
      update private.arcade_runs set state=p_state,revision=revision+1,score=points,updated_at=clock_timestamp(),
        status=case when done then 'completed' else 'active' end,ended_at=case when done then clock_timestamp() end
        where id=p_run returning * into r;
      if done then
        insert into private.arcade_results(run_id,user_id,game,ruleset,score,revision,completed_at,final_state)
          values(r.id,p_actor,p_game,r.ruleset,r.score,r.revision,r.ended_at,r.state);
      end if;
    end if;
    update public.arcade_revisions set revision=r.revision where run_id=r.id;
  end if;
  insert into private.arcade_command_receipts(user_id,request_id,run_id,fingerprint,revision)
    values(p_actor,p_request,r.id,fp,r.revision);
  return to_jsonb(r);
end $$;
revoke all on function public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb) to service_role;

create or replace function public.darts_step(p_actor uuid,p_mode text,p_id uuid,p_op text,
 p_revision bigint default null,p_request uuid default null,p_input jsonb default null,p_play jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m private.hill_matches; g public.games; child private.delayed_children; parent private.delayed_matches;
 receipt private.darts_commands; fp jsonb; s jsonb; rev bigint; turn_i int; winner_id uuid;
 ms bigint; cutoff bigint; held boolean; ended boolean; advance boolean:=false; shot jsonb; visit jsonb;
 when_i timestamptz; result jsonb; side int; last_at bigint;
begin
 if coalesce(nullif(current_setting('request.jwt.claim.role',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role') is distinct from 'service_role' or p_actor is null or p_id is null or p_mode is null or p_mode not in ('live','async')
  or p_op is null or p_op not in ('state','height','throw','review') then raise exception 'darts:request' using errcode='42501';end if;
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
   if p_op='height' then
    if s->>'review' is distinct from 'false' or s ? 'heightLock' or p_play is not null
     or (p_input->>'verticalMs')::bigint > ms-greatest((s->>'lastAt')::bigint,cutoff-259200000)
     then raise exception 'darts:invalid_height';end if;
    s:=jsonb_set(s,'{heightLock}',private.darts_height_input(p_input));
   elsif p_op='review' then
    if s->>'review' is distinct from 'true' or p_input is not null then raise exception 'darts:review';end if;
    s:=s||jsonb_build_object('review',false,'lastAt',ms);
   else
    shot:=p_play->'shot';
    last_at:=greatest((s->>'lastAt')::bigint,cutoff-259200000);
    if s->>'review' is distinct from 'false' or shot is null or p_play->'card' is null
     or s->'heightLock' is null or (p_input-'horizontalMs') is distinct from s->'heightLock'
     or jsonb_typeof(p_input->'horizontalMs') is distinct from 'number'
     or jsonb_typeof(p_play->'end') is distinct from 'boolean'
     or (p_input->>'verticalMs')::bigint+(p_input->>'horizontalMs')::bigint>ms-last_at
     or (shot->>'dart')::int is distinct from 1+jsonb_array_length(s->'open')
     or (p_play#>>'{card,darts}')::int is distinct from 1+coalesce((s->'cards'->turn_i->>'darts')::int,0)
     then raise exception 'darts:invalid_throw';end if;
    shot:=shot||jsonb_build_object('key',p_request,'seq',rev+1);
    visit:=(s->'open')||jsonb_build_array(shot);
    s:=jsonb_set(s-'heightLock',array['cards',turn_i::text],p_play->'card')||jsonb_build_object('open',visit,'lastAt',ms);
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
    if p_op<>'height' then
     insert into public.hill_match_signal(user_id) values((s->'users'->>(1-side))::uuid) on conflict(user_id) do update set nonce=gen_random_uuid();
    end if;
   else
    update private.delayed_children set state=s,revision=revision+1,
      actor=(s->'users'->>(s->>'turn')::int)::uuid,segment=segment+advance::int,
      started_at=case when p_op='height' then started_at when advance then null else coalesce(started_at,when_i) end,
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
