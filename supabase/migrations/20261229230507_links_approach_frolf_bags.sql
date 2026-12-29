set local lock_timeout='1500ms';
-- Enable only after all shot and recovery paths understand terrain/6.
alter table private.links_admission
  add column if not exists approach_wedge boolean not null default false;

create or replace function private.links_new_flight() returns jsonb
language sql volatile set search_path='' as $$
  select coalesce((
    select jsonb_build_object('flight',jsonb_build_object(
      'version',case when approach_wedge and putting_break and ball_spin and wind_elevation then 'terrain/6'
                     when putting_break and ball_spin and wind_elevation then 'terrain/5'
                     when ball_spin and wind_elevation then 'terrain/4'
                     when wind_elevation then 'terrain/3' else 'terrain/2' end,
      'seed',gen_random_uuid()))
    from private.links_admission where singleton and terrain_flight
  ),'{}'::jsonb)
$$;
revoke all on function private.links_new_flight() from public,anon,authenticated,service_role;

create or replace function private.links_saved_flight(cfg jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare
  version text:=cfg#>>'{flight,version}';
  seed text:=cfg#>>'{flight,seed}';
begin
  if not (cfg ? 'flight') then return '{}'::jsonb; end if;
  if version is null or version not in ('terrain/2','terrain/3','terrain/4','terrain/5','terrain/6') or seed is null
    or cfg->'flight' is distinct from jsonb_build_object('version',version,'seed',seed::uuid)
  then raise exception 'links:flight'; end if;
  return jsonb_build_object('flight',cfg->'flight');
end $$;
revoke all on function private.links_saved_flight(jsonb) from public,anon,authenticated;
grant execute on function private.links_saved_flight(jsonb) to service_role;


-- Preferences are private. Each competitive card keeps its own immutable copy.
create table if not exists public.frolf_bags (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  discs text[] not null check (
    array_ndims(discs)=1 and array_lower(discs,1)=1 and cardinality(discs)=4
    and array_position(discs,null) is null and discs[1]<>discs[2]
    and discs[1] in ('cheetah','gazelle','xclone','helix','roadrunner')
    and discs[2] in ('cheetah','gazelle','xclone','helix','roadrunner')
    and discs[3] in ('roc','stingray','panther') and discs[4]='putter')
);
alter table public.frolf_bags enable row level security;
revoke all on public.frolf_bags from public,anon,authenticated;
grant select,insert,update on public.frolf_bags to authenticated;
drop policy if exists own_bag on public.frolf_bags;
create policy own_bag on public.frolf_bags for all to authenticated
 using (user_id=(select auth.uid()) and (select private.account_enabled(auth.uid()))
   and not (select private.account_is_kid(auth.uid())))
 with check (user_id=(select auth.uid()) and (select private.account_enabled(auth.uid()))
   and not (select private.account_is_kid(auth.uid())));

-- Old clients and already admitted rounds without a difficulty retain the
-- original four molds. Saved rounds must have both fields or neither.
create or replace function private.frolf_profile(cfg jsonb,admitted boolean) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and cfg->>'discFlight' is distinct from 'bag/1')
   or (not admitted and cfg ? 'discFlight')
 then raise exception 'frolf:profile';end if;
 return jsonb_build_object('difficulty',cfg->>'difficulty','discFlight','bag/1');
end $$;
revoke all on function private.frolf_profile(jsonb,boolean) from public,anon,authenticated;
grant execute on function private.frolf_profile(jsonb,boolean) to service_role;

-- Keep the existing RPCs' grants, authorization, retries and settlement intact.
create or replace function pg_temp.bag_patch(target regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Frolf bag anchor mismatch on %',target;end if;
 execute replace(src,needle,replacement);
end $$;


select pg_temp.bag_patch('private.links_round(jsonb,boolean)',
 $a$private.frolf_new_loft() end;$a$,
 $b$private.frolf_new_loft() end||private.frolf_profile(cfg,admitted);$b$);
select pg_temp.bag_patch('private.course_opening(text,integer,jsonb,integer)',
 $a$private.frolf_saved_loft(cfg)$a$,
 $b$private.frolf_saved_loft(cfg)||private.frolf_profile(cfg,true)$b$);
select pg_temp.bag_patch('public.delayed_create(uuid,uuid,boolean,jsonb)',
 $a$then cfg-'putt'-'woods'-'loft' else cfg end$a$,
 $b$then cfg-'putt'-'woods'-'loft'-'discFlight' else cfg end$b$);
select pg_temp.bag_patch('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
 $a$private.frolf_saved_loft(c.config)$a$,
 $b$private.frolf_saved_loft(c.config)||private.frolf_profile(c.config,true)$b$);
select pg_temp.bag_patch('public.links_configure(uuid,uuid,integer,text,jsonb,timestamptz)',
 $a$ELSIF (p_config-ARRAY['ante_amount','tee','pin','course','rounds','side'])<>'{}'::jsonb$a$,
 $b$ELSIF (p_config-ARRAY['ante_amount','tee','pin','course','rounds','side','difficulty'])<>'{}'::jsonb
  OR (p_config ? 'difficulty' AND p_config->>'course' IS DISTINCT FROM '0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530')$b$);
select pg_temp.bag_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $a$p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt()||private.frolf_new_woods(p_version)||private.frolf_new_loft());$a$,
 $b$if p_state#>'{h,round}' ?| array['difficulty','discFlight'] then raise exception 'frolf:profile';end if;
     p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt()||private.frolf_new_woods(p_version)||private.frolf_new_loft()||private.frolf_profile(p_state,false));
     p_state:=p_state-'difficulty';$b$);
