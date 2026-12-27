-- Same historical survey and pins, new immutable tree selection for new rounds.
-- Deploy with the switch off. No existing offers, throws or results change.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists bradley_open_fairways boolean not null default false;

create or replace function private.frolf_new_woods(hash text) returns jsonb
language sql volatile set search_path='' as $$
 select coalesce((select case when classic_bradley and bradley_open_fairways then '{"woods":"park/1998-2"}'::jsonb
                              when classic_bradley then '{"woods":"park/1998-1"}'::jsonb
                              when open_woods then '{"woods":"park/2"}'::jsonb end
                  from private.links_admission where singleton and hash='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'),'{}'::jsonb)
$$;
revoke all on function private.frolf_new_woods(text) from public,anon,authenticated,service_role;

-- Extend only the saved revision allowlist and the two 1998 pin selectors.
-- Leave the deployed opening, account access checks and deadline plans intact.
do $patch$
declare
 target regprocedure;
 source text;
 anchor text;
 replacement text;
begin
 for target,anchor,replacement in select * from (values
 ('private.frolf_saved_woods(text,jsonb)'::regprocedure,
  $a$not in ('park/2','park/1998-1')$a$,
  $b$not in ('park/2','park/1998-1','park/1998-2')$b$),
 ('private.course_opening(text,integer,jsonb,integer)'::regprocedure,
  $a$cfg->>'woods'='park/1998-1'$a$,
  $b$cfg->>'woods' in ('park/1998-1','park/1998-2')$b$),
 ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,
  $a$p_state#>>'{h,round,woods}'='park/1998-1'$a$,
  $b$p_state#>>'{h,round,woods}' in ('park/1998-1','park/1998-2')$b$)
 ) as patch(target,anchor,replacement)
 loop
   source:=replace(pg_get_functiondef(target),chr(13),'');
   if strpos(source,replacement)>0 then continue;end if;
   if cardinality(string_to_array(source,anchor))<>2 then raise exception 'Bradley migration mismatch on %',target;end if;
   execute replace(source,anchor,replacement);
 end loop;
end $patch$;
