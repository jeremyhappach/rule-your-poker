-- Freeze the survey choice in the existing Bradley round revision.
-- No existing round, offer, receipt, settlement or leaderboard row is rewritten.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists classic_bradley boolean not null default false;

create or replace function private.frolf_new_woods(hash text) returns jsonb
language sql volatile set search_path='' as $$
 select coalesce((select case when classic_bradley then '{"woods":"park/1998-1"}'::jsonb
                              when open_woods then '{"woods":"park/2"}'::jsonb end
                  from private.links_admission where singleton and hash='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'),'{}'::jsonb)
$$;
revoke all on function private.frolf_new_woods(text) from public,anon,authenticated,service_role;

create or replace function private.frolf_saved_woods(hash text,cfg jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
 if not (cfg ? 'woods') then return '{}'::jsonb;end if;
 if hash is distinct from '0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'
    or coalesce(cfg->>'woods','') not in ('park/2','park/1998-1') then raise exception 'frolf:woods';end if;
 return jsonb_build_object('woods',cfg->'woods');
end $$;
revoke all on function private.frolf_saved_woods(text,jsonb) from public,anon,authenticated;
grant execute on function private.frolf_saved_woods(text,jsonb) to service_role;

-- Preserve the original opening and deadline plans. A new Arcade run is
-- submitted without a revision and must be re-resolved after DB admission.
do $patch$
declare
 target regprocedure;
 source text;
 anchor text;
 replacement text;
begin
 for target,anchor,replacement in select * from (values
 ('private.course_opening(text,integer,jsonb,integer)'::regprocedure,
  $a$return jsonb_build_object('hole',jsonb_set(h,'{round}',settings$a$,
  $b$if cfg->>'woods'='park/1998-1' and hash='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530' then
   h:=h||jsonb_build_object('courseId','bradley-1998','version',1998,'pin',
     jsonb_build_array(0,'[67.448,117.68900000000001,68.85933333333334,53.879333333333335,106.84633333333333,69.129,79.13933333333334,52.59366666666667,48.25866666666667,81.02466666666668,96.47633333333333,104.17266666666666,76.14266666666667,75.85866666666666,73.962,85.48266666666666,108.913,128.375]'::jsonb->(n-1)));
 end if;
 return jsonb_build_object('hole',jsonb_set(h,'{round}',settings$b$),
 ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,
  $a$p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt()||private.frolf_new_woods(p_version)||private.frolf_new_loft());$a$,
  $b$p_state:=jsonb_set(p_state,'{h,round}',(p_state#>'{h,round}')||private.frolf_new_putt()||private.frolf_new_woods(p_version)||private.frolf_new_loft());
     if p_state#>>'{h,round,woods}'='park/1998-1' then
       p_state:=jsonb_set(p_state,'{h}',private.course_opening(p_version,0,p_state#>'{h,round}',1)->'hole');
     end if;$b$)
 ) as patch(target,anchor,replacement)
 loop
   source:=replace(pg_get_functiondef(target),chr(13),'');
   if strpos(source,replacement)>0 then continue;end if;
   if cardinality(string_to_array(source,anchor))<>2 then raise exception 'Bradley migration mismatch on %',target;end if;
   execute replace(source,anchor,replacement);
 end loop;
end $patch$;
