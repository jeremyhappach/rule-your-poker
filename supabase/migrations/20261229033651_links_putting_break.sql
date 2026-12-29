-- Enable only after all shot and recovery paths understand terrain/5.
alter table private.links_admission
  add column if not exists putting_break boolean not null default false;

create or replace function private.links_new_flight() returns jsonb
language sql volatile set search_path='' as $$
  select coalesce((
    select jsonb_build_object('flight',jsonb_build_object(
      'version',case when putting_break and ball_spin and wind_elevation then 'terrain/5'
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
  if version is null or version not in ('terrain/2','terrain/3','terrain/4','terrain/5') or seed is null
    or cfg->'flight' is distinct from jsonb_build_object('version',version,'seed',seed::uuid)
  then raise exception 'links:flight'; end if;
  return jsonb_build_object('flight',cfg->'flight');
end $$;
revoke all on function private.links_saved_flight(jsonb) from public,anon,authenticated;
grant execute on function private.links_saved_flight(jsonb) to service_role;
