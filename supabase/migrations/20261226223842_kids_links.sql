-- The Kids Corner allowlist grants solo play only. Live and Async retain
-- require_account_enabled. No RPC grants, account roles or game rules change.
set local lock_timeout='1500ms';

create or replace function private.kid_game_allowed(game text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(game in ('charlies-challenge','river-city-run','hill-country'),false)
$$;

-- Golf and Frolf share a service-only RPC. Pin both the request and stored
-- card to Links. The adapter sends the original golf hash for access, lobby,
-- read and commit, and the Mt. Hawley hash for create and abandon.
do $migration$
declare
 src text:=replace(pg_get_functiondef('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure),chr(13),'');
 declarations text:=$a$
 kid_account boolean;
 links_courses constant text[]:=array[
   '80b069cac4283e9f1892f5f0200210af57f13efc6655f30829659f8027583b30',
   '02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'
 ];$a$;
 gate text:=$a$perform private.require_kid_arcade(p_actor,case when p_version=any(links_courses) then 'hill-country' end);
 kid_account:=private.account_is_kid(p_actor);$a$;
 reads text:='from private\.hill_arcade_runs\s+where ';
 scoped text:=$a$from private.hill_arcade_runs where (not kid_account or state#>>'{h,hash}'=any(links_courses)) and $a$;
begin
 if strpos(src,gate)>0 and strpos(src,scoped)>0 then return;end if;
 -- All five saved-card lookups must be scoped, including duplicate create
 -- and the active-round fallback. Reject drift before replacing anything.
 if strpos(src,'r private.hill_arcade_runs;')=0
    or strpos(src,'perform private.require_account_enabled(p_actor);')=0
    or strpos(src,$a$'practice',public.is_admin(p_actor)$a$)=0
    or regexp_count(src,reads)<>5 then
   raise exception 'Unexpected Links Arcade access definition';
 end if;
 src:=replace(src,'r private.hill_arcade_runs;','r private.hill_arcade_runs;'||declarations);
 src:=replace(src,'perform private.require_account_enabled(p_actor);',gate);
 src:=replace(src,$a$'practice',public.is_admin(p_actor)$a$,$a$'practice',not kid_account and public.is_admin(p_actor)$a$);
 execute regexp_replace(src,reads,scoped,'g');
end $migration$;
