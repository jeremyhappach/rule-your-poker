-- One read-only attention owner for the tab, foreground badge and push payload.
-- No writes to gameplay, ownership, results, ACK history or financial state.
CREATE OR REPLACE FUNCTION private.async_match_attention(who uuid, parent uuid DEFAULT NULL)
RETURNS TABLE(match_id uuid, invitation boolean, turn_keys text[], result_keys text[])
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT m.id,
  m.status='invited' AND m.opponent=who AND m.accepted_at IS NULL
   AND m.expires_at>statement_timestamp() AND NOT private.delayed_held(m.id),
  ARRAY(SELECT c.id::text||':'||c.segment FROM private.delayed_children c
   WHERE c.match_id=m.id AND NOT private.delayed_held(m.id)
    AND (m.status='active' AND NOT c.terminal OR private.delayed_sealed_bonus_open(c,who))
    AND CASE WHEN private.delayed_sealed(c) THEN private.delayed_sealed_can_play(c,who)
     AND least(c.expires_at,to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown')
      THEN c.state#>>ARRAY['parts',who::text,'board','nextDue']
      ELSE c.state#>>ARRAY['parts',who::text,'board','deadline'] END)::bigint/1000.0))>statement_timestamp()
     ELSE private.five_alive_or_actor(c,who)
      AND ((c.game_type='chess' AND NOT m.real_money) OR least(c.expires_at,c.gameplay_due_at)>statement_timestamp()) END
   ORDER BY c.id),
  ARRAY(SELECT k FROM (
   SELECT 'review:'||e.id::text k FROM private.delayed_current_review_events e
    JOIN private.delayed_children c ON c.id=e.child_id
    WHERE e.match_id=m.id AND (c.terminal AND e.kind='child'
      OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)
     AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
     AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)
   UNION ALL
   SELECT 'finale:'||s.result_id::text FROM private.delayed_current_settlements s
    WHERE s.match_id=m.id AND m.status='settled' AND private.delayed_reviews_complete(m.id,who)
     AND NOT EXISTS(SELECT FROM private.delayed_current_finale_seen seen WHERE seen.match_id=m.id AND seen.viewer=who)
  ) work ORDER BY k)
 FROM private.delayed_matches m
 WHERE who IN(m.organizer,m.opponent) AND (parent IS NULL OR m.id=parent)
  AND m.status IN('invited','active','settled')
  AND NOT EXISTS(SELECT FROM private.delayed_removals r WHERE r.match_id=m.id)
