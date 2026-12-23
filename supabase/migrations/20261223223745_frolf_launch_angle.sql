-- Version the launch model at admission. Never infer loft from current settings
-- when opening another hole, resuming a round or accepting an existing offer.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists adjustable_loft boolean not null default false;

create or replace function private.frolf_new_loft() returns jsonb
language sql volatile set search_path='' as $$
 select case when exists(select from private.links_admission where singleton and adjustable_loft)
  then '{"loft":"angle/1"}'::jsonb else '{}'::jsonb end
$$;
revoke all on function private.frolf_new_loft() from public,anon,authenticated,service_role;

create or replace function private.frolf_saved_loft(cfg jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if not (cfg ? 'loft') then return '{}'::jsonb;end if;
 if cfg->>'loft' is distinct from 'angle/1' then raise exception 'frolf:loft';end if;
 return jsonb_build_object('loft',cfg->'loft');
end $$;
revoke all on function private.frolf_saved_loft(jsonb) from public,anon,authenticated;
grant execute on function private.frolf_saved_loft(jsonb) to service_role;

-- Keep the existing RPCs' grants, authorization, retries and settlement intact.
create or replace function pg_temp.loft_patch(target regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Frolf loft anchor mismatch on %',target;end if;
 execute replace(src,needle,replacement);
end $$;

select pg_temp.loft_patch('private.links_round(jsonb,boolean)',
 $a$private.frolf_saved_woods(cfg->>'course',cfg)
    else private.frolf_new_putt()||private.frolf_new_woods(cfg->>'course') end;$a$,
 $b$private.frolf_saved_woods(cfg->>'course',cfg)||private.frolf_saved_loft(cfg)
    else private.frolf_new_putt()||private.frolf_new_woods(cfg->>'course')||private.frolf_new_loft() end;$b$);

select pg_temp.loft_patch('private.course_opening(text,integer,jsonb,integer)',
 $a$private.frolf_saved_woods(hash,cfg)$a$,
 $b$private.frolf_saved_woods(hash,cfg)||private.frolf_saved_loft(cfg)$b$);

select pg_temp.loft_patch('public.delayed_create(uuid,uuid,boolean,jsonb)',
 $a$then cfg-'putt'-'woods' else cfg end$a$,
 $b$then cfg-'putt'-'woods'-'loft' else cfg end$b$);

select pg_temp.loft_patch('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
 $a$private.frolf_saved_woods(c.config->>'course',c.config)$a$,
 $b$private.frolf_saved_woods(c.config->>'course',c.config)||private.frolf_saved_loft(c.config)$b$);

select pg_temp.loft_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $a$p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt()||private.frolf_new_woods(p_version));$a$,
 $b$if p_state#>'{h,round}' ? 'loft' then raise exception 'frolf:loft';end if;
     p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt()||private.frolf_new_woods(p_version)||private.frolf_new_loft());$b$);
