-- Both player attention snapshots run inside shot commits. Check the indexed
-- viewer receipt first, before examining the saved hole history. An AND alone
-- lets the planner evaluate the expensive eligibility check for seen events.
do $links$
declare
  src text := replace(pg_get_functiondef('private.async_match_attention(uuid,uuid)'::regprocedure),chr(13),'');
  old_filter constant text := $old$AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
     AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)$old$;
  new_filter constant text := $new$AND CASE WHEN NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)
      THEN private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
      ELSE false END$new$;
begin
  if strpos(src,new_filter)>0 then return; end if;
  if cardinality(string_to_array(src,old_filter))<>2 then
    raise exception 'Unexpected async_match_attention review filter';
  end if;
  execute replace(src,old_filter,new_filter);
end $links$;
