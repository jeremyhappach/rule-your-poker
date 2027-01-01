-- Enable only after the matching service and browser are published.
alter table private.links_admission add column if not exists committed_throws boolean not null default false;
CREATE OR REPLACE FUNCTION private.frolf_profile(cfg jsonb, admitted boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare level text;
begin
 if not admitted and (select roller_flight from private.links_admission where singleton) then
   if cfg ? 'discFlight' then raise exception 'frolf:profile';end if;
   select frolf_difficulty into strict level from public.game_defaults where game_type='frolf';
   return jsonb_build_object('difficulty',level,'discFlight',case when (select committed_throws from private.links_admission where singleton) then 'bag/8' else 'bag/7' end);
 end if;
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and coalesce(cfg->>'discFlight','') not in ('bag/1','bag/2','bag/3','bag/4','bag/5','bag/6','bag/7','bag/8'))
   or (not admitted and cfg ? 'discFlight')
 then raise exception 'frolf:profile';end if;
 return jsonb_build_object('difficulty',cfg->>'difficulty','discFlight',
   case when admitted then cfg->>'discFlight'
        else (select case when touch_shots and shaped_flight and four_throws and frolf_shot_modes then 'bag/6'
                          when touch_shots and shaped_flight then case when four_throws then 'bag/5' else 'bag/4' end
                          when touch_shots and four_throws then 'bag/3'
                          when touch_shots then 'bag/2' else 'bag/1' end
              from private.links_admission where singleton) end);
end $function$;

-- The scoring service supplies a fully simulated, immutable fallback. It is
-- private until the deadline. A release replaces it under the same card lock.
create or replace function private.frolf_check_lock(prior jsonb, pending jsonb, fallback jsonb, live boolean)
returns void language plpgsql set search_path='' as $$
declare a jsonb:=pending->'attempt'; e jsonb:=fallback#>'{shots,-1}';
begin
 if prior->>'rules' is distinct from 'ptown-frolf/1'
    or pending-'attempt' is distinct from prior-'attempt'
    or prior#>>'{attempt,powerTap}' is not null
    or jsonb_typeof(a->'powerTap') is distinct from 'number' or not ((a->>'powerTap')::numeric>0)
    or a#>>'{club,shotMode}' is distinct from 'approach'
    or e->>'disc' is distinct from a#>>'{club,disc}' or e->>'style' is distinct from a#>>'{club,style}'
    or e->'aim' is distinct from a->'aim' or e->'error' is distinct from '-1'::jsonb
    or e->'at' is distinct from a->'due' or e->'accuracyExpired' is distinct from 'true'::jsonb
 then raise exception 'frolf:invalid_power_lock';end if;
 perform private.course_check_stroke('ptown-frolf/1',prior,fallback,a->>'key',live);
end $$;
revoke all on function private.frolf_check_lock(jsonb,jsonb,jsonb,boolean) from public,anon,authenticated;
grant execute on function private.frolf_check_lock(jsonb,jsonb,jsonb,boolean) to service_role;

-- Preserve authorization, deadline, revision, history, and settlement checks
-- on the deployed functions. Refuse unknown source instead of guessing.
do $patch$
declare fn regprocedure; src text; anchor text; replacement text;
begin
 for fn,anchor,replacement in select * from (values
 ('public.delayed_create(uuid,uuid,boolean,jsonb)'::regprocedure,
  $a$cfg->>'discFlight'='bag/7'$a$,$b$cfg->>'discFlight' in ('bag/7','bag/8')$b$),
 ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,
  $a$if r.due_ms is not null or p_state->'h' is distinct from r.state->'h'$a$,
  $b$if (r.due_ms is not null and r.state#>>'{cards,0,attempt,powerTap}' is null)
          or p_state->'h' is distinct from r.state->'h'$b$),
 ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,
  $a$or p_expiry#>'{cards,0,ball}' is distinct from r.state#>'{cards,0,ball}'$a$,
  $b$or (p_state#>>'{cards,0,attempt,powerTap}' is null and p_expiry#>'{cards,0,ball}' is distinct from r.state#>'{cards,0,ball}')$b$),
 ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,
  $a$then raise exception 'golf:begin';end if;$a$,
  $b$then raise exception 'golf:begin';end if;
       if p_state#>>'{cards,0,attempt,powerTap}' is not null then
         if p_state->'h' is distinct from r.state->'h' or p_state#>>'{h,round,discFlight}' is distinct from 'bag/8'
         then raise exception 'frolf:invalid_power_lock';end if;
         perform private.frolf_check_lock(r.state#>'{cards,0}',p_state#>'{cards,0}',p_expiry#>'{cards,0}',false);
       end if;$b$),
 ('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)'::regprocedure,
  $a$OR part#>>'{board,card,attempt}' IS NOT NULL$a$,
  $b$OR (part#>>'{board,card,attempt}' IS NOT NULL AND (c.config->>'discFlight' IS DISTINCT FROM 'bag/8'
            OR part#>>'{board,card,attempt,powerTap}' IS NULL
            OR p_fingerprint#>>'{intent,attempt}' IS DISTINCT FROM part#>>'{board,card,attempt,key}'
            OR p_fingerprint#>'{intent,powerTap}' IS DISTINCT FROM part#>'{board,card,attempt,powerTap}'))$b$),
 ('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)'::regprocedure,
  $a$IF p_fingerprint#>>'{intent,type}'='stroke' THEN$a$,
  $b$IF c.config->>'discFlight'='bag/8' AND b#>>'{card,attempt,powerTap}' IS NOT NULL THEN
      IF b->'deadline' IS DISTINCT FROM b#>'{card,attempt,due}' OR b#>'{timeout,h}' IS DISTINCT FROM b->'h'
        OR b#>>'{card,attempt,key}' IS DISTINCT FROM p_request::text THEN RAISE EXCEPTION 'frolf:invalid_power_lock';END IF;
      PERFORM private.frolf_check_lock(part#>'{board,card}',b->'card',b#>'{timeout,card}',false);
    END IF;
    IF p_fingerprint#>>'{intent,type}'='stroke' THEN$b$),
 ('private.hill_advance(private.hill_matches,uuid,text,jsonb,jsonb)'::regprocedure,
  $a$or (prior->'cards'->seat)->>'attempt' is not null or (next_state->'cards'->seat)->>'attempt' is null$a$,
  $b$or ((prior->'cards'->seat)->>'attempt' is not null and
          (prior#>>'{h,round,discFlight}' is distinct from 'bag/8' or next_state->'cards'->seat#>>'{attempt,powerTap}' is null))
      or (next_state->'cards'->seat)->>'attempt' is null$b$),
 ('private.hill_advance(private.hill_matches,uuid,text,jsonb,jsonb)'::regprocedure,
  $a$if op='stroke' then$a$,
  $b$if op='begin' and next_state->'cards'->seat#>>'{attempt,powerTap}' is not null then
     perform private.frolf_check_lock(prior->'cards'->seat,next_state->'cards'->seat,plan#>'{0,state,cards}'->seat,true);
   end if;
   if op='stroke' then$b$)
 ) as changes(fn,anchor,replacement)
 loop
   src:=replace(pg_get_functiondef(fn),chr(13),'');
   if strpos(src,replacement)>0 then continue;end if;
   if cardinality(string_to_array(src,anchor))<>2 then raise exception 'Unexpected power lock definition on %',fn;end if;
   execute replace(src,anchor,replacement);
 end loop;
end $patch$;
