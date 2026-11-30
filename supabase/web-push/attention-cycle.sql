-- One gameplay push per recipient/match while any authoritative attention remains.
-- Lock admission/mutations before the one-time metadata baseline; ordinary reads continue.
SET LOCAL lock_timeout='5s';
-- Health/recovery and admission take this lock before locking matches.
SELECT pg_advisory_xact_lock(731907241);
LOCK TABLE private.delayed_matches IN EXCLUSIVE MODE;
DO $baseline$
BEGIN
 IF NOT EXISTS(SELECT FROM information_schema.columns WHERE table_schema='private'
  AND table_name='push_episodes' AND column_name='attention_active') THEN
  ALTER TABLE private.push_episodes ADD COLUMN attention_active boolean NOT NULL DEFAULT false;
  ALTER TABLE private.push_episodes ADD COLUMN attention_epoch bigint NOT NULL DEFAULT 0;
  INSERT INTO private.push_episodes(match_id,user_id)
   SELECT m.id,u FROM private.delayed_matches m CROSS JOIN LATERAL unnest(ARRAY[m.organizer,m.opponent]) u
   ON CONFLICT DO NOTHING;
  UPDATE private.push_episodes p SET
   attention_active=coalesce(a.invitation OR cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0,false),
   attention_epoch=p.epoch,turn_epoch=NULL,keys=coalesce(a.turn_keys,'{}'),result_keys=coalesce(a.result_keys,'{}')
  FROM (SELECT ep.match_id,ep.user_id,a.invitation,a.turn_keys,a.result_keys FROM private.push_episodes ep
   LEFT JOIN LATERAL private.async_match_attention(ep.user_id,ep.match_id) a ON true) a
  WHERE p.match_id=a.match_id AND p.user_id=a.user_id;
 END IF;
END $baseline$;

-- Historical records remain. Only superseded gameplay work loses dispatch authority.
UPDATE private.push_deliveries d SET state='skipped',lease=NULL,lease_until=NULL
 FROM private.push_events e WHERE e.id=d.event_id AND e.kind IN('turn','result','last_call')
 AND d.state IN('pending','sending');
ALTER TABLE private.push_events DROP CONSTRAINT push_events_kind_check;
ALTER TABLE private.push_events ADD CONSTRAINT push_events_kind_check
 CHECK(kind IN('invite','turn','last_call','result','attention','table_open','registration'));
ALTER TABLE private.push_events DROP CONSTRAINT push_events_check;
ALTER TABLE private.push_events ADD CONSTRAINT push_events_check CHECK(
 (kind='registration' AND registration_user_id IS NOT NULL AND match_id IS NULL AND table_id IS NULL AND epoch=0)
 OR (kind='table_open' AND registration_user_id IS NULL AND table_id IS NOT NULL AND match_id IS NULL AND epoch=0)
 OR (kind IN('invite','turn','last_call','result','attention') AND registration_user_id IS NULL AND table_id IS NULL AND match_id IS NOT NULL));

