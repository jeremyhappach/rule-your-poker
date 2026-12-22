-- Terminal, unscored disposition for owned Frolf rounds. Keep history and the
-- existing result trigger, timeout guard and one-open-round index.
set local lock_timeout = '1500ms';
alter table private.hill_arcade_runs
 drop constraint hill_arcade_runs_check,
 add constraint hill_arcade_runs_check check (
   state->>'mode'='arcade' and state->>'id'=id::text
   and state->'users'=jsonb_build_array(owner_id) and jsonb_array_length(state->'cards')=1
   and (state->>'phase' in ('play','complete') or
     (state->>'phase'='abandoned' and private.frolf_course(state#>>'{h,hash}') is true
      and due_ms is null and state#>'{cards,0,attempt}' is not distinct from 'null'::jsonb)));

-- Extend the installed service RPC in place under its account check, owner
-- lock and expiry processing. Refuse to patch an unfamiliar function.
do $migration$
declare
 src text:=pg_get_functiondef('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure);
 branch text:=$a$ elsif p_action in ('read','commit') then$a$;
 entry text:=$a$jsonb_build_object('id',id,'phase',state->>'phase'$a$;
 games text:=$a$into games from (select * from private.hill_arcade_runs where owner_id=p_actor$a$;
begin
 if strpos(src,$a$elsif p_action='abandon' then$a$)>0 then return;end if;
 if strpos(src,branch)=0 or strpos(src,entry)=0 or strpos(src,games)=0 then
   raise exception 'Unexpected Arcade RPC definition';
 end if;
 src:=replace(src,branch,$new$ elsif p_action='abandon' then
   select * into strict r from private.hill_arcade_runs
    where id=p_run and owner_id=p_actor and private.frolf_course(p_version)
      and private.frolf_course(state#>>'{h,hash}') for update;
   if r.state->>'phase'='play' and r.revision=p_revision then
     update private.hill_arcade_runs set
       state=jsonb_set(state,'{cards,0,attempt}','null'::jsonb)||'{"phase":"abandoned"}'::jsonb,
       revision=revision+1,due_ms=null,on_timeout=null
      where id=p_run and owner_id=p_actor returning * into strict r;
   elsif r.state->>'phase'<>'abandoned' or r.revision-1 is distinct from p_revision then
     raise exception 'golf:stale';
   end if;
$new$||branch);
 src:=replace(src,entry,entry||$a$,'revision',revision$a$);
 src:=replace(src,games,games||$a$ and state->>'phase'<>'abandoned'$a$);
 execute src;
end $migration$;
