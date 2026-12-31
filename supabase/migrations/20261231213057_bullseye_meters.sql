-- The existing admin policy protects this column. All modes take a snapshot
-- from the same row. Enable darts/3 only after the compatible client ships.
set local lock_timeout='1500ms';
alter table public.game_defaults add column if not exists darts_meter_speed integer not null default 100
 check (darts_meter_speed between 50 and 200);
insert into private.arcade_rulesets(id,game,config,enabled)
 values('darts/3','darts','{"variants":["501","Cricket","301"]}',false)
 on conflict(id) do nothing;

create or replace function private.darts_timing(v text, speed integer)
returns jsonb language sql immutable strict set search_path='' as $$
 select jsonb_build_object('version','darts/3','variant',v,'meterSpeed',speed,
   'heightMs',round(104000.0/speed)::int,'aimMs',round(94000.0/speed)::int)
 where speed between 50 and 200 and v in ('301','501','Cricket')
$$;
create or replace function private.darts_rules(format_id text) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if format_id is null or format_id not in ('501','301','Cricket') then raise exception 'darts:format';end if;
 if exists(select from private.arcade_rulesets where id='darts/3' and enabled) then
   return private.darts_timing(format_id,(select darts_meter_speed from public.game_defaults where game_type='darts'));
 end if;
 return jsonb_build_object('version','darts/2','variant',format_id);
end $$;
-- An accepted offer must still match its original terms after a default changes.
create or replace function private.darts_frozen(cfg jsonb) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(cfg->>'variant' in ('501','301','Cricket') and
  (cfg=jsonb_build_object('version','darts/2','variant',cfg->>'variant') or
   cfg=private.darts_timing(cfg->>'variant',(cfg->>'meterSpeed')::int)),false)
$$;