CREATE OR REPLACE FUNCTION private.push_sync(parent uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $function$
DECLARE m private.delayed_matches;who uuid;old private.push_episodes;a record;active_i boolean;event_i uuid;
BEGIN
 SELECT * INTO m FROM private.delayed_matches WHERE id=parent FOR UPDATE;
 IF NOT FOUND THEN RETURN;END IF;
 FOREACH who IN ARRAY ARRAY[m.organizer,m.opponent] LOOP
  INSERT INTO private.push_episodes(match_id,user_id) VALUES(parent,who) ON CONFLICT DO NOTHING;
  SELECT * INTO old FROM private.push_episodes WHERE match_id=parent AND user_id=who FOR UPDATE;
  SELECT * INTO a FROM private.async_match_attention(who,parent);
  active_i:=coalesce(a.invitation OR cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0,false);
  IF active_i AND NOT old.attention_active THEN
   old.epoch:=old.epoch+1;old.attention_epoch:=old.epoch;
   -- Invitations retain their existing owner, preferences and content.
   IF NOT coalesce(a.invitation,false) THEN
    INSERT INTO private.push_events(match_id,user_id,epoch,kind,keys)
     VALUES(parent,who,old.attention_epoch,'attention','{}')
     ON CONFLICT(match_id,user_id,epoch,kind) DO NOTHING RETURNING id INTO event_i;
    IF event_i IS NOT NULL THEN
     INSERT INTO private.push_deliveries(event_id,subscription_id,binding)
      SELECT event_i,s.id,s.binding FROM private.push_subscriptions s
      JOIN private.push_match_preferences p ON p.user_id=s.user_id AND p.match_id=parent
      WHERE s.user_id=who AND NOT s.disabled AND p.enabled
      ON CONFLICT DO NOTHING;
    END IF;
   END IF;
  END IF;
  UPDATE private.push_episodes SET attention_active=active_i,attention_epoch=old.attention_epoch,
   epoch=old.epoch,turn_epoch=NULL,keys=coalesce(a.turn_keys,'{}'),result_keys=coalesce(a.result_keys,'{}')
   WHERE match_id=parent AND user_id=who
   AND (attention_active IS DISTINCT FROM active_i OR epoch<>old.epoch
    OR keys IS DISTINCT FROM coalesce(a.turn_keys,'{}') OR result_keys IS DISTINCT FROM coalesce(a.result_keys,'{}'));
 END LOOP;
END $function$;
REVOKE ALL ON FUNCTION private.push_sync(uuid) FROM PUBLIC,anon,authenticated,service_role;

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
 OR (e.kind='attention'
  AND NOT private.delayed_held(e.match_id)
  AND EXISTS(SELECT FROM private.push_match_preferences WHERE match_id=e.match_id AND user_id=e.user_id AND enabled)
  AND EXISTS(SELECT FROM private.push_episodes WHERE match_id=e.match_id AND user_id=e.user_id
   AND attention_active AND attention_epoch=e.epoch)
  AND EXISTS(SELECT FROM private.async_match_attention(e.user_id,e.match_id) a
   WHERE cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0)));
$function$;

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
 IF e.kind IN('registration','attention') THEN NULL; ELSIF e.kind='table_open' THEN expiry:=least(expiry,e.created_at+interval '5 minutes');
 ELSIF e.kind='invite' THEN SELECT least(expiry,m.expires_at) INTO expiry FROM private.delayed_matches m WHERE m.id=e.match_id;
 ELSE
  SELECT least(expiry,min(least(c.expires_at,coalesce(c.gameplay_due_at,'infinity')))) INTO expiry
   FROM private.delayed_children c WHERE c.match_id=e.match_id AND c.actor=e.user_id AND NOT c.terminal
    AND (e.kind='turn' OR c.id::text||':'||c.segment=ANY(e.keys)) AND c.expires_at>clock_timestamp() AND (c.gameplay_due_at IS NULL OR c.gameplay_due_at>clock_timestamp());
 END IF;
 RETURN jsonb_build_object('endpoint',s.endpoint,'keys',jsonb_build_object('p256dh',s.p256dh,'auth',s.auth_secret),
  -- Keep an already-installed older worker on its visible, match-navigation path.
  'payload',jsonb_build_object('badge',private.async_badge_snapshot(e.user_id),'opponentName',CASE WHEN e.kind='attention' THEN private.async_opponent_name(e.match_id,e.user_id) END,'registrationUserId',e.registration_user_id,'username',CASE WHEN e.kind='registration' THEN (SELECT username FROM public.profiles WHERE id=e.registration_user_id) END,'eventId',e.id,'matchId',e.match_id,'tableId',e.table_id,'binding',s.binding,'kind',CASE WHEN e.kind='attention' THEN 'turn' ELSE e.kind END,'activity',CASE WHEN e.kind='attention' THEN 'match' END,'expiresAt',floor(extract(epoch FROM expiry)*1000)));
END $function$;

