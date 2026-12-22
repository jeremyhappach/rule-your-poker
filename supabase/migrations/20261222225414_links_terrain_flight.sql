-- New Mount Hawley admissions only. Keep the switch off until the matching
-- shared reducer and the Async survey reader are published.
alter table private.links_admission add column if not exists terrain_flight boolean not null default false;

create or replace function private.links_new_flight() returns jsonb
language sql volatile set search_path='' as $$
 select case when exists(select from private.links_admission where singleton and terrain_flight)
   then jsonb_build_object('flight',jsonb_build_object('version','terrain/2','seed',gen_random_uuid()))
   else '{}'::jsonb end
$$;
revoke all on function private.links_new_flight() from public,anon,authenticated,service_role;

-- Reopening an invitation, advancing a hole or checking a sealed card never
-- draws a second seed. Missing profile means the original course rules.
create or replace function private.links_saved_flight(cfg jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if not (cfg ? 'flight') then return '{}'::jsonb; end if;
 if cfg#>>'{flight,version}' is distinct from 'terrain/2' or cfg#>>'{flight,seed}' is null
   or cfg->'flight' is distinct from jsonb_build_object('version','terrain/2','seed',(cfg#>>'{flight,seed}')::uuid)
 then raise exception 'links:flight'; end if;
 return jsonb_build_object('flight',cfg->'flight');
end $$;
revoke all on function private.links_saved_flight(jsonb) from public,anon,authenticated;
grant execute on function private.links_saved_flight(jsonb) to service_role;

-- Keep deployed access controls, recovery plans and all unrelated game branches.
create or replace function pg_temp.flight_patch(target regprocedure,needle text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return; end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Links flight anchor mismatch on %',target; end if;
 execute replace(src,needle,replacement);
end $$;

alter function private.links_round(jsonb,boolean) volatile;
select pg_temp.flight_patch('private.links_round(jsonb,boolean)',
 $a$'pin',0,'side',cfg->>'side','rounds',(cfg->>'rounds')::int);$a$,
 $b$'pin',0,'side',cfg->>'side','rounds',(cfg->>'rounds')::int)
    || case when admitted then private.links_saved_flight(cfg) else private.links_new_flight() end;$b$);

select pg_temp.flight_patch('private.mh18_opening(integer,jsonb,integer)',
 $a$'side',settings->>'side'));$a$,
 $b$'side',settings->>'side')||private.links_saved_flight(settings));$b$);

-- Compare every requested setting before sealing the server's draw into
-- the offer. Supplying a seed from the client must fail this same check.
select pg_temp.flight_patch('public.delayed_create(uuid,uuid,boolean,jsonb)',
 $a$item->'config' IS DISTINCT FROM cfg THEN$a$,
 $b$item->'config' IS DISTINCT FROM (case when item->>'game'='hill-country'
    and cfg->>'course'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'
    then cfg-'flight' else cfg end) THEN$b$);

select pg_temp.flight_patch('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
 $a$jsonb_build_object('side',c.config->'side','rounds',c.config->'rounds')$a$,
 $b$(jsonb_build_object('side',c.config->'side','rounds',c.config->'rounds')||private.links_saved_flight(c.config))$b$);

-- The service supplies the original bare opening. A duplicate create still
-- reads the first stored run through the existing ON CONFLICT path.
select pg_temp.flight_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $a$insert into private.hill_arcade_runs(id,owner_id,state) values(p_run,p_actor,p_state)$a$,
 $b$if p_version='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361' then
     if p_state#>'{h,round}' ? 'flight' then raise exception 'links:flight'; end if;
     p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.links_new_flight());
   end if;
   insert into private.hill_arcade_runs(id,owner_id,state) values(p_run,p_actor,p_state)$b$);

-- Compare like rules, length and starting side without partitioning scores
-- by individual weather. Preserve all other settings, including Frolf.
select pg_temp.flight_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $a$and (g.state#>'{h,round}') is not distinct from (r.state#>'{h,round}')$a$,
 $b$and ((g.state#>'{h,round}') #- '{flight,seed}') is not distinct from ((r.state#>'{h,round}') #- '{flight,seed}')$b$);
