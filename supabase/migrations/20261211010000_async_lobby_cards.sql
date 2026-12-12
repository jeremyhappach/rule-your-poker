-- Check the CLI connection before taking the index lock. RESET ALL must
-- preserve these limits because the client supplied them at startup.
DO $release_guard$
DECLARE
  invalid_settings text;
BEGIN
  IF session_user <> 'cli_login_postgres' OR current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Async Lobby requires cli_login_postgres acting as postgres (login %, effective %)',
      session_user, current_user;
  END IF;

  SELECT string_agg(required.name, ', ' ORDER BY required.name) INTO invalid_settings
  FROM (VALUES
    ('lock_timeout', '250'),
    ('statement_timeout', '1500'),
    ('idle_in_transaction_session_timeout', '1000'),
    ('transaction_timeout', '2000')
  ) AS required(name, milliseconds)
  LEFT JOIN pg_catalog.pg_settings s ON s.name = required.name
  WHERE s.source IS DISTINCT FROM 'client'
     OR s.unit IS DISTINCT FROM 'ms'
     OR s.setting IS DISTINCT FROM required.milliseconds
     OR s.reset_val IS DISTINCT FROM required.milliseconds;

  IF invalid_settings IS NOT NULL THEN
    RAISE EXCEPTION 'Async Lobby requires the approved client startup values for %', invalid_settings;
  END IF;
END $release_guard$;

-- Read projections only. A finale ACK alone is insufficient (legacy early ACKs,
-- reopened reviews and optional bonuses). Shortlist a superset, then let the
-- existing per-match authority decide every turn, review, invitation and badge.
CREATE INDEX IF NOT EXISTS delayed_possible_bonus_match ON private.delayed_children(match_id)
 WHERE terminal AND state#>>'{optionalBonus,choice}' IN ('pending','play');