-- Keep the meter relative to the visit deadline. Authorized holds shift
-- that deadline, while reconnects and ordinary reads cannot move it.
create or replace function private.darts_elapsed(s jsonb,ms bigint,cutoff bigint)
returns bigint language sql immutable set search_path='' as $$
 select ms-(s#>>'{meter,at}')::bigint-coalesce(cutoff-(s#>>'{meter,cutoff}')::bigint,0)
$$;
create or replace function private.darts_overdue(s jsonb,ms bigint,cutoff bigint)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(private.darts_elapsed(s,ms,cutoff)>=(s#>>'{meter,duration}')::int,false)
$$;

-- Each accepted start or height lock arms exactly one round trip. The lock
-- samples the painted frame. The database enforces both the frame and wall clock.
create or replace function private.darts_meter(s jsonb,cfg jsonb,op text,v jsonb,ms bigint,cutoff bigint)
returns jsonb language plpgsql immutable set search_path='' as $$
declare sight jsonb; elapsed bigint:=private.darts_elapsed(s,ms,cutoff); length_ms int;
begin
 if cfg->>'version' is distinct from 'darts/3' or v is null then raise exception 'darts:meter';end if;
 if op='arm' then
   if s ? 'meter' or s ? 'heightLock' or v ? 'verticalMs' then raise exception 'darts:meter';end if;
   sight:=private.darts_height_input(v||'{"verticalMs":0}'::jsonb)-'verticalMs';
   length_ms:=2*(cfg->>'heightMs')::int;
 elsif op='height' then
   sight:=private.darts_height_input(v);
   if s ? 'heightLock' or (sight-'verticalMs') is distinct from s#>'{meter,sight}' or
      elapsed is null or (v->>'verticalMs')::bigint>elapsed or private.darts_overdue(s,ms,cutoff)
      then raise exception 'darts:invalid_height';end if;
   s:=jsonb_set(s,'{heightLock}',sight);
   length_ms:=2*(cfg->>'aimMs')::int;
 elsif op='throw' then
   if (v-'horizontalMs') is distinct from s->'heightLock' or elapsed is null or
      v->>'horizontalMs' is null or v->>'horizontalMs' !~ '^[0-9]+$' or
      (v->>'horizontalMs')::bigint>elapsed or private.darts_overdue(s,ms,cutoff)
      then raise exception 'darts:invalid_throw';end if;
   return s-'meter'-'heightLock';
 else raise exception 'darts:meter';
 end if;
 return jsonb_set(s,'{meter}',jsonb_build_object('at',ms,'cutoff',cutoff,'duration',length_ms,'sight',sight));
end $$;

-- Missing either tap is an ordinary zero-point dart. It can end a visit,
-- never a game. Use the same deterministic off-board landing for all replays.
create or replace function private.darts_miss(card jsonb,variant text) returns jsonb
language plpgsql immutable set search_path='' as $$
declare points int:=case when variant='Cricket' then 0 else variant::int end;
 n int; visit int; shot jsonb;
begin
 if card is null or card='null' then
   card:=jsonb_build_object('score',points,'opening',points,'visit',1,'thrown',0,
     'marks','[0,0,0,0,0,0,0]'::jsonb,'darts',0,'closed',false);
 end if;
 n:=(card->>'thrown')::int+1;
 visit:=(card->>'visit')::int;
 points:=(card->>'score')::int;
 shot:=jsonb_build_object('dart',n,'visit',visit,'score',points,'change',0,'bust',false,'finish',false,
   'visitPoints',abs(points-(card->>'opening')::int),'timedOut',true,'x',-173,'y',155,
   'hit','{"number":0,"multiplier":0,"points":0,"label":"Miss"}'::jsonb);
 if variant='Cricket' then shot:=shot||'{"cricket":true}';end if;
 card:=card||jsonb_build_object('darts',(card->>'darts')::int+1,'thrown',n%3);
 if n=3 then card:=card||jsonb_build_object('visit',visit+1,'opening',points);end if;
 return jsonb_build_object('card',card,'shot',shot,'end',n=3);
end $$;
revoke all on function private.darts_timing(text,integer),private.darts_frozen(jsonb),
 private.darts_elapsed(jsonb,bigint,bigint),private.darts_overdue(jsonb,bigint,bigint),
 private.darts_meter(jsonb,jsonb,text,jsonb,bigint,bigint),private.darts_miss(jsonb,text)
 from public,anon,authenticated,service_role;

create or replace function pg_temp.meter_patch(fn regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Unexpected definition of % near %',fn,needle;end if;
 execute replace(src,needle,replacement);
end $$;
select pg_temp.meter_patch('private.links_begin(uuid,uuid)',
 $a$dg.config->'rules' is distinct from private.darts_rules(dg.config#>>'{rules,variant}')$a$,
 $b$not private.darts_frozen(dg.config->'rules')$b$);
select pg_temp.meter_patch('public.delayed_respond(uuid,uuid,text,text)',
 $a$c.config IS DISTINCT FROM private.darts_rules(c.config->>'variant')$a$,
 $b$NOT private.darts_frozen(c.config)$b$);
do $check$
declare def text;
begin
 select pg_get_expr(conbin,conrelid) into strict def from pg_constraint
   where conrelid='private.hill_matches'::regclass and conname='hill_matches_check';
 if strpos(def,'''darts/3''')=0 then
   if cardinality(string_to_array(def,'= ''darts/2''::text'))<>2 then raise exception 'Unexpected Live rules constraint';end if;
   alter table private.hill_matches drop constraint hill_matches_check;
   execute format('alter table private.hill_matches add constraint hill_matches_check check (%s)',
     replace(def,'= ''darts/2''::text','in (''darts/2'',''darts/3'')'));
 end if;
end $check$;

-- Extend the installed solo owner in place, keeping the restricted Kids gate,
-- receipt checks, result trigger and all legacy and bowling paths.
do $solo$
declare f regprocedure:='public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)';
begin
 perform pg_temp.meter_patch(f,'r private.arcade_runs;', 'ms bigint; missed jsonb; dart jsonb; r private.arcade_runs;');
 perform pg_temp.meter_patch(f,$a$if edition not in (p_game||'/1',p_game||'/2') then$a$,
  $b$if edition not in (p_game||'/1',p_game||'/2') and not (p_game='darts' and edition='darts/3') then$b$);
 perform pg_temp.meter_patch(f,$a$case when p_input ? 'ruleset' then p_game||'/2'$a$,
  $b$case when p_game='darts' and edition='darts/3' then edition when p_input ? 'ruleset' then p_game||'/2'$b$);
 perform pg_temp.meter_patch(f,$a$not in ('start','state','height','throw','abandon')$a$,
  $b$not in ('start','state','arm','height','throw','abandon')$b$);
 perform pg_temp.meter_patch(f,$a$insert into private.arcade_runs(user_id,game,ruleset,config,state) values
        (p_actor,p_game,rules.id,jsonb_build_object('variant',v),p_state)$a$,
  $b$if p_game='darts' and (private.darts_rules(v)->>'version'='darts/3')<>(rules.id='darts/3') then
          raise exception 'arcade:stale_action';end if;
      insert into private.arcade_runs(user_id,game,ruleset,config,state) values
        (p_actor,p_game,rules.id,case when rules.id='darts/3' then private.darts_rules(v) else jsonb_build_object('variant',v) end,p_state)$b$);
 perform pg_temp.meter_patch(f,$a$and ruleset in (p_game||'/1',p_game||'/2') for update;$a$,
  $b$and (ruleset in (p_game||'/1',p_game||'/2') or (p_game='darts' and ruleset='darts/3')) for update;$b$);
 perform pg_temp.meter_patch(f,$a$if p_op='state' then return to_jsonb(r); end if;$a$,
  $b$ms:=floor(extract(epoch from clock_timestamp())*1000);
    if r.ruleset='darts/3' and r.status='active' and private.darts_overdue(r.state,ms,null)
       and (p_op='state' or (p_op in ('height','throw') and p_revision=r.revision)) then
      if p_op='state' then
        p_request:=gen_random_uuid();p_revision:=r.revision;fp:=jsonb_build_array('miss',r.id,r.revision)::text;
      end if;
      missed:=private.darts_miss(r.state->'card',r.config->>'variant');
      dart:=(missed->'shot')||jsonb_build_object('key',p_request,'seq',r.revision+1);
      p_state:=(r.state-'heightLock'-'meter')||jsonb_build_object('card',missed->'card','open',(r.state->'open')||jsonb_build_array(dart));
      if (missed->>'end')::boolean then
        p_state:=p_state||jsonb_build_object('last',p_state->'open','open','[]'::jsonb);
      end if;
      p_op:='miss';
    end if;
    if p_op='state' then return to_jsonb(r)||case when r.ruleset='darts/3' then jsonb_build_object('serverAt',ms) else '{}'::jsonb end; end if;$b$);
 perform pg_temp.meter_patch(f,$a$if p_op='height' then$a$,
  $b$if p_op='arm' or (p_op='height' and r.ruleset='darts/3') then
      if r.ruleset<>'darts/3' or p_state is not null then raise exception 'arcade:invalid_action';end if;
      update private.arcade_runs set state=private.darts_meter(state,config,p_op,p_input,ms,null),
        revision=revision+1,updated_at=clock_timestamp() where id=p_run returning * into r;
    elsif p_op='height' then$b$);
 perform pg_temp.meter_patch(f,$a$if r.ruleset='darts/2' and (r.state$a$,
  $b$if r.ruleset='darts/3' and p_op='throw' then
        perform private.darts_meter(r.state,r.config,p_op,p_input,ms,null);
        if p_state ?| array['meter','heightLock'] then raise exception 'arcade:invalid_action';end if;
      end if;
      if r.ruleset='darts/2' and (r.state$b$);
 perform pg_temp.meter_patch(f,$a$case when r.ruleset='darts/2' then (r.state$a$,
  $b$case when r.ruleset in ('darts/2','darts/3') then (r.state$b$);
 perform pg_temp.meter_patch(f,$a$return to_jsonb(r);
    end if;$a$,
  $b$return to_jsonb(r)||case when r.ruleset='darts/3' then jsonb_build_object('serverAt',floor(extract(epoch from clock_timestamp())*1000)) else '{}'::jsonb end;
    end if;$b$);
 perform pg_temp.meter_patch(f,$a$return to_jsonb(r);
end$a$,$b$return to_jsonb(r)||case when r.ruleset='darts/3' then jsonb_build_object('serverAt',ms) else '{}'::jsonb end;
end$b$);
end $solo$;

-- Keep the existing locked multiplayer transition as the sole writer. Only
-- its private, no-grant entry point is also usable by the recovery worker.
do $multi$
declare f regprocedure; src text;
begin
 if to_regprocedure('private.darts_locked(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)') is null then
  src:=replace(pg_get_functiondef('public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)'::regprocedure),chr(13),'');
  if strpos(src,'perform private.require_account_enabled(p_actor);')=0 or strpos(src,'if coalesce(nullif(current_setting(')=0
    then raise exception 'Unexpected darts admission';end if;
  src:=replace(src,'FUNCTION public.darts_step(','FUNCTION private.darts_locked(');
  execute substr(src,1,strpos(src,'if coalesce(nullif(current_setting(')-1)||
    split_part(src,'perform private.require_account_enabled(p_actor);',2);
 end if;
 f:='private.darts_locked(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)';
 perform pg_temp.meter_patch(f,$a$s#>>'{rules,version}' is distinct from 'darts/2'$a$,
  $b$coalesce(s#>>'{rules,version}','') not in ('darts/2','darts/3')$b$);
 perform pg_temp.meter_patch(f,$a$last_at bigint;$a$,$b$last_at bigint; submitted text:=p_op;$b$);
 perform pg_temp.meter_patch(f,$a$fp:=jsonb_build_array(p_op,p_revision,p_input);$a$,
  $b$fp:=jsonb_build_array(submitted,p_revision,p_input);$b$);
 perform pg_temp.meter_patch(f,$a$if p_op<>'state' then$a$,
  $b$if not held and not ended and ms<cutoff and s#>>'{rules,version}'='darts/3'
   and private.darts_overdue(s,ms,cutoff) and (p_op='state' or
     (side=turn_i and p_revision=rev and p_op in ('height','throw'))) then
   if p_op='state' then
    p_revision:=rev;p_request:=gen_random_uuid();p_actor:=(s->'users'->>turn_i)::uuid;
   end if;
   p_play:=private.darts_miss(s->'cards'->turn_i,s#>>'{rules,variant}');
   p_op:='miss';
 end if;
 if p_op<>'state' then$b$);
 perform pg_temp.meter_patch(f,$a$if side<>turn_i or rev<>p_revision$a$,
  $b$if (side<>turn_i and p_op<>'miss') or rev<>p_revision$b$);
 perform pg_temp.meter_patch(f,$a$if p_op='height' then$a$,
  $b$if p_op='arm' or (p_op='height' and s#>>'{rules,version}'='darts/3') then
    if s->>'review' is distinct from 'false' or p_play is not null then raise exception 'darts:meter';end if;
    s:=private.darts_meter(s,s->'rules',p_op,p_input,ms,cutoff);
   elsif p_op='height' then$b$);
 perform pg_temp.meter_patch(f,$a$shot:=p_play->'shot';$a$,
  $b$if p_op='throw' and s#>>'{rules,version}'='darts/3' and not (s->>'review')::boolean then
      perform private.darts_meter(s,s->'rules',p_op,p_input,ms,cutoff);
    end if;
    shot:=p_play->'shot';$b$);
 perform pg_temp.meter_patch(f,$a$or s->'heightLock' is null or (p_input-'horizontalMs') is distinct from s->'heightLock'
     or jsonb_typeof(p_input->'horizontalMs') is distinct from 'number'$a$,
  $b$or (p_op<>'miss' and (s->'heightLock' is null or (p_input-'horizontalMs') is distinct from s->'heightLock'
     or jsonb_typeof(p_input->'horizontalMs') is distinct from 'number'))$b$);
 perform pg_temp.meter_patch(f,$a$jsonb_set(s-'heightLock',array['cards'$a$,
  $b$jsonb_set(s-'heightLock'-'meter',array['cards'$b$);
 perform pg_temp.meter_patch(f,$a$if p_op<>'height' then$a$,$b$if p_op not in ('height','arm') then$b$);
 perform pg_temp.meter_patch(f,$a$when p_op='height' then started_at$a$,$b$when p_op in ('height','arm') then started_at$b$);
 perform pg_temp.meter_patch(f,$a$'delivery',shot$a$,$b$'delivery',case when side=turn_i then shot end$b$);
end $multi$;
revoke all on function private.darts_locked(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)
 from public,anon,authenticated,service_role;

create or replace function public.darts_step(p_actor uuid,p_mode text,p_id uuid,p_op text,
 p_revision bigint default null,p_request uuid default null,p_input jsonb default null,p_play jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if coalesce(nullif(current_setting('request.jwt.claim.role',true),''),
    nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role') is distinct from 'service_role'
  or p_actor is null or p_id is null or p_mode is null or p_mode not in ('live','async')
  or p_op is null or p_op not in ('state','arm','height','throw','review')
  then raise exception 'darts:request' using errcode='42501';end if;
 perform private.require_account_enabled(p_actor);
 return private.darts_locked(p_actor,p_mode,p_id,p_op,p_revision,p_request,p_input,p_play);
end $$;
revoke all on function public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb) to service_role;

-- Recover disconnected throws in the existing scheduled job. Only active
-- meters enter these partial indexes. Each owner checks again under its lock.
create index if not exists darts_solo_meter on private.arcade_runs(id) where ruleset='darts/3' and status='active' and state ? 'meter';
create index if not exists darts_live_meter on private.hill_matches(id) where state->>'game'='darts' and state ? 'meter' and not finished;
create index if not exists darts_async_meter on private.delayed_children(id) where game_type='darts' and state ? 'meter' and not terminal;
create or replace function private.darts_recover_meters(target uuid) returns void language plpgsql set search_path='' as $$
declare r record; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
begin
 for r in
  select id,user_id actor,'arcade' mode from private.arcade_runs where ruleset='darts/3' and status='active' and state ? 'meter'
   and (target is null or id=target) and private.darts_overdue(state,ms,null)
  union all
  select id,inviter,'live' from private.hill_matches where state->>'game'='darts' and state ? 'meter' and not finished
   and (target is null or id=target) and paused_ms is null and close_ms is null and ms<due_ms and private.darts_overdue(state,ms,due_ms)
  union all
  select id,actor,'async' from private.delayed_children where game_type='darts' and state ? 'meter' and not terminal
   and (target is null or id=target) and expires_at>clock_timestamp() and not private.delayed_held(match_id)
   and private.darts_overdue(state,ms,floor(extract(epoch from expires_at)*1000)::bigint)
 loop
  begin
   if r.mode='arcade' then
     perform public.arcade_throw_step(r.actor,'darts','state',r.id,null,null,null,null);
   else
     perform private.darts_locked(r.actor,r.mode,r.id,'state');
   end if;
  exception when others then
   if target is not null then raise;end if;
   raise warning 'Bullseye meter recovery failed for % (%)',r.id,sqlstate;
  end;
 end loop;
end $$;
revoke all on function private.darts_recover_meters(uuid) from public,anon,authenticated,service_role;
select pg_temp.meter_patch('private.hill_recover(uuid)',
 $a$for m in select * from private.hill_matches where mode='live'$a$,
 $b$perform private.darts_recover_meters(target);
 for m in select * from private.hill_matches where mode='live'$b$);
