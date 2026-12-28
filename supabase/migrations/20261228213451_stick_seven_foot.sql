-- Install dual readers first. Change new admissions only after publishing the API and client.
set local lock_timeout='8s';
lock table private.hill_matches in access exclusive mode;
set local lock_timeout='1500ms';
create or replace function private.stick_known_rules(cfg jsonb) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(cfg in (
  '{"version":"shootin-stick/1","variant":"8-ball","bindingRoutes":true}'::jsonb,
  '{"version":"shootin-stick/2","variant":"8-ball","bindingRoutes":true}'::jsonb
 ),false)
$$;
revoke all on function private.stick_known_rules(jsonb) from public,anon,authenticated;

do $constraints$
declare expr text;
begin
 select pg_get_expr(conbin,conrelid) into strict expr from pg_constraint
 where conrelid='private.hill_matches'::regclass and conname='hill_matches_check';
 if strpos(expr,'shootin-stick/2')=0 then
  if cardinality(string_to_array(expr,$a$= 'shootin-stick/1'::text$a$))<>2 then
   raise exception 'Unexpected Live rack check';
  end if;
  expr:=replace(expr,$a$= 'shootin-stick/1'::text$a$,$b$in ('shootin-stick/1','shootin-stick/2')$b$);
  execute format('alter table private.hill_matches drop constraint hill_matches_check, add constraint hill_matches_check check (%s)',expr);
 end if;
end $constraints$;

-- Preserve existing offer versions, privileges, stake, receipt and settlement checks.
do $migration$
declare
 patch record;
 body text;
 live regprocedure:='private.links_begin(uuid,uuid)';
 invitation regprocedure:='public.delayed_respond(uuid,uuid,text,text)';
 step regprocedure:='public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)';
begin
 for patch in select * from (values
  (live,$a$dg.config->'rules' is distinct from private.stick_rules()$a$,
   $b$not private.stick_known_rules(dg.config->'rules')$b$),
  (live,$a$s:=private.stick_initial(did,'live',frozen->'users');$a$,
   $b$s:=jsonb_set(private.stick_initial(did,'live',frozen->'users'),'{rules}',dg.config->'rules');$b$),
  (invitation,$a$c.config IS DISTINCT FROM private.stick_rules()$a$,
   $b$not private.stick_known_rules(c.config)$b$),
  (invitation,$a$dealt:=private.stick_initial(c.id,'async',jsonb_build_array(first_actor,case when first_actor=m.organizer then m.opponent else m.organizer end));$a$,
   $b$dealt:=jsonb_set(private.stick_initial(c.id,'async',jsonb_build_array(first_actor,case when first_actor=m.organizer then m.opponent else m.organizer end)),'{rules}',c.config);$b$),
  (step,$a$s->'rules' is distinct from private.stick_rules()$a$,
   $b$not private.stick_known_rules(s->'rules')$b$),
  (step,$a$'outcome',outcome,'watched',progress);$a$,
   $b$'outcome',outcome,'watched',progress,'practiceRules',case when p_mode='practice' then private.stick_rules() end);$b$),
  (step,$a$update private.stick_practice set state=s,revision=revision+1 where id=p_id;$a$,
   $b$-- Only a new practice rack may change table size.
    if p_play?'nextRules' then
     if p_input->>'action' is distinct from 'rerack' or p_play->'nextRules' is distinct from private.stick_rules()
        or s#>>'{rules,version}' is distinct from 'shootin-stick/1'
        or p_play#>>'{nextRules,version}' is distinct from 'shootin-stick/2'
        or p_play#>>'{board,breaking}' is distinct from 'true'
     then raise exception 'stick:identity';end if;
     s:=jsonb_set(s,'{rules}',p_play->'nextRules');
    end if;
    update private.stick_practice set state=s,revision=revision+1 where id=p_id;$b$)
 ) as changes(fn,old_src,new_src) loop
  body:=pg_get_functiondef(patch.fn);
  if strpos(body,patch.new_src)>0 then continue;end if;
  if cardinality(string_to_array(body,patch.old_src))<>2 then
   raise exception 'Unexpected rack definition in %',patch.fn;
  end if;
  execute replace(body,patch.old_src,patch.new_src);
 end loop;
end $migration$;