CREATE OR REPLACE FUNCTION public.async_push_claim()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE d private.push_deliveries; e private.push_events; s private.push_subscriptions; token uuid; p private.push_defaults;
BEGIN
 -- Serialize only the short claim/coalescing transaction, never an HTTP send.
 IF NOT pg_try_advisory_xact_lock(914,6021) THEN RETURN NULL; END IF;
 FOR d IN SELECT * FROM private.push_deliveries WHERE state IN('pending','sending') AND retry_at<=clock_timestamp()
  AND (lease_until IS NULL OR lease_until<clock_timestamp()) ORDER BY retry_at LIMIT 100 FOR UPDATE SKIP LOCKED LOOP
  SELECT * INTO e FROM private.push_events WHERE id=d.event_id;
  SELECT * INTO s FROM private.push_subscriptions WHERE id=d.subscription_id;
  IF s.binding<>d.binding OR NOT private.push_eligible(e,s) OR d.attempts>=8 THEN
   UPDATE private.push_deliveries SET state='skipped' WHERE event_id=d.event_id AND subscription_id=d.subscription_id; CONTINUE;
  END IF;
  SELECT * INTO p FROM private.push_defaults WHERE user_id=e.user_id;
  IF private.push_quiet_at(p,clock_timestamp()) THEN
   UPDATE private.push_deliveries SET state=CASE WHEN e.kind='table_open' THEN 'skipped' ELSE 'pending' END,
    retry_at=private.push_quiet_transition(p,clock_timestamp(),false),lease=NULL,lease_until=NULL
    WHERE event_id=d.event_id AND subscription_id=d.subscription_id;
   CONTINUE;
  END IF;
  IF e.match_id IS NOT NULL THEN
   IF EXISTS(SELECT FROM private.push_deliveries x JOIN private.push_events y ON y.id=x.event_id
    WHERE x.subscription_id=s.id AND y.match_id=e.match_id AND x.event_id<>e.id
     AND x.state='sending' AND x.lease_until>clock_timestamp()) THEN CONTINUE; END IF;
   -- Select only the newest still-actionable due reminder for this device/match.
   -- This also handles worker downtime spanning the whole quiet window.
   IF EXISTS(SELECT FROM private.push_deliveries x JOIN private.push_events y ON y.id=x.event_id
    WHERE x.subscription_id=s.id AND x.binding=s.binding AND y.match_id=e.match_id AND y.user_id=e.user_id
     AND x.state IN('pending','sending') AND private.push_eligible(y,s)
     AND (y.epoch,CASE WHEN y.kind='last_call' THEN 1 ELSE 0 END)>(e.epoch,CASE WHEN e.kind='last_call' THEN 1 ELSE 0 END)) THEN
    UPDATE private.push_deliveries SET state='skipped',lease=NULL,lease_until=NULL WHERE event_id=d.event_id AND subscription_id=d.subscription_id;
    CONTINUE;
   END IF;
   UPDATE private.push_deliveries x SET state='skipped',lease=NULL,lease_until=NULL FROM private.push_events y
    WHERE y.id=x.event_id AND x.subscription_id=s.id AND y.match_id=e.match_id AND y.user_id=e.user_id
     AND x.state IN('pending','sending') AND y.id<>e.id AND private.push_eligible(y,s)
     AND (y.epoch,CASE WHEN y.kind='last_call' THEN 1 ELSE 0 END)<(e.epoch,CASE WHEN e.kind='last_call' THEN 1 ELSE 0 END);
  END IF;
  IF e.foreground_suppressed OR private.push_user_active(e.user_id) THEN
   UPDATE private.push_deliveries SET state='skipped',lease=NULL,lease_until=NULL WHERE event_id=e.id AND state IN('pending','sending'); CONTINUE;
  END IF;
  token:=gen_random_uuid();
  UPDATE private.push_deliveries SET state='sending',lease=token,lease_until=clock_timestamp()+interval '90 seconds',attempts=attempts+1
   WHERE event_id=d.event_id AND subscription_id=d.subscription_id AND state IN('pending','sending');
  IF NOT FOUND THEN CONTINUE; END IF;
  RETURN jsonb_build_object('eventId',e.id,'subscriptionId',s.id,'lease',token);
 END LOOP;
 RETURN NULL;
END $function$;

