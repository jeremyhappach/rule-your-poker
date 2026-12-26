-- Only after the installed rollback proof passes and the matching client is READY.
-- Each flag gates new real-money games independently of existing matches.
update private.links_admission a
set links_real=true, darts_real=true
where a.singleton and a.enabled and a.terrain_flight
  and exists (select from private.delayed_release where singleton and admission_enabled and real_qualified)
  and exists (select from private.delayed_sealed_release where singleton and enabled)
  and private.darts_rules('501')->>'version'='darts/2'
  and not has_function_privilege('authenticated','public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
  and has_function_privilege('service_role','public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
returning a.links_real,a.darts_real;
