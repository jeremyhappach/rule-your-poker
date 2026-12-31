-- Admit these games through the existing solo owners only. Keep grants,
-- course versions, multiplayer access and settlement unchanged.
set local lock_timeout='1500ms';

create or replace function private.kid_game_allowed(game text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(game in ('charlies-challenge','river-city-run','hill-country','frolf','bowling','darts'),false)
$$;

do $migration$
declare
 courses text:=pg_get_functiondef('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure);
 throws text:=pg_get_functiondef('public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)'::regprocedure);
 old_gate text:=$q$case when p_version=any(links_courses) then 'hill-country' end$q$;
 new_gate text:=$q$case when p_version=any(links_courses) then 'hill-country' when private.frolf_course(p_version) then 'frolf' end$q$;
 old_scope text:=$q$(not kid_account or state#>>'{h,hash}'=any(links_courses))$q$;
 new_scope text:=$q$(not kid_account or case when private.frolf_course(p_version)
       then private.frolf_course(state#>>'{h,hash}')
       else state#>>'{h,hash}'=any(links_courses) end)$q$;
 old_throw text:='perform private.require_account_enabled(p_actor);';
 new_throw text:='perform private.require_kid_arcade(p_actor,p_game);';
begin
 -- Match the requested family on every lookup, including duplicate create
 -- and active-round fallback. Bradley is the service key for BOTH disc courses.
 if strpos(courses,new_gate)=0 then
   if strpos(courses,old_gate)=0 or array_length(string_to_array(courses,old_scope),1)<>6
     or regexp_count(courses,'from private\.hill_arcade_runs\s+where ')<>5 then
     raise exception 'Unexpected solo course access definition';
   end if;
   execute replace(replace(courses,old_gate,new_gate),old_scope,new_scope);
 end if;
 if strpos(throws,new_throw)=0 then
   if strpos(throws,$q$p_game not in ('darts','bowling')$q$)=0
     or array_length(string_to_array(throws,old_throw),1)<>2 then
     raise exception 'Unexpected solo throw access definition';
   end if;
   execute replace(throws,old_throw,new_throw);
 end if;
end $migration$;
