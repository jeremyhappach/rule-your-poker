-- Run inside BEGIN ISOLATION LEVEL REPEATABLE READ / ROLLBACK.
-- Run once before the migration, then again after it in the same transaction.
-- With the installed functions, run twice to check replays. Only return timings.
create or replace function pg_temp.read_async(parent uuid, viewer uuid, activity boolean)
returns jsonb language plpgsql as $read$
declare
  t timestamptz;
  result jsonb;
  home jsonb;
  value jsonb;
  times jsonb;
  card jsonb;
begin
  perform set_config('request.jwt.claim.sub',viewer::text,true);
  set local role authenticated;
  t:=clock_timestamp();
  home:=public.delayed_home(parent);
  times:=jsonb_build_object('home',round(extract(epoch from clock_timestamp()-t)*1000));
  -- A fresh read stamps the server clock even inside a single snapshot.
  result:=jsonb_build_object('home',home-'serverAt');
  for card in select * from jsonb_array_elements(home->'lineup') loop
    if card->>'game'='hill-country' then
      t:=clock_timestamp();
      value:=public.delayed_reviews((card->>'id')::uuid)-'serverAt';
      times:=times||jsonb_build_object(card->>'ordinal',round(extract(epoch from clock_timestamp()-t)*1000));
      if exists(select from jsonb_array_elements(value->'events') e where e->>'kind'='attempt'
                and e->>'seen'='false' and e ?| array['score','board']) then
        raise exception 'Unwatched course result exposed';
      end if;
      result:=result||jsonb_build_object(card->>'id',value);
    end if;
  end loop;
  if activity then
    t:=clock_timestamp();
    value:=(public.delayed_activity()-'serverAt') #- '{badge,version}';
    times:=times||jsonb_build_object('activity',round(extract(epoch from clock_timestamp()-t)*1000));
    result:=result||jsonb_build_object('activity',value);
  end if;
  reset role;
  result:=result||jsonb_build_object('attention',(select to_jsonb(a) from private.async_match_attention(viewer,parent) a),
    'complete',private.delayed_reviews_complete(parent,viewer));
  return jsonb_build_object('data',result,'ms',times);
end $read$;

create temp table if not exists async_read_checks(
  parent uuid,viewer uuid,phase text,side int,baseline jsonb,latest jsonb,primary key(parent,viewer)
) on commit drop;
do $check$
declare m record; who uuid; side_i int; current_read jsonb; previous jsonb; denied boolean;
begin
  for m in
    select distinct on(d.status) d.id,d.status,d.organizer,d.opponent,c.id child
    from private.delayed_matches d join private.delayed_children c on c.match_id=d.id
    where c.game_type='hill-country' and d.status in ('active','settled') and private.hill_shared(d.id)
      and not exists(select from private.delayed_removals r where r.match_id=d.id)
    order by d.status,pg_column_size(c.state) desc nulls last,c.id
  loop
    side_i:=0;
    foreach who in array array[m.organizer,m.opponent] loop
      side_i:=side_i+1;
      current_read:=pg_temp.read_async(m.id,who,m.status='active');
      select baseline into previous from async_read_checks where parent=m.id and viewer=who;
      if found and previous->'data' is distinct from current_read->'data' then
        raise exception 'Changed % side % output: %',m.status,side_i,
          (select string_agg(k,', ') from jsonb_object_keys(current_read->'data') k
           where previous->'data'->k is distinct from current_read->'data'->k);
      end if;
      insert into async_read_checks values(m.id,who,m.status,side_i,current_read,null)
      on conflict(parent,viewer) do update set latest=current_read->'ms';
    end loop;

    perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
    set local role authenticated;
    denied:=false;
    begin perform public.delayed_home(m.id); exception when insufficient_privilege then denied:=true; end;
    if not denied then raise exception 'Unauthorized home read'; end if;
    denied:=false;
    begin perform public.delayed_reviews(m.child); exception when insufficient_privilege then denied:=true; end;
    if not denied then raise exception 'Unauthorized review read'; end if;
    reset role;
  end loop;
  if not exists(select from async_read_checks) then raise exception 'No course matches'; end if;
end $check$;
select phase,side,baseline->'ms' before_ms,latest after_ms from async_read_checks order by phase,side;
