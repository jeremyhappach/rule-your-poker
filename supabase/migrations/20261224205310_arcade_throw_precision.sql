-- Admit the tuned rules only when the new Arcade service requests them.
-- Old service instances omit the version during rollout. Existing runs keep
-- their admitted rules, receipts, snapshots and separate score records.
insert into private.arcade_rulesets(id,game,config,enabled) values
  ('bowling/2','bowling','{"variants":["Ten-pin"]}',true),
  ('darts/2','darts','{"variants":["501","Cricket","301"]}',true)
on conflict(id) do nothing;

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
  if p_op is null or p_op not in ('start','state','throw','abandon') then raise exception 'arcade:invalid_action'; end if;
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
    if p_state->>'variant' is distinct from v or jsonb_typeof(p_state->'card') is distinct from 'object' then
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
    if p_op='abandon' then
      update private.arcade_runs set status='abandoned',revision=revision+1,ended_at=clock_timestamp(),updated_at=clock_timestamp()
        where id=p_run returning * into r;
    else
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
        if points is distinct from r.revision+1 or done is distinct from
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
