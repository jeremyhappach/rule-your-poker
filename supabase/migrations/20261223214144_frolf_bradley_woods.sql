-- Bradley's original survey stays immutable. Activate the new selection
-- only after both the authoritative simulator and the client understand it.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists open_woods boolean not null default false;

create or replace function private.frolf_new_woods(hash text) returns jsonb
language sql volatile set search_path='' as $$
 select case when hash='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'
  and exists(select from private.links_admission where singleton and open_woods)
  then '{"woods":"park/2"}'::jsonb else '{}'::jsonb end
$$;
revoke all on function private.frolf_new_woods(text) from public,anon,authenticated,service_role;

create or replace function private.frolf_saved_woods(hash text,cfg jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if not (cfg ? 'woods') then return '{}'::jsonb;end if;
 if hash is distinct from '0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'
   or cfg->>'woods' is distinct from 'park/2' then raise exception 'frolf:woods';end if;
 return jsonb_build_object('woods',cfg->'woods');
end $$;
revoke all on function private.frolf_saved_woods(text,jsonb) from public,anon,authenticated;
grant execute on function private.frolf_saved_woods(text,jsonb) to service_role;

-- Fail closed on drift. Preserve the other games, the putt version, and the
-- existing functions' ownership, grants, turn checks and settlement logic.
create or replace function pg_temp.woods_patch(target regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Frolf woods anchor mismatch on %',target;end if;
 execute replace(src,needle,replacement);
end $$;

select pg_temp.woods_patch('private.links_round(jsonb,boolean)',
 $a$case when admitted then private.frolf_saved_putt(cfg) else private.frolf_new_putt() end;$a$,
 $b$case when admitted then private.frolf_saved_putt(cfg)||private.frolf_saved_woods(cfg->>'course',cfg)
    else private.frolf_new_putt()||private.frolf_new_woods(cfg->>'course') end;$b$);

select pg_temp.woods_patch('private.course_opening(text,integer,jsonb,integer)',
 $a$settings||private.frolf_saved_putt(cfg)$a$,
 $b$settings||private.frolf_saved_putt(cfg)||private.frolf_saved_woods(hash,cfg)$b$);

select pg_temp.woods_patch('public.delayed_create(uuid,uuid,boolean,jsonb)',
 $a$then cfg-'putt' else cfg end$a$,
 $b$then cfg-'putt'-'woods' else cfg end$b$);

select pg_temp.woods_patch('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
 $a$then private.frolf_saved_putt(c.config)$a$,
 $b$then private.frolf_saved_putt(c.config)||private.frolf_saved_woods(c.config->>'course',c.config)$b$);

select pg_temp.woods_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $a$p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt());$a$,
 $b$if p_state#>'{h,round}' ? 'woods' then raise exception 'frolf:woods';end if;
     p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt()||private.frolf_new_woods(p_version));$b$);
