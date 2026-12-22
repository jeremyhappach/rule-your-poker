-- Frolf has its own rule and survey identity on the canonical Links transport.
-- The opening cards and no-client timeline below come from the shared reducer.
create or replace function pg_temp.frolf_patch(target regprocedure,needle text,replacement text)
returns void language plpgsql as $patch$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return; end if;
 if cardinality(string_to_array(src,needle))<>2 then raise exception 'Frolf anchor mismatch on % at %',target,needle; end if;
 execute replace(src,needle,replacement);
end $patch$;

create or replace function private.frolf_course(hash text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(hash in ('0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530','336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c'),false)
$$;

create or replace function private.course_opening(hash text,t int,cfg jsonb,ordinal int)
returns jsonb language plpgsql immutable set search_path='' as $$
declare n int; h jsonb; settings jsonb;
begin
 if not private.frolf_course(hash) then return private.mh18_opening(t,cfg,ordinal);end if;
 if t is distinct from 0 or ordinal is null or cfg->>'side' is null or cfg->>'side' not in ('front','back')
   or cfg->>'rounds' is null or cfg->>'rounds' not in ('1','3','6','9','18')
   or ordinal not between 1 and (cfg->>'rounds')::int then raise exception 'frolf:order';end if;
 settings:=jsonb_build_object('rounds',(cfg->>'rounds')::int,'side',cfg->>'side');
 if cfg->>'rounds'='1' then
  n:=(cfg->>'number')::int;
  if n is null or n not between 1 and 18 or cfg->>'side'<>'front' then raise exception 'frolf:hole';end if;
  settings:=settings||jsonb_build_object('number',n);
 else
  n:=private.links_number(cfg,ordinal);
 end if;
 if hash='336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c' then
  if n<>1 or cfg->>'rounds'<>'1' then raise exception 'frolf:practice';end if;
  h:='{"course":"Timber Hollow","courseId":"timber-hollow","version":1,"hash":"336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c","rules":"ptown-frolf/1","teeIndex":0,"tee":{"name":"Timber Hollow","at":[0,0]},"pin":[0,95],"number":1,"surveyed":true,"round":{"rounds":1,"side":"front","number":1}}'::jsonb;
 else
  h:='[{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":1,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,91.33333333333333]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":2,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,64]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":3,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,112.66666666666667]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":4,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,96]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":5,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,70.33333333333333]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":6,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,71.66666666666667]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":7,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,185]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":8,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,66.33333333333333]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":9,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,121.66666666666667]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":10,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,96]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":11,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,77.33333333333333]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":12,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,97]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":13,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,100.33333333333333]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":14,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,116.33333333333333]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":15,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,84.33333333333333]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":16,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,117]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":17,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,129.66666666666666]},{"courseId":"bradley-ledgestone","course":"Bradley Park","hash":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","version":2025,"rules":"ptown-frolf/1","number":18,"surveyed":true,"teeIndex":0,"round":{"rounds":18,"side":"front"},"tee":{"name":"Bradley Park","at":[0,0]},"pin":[0,103.66666666666667]}]'::jsonb->(n-1);
 end if;
 return jsonb_build_object('hole',jsonb_set(h,'{round}',settings),
    'initial','{"mode":"live","phase":"play","cards":[{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null},{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null}],"created":0,"expires":null,"receipts":{},"turn":0,"turnDue":35000,"events":[]}'::jsonb,
    'plan','[{"at":35000,"state":{"mode":"live","phase":"play","cards":[{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":35900},{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":70900,"events":[{"i":0,"seq":1}],"notBefore":35900}},{"at":70900,"state":{"mode":"live","phase":"play","cards":[{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":35900},{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":70900,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":71800}],"created":0,"expires":null,"receipts":{},"turn":0,"turnDue":106800,"events":[{"i":0,"seq":1},{"i":1,"seq":1}],"notBefore":71800}},{"at":106800,"state":{"mode":"live","phase":"play","cards":[{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"pickup":true,"score":8,"at":106800,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":107700},{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":70900,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":71800}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":142700,"events":[{"i":0,"seq":1},{"i":1,"seq":1},{"i":0,"seq":2}],"notBefore":107700}},{"at":142700,"state":{"mode":"live","phase":"complete","cards":[{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"pickup":true,"score":8,"at":106800,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":107700},{"rules":"ptown-frolf/1","ball":{"p":[0,0]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":70900,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[0,0]},"after":{"p":[0,0]},"ms":900,"trace":[[0,0,0,0]],"pickup":true,"score":8,"at":142700,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":143600}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":null,"events":[{"i":0,"seq":1},{"i":1,"seq":1},{"i":0,"seq":2},{"i":1,"seq":2}],"notBefore":107700,"result":{"reason":"draw","winner":null}}}]'::jsonb);
end $$;
revoke all on function private.frolf_course(text),private.course_opening(text,int,jsonb,int) from public,anon,authenticated;
grant execute on function private.frolf_course(text),private.course_opening(text,int,jsonb,int) to service_role;

select pg_temp.frolf_patch('private.links_round(jsonb,boolean)',
 $old$if cfg->>'course'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'$old$,
 $new$if cfg->>'course'='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530' and cfg->>'tee'='0' and cfg->>'pin'='0'
   and cfg->>'rounds' in ('3','6','9','18') and cfg->>'side' in ('front','back')
   and coalesce(cfg->>'version','ptown-frolf/1')='ptown-frolf/1' then
  return jsonb_build_object('version','ptown-frolf/1','course',cfg->>'course','tee',0,'pin',0,
   'rounds',(cfg->>'rounds')::int,'side',cfg->>'side');
 elsif cfg->>'course'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'$new$);

-- Preserve the existing identity check while binding the new rules to this
-- survey exclusively. Single-hole and Timber practice are never Live offers.
alter table private.hill_matches drop constraint hill_matches_check;
alter table private.hill_matches add constraint hill_matches_check check(
 inviter<>opponent and state->>'id'=id::text and state->>'mode'=mode
 and case when state#>>'{h,hash}'='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530' then
  state#>>'{h,rules}'='ptown-frolf/1' and table_seats is not null
 else state#>>'{h,rules}'='ptown-golf/1' end
 and state->>'phase' in ('invitation','expired','play','complete')
 and state->'users'=case when accepted_ms is null then jsonb_build_array(inviter) else jsonb_build_array(inviter,opponent) end);
select pg_temp.frolf_patch('private.links_begin(uuid,uuid)',
 $old$if dg.config#>>'{rules,course}'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361' then$old$,
 $new$if dg.config#>>'{rules,course}'='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530' then
  tpl:=private.course_opening(dg.config#>>'{rules,course}',tee,dg.config->'rules',1);
 elsif dg.config#>>'{rules,course}'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361' then$new$);

select pg_temp.frolf_patch('private.mh_continue(private.hill_matches)',
 $old$else private.mh18_opening((prior$old$,
 $new$else private.course_opening(prior#>>'{h,hash}',(prior$new$);

select pg_temp.frolf_patch('private.links_settle(private.hill_matches)',
 $old$'02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361') then$old$,
 $new$'02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361','0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530') then$new$);

-- Recount each actual throw and one optional penalty. Only Live's two
-- consecutive missed turns can force a pickup in disc golf.
select pg_temp.frolf_patch('private.hill_score(jsonb,boolean)',
 $old$points:=case when live and misses=2 then 8 else least(8,points+1+(e->>'penalty')::int) end;
  done:=points=8 or coalesce((e->>'holed')::boolean,false);$old$,
 $new$if card->>'rules'='ptown-frolf/1' then
   points:=points+1+(e->>'penalty')::int;
   if live and misses=2 then points:=greatest(8,points);end if;
   done:=(live and misses=2) or coalesce((e->>'holed')::boolean,false);
  else
   points:=case when live and misses=2 then 8 else least(8,points+1+(e->>'penalty')::int) end;
   done:=points=8 or coalesce((e->>'holed')::boolean,false);
  end if;$new$);

-- Keep in-progress solo Links and Frolf rounds independent.
create unique index if not exists one_owned_course_run on private.hill_arcade_runs(owner_id,private.frolf_course(state#>>'{h,hash}'))
 where state->>'phase'='play';
drop index if exists private.one_hill_arcade_run;
alter table private.hill_arcade_scores drop constraint hill_arcade_scores_strokes_check;
alter table private.hill_arcade_scores add constraint hill_arcade_scores_strokes_check check(strokes>=1 and
 (course_hash='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530' or strokes<=case when course_hash='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361' then 144 else 8 end));
select pg_temp.frolf_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $old$if p_version is distinct from '02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361'$old$,
 $new$if (not private.frolf_course(p_version) and p_version is distinct from '02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361')$new$);

select pg_temp.frolf_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $old$private.mh18_opening((p_state$old$,
 $new$private.course_opening(p_version,(p_state$new$);

select pg_temp.frolf_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $old$p_state#>>'{h,rules}' is distinct from 'ptown-golf/1'$old$,
 $new$p_state#>>'{h,rules}' is distinct from (case when private.frolf_course(p_version) then 'ptown-frolf/1' else 'ptown-golf/1' end)$new$);

select pg_temp.frolf_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $old$owner_id=p_actor and state->>'phase'='play'$old$,
 $new$owner_id=p_actor and private.frolf_course(state#>>'{h,hash}')=private.frolf_course(p_version) and state->>'phase'='play'$new$);

select pg_temp.frolf_patch('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)',
 $old$from (select * from private.hill_arcade_runs where owner_id=p_actor$old$,
 $new$from (select * from private.hill_arcade_runs where owner_id=p_actor
     and private.frolf_course(state#>>'{h,hash}')=private.frolf_course(p_version)$new$);

select pg_temp.frolf_patch('private.hill_arcade_result()',
 $old$if h->>'hash'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361' then$old$,
 $new$if private.frolf_course(h->>'hash') or h->>'hash'='02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361' then$new$);

select pg_temp.frolf_patch('private.hill_arcade_result()',
 $old$h is distinct from private.mh18_opening($old$,
 $new$h is distinct from private.course_opening(h->>'hash',$new$);

select pg_temp.frolf_patch('private.hill_arcade_result()',
 $old$tpl:=private.mh18_opening($old$,
 $new$tpl:=private.course_opening(h->>'hash',$new$);

select pg_temp.frolf_patch('private.hill_arcade_result()',
 $old$insert into private.hill_arcade_scores$old$,
 $new$if private.frolf_course(h->>'hash') and h#>>'{round,rounds}'='1' then return new;end if;
   insert into private.hill_arcade_scores$new$);
