-- Badge authority is unchanged. Gameplay does not need every archived game card.
CREATE OR REPLACE FUNCTION public.delayed_activity()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid(); deadline timestamptz;
BEGIN
 PERFORM private.delayed_actor(who);
 -- Deadlines only schedule a refresh; the badge snapshot below is the sole
 -- action-count authority. Do not calculate its full attention set twice.
 WITH deadlines AS (
  SELECT m.expires_at AS at_i FROM private.delayed_matches m WHERE m.opponent=who AND m.status='invited'
  UNION ALL
  SELECT least(c.expires_at,CASE WHEN private.delayed_sealed(c) THEN to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown') THEN c.state#>>ARRAY['parts',who::text,'board','nextDue'] ELSE c.state#>>ARRAY['parts',who::text,'board','deadline'] END)::bigint/1000.0) ELSE c.gameplay_due_at END)
  FROM private.delayed_children c
  JOIN private.delayed_matches m ON m.id=c.match_id
  WHERE who IN(m.organizer,m.opponent) AND (m.status='active' AND NOT c.terminal OR private.delayed_sealed_bonus_open(c,who))
   AND NOT(c.game_type='chess' AND NOT m.real_money)
 ) SELECT min(at_i) INTO deadline FROM deadlines WHERE at_i>statement_timestamp();
 RETURN jsonb_build_object('serverAt',floor(extract(epoch FROM statement_timestamp())*1000),'badge',private.async_badge_snapshot(who),'nextDeadline',floor(extract(epoch FROM deadline)*1000));
END $$;
REVOKE ALL ON FUNCTION public.delayed_activity() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delayed_activity() TO authenticated;