-- Preserve restoration's gameplay/financial implementation; remove only its forced push.
CREATE OR REPLACE FUNCTION public.admin_restore_async_availability(p_request uuid, p_match uuid, p_revision bigint, p_children jsonb, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m private.delayed_matches;c private.delayed_children;restored private.delayed_children;o private.delayed_outcomes;s private.delayed_settlements;
 prior private.delayed_corrections;who uuid:=auth.uid();fp jsonb;item jsonb;at_i timestamptz:=clock_timestamp();at_ms bigint;
 generation_i int;financial_id uuid:=gen_random_uuid();reversals uuid[]:='{}';entry public.player_transactions;reversal jsonb;
 pa public.players;pb public.players;first_c jsonb;first_r jsonb;first_o jsonb;first_id uuid;
BEGIN
 IF who IS NULL OR NOT public.has_role(who,'admin'::public.app_role) THEN RAISE EXCEPTION 'async_restore:not_authorized' USING ERRCODE='42501';END IF;
 IF p_request IS NULL OR p_revision IS NULL OR jsonb_typeof(p_children) IS DISTINCT FROM 'array' OR jsonb_array_length(p_children) NOT BETWEEN 1 AND 32 OR length(trim(coalesce(p_reason,''))) NOT BETWEEN 12 AND 2000 THEN RAISE EXCEPTION 'async_restore:request';END IF;
 fp:=jsonb_build_object('match',p_match,'revision',p_revision,'children',p_children,'reason',p_reason);
 PERFORM pg_advisory_xact_lock(731907241);
 SELECT * INTO prior FROM private.delayed_corrections WHERE id=p_request;
 IF FOUND THEN
  IF prior.actor IS DISTINCT FROM who OR prior.fingerprint IS DISTINCT FROM fp THEN RAISE EXCEPTION 'async_restore:request_conflict';END IF;
  RETURN jsonb_build_object('outcome','already_restored','correction',p_request,'reversalIds',prior.reversal_ids);
 END IF;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=p_match FOR UPDATE;
 IF m.revision<>p_revision OR m.status NOT IN('active','settled') OR private.delayed_held(m.id) OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'async_restore:parent_changed';END IF;
 IF (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(p_children))<>jsonb_array_length(p_children) THEN RAISE EXCEPTION 'async_restore:duplicate_child';END IF;
 PERFORM 1 FROM private.delayed_children WHERE match_id=m.id ORDER BY id FOR UPDATE;
 -- Validate every exact receipt before any reversal or restoration.
 FOR item IN SELECT value FROM jsonb_array_elements(p_children) LOOP
  SELECT * INTO STRICT c FROM private.delayed_children WHERE id=(item->>'id')::uuid AND match_id=m.id;
  SELECT * INTO STRICT o FROM private.delayed_current_outcomes WHERE child_id=c.id;
  IF NOT c.terminal OR c.revision IS DISTINCT FROM (item->>'revision')::bigint OR md5(to_jsonb(o)::text) IS DISTINCT FROM item->>'outcomeHash'
   OR o.reason<>'timeout_forfeit' OR c.started_at IS NOT NULL OR c.gameplay_due_at IS NOT NULL OR c.expires_at IS DISTINCT FROM c.available_at+interval '36 hours'
   OR NOT(coalesce((o.evidence->>'expiredAt')::timestamptz=c.expires_at,false) OR (c.game_type='chess' AND c.state->>'opened'='false' AND c.state->>'reason'='timeout' AND abs((c.state->>'deadline')::bigint-extract(epoch FROM c.expires_at)*1000)<1000))
   THEN RAISE EXCEPTION 'async_restore:child_evidence_changed';END IF;
 END LOOP;
 SELECT coalesce(max(generation),0)+1 INTO generation_i FROM private.delayed_corrections WHERE match_id=m.id;
 SELECT * INTO s FROM private.delayed_current_settlements WHERE match_id=m.id;
 IF m.status='settled' THEN
  IF s.match_id IS NULL THEN RAISE EXCEPTION 'async_restore:settlement_missing';END IF;
  SELECT * INTO STRICT pa FROM public.players WHERE game_id=s.game_id AND user_id=m.organizer AND NOT is_bot FOR UPDATE;
  SELECT * INTO STRICT pb FROM public.players WHERE game_id=s.game_id AND user_id=m.opponent AND NOT is_bot FOR UPDATE;
  IF pa.chips<>s.organizer_delta OR pb.chips<>s.opponent_delta THEN RAISE EXCEPTION 'async_restore:balance_mismatch';END IF;
  IF m.real_money THEN
   IF (SELECT count(*) FROM public.player_transactions WHERE source_game_id=s.game_id AND transaction_type='SessionResult')<>2 THEN RAISE EXCEPTION 'async_restore:posting_count';END IF;
   FOR entry IN SELECT * FROM public.player_transactions WHERE source_game_id=s.game_id AND transaction_type='SessionResult' ORDER BY id FOR UPDATE LOOP
    IF entry.amount<>(CASE WHEN entry.profile_id=m.organizer THEN s.organizer_delta WHEN entry.profile_id=m.opponent THEN s.opponent_delta ELSE NULL END)
     OR entry.profile_id NOT IN(m.organizer,m.opponent) OR EXISTS(SELECT FROM public.player_transactions WHERE reversal_of=entry.id) THEN RAISE EXCEPTION 'async_restore:posting_mismatch';END IF;
    reversal:=public.admin_reverse_account_entry(gen_random_uuid(),entry.id,p_reason);reversals:=array_append(reversals,(reversal->>'id')::uuid);
   END LOOP;
  END IF;
  IF s.organizer_delta<>0 THEN
   PERFORM public.settle_gameplay_chip_transfers(s.game_id,jsonb_build_array(jsonb_build_object(
    'from',jsonb_build_object('kind','player','playerId',CASE WHEN s.organizer_delta>0 THEN pa.id ELSE pb.id END),
    'to',jsonb_build_object('kind','player','playerId',CASE WHEN s.organizer_delta>0 THEN pb.id ELSE pa.id END),'amount',abs(s.organizer_delta))),'transfer');
  END IF;
  IF EXISTS(SELECT FROM public.players WHERE id IN(pa.id,pb.id) AND chips<>0) THEN RAISE EXCEPTION 'async_restore:reversal_balance';END IF;
 ELSIF s.match_id IS NOT NULL THEN RAISE EXCEPTION 'async_restore:unexpected_settlement';END IF;
 at_ms:=floor(extract(epoch FROM at_i)*1000);
 FOR item IN SELECT value FROM jsonb_array_elements(p_children) LOOP
  SELECT * INTO c FROM private.delayed_children WHERE id=(item->>'id')::uuid;
  SELECT * INTO o FROM private.delayed_current_outcomes WHERE child_id=c.id;
  restored:=c;restored.terminal:=false;restored.revision:=c.revision+1;restored.segment:=c.segment+1;
  restored.available_at:=at_i;restored.last_call_at:=at_i+interval '48 hours';restored.expires_at:=at_i+interval '72 hours';restored.started_at:=NULL;restored.gameplay_due_at:=NULL;
  IF c.game_type='chess' THEN restored.state:=(c.state-ARRAY['reason','terminal','movePresentation'])||jsonb_build_object('phase','playing','winnerIds','[]'::jsonb,'scores',jsonb_build_object(m.organizer::text,0,m.opponent::text,0),'deadline',at_ms+259200000,'clockDuration',259200000,'opened',false);
  ELSIF c.game_type='ptown-words' AND c.config->>'version'='ptown-words/3' THEN restored.state:=jsonb_set(c.state,'{deadline}',to_jsonb(at_ms+259200000));END IF;
  IF first_id IS NULL THEN first_id:=c.id;first_c:=to_jsonb(c);first_r:=to_jsonb(restored);first_o:=to_jsonb(o);END IF;
  INSERT INTO private.delayed_timeout_restored_children VALUES(p_request,c.id,to_jsonb(c),to_jsonb(restored),to_jsonb(o));
 END LOOP;
 INSERT INTO private.delayed_corrections(id,child_id,match_id,actor,reason,fingerprint,before_child,restored_child,before_parent,original_outcome,original_settlement,reversal_ids,financial_game_id,transaction_id,executor_role,created_at,generation)
 VALUES(p_request,first_id,m.id,who,p_reason,fp,first_c,first_r,to_jsonb(m),first_o,coalesce(to_jsonb(s),'{}'::jsonb),reversals,financial_id,txid_current(),session_user,at_i,generation_i);
 FOR item IN SELECT restored_child FROM private.delayed_timeout_restored_children WHERE correction_id=p_request LOOP
  restored:=jsonb_populate_record(NULL::private.delayed_children,item);
  UPDATE private.delayed_children SET state=restored.state,terminal=false,revision=restored.revision,segment=restored.segment,available_at=restored.available_at,last_call_at=restored.last_call_at,expires_at=restored.expires_at,started_at=NULL,gameplay_due_at=NULL WHERE id=restored.id;
 END LOOP;
 UPDATE private.delayed_matches SET status='active',settled_at=NULL,revision=revision+1 WHERE id=m.id;
 PERFORM private.delayed_notify(m.id);
 PERFORM private.push_sync(m.id);
 -- Gameplay alerts are owned exclusively by push_sync's attention latch.
 RETURN jsonb_build_object('outcome','restored','correction',p_request,'match',m.id,'children',jsonb_array_length(p_children),'reversalIds',reversals,'expiresAt',at_i+interval '72 hours');
END $function$;


