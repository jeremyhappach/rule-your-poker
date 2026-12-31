-- The service validates the release and computes the trace. Keep the existing
-- locks, scoring, immutable receipts and settlement for all three adapters.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists shaped_flight boolean not null default false;

create or replace function private.frolf_profile(cfg jsonb,admitted boolean) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and coalesce(cfg->>'discFlight','') not in ('bag/1','bag/2','bag/3','bag/4','bag/5'))
   or (not admitted and cfg ? 'discFlight')
 then raise exception 'frolf:profile';end if;
 return jsonb_build_object('difficulty',cfg->>'difficulty','discFlight',
   case when admitted then cfg->>'discFlight'
        else (select case when touch_shots and shaped_flight then case when four_throws then 'bag/5' else 'bag/4' end
                          when touch_shots and four_throws then 'bag/3'
                          when touch_shots then 'bag/2' else 'bag/1' end
              from private.links_admission where singleton) end);
end $$;

create table if not exists public.frolf_tilts (
 user_id uuid not null references public.profiles(id) on delete cascade,
 disc text not null check(disc in ('cheetah','gazelle','xclone','helix','roadrunner','roc','stingray','panther','anchor','putter','glide')),
 angle smallint not null check(angle between -18 and 18),
 loft smallint not null check(loft between -90 and 30),
 primary key(user_id,disc)
);
alter table public.frolf_tilts enable row level security;
revoke all on public.frolf_tilts from public,anon,authenticated;
grant select,insert,update on public.frolf_tilts to authenticated;
drop policy if exists own_tilt on public.frolf_tilts;
create policy own_tilt on public.frolf_tilts for all to authenticated
 using (user_id=(select auth.uid()) and (select private.account_enabled(auth.uid()))
   and not (select private.account_is_kid(auth.uid())))
 with check (user_id=(select auth.uid()) and (select private.account_enabled(auth.uid()))
   and not (select private.account_is_kid(auth.uid())));

-- Disc shots store positions as [x,y], including a make. Links uses a
-- ball object or null. Never weaken Links' validation to admit either.
create or replace function private.course_check_stroke(rules text, prior jsonb, candidate jsonb, shot_id text, live boolean)
returns void language plpgsql set search_path='' as $$
declare e jsonb:=candidate#>'{shots,-1}';
begin
 if rules='ptown-golf/1' then
   perform private.links_check_stroke(prior,candidate,shot_id,live);
   return;
 end if;
 if rules is distinct from 'ptown-frolf/1' or prior->>'rules' is distinct from rules
    or candidate->>'rules' is distinct from rules or prior->'done' is distinct from 'false'::jsonb
    or shot_id is null or candidate->>'lastAttempt' is distinct from shot_id
    or candidate->'attempt' is distinct from 'null'::jsonb
    or (candidate->'shots')-(-1) is distinct from prior->'shots'
    or jsonb_array_length(e->'before') is distinct from 2 or e->'before' is distinct from prior#>'{ball,p}'
    or jsonb_array_length(e->'after') is distinct from 2 or e->'after' is distinct from candidate#>'{ball,p}'
    or prior ? 'bag' and prior->'bag' is distinct from candidate->'bag'
    or e->'score' is distinct from candidate->'score' or e->>'disc' is null or e ? 'whiff'
    or e->>'at' is null or e->>'ms' is null
    or (candidate->>'ready')::bigint is distinct from (e->>'at')::bigint+(e->>'ms')::bigint
    or coalesce(jsonb_array_length(e->'trace'),0)<1
 then raise exception 'frolf:invalid_stroke';end if;
 perform private.hill_score(candidate,live);
end $$;
revoke all on function private.course_check_stroke(text,jsonb,jsonb,text,boolean) from public,anon,authenticated;

create or replace function pg_temp.release_patch(fn regprocedure, old_text text, new_text text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');
begin
 if strpos(src,new_text)>0 then return;end if;
 if cardinality(string_to_array(src,old_text))<>2 then raise exception 'Unexpected stroke definition on %',fn;end if;
 execute replace(src,old_text,new_text);
end $$;
do $patch$
declare
 arcade regprocedure:='public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure;
 live_step regprocedure:='private.hill_advance(private.hill_matches,uuid,text,jsonb,jsonb)'::regprocedure;
 sealed regprocedure:='public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)'::regprocedure;
begin
 perform pg_temp.release_patch(arcade,$a$if r.state#>>'{h,rules}' is distinct from 'ptown-golf/1' or r.due_ms is not null$a$,
  $b$if r.due_ms is not null or p_state->'h' is distinct from r.state->'h'$b$);
 perform pg_temp.release_patch(arcade,$a$private.links_check_stroke(r.state$a$,
  $b$private.course_check_stroke(r.state#>>'{h,rules}',r.state$b$);
 perform pg_temp.release_patch(live_step,$a$if prior#>>'{h,rules}' is distinct from 'ptown-golf/1' or m.mode<>'live'$a$,
  $b$if m.mode<>'live' or next_state->'h' is distinct from prior->'h'$b$);
 perform pg_temp.release_patch(live_step,$a$private.links_check_stroke(prior$a$,
  $b$private.course_check_stroke(prior#>>'{h,rules}',prior$b$);
 perform pg_temp.release_patch(sealed,$a$IF c.config->>'version' IS DISTINCT FROM 'ptown-golf/1'
         OR p_fingerprint#>>'{intent,key}'$a$,
  $b$IF p_fingerprint#>>'{intent,key}'$b$);
 perform pg_temp.release_patch(sealed,$a$private.links_check_stroke(part$a$,
  $b$private.course_check_stroke(c.config->>'version',part$b$);
end $patch$;
