set local lock_timeout='1500ms';
-- Enable only after all shot and recovery paths understand terrain/7 and bag/2.
alter table private.links_admission
  add column if not exists touch_shots boolean not null default false;

create or replace function private.links_new_flight() returns jsonb
language sql volatile set search_path='' as $$
  select coalesce((
    select jsonb_build_object('flight',jsonb_build_object(
      'version',case when touch_shots and approach_wedge and putting_break and ball_spin and wind_elevation then 'terrain/7'
                     when approach_wedge and putting_break and ball_spin and wind_elevation then 'terrain/6'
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
  if version is null or version not in ('terrain/2','terrain/3','terrain/4','terrain/5','terrain/6','terrain/7') or seed is null
    or cfg->'flight' is distinct from jsonb_build_object('version',version,'seed',seed::uuid)
  then raise exception 'links:flight'; end if;
  return jsonb_build_object('flight',cfg->'flight');
end $$;
revoke all on function private.links_saved_flight(jsonb) from public,anon,authenticated;
grant execute on function private.links_saved_flight(jsonb) to service_role;


alter table public.frolf_bags drop constraint if exists frolf_bags_discs_check;
alter table public.frolf_bags add constraint frolf_bags_discs_check check (
    array_ndims(discs)=1 and array_lower(discs,1)=1 and cardinality(discs)=4
    and array_position(discs,null) is null and discs[1]<>discs[2]
    and discs[1] in ('cheetah','gazelle','xclone','helix','roadrunner')
    and discs[2] in ('cheetah','gazelle','xclone','helix','roadrunner')
    and discs[3] in ('roc','stingray','panther') and discs[4] in ('putter','anchor','glide'));

-- Old clients and already admitted rounds without a difficulty retain the
-- original four molds. Saved rounds must have both fields or neither.
create or replace function private.frolf_profile(cfg jsonb,admitted boolean) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and coalesce(cfg->>'discFlight','') not in ('bag/1','bag/2'))
   or (not admitted and cfg ? 'discFlight')
 then raise exception 'frolf:profile';end if;
 return jsonb_build_object('difficulty',cfg->>'difficulty','discFlight',
   case when admitted then cfg->>'discFlight'
        when (select touch_shots from private.links_admission where singleton) then 'bag/2' else 'bag/1' end);
end $$;
revoke all on function private.frolf_profile(jsonb,boolean) from public,anon,authenticated;
