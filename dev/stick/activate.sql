-- Apply only after the production manifest and installed proof match.
-- One switch for Arcade, Live and Async. Accepted matches can still finish
-- if this switch is subsequently closed.
update private.links_admission
 set stick_enabled=true
 where singleton and enabled and not stick_enabled
  and exists(select from private.delayed_release where singleton and admission_enabled and real_qualified)
  and exists(select from private.delayed_sealed_release where singleton and enabled)
  and private.stick_rules()='{"version":"shootin-stick/1","variant":"8-ball","bindingRoutes":true}'::jsonb
  and has_function_privilege('authenticated','public.stick_capabilities(uuid)','execute')
  and not has_function_privilege('anon','public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
  and not has_function_privilege('authenticated','public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
  and has_function_privilege('service_role','public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
 returning stick_enabled,private.stick_rules() as rules;
