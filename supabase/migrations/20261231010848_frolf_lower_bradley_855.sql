-- New admissions only. Enable after the matching game and survey are live.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists lower_bradley_855 boolean not null default false;

-- Patch only the Bradley selectors, retaining deployed access checks,
-- deadline plans, all earlier layouts and the original function privileges.
do $patch$
declare
 target regprocedure;
 source text;
 anchor text;
 replacement text;
begin
 for target,anchor,replacement in select * from (values
 ('private.frolf_new_woods(text)'::regprocedure,
  $a$case when classic_bradley and bradley_open_fairways$a$,
  $b$case when classic_bradley and lower_bradley_855 then '{"woods":"park/lower-855"}'::jsonb
                              when classic_bradley and bradley_open_fairways$b$),
 ('private.frolf_saved_woods(text,jsonb)'::regprocedure,
  $a$not in ('park/2','park/1998-1','park/1998-2')$a$,
  $b$not in ('park/2','park/1998-1','park/1998-2','park/lower-855')$b$),
 ('private.course_opening(text,integer,jsonb,integer)'::regprocedure,
  $a$if cfg->>'woods' in ('park/1998-1','park/1998-2')$a$,
  $b$if cfg->>'woods'='park/lower-855' and hash='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530' then
   h:=h||jsonb_build_object('courseId','bradley-lower','version',855,'pin',
     jsonb_build_array(0,'[147.82380592399377,159.7095749636441,78.15262822030851,94.32431966091553,174.28237836547123,118.28606294615504,182.7516235814355,143.12076269357487,60.825692448155586,147.225323835927,124.60887747529357,125.31992133584082,110.25890732179761,95.9516496098284,67.98747785787484,121.05732254939382,111.51534577750601,123.3878709918755]'::jsonb->(n-1)));
 elsif cfg->>'woods' in ('park/1998-1','park/1998-2')$b$),
 ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,
  $a$p_state#>>'{h,round,woods}' in ('park/1998-1','park/1998-2')$a$,
  $b$p_state#>>'{h,round,woods}' in ('park/1998-1','park/1998-2','park/lower-855')$b$)
 ) as patch(target,anchor,replacement)
 loop
   source:=replace(pg_get_functiondef(target),chr(13),'');
   if strpos(source,replacement)>0 then continue;end if;
   if cardinality(string_to_array(source,anchor))<>2 then raise exception 'Lower Bradley migration mismatch on %',target;end if;
   execute replace(source,anchor,replacement);
 end loop;
end $patch$;
revoke all on function private.frolf_new_woods(text) from public,anon,authenticated,service_role;