CREATE OR REPLACE FUNCTION public.delayed_lobby() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH viewer AS MATERIALIZED (SELECT auth.uid() who),
 mine AS MATERIALIZED (
  SELECT m.id,m.status FROM private.delayed_matches m,viewer v
  WHERE v.who IN(m.organizer,m.opponent) AND m.status IN ('invited','active','settled')
 ), possible AS MATERIALIZED (
  SELECT m.id FROM mine m WHERE m.status<>'settled'
  UNION
  SELECT m.id FROM mine m CROSS JOIN viewer v
   WHERE NOT EXISTS (SELECT FROM private.delayed_current_finale_seen f WHERE f.viewer=v.who AND f.match_id=m.id)
  UNION
  SELECT e.match_id FROM mine m JOIN private.delayed_review_events e ON e.match_id=m.id CROSS JOIN viewer v
   WHERE (e.kind='child' OR e.kind='attempt' AND e.actor<>v.who)
    AND NOT EXISTS (SELECT FROM private.delayed_review_seen s WHERE s.viewer=v.who AND s.event_id=e.id)
  UNION
  SELECT c.match_id FROM private.delayed_children c JOIN mine m ON m.id=c.match_id
   WHERE c.terminal AND c.state#>>'{optionalBonus,choice}' IN ('pending','play')
 ), attention AS MATERIALIZED (
  SELECT a.*,a.invitation OR cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0 actionable
  FROM viewer v CROSS JOIN possible p CROSS JOIN LATERAL private.async_match_attention(v.who,p.id) a
 ), cards AS (
  SELECT m.created_at,m.id,jsonb_build_object(
   'id',m.id,'revision',m.revision,'status',m.status,'realMoney',m.real_money,
   'held',private.delayed_held(m.id),'invitationExpiresAt',m.expires_at,
   'players',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',username)) FROM public.profiles WHERE id IN(m.organizer,m.opponent)),
   'attention',jsonb_build_object('invitation',a.invitation,
    'turnChildIds',ARRAY(SELECT split_part(k,':',1) FROM unnest(a.turn_keys) k),
    'reviewCount',(SELECT count(*) FROM unnest(a.result_keys) k WHERE k LIKE 'review:%'),
    'finale',EXISTS(SELECT FROM unnest(a.result_keys) k WHERE k LIKE 'finale:%')),
   'completed',children.finished,'lineup',children.lineup) card
  FROM attention a JOIN private.delayed_matches m ON m.id=a.match_id CROSS JOIN viewer v
  CROSS JOIN LATERAL (SELECT CASE WHEN v.who=m.organizer THEN m.opponent ELSE m.organizer END peer) other_player
  CROSS JOIN LATERAL (
   SELECT count(o.child_id) finished,coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'ordinal',c.ordinal,'game',c.game_type,'terminal',c.terminal,
    'actor',c.actor,'flowVersion',CASE WHEN flags.sealed THEN 'delayed/sealed/1' END,
    'untimed',c.game_type='chess' AND NOT private.chess_has_deadline(c.state),
    'bonusAvailable',flags.sealed AND private.delayed_sealed_bonus_open(c,v.who),
    'opponentPlayable',CASE WHEN flags.sealed THEN private.delayed_sealed_can_play(c,peer)
      WHEN c.game_type='five-alive' THEN c.expires_at>statement_timestamp() AND private.five_alive_or_actor(c,peer) END,
    'playableDeadline',least(c.expires_at,CASE WHEN flags.sealed THEN
      to_timestamp((c.state#>>ARRAY['parts',v.who::text,'board',flags.clock_key])::bigint/1000.0) ELSE c.gameplay_due_at END),
    'opponentPlayableDeadline',least(c.expires_at,CASE WHEN flags.sealed THEN
      to_timestamp((c.state#>>ARRAY['parts',peer::text,'board',flags.clock_key])::bigint/1000.0) ELSE c.gameplay_due_at END),
    'viewed',NOT EXISTS(SELECT FROM private.delayed_current_review_events e WHERE e.child_id=c.id AND e.kind='child'
      AND NOT EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=v.who))
   ) ORDER BY c.ordinal),'[]'::jsonb) lineup
   FROM private.delayed_children c LEFT JOIN private.delayed_current_outcomes o ON o.child_id=c.id
   CROSS JOIN LATERAL (SELECT private.delayed_sealed(c) sealed,
    CASE WHEN c.game_type IN ('crib-lab','chucky-showdown') THEN 'nextDue' ELSE 'deadline' END clock_key) flags
   WHERE c.match_id=m.id
  ) children
  WHERE m.status IN ('invited','active') OR a.actionable
 )
 SELECT jsonb_build_object('serverAt',floor(extract(epoch FROM statement_timestamp())*1000),
  'badge',jsonb_build_object('basis','actionable-matches/1','count',(SELECT count(*) FROM attention WHERE actionable),
   'version',floor(extract(epoch FROM statement_timestamp())*1000000)),
  'matches',coalesce((SELECT jsonb_agg(card ORDER BY created_at DESC,id DESC) FROM cards),'[]'::jsonb))
$$;
REVOKE ALL ON FUNCTION public.delayed_lobby() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delayed_lobby() TO authenticated;

-- Separate from balance and live history. Apply eligibility before LIMIT.
-- Keep the original timestamp precision all the way back to the tuple cursor.
CREATE OR REPLACE FUNCTION public.delayed_archive_page(p_profile uuid,p_before timestamptz,p_before_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH viewer AS MATERIALIZED (SELECT auth.uid() who),
 page AS MATERIALIZED (
  SELECT m.id,m.settled_at,m.real_money,s.child_count,v.who,
   CASE WHEN v.who=m.organizer THEN m.opponent ELSE m.organizer END peer,
   CASE WHEN v.who=m.organizer THEN s.organizer_delta ELSE s.opponent_delta END net
  FROM viewer v JOIN private.delayed_matches m ON v.who IN(m.organizer,m.opponent)
  JOIN private.delayed_current_settlements s ON s.match_id=m.id
  WHERE v.who=p_profile AND m.status='settled'
   AND (p_before IS NULL AND p_before_id IS NULL OR (m.settled_at,m.id)<(p_before,p_before_id))
  ORDER BY m.settled_at DESC,m.id DESC LIMIT 21
 )
 SELECT jsonb_build_object('more',(SELECT count(*)>20 FROM page),
  'rows',coalesce(jsonb_agg(jsonb_build_object('id',p.id,'completedAt',p.settled_at,
   'viewer',(SELECT username FROM public.profiles WHERE id=p.who),
   'opponent',(SELECT username FROM public.profiles WHERE id=p.peer),
   'count',p.child_count,'realMoney',p.real_money,
   'net',CASE WHEN EXISTS(SELECT FROM private.delayed_current_finale_seen f WHERE f.match_id=p.id AND f.viewer=p.who)
     AND private.delayed_reviews_complete(p.id,p.who)
     AND NOT EXISTS(SELECT FROM private.delayed_children c WHERE c.match_id=p.id AND private.delayed_sealed_bonus_open(c,p.who))
     THEN p.net END,
   'lineup',(SELECT jsonb_agg(jsonb_build_object('ordinal',ordinal,'game',game_type) ORDER BY ordinal)
     FROM private.delayed_children WHERE match_id=p.id)
  ) ORDER BY p.settled_at DESC,p.id DESC),'[]'::jsonb))
 FROM (SELECT * FROM page ORDER BY settled_at DESC,id DESC LIMIT 20) p
$$;
REVOKE ALL ON FUNCTION public.delayed_archive_page(uuid,timestamptz,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delayed_archive_page(uuid,timestamptz,uuid) TO authenticated;

-- Resolve invitation identity in the existing notification read, including old
-- UUID-only notices. Never trust a stored display label as proof of identity.
DO $guard$
DECLARE
 source text:=pg_get_functiondef('public.platform_notification_center()'::regprocedure);
 old_case text:=$old$SELECT n.*,CASE WHEN n.kind='turn' THEN n.payload||jsonb_build_object($old$;
 new_case text:=$new$SELECT n.*,CASE WHEN n.kind='invitation' THEN n.payload||jsonb_build_object(
   'verifiedInviter',(SELECT nullif(btrim(p.username),'') FROM private.delayed_matches m
     JOIN public.profiles p ON p.id=m.organizer
     WHERE m.id=n.match_id AND m.opponent=n.user_id AND m.organizer::text=n.payload->>'opponentId'))
   WHEN n.kind='turn' THEN n.payload||jsonb_build_object($new$;
BEGIN
 IF strpos(source,new_case)>0 THEN RETURN; END IF;
 IF strpos(source,old_case)=0 THEN RAISE EXCEPTION 'Unexpected notification projection'; END IF;
 EXECUTE replace(source,old_case,new_case);
END $guard$;
