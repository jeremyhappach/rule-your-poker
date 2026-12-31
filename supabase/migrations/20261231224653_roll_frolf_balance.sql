-- Install with new starts gated until the compatible service and clients are live.
set local lock_timeout='1500ms';
insert into private.arcade_rulesets(id,game,config,enabled)
 values ('bowling/3','bowling','{"variants":["Ten-pin"]}',false) on conflict(id) do nothing;
alter table private.links_admission add column if not exists roller_flight boolean not null default false;
alter table public.game_defaults add column if not exists frolf_difficulty text not null default 'medium'
 check (frolf_difficulty in ('easy','medium','hard'));
insert into public.game_defaults(game_type) values ('frolf') on conflict(game_type) do nothing;

create or replace function private.frolf_profile(cfg jsonb,admitted boolean) returns jsonb
language plpgsql stable set search_path='' as $$
declare level text;
begin
 if not admitted and (select roller_flight from private.links_admission where singleton) then
   if cfg ? 'discFlight' then raise exception 'frolf:profile';end if;
   select frolf_difficulty into strict level from public.game_defaults where game_type='frolf';
   return jsonb_build_object('difficulty',level,'discFlight','bag/7');
 end if;
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and coalesce(cfg->>'discFlight','') not in ('bag/1','bag/2','bag/3','bag/4','bag/5','bag/6','bag/7'))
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

-- Retain the locked RPCs, receipts, membership and financial checks. Compare
-- offers against player fields only. The separately frozen cfg is authoritative.
do $patch$
declare fn regprocedure; source text; anchor text; replacement text;
begin
 for fn,anchor,replacement in select * from (values
 ('public.delayed_create(uuid,uuid,boolean,jsonb)'::regprocedure,
  $a$then cfg-'putt'-'woods'-'loft'-'discFlight' else cfg end$a$,
  $b$then case when cfg->>'discFlight'='bag/7' then
    (cfg-'putt'-'woods'-'loft'-'discFlight'-'difficulty') ||
    case when item#>>'{config,difficulty}' in ('easy','medium','hard')
      then jsonb_build_object('difficulty',item#>>'{config,difficulty}') else '{}'::jsonb end
    else cfg-'putt'-'woods'-'loft'-'discFlight' end else cfg end$b$),
 ('public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)'::regprocedure,
  $a$and not (p_game='darts' and edition='darts/3')$a$,
  $b$and edition<>p_game||'/3'$b$),
 ('public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)'::regprocedure,
  $a$case when p_game='darts' and edition='darts/3' then edition$a$,
  $b$case when p_game='bowling' and exists(select from private.arcade_rulesets where id='bowling/3' and enabled) then 'bowling/3' when edition in ('darts/3','bowling/3') then edition$b$),
 ('public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)'::regprocedure,
  $a$or (p_game='darts' and ruleset='darts/3')$a$,
  $b$or ruleset=p_game||'/3'$b$),
 ('public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)'::regprocedure,
  $a$if p_game='darts' and (private.darts_rules(v)->>'version'='darts/3')$a$,
  $b$if p_game='bowling' and (select enabled from private.arcade_rulesets where id='bowling/3')<>(rules.id='bowling/3')
        then raise exception 'arcade:stale_action';end if;
      if p_game='darts' and (private.darts_rules(v)->>'version'='darts/3')$b$)
 ) as patches(fn,anchor,replacement)
 loop
   source:=replace(pg_get_functiondef(fn),chr(13),'');
   if strpos(source,replacement)>0 then continue;end if;
   if cardinality(string_to_array(source,anchor))<>2 then raise exception 'Balance migration mismatch on %',fn;end if;
   execute replace(source,anchor,replacement);
 end loop;
end $patch$;
