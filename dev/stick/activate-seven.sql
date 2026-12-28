-- Run after verifying the compatible deployment. No existing rack is rewritten.
do $activate$
begin
 if not private.stick_known_rules(private.stick_rules())
    or strpos(pg_get_functiondef('public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)'::regprocedure),'practiceRules')=0
    or not exists(select from pg_constraint where conrelid='private.hill_matches'::regclass
      and conname='hill_matches_check' and strpos(pg_get_constraintdef(oid),'shootin-stick/2')>0)
 then raise exception 'Missing dual-version Stick support';end if;
 create or replace function private.stick_rules() returns jsonb language sql immutable set search_path='' as $$
  select '{"version":"shootin-stick/2","variant":"8-ball","bindingRoutes":true}'::jsonb
 $$;
end $activate$;
