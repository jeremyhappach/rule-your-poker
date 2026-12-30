-- Upgrade only newly admitted Frolf games, independently of Links.
set local lock_timeout='1500ms';
alter table private.links_admission
  add column if not exists four_throws boolean not null default false;

create or replace function private.frolf_profile(cfg jsonb,admitted boolean) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and coalesce(cfg->>'discFlight','') not in ('bag/1','bag/2','bag/3'))
   or (not admitted and cfg ? 'discFlight')
 then raise exception 'frolf:profile';end if;
 return jsonb_build_object('difficulty',cfg->>'difficulty','discFlight',
   case when admitted then cfg->>'discFlight'
        else (select case when touch_shots and four_throws then 'bag/3'
                          when touch_shots then 'bag/2' else 'bag/1' end
              from private.links_admission where singleton) end);
end $$;
revoke all on function private.frolf_profile(jsonb,boolean) from public,anon,authenticated;
grant execute on function private.frolf_profile(jsonb,boolean) to service_role;
