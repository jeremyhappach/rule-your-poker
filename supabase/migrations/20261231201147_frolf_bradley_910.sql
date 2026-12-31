-- Install support first. Activate only after the matching game service and client.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists frolf_shot_modes boolean not null default false,
 add column if not exists lower_bradley_910 boolean not null default false;

create or replace function private.frolf_profile(cfg jsonb,admitted boolean) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if not (cfg ?| array['difficulty','discFlight']) then return '{}'::jsonb;end if;
 if coalesce(cfg->>'difficulty','') not in ('easy','medium','hard')
   or (admitted and coalesce(cfg->>'discFlight','') not in ('bag/1','bag/2','bag/3','bag/4','bag/5','bag/6'))
   or (not admitted and cfg ? 'discFlight')
 then raise exception 'frolf:profile';end if;
 return jsonb_build_object('difficulty',cfg->>'difficulty','discFlight',
   case when admitted then cfg->>'discFlight'
        else (select case when touch_shots and shaped_flight and four_throws and frolf_shot_modes then 'bag/6'
                          when touch_shots and shaped_flight then case when four_throws then 'bag/5' else 'bag/4' end
                          when touch_shots and four_throws then 'bag/3'
                          when touch_shots then 'bag/2' else 'bag/1' end
              from private.links_admission where singleton) end);
end $$;
revoke all on function private.frolf_profile(jsonb,boolean) from public,anon,authenticated;
grant execute on function private.frolf_profile(jsonb,boolean) to service_role;

-- Extend only the deployed course selectors. Keep all frozen layouts readable
-- and preserve the access, payment, recovery and scoring checks around them.
do $patch$
declare
 target regprocedure;
 source text;
 anchor text;
 replacement text;
begin
 for target,anchor,replacement in select * from (values
 ('private.frolf_new_woods(text)'::regprocedure,
  $a$case when classic_bradley and lower_bradley_855$a$,
  $b$case when classic_bradley and lower_bradley_910 then '{"woods":"park/lower-910"}'::jsonb
                              when classic_bradley and lower_bradley_855$b$),
 ('private.frolf_saved_woods(text,jsonb)'::regprocedure,
  $a$not in ('park/2','park/1998-1','park/1998-2','park/lower-855')$a$,
  $b$not in ('park/2','park/1998-1','park/1998-2','park/lower-855','park/lower-910')$b$),
 ('private.course_opening(text,integer,jsonb,integer)'::regprocedure,
  $a$if cfg->>'woods'='park/lower-855'$a$,
  $b$if cfg->>'woods'='park/lower-910' and hash='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530' then
   h:=h||jsonb_build_object('courseId','bradley-lower','version',910,'pin',
     jsonb_build_array(0,'[147.82380592399377,159.7095749636441,78.15262822030851,94.32431966091553,174.28237836547123,89.96614976447252,182.7516235814355,143.12076269357487,60.825692448155586,147.225323835927,96.33164627333726,125.31992133584082,110.25890732179761,95.9516496098284,67.98747785787484,121.05732254939382,111.51534577750601,123.3878709918755]'::jsonb->(n-1)));
 elsif cfg->>'woods'='park/lower-855'$b$),
 ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,
  $a$p_state#>>'{h,round,woods}' in ('park/1998-1','park/1998-2','park/lower-855')$a$,
  $b$p_state#>>'{h,round,woods}' in ('park/1998-1','park/1998-2','park/lower-855','park/lower-910')$b$)
 ) as patch(target,anchor,replacement)
 loop
   source:=replace(pg_get_functiondef(target),chr(13),'');
   if strpos(source,replacement)>0 then continue;end if;
   if cardinality(string_to_array(source,anchor))<>2 then raise exception 'Bradley 910 migration mismatch on %',target;end if;
   execute replace(source,anchor,replacement);
 end loop;
end $patch$;
