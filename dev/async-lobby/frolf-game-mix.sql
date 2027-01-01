-- Run inside BEGIN / ROLLBACK, after the candidate migration or against
-- the installed functions. Read existing cards only. Never accept an invite,
-- open a result, or write to a match to exercise a presentation change.
do $proof$
declare
  m record;
  viewer uuid;
  lineup jsonb;
  expected jsonb;
  actual jsonb;
  checked int := 0;
begin
  for m in
    select distinct on (d.status, private.frolf_async_round(c.config))
      d.id, d.status, d.organizer, d.opponent, d.settled_at
    from private.delayed_matches d
    join private.delayed_children c on c.match_id=d.id
    where c.game_type='hill-country' and (d.status in ('invited','active')
      or d.status='settled' and exists (
        select from private.delayed_current_settlements where match_id=d.id))
    order by d.status, private.frolf_async_round(c.config), d.created_at desc
  loop
    select jsonb_agg(jsonb_build_array(ordinal, game_type,
      case when game_type='hill-country' and private.frolf_async_round(config)
        then 'frolf' else game_type end) order by ordinal)
    into expected from private.delayed_children where match_id=m.id;

    foreach viewer in array array[m.organizer,m.opponent] loop
      perform set_config('request.jwt.claim.sub',viewer::text,true);
      set local role authenticated;
      if m.status='settled' then
        select card->'lineup' into strict lineup from jsonb_array_elements(
          public.delayed_archive_page(viewer,m.settled_at+interval '1 microsecond',m.id)->'rows'
        ) card where card->>'id'=m.id::text;
      else
        select card->'lineup' into strict lineup from jsonb_array_elements(
          public.delayed_lobby()->'matches'
        ) card where card->>'id'=m.id::text;
      end if;
      reset role;
      if exists (select from jsonb_array_elements(lineup) item
                 where item ?| array['config','state','scores','result']) then
        raise exception 'Private game details in % card',m.status;
      end if;
      select jsonb_agg(jsonb_build_array(item->'ordinal',item->'game',
        coalesce(item->>'displayGame',item->>'game')) order by pos)
      into actual from jsonb_array_elements(lineup) with ordinality as entries(item,pos);
      if actual is distinct from expected then
        raise exception 'Incorrect % lineup: % vs %',m.status,actual,expected;
      end if;
      checked := checked + 1;
    end loop;
  end loop;
  if checked=0 then raise exception 'No Async course cards available'; end if;
  perform set_config('proof.course_cards',checked::text,true);
end
$proof$;
select current_setting('proof.course_cards')::int as participant_cards_checked;
