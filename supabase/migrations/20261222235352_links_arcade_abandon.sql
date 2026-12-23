-- Extend the existing locked Arcade operation to Mount Hawley. Never use
-- "not a disc course" as permission to abandon an unknown course.
set local lock_timeout = '1500ms';
alter table private.hill_arcade_runs
 drop constraint hill_arcade_runs_check,
 add constraint hill_arcade_runs_check check (
   state->>'mode'='arcade' and state->>'id'=id::text
   and state->'users'=jsonb_build_array(owner_id) and jsonb_array_length(state->'cards')=1
   and (state->>'phase' in ('play','complete') or
     (state->>'phase'='abandoned' and
      (private.frolf_course(state#>>'{h,hash}') or
       state#>>'{h,hash}'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361') is true
      and due_ms is null and state#>'{cards,0,attempt}' is not distinct from 'null'::jsonb)));

-- Retain the installed creation, flight version, owner/revision checks,
-- duplicate handling, expiry and score paths in the service-only RPC.
do $migration$
declare
 src text:=pg_get_functiondef('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure);
 original text:=$a$where id=p_run and owner_id=p_actor and private.frolf_course(p_version)
      and private.frolf_course(state#>>'{h,hash}') for update;$a$;
 updated text:=$a$where id=p_run and owner_id=p_actor and (
        (private.frolf_course(p_version) and private.frolf_course(state#>>'{h,hash}'))
        or (p_version='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'
            and state#>>'{h,hash}'=p_version)
      ) for update;$a$;
begin
 if strpos(src,updated)>0 then return;end if;
 if strpos(src,original)=0 or strpos(src,$a$elsif p_action='abandon' then$a$)=0 then
   raise exception 'Unexpected Arcade abandon definition';
 end if;
 execute replace(src,original,updated);
end $migration$;
