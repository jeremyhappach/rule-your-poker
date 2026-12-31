-- Enable only new games after the installed proof and compatible client.
begin;
do $activate$
begin
 if has_function_privilege('authenticated','private.darts_locked(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
  or has_function_privilege('authenticated','public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
  or has_function_privilege('authenticated','public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)','execute')
  then raise exception 'Unexpected meter permissions';end if;
 update private.arcade_rulesets set enabled=true where id='darts/3' and game='darts' and not enabled;
 if private.darts_rules('501')->>'version' is distinct from 'darts/3' then raise exception 'Missing Bullseye defaults';end if;
end $activate$;
commit;
select private.darts_rules('501') as new_games,
 (select max(version) from supabase_migrations.schema_migrations where name='bullseye_meters') as migration;
