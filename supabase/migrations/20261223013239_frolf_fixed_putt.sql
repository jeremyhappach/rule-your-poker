-- Only new Frolf admissions use the fixed putter once the compatible
-- renderer and server have shipped. Untagged rounds retain their old flight.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists fixed_putts boolean not null default false;

create or replace function private.frolf_new_putt() returns jsonb
language sql volatile set search_path='' as $$
 select case when exists(select from private.links_admission where singleton and fixed_putts)
  then '{"putt":"fixed/2"}'::jsonb else '{}'::jsonb end
$$;
revoke all on function private.frolf_new_putt() from public,anon,authenticated,service_role;

create or replace function private.frolf_saved_putt(cfg jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if not (cfg ? 'putt') then return '{}'::jsonb;end if;
 if cfg->>'putt' is distinct from 'fixed/2' then raise exception 'frolf:putt';end if;
 return jsonb_build_object('putt',cfg->'putt');
end $$;
revoke all on function private.frolf_saved_putt(jsonb) from public,anon,authenticated;
grant execute on function private.frolf_saved_putt(jsonb) to service_role;

-- Keep the existing survey templates, turn rules and financial paths.
create or replace function pg_temp.putt_patch(target regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Frolf putt anchor mismatch on %',target;end if;
 execute replace(src,needle,replacement);
end $$;

select pg_temp.putt_patch('private.links_round(jsonb,boolean)',
 $a$'rounds',(cfg->>'rounds')::int,'side',cfg->>'side');$a$,
 $b$'rounds',(cfg->>'rounds')::int,'side',cfg->>'side')
   || case when admitted then private.frolf_saved_putt(cfg) else private.frolf_new_putt() end;$b$);

select pg_temp.putt_patch('private.course_opening(text,integer,jsonb,integer)',
 $a$jsonb_set(h,'{round}',settings)$a$,
 $b$jsonb_set(h,'{round}',settings||private.frolf_saved_putt(cfg))$b$);

-- Only the database supplies a profile. A rematch submits course choices.
select pg_temp.putt_patch('public.delayed_create(uuid,uuid,boolean,jsonb)',
 $a$then cfg-'flight' else cfg end$a$,
 $b$then cfg-'flight'
    when item->>'game'='hill-country' and cfg->>'course'='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'
    then cfg-'putt' else cfg end$b$);

select pg_temp.putt_patch('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
 $a$||private.links_saved_flight(c.config)$a$,
 $b$||case when private.frolf_course(c.config->>'course') then private.frolf_saved_putt(c.config)
    else private.links_saved_flight(c.config) end$b$);

select pg_temp.putt_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $a$insert into private.hill_arcade_runs(id,owner_id,state) values(p_run,p_actor,p_state)$a$,
 $b$if private.frolf_course(p_version) then
     if p_state#>'{h,round}' ? 'putt' then raise exception 'frolf:putt';end if;
     p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt());
   end if;
   insert into private.hill_arcade_runs(id,owner_id,state) values(p_run,p_actor,p_state)$b$);