$$;
REVOKE ALL ON FUNCTION private.async_match_attention(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.async_badge_snapshot(who uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('basis','actionable-matches/1','count',count(*),
  'version',floor(extract(epoch FROM statement_timestamp())*1000000))
 FROM private.async_match_attention(who) a
 WHERE a.invitation OR cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0
$$;
REVOKE ALL ON FUNCTION private.async_badge_snapshot(uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Baseline current results without announcing history. Only notification metadata changes.
DO $$
BEGIN
 IF NOT EXISTS(SELECT FROM information_schema.columns
  WHERE table_schema='private' AND table_name='push_episodes' AND column_name='result_keys') THEN
  ALTER TABLE private.push_episodes ADD COLUMN result_keys text[] NOT NULL DEFAULT '{}';
  UPDATE private.push_episodes p SET result_keys=coalesce(
   (SELECT a.result_keys FROM private.async_match_attention(p.user_id,p.match_id) a),'{}');
 END IF;
END $$;
ALTER TABLE private.push_events DROP CONSTRAINT push_events_kind_check;
ALTER TABLE private.push_events ADD CONSTRAINT push_events_kind_check
 CHECK(kind IN('invite','turn','last_call','result','table_open','registration'));
ALTER TABLE private.push_events DROP CONSTRAINT push_events_check;
ALTER TABLE private.push_events ADD CONSTRAINT push_events_check CHECK(
 (kind='registration' AND registration_user_id IS NOT NULL AND match_id IS NULL AND table_id IS NULL AND epoch=0)
 OR (kind='table_open' AND registration_user_id IS NULL AND table_id IS NOT NULL AND match_id IS NULL AND epoch=0)
 OR (kind IN('invite','turn','last_call','result') AND registration_user_id IS NULL AND table_id IS NULL AND match_id IS NOT NULL));

CREATE OR REPLACE FUNCTION private.push_sync(parent uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m private.delayed_matches; who uuid; ks text[]; fresh text[]; old private.push_episodes; kind_i text; event_i uuid; results text[]; result_fresh text[]; turn_created boolean;
BEGIN
 SELECT * INTO m FROM private.delayed_matches WHERE id=parent FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 FOREACH who IN ARRAY ARRAY[m.organizer,m.opponent] LOOP
  SELECT coalesce(array_agg(c.id::text||':'||c.segment ORDER BY c.id),'{}') INTO ks
   FROM private.delayed_children c WHERE c.match_id=parent AND private.five_alive_or_actor(c,who) AND NOT c.terminal AND (c.expires_at>clock_timestamp() OR c.game_type='chess' AND NOT m.real_money)
   AND (c.gameplay_due_at IS NULL OR c.gameplay_due_at>clock_timestamp())
   AND m.status='active' AND NOT EXISTS(SELECT FROM private.delayed_removals WHERE match_id=parent);
  SELECT coalesce(a.result_keys,'{}') INTO results FROM private.async_match_attention(who,parent) a;
  results:=coalesce(results,'{}');turn_created:=false;
  INSERT INTO private.push_episodes(match_id,user_id) VALUES(parent,who) ON CONFLICT DO NOTHING;
  SELECT * INTO old FROM private.push_episodes WHERE match_id=parent AND user_id=who FOR UPDATE;
  SELECT coalesce(array_agg(k),'{}') INTO fresh FROM unnest(ks) k WHERE NOT k=ANY(old.keys);
  -- Last Call retains child/segment identity; turn alerts open only from zero availability.
  IF cardinality(fresh)>0 THEN
   old.epoch:=old.epoch+1;
   IF cardinality(old.keys)=0 THEN old.turn_epoch:=old.epoch; END IF;
   FOREACH kind_i IN ARRAY ARRAY['turn','last_call'] LOOP
    IF kind_i='turn' AND cardinality(old.keys)>0 THEN CONTINUE; END IF;
    IF kind_i='last_call' AND NOT EXISTS(SELECT FROM private.delayed_children c WHERE c.match_id=parent AND c.last_call_at IS NOT NULL AND c.id::text||':'||c.segment=ANY(fresh)) THEN CONTINUE;END IF;
    IF kind_i='turn' THEN turn_created:=true; END IF;
    INSERT INTO private.push_events(match_id,user_id,epoch,kind,keys) VALUES(parent,who,old.epoch,kind_i,fresh) RETURNING id INTO event_i;
    -- Only devices/preferences opted in at transition time; no retrospective push flood.
    INSERT INTO private.push_deliveries(event_id,subscription_id,binding)
     SELECT event_i,s.id,s.binding FROM private.push_subscriptions s JOIN private.push_match_preferences p ON p.user_id=s.user_id AND p.match_id=parent
     WHERE s.user_id=who AND NOT s.disabled AND p.enabled;
   END LOOP;
  END IF;
  SELECT coalesce(array_agg(k),'{}') INTO result_fresh FROM unnest(results) k WHERE NOT k=ANY(old.result_keys);
  -- A simultaneous turn notification already carries this same absolute badge.
  IF cardinality(result_fresh)>0 AND NOT turn_created THEN
   old.epoch:=old.epoch+1;
   INSERT INTO private.push_events(match_id,user_id,epoch,kind,keys)
    VALUES(parent,who,old.epoch,'result',result_fresh) RETURNING id INTO event_i;
   INSERT INTO private.push_deliveries(event_id,subscription_id,binding)
    SELECT event_i,s.id,s.binding FROM private.push_subscriptions s
     JOIN private.push_match_preferences p ON p.user_id=s.user_id AND p.match_id=parent
    WHERE s.user_id=who AND NOT s.disabled AND p.enabled;
  END IF;
  UPDATE private.push_episodes SET keys=ks,epoch=old.epoch,result_keys=results,
   turn_epoch=CASE WHEN cardinality(ks)=0 THEN NULL ELSE old.turn_epoch END
   WHERE match_id=parent AND user_id=who
   AND (keys IS DISTINCT FROM ks OR epoch<>old.epoch OR result_keys IS DISTINCT FROM results);
 END LOOP;
END $function$
;
CREATE OR REPLACE FUNCTION private.push_eligible(e private.push_events, s private.push_subscriptions)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT NOT s.disabled AND s.user_id=e.user_id
 AND EXISTS(SELECT FROM auth.sessions WHERE id=s.session_id AND user_id=s.user_id AND (not_after IS NULL OR not_after>clock_timestamp()))
 AND EXISTS(SELECT FROM public.profiles WHERE id=s.user_id AND is_active)
 AND ((e.kind='registration' AND public.has_role(e.user_id,'admin'::public.app_role)
   AND EXISTS(SELECT FROM private.push_defaults WHERE user_id=e.user_id AND registrations_enabled)
   AND EXISTS(SELECT FROM public.account_access WHERE user_id=e.registration_user_id AND NOT enabled AND NOT ever_enabled))
 OR (e.kind='table_open'
  AND e.created_at+interval '5 minutes'>clock_timestamp()
  AND EXISTS(SELECT FROM private.push_defaults WHERE user_id=e.user_id AND new_table_enabled)
  AND EXISTS(SELECT FROM private.push_table_openings WHERE session_id=e.table_id AND host_id IS DISTINCT FROM e.user_id)
  AND private.push_table_allowed(e.table_id,e.user_id)
  -- Drop a table alert if any quiet minute has elapsed since its opening, even
  -- when the worker was asleep for that entire (short) window. No morning backlog.
  AND NOT EXISTS(SELECT FROM private.push_defaults p, LATERAL generate_series(date_trunc('minute',e.created_at),clock_timestamp(),interval '1 minute') t
   WHERE p.user_id=e.user_id AND private.push_quiet_at(p,t)))
 OR (e.kind='invite'
  AND EXISTS(SELECT FROM private.push_defaults WHERE user_id=e.user_id AND invitations_enabled)
  AND EXISTS(SELECT FROM private.delayed_matches m WHERE m.id=e.match_id AND m.opponent=e.user_id
   AND m.status='invited' AND m.accepted_at IS NULL AND m.expires_at>clock_timestamp()
   AND NOT private.delayed_held(m.id) AND NOT EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id)))
 OR (e.kind='result'
  AND NOT private.delayed_held(e.match_id)
  AND EXISTS(SELECT FROM private.push_match_preferences WHERE match_id=e.match_id AND user_id=e.user_id AND enabled)
  AND EXISTS(SELECT FROM private.async_match_attention(e.user_id,e.match_id) a WHERE a.result_keys&&e.keys))
 OR (e.kind IN('turn','last_call') AND EXISTS(SELECT FROM private.push_match_preferences WHERE match_id=e.match_id AND user_id=e.user_id AND enabled)
 AND EXISTS(SELECT FROM private.push_episodes WHERE match_id=e.match_id AND user_id=e.user_id AND ((e.kind='turn' AND turn_epoch=e.epoch AND cardinality(keys)>0) OR (e.kind='last_call' AND keys&&e.keys)))
 AND EXISTS(SELECT FROM private.delayed_matches m WHERE m.id=e.match_id AND e.user_id IN(m.organizer,m.opponent)
  AND m.status='active' AND NOT private.delayed_held(m.id)
  AND NOT EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id))
 AND EXISTS(SELECT FROM private.delayed_children c WHERE c.match_id=e.match_id AND private.five_alive_or_actor(c,e.user_id) AND NOT c.terminal
  AND (e.kind='turn' OR c.id::text||':'||c.segment=ANY(e.keys))
  AND (c.gameplay_due_at IS NULL OR c.gameplay_due_at>clock_timestamp())
  AND (c.expires_at>clock_timestamp() OR c.game_type='chess' AND c.state->>'timingPolicy'='play-money-untimed/1' AND EXISTS(SELECT FROM private.delayed_matches m WHERE m.id=c.match_id AND NOT m.real_money)) AND (e.kind='turn' OR c.last_call_at<=clock_timestamp()))));
$function$
;
CREATE OR REPLACE FUNCTION public.async_push_authorize(p_event uuid, p_subscription uuid, p_lease uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE d private.push_deliveries; e private.push_events; s private.push_subscriptions; p private.push_defaults; expiry timestamptz;
BEGIN
 SELECT * INTO d FROM private.push_deliveries WHERE event_id=p_event AND subscription_id=p_subscription AND lease=p_lease AND state='sending' AND lease_until>clock_timestamp();
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO e FROM private.push_events WHERE id=p_event; SELECT * INTO s FROM private.push_subscriptions WHERE id=p_subscription;
 IF s.binding<>d.binding OR NOT private.push_eligible(e,s) THEN RETURN NULL; END IF;
 SELECT * INTO p FROM private.push_defaults WHERE user_id=e.user_id;
 IF private.push_quiet_at(p,clock_timestamp()) THEN
  UPDATE private.push_deliveries SET state=CASE WHEN e.kind='table_open' THEN 'skipped' ELSE 'pending' END,
   retry_at=private.push_quiet_transition(p,clock_timestamp(),false),lease=NULL,lease_until=NULL
   WHERE event_id=p_event AND subscription_id=p_subscription AND lease=p_lease AND state='sending';
  RETURN NULL;
 END IF;
 -- Persist suppression before returning, including a lost worker receipt.
 IF e.foreground_suppressed OR private.push_user_active(e.user_id) THEN
  UPDATE private.push_deliveries SET state='skipped',lease=NULL,lease_until=NULL
   WHERE event_id=e.id AND state IN('pending','sending');
  RETURN NULL;
 END IF;
 expiry:=least(clock_timestamp()+interval '60 seconds',private.push_quiet_transition(p,clock_timestamp(),true));
 IF e.kind IN('registration','result') THEN NULL; ELSIF e.kind='table_open' THEN expiry:=least(expiry,e.created_at+interval '5 minutes');
 ELSIF e.kind='invite' THEN SELECT least(expiry,m.expires_at) INTO expiry FROM private.delayed_matches m WHERE m.id=e.match_id;
 ELSE
  SELECT least(expiry,min(least(c.expires_at,coalesce(c.gameplay_due_at,'infinity')))) INTO expiry
   FROM private.delayed_children c WHERE c.match_id=e.match_id AND c.actor=e.user_id AND NOT c.terminal
    AND (e.kind='turn' OR c.id::text||':'||c.segment=ANY(e.keys)) AND c.expires_at>clock_timestamp() AND (c.gameplay_due_at IS NULL OR c.gameplay_due_at>clock_timestamp());
 END IF;
 RETURN jsonb_build_object('endpoint',s.endpoint,'keys',jsonb_build_object('p256dh',s.p256dh,'auth',s.auth_secret),
  -- Keep an already-installed older worker on its visible, match-navigation path.
  'payload',jsonb_build_object('badge',private.async_badge_snapshot(e.user_id),'opponentName',CASE WHEN e.kind IN('turn','last_call','result') THEN private.async_opponent_name(e.match_id,e.user_id) END,'registrationUserId',e.registration_user_id,'username',CASE WHEN e.kind='registration' THEN (SELECT username FROM public.profiles WHERE id=e.registration_user_id) END,'eventId',e.id,'matchId',e.match_id,'tableId',e.table_id,'binding',s.binding,'kind',CASE WHEN e.kind='result' THEN 'turn' ELSE e.kind END,'activity',CASE WHEN e.kind='result' THEN 'result' END,'expiresAt',floor(extract(epoch FROM expiry)*1000)));
END $function$
;

