-- Install support first. Activate only after the matching game service and client.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists frolf_shot_modes boolean not null default false;

create or replace function private.frolf_profile(cfg jsonb,admitted boolean) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and coalesce(cfg->>'discFlight','') not in ('bag/1','bag/2','bag/3','bag/4','bag/5','bag/6'))
   or (not admitted and cfg ? 'discFlight')
 then raise exception 'frolf:profile';end if;
 return jsonb_build_object('difficulty',cfg->>'difficulty','discFlight',
   case when admitted then cfg->>'discFlight'
        else (select case when touch_shots and shaped_flight and four_throws and frolf_shot_modes then 'bag/6'
                          when touch_shots and shaped_flight then case when four_throws then 'bag/5' else 'bag/4' end
                          when touch_shots and four_throws then 'bag/3'
                          when touch_shots then 'bag/2' else 'bag/1' end
              from private.links_admission where singleton) end);
end $$;
revoke all on function private.frolf_profile(jsonb,boolean) from public,anon,authenticated;
grant execute on function private.frolf_profile(jsonb,boolean) to service_role;
