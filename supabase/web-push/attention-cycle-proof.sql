-- Actual sealed game authority. This file always runs inside the outer rollback.
CREATE OR REPLACE FUNCTION pg_temp.attention_check(who uuid,parent uuid,label text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE a record;p private.push_episodes;lobby jsonb;h jsonb;expected boolean;
BEGIN
 SELECT * INTO a FROM private.async_match_attention(who,parent);
 expected:=coalesce(a.invitation OR cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0,false);
 PERFORM private.push_sync(parent);
 SELECT * INTO p FROM private.push_episodes WHERE match_id=parent AND user_id=who;
 PERFORM pg_temp.sealed_assert(p.attention_active=expected,label||': latch equals authoritative attention');
 PERFORM set_config('request.jwt.claim.sub',who::text,true);
 lobby:=public.delayed_lobby();
 SELECT value INTO h FROM jsonb_array_elements(lobby->'matches') WHERE value->>'id'=parent::text;
 PERFORM pg_temp.sealed_assert(coalesce((h#>>'{attention,invitation}')::boolean OR jsonb_array_length(h#>'{attention,turnChildIds}')>0
  OR (h#>>'{attention,reviewCount}')::int>0 OR (h#>>'{attention,finale}')::boolean,false)=expected,label||': green card parity');
 PERFORM pg_temp.sealed_assert(lobby->'badge'=private.async_badge_snapshot(who),label||': tab/icon/push badge parity');
 IF h IS NOT NULL THEN
  PERFORM pg_temp.sealed_assert(jsonb_array_length(h#>'{attention,turnChildIds}')=coalesce(cardinality(a.turn_keys),0),label||': exact turn count');
  PERFORM pg_temp.sealed_assert((h#>>'{attention,reviewCount}')::int=(SELECT count(*) FROM unnest(a.result_keys) k WHERE k LIKE 'review:%'),label||': exact result count');
 END IF;
END $$;

DO $$
DECLARE a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();u uuid;m uuid;m2 uuid;child uuid;first_child uuid;e uuid;
 event_i uuid;old_event uuid;device uuid:=gen_random_uuid();sid uuid:=gen_random_uuid();lease_i uuid:=gen_random_uuid();
 n int;old_epoch bigint;before_hash text;job jsonb;event_row private.push_events;subscription private.push_subscriptions;
BEGIN
 FOREACH u IN ARRAY ARRAY[a,b] LOOP
  INSERT INTO auth.users(id) VALUES(u);
  UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=u;
  UPDATE public.profiles SET is_active=true WHERE id=u;
 END LOOP;
 UPDATE private.delayed_sealed_release SET enabled=true WHERE singleton;
 INSERT INTO auth.sessions(id,user_id) VALUES(sid,a);
 INSERT INTO private.push_defaults(user_id,enabled,invitations_enabled) VALUES(a,true,true) ON CONFLICT(user_id) DO UPDATE SET enabled=true,invitations_enabled=true;
 INSERT INTO private.push_subscriptions(id,user_id,session_id,endpoint,p256dh,auth_secret)
  VALUES(device,a,sid,'https://web.push.apple.com/rollback-attention-'||device,repeat('B',87),repeat('A',22));
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 m:=public.delayed_create(gen_random_uuid(),b,false,'[{"game":"boxdrop","stake":3},{"game":"boxdrop","stake":3},{"game":"boxdrop","stake":3},{"game":"boxdrop","stake":3},{"game":"boxdrop","stake":3}]');
 SET CONSTRAINTS ALL IMMEDIATE;
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM public.delayed_respond(m,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m),'accept');
 UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '12 hours' WHERE match_id=m;
 FOR child IN SELECT id FROM private.delayed_children WHERE match_id=m ORDER BY ordinal LOOP PERFORM pg_temp.sealed_empty(child,a);END LOOP;
 PERFORM pg_temp.attention_check(a,m,'own rounds cleared');
 PERFORM pg_temp.sealed_assert((SELECT NOT attention_active FROM private.push_episodes WHERE match_id=m AND user_id=a),'waiting only resets');
 SELECT count(*) INTO n FROM private.push_events WHERE match_id=m AND user_id=a AND kind='attention';
 FOR child IN SELECT id FROM private.delayed_children WHERE match_id=m ORDER BY ordinal LOOP
  PERFORM pg_temp.sealed_empty(child,b);
  PERFORM pg_temp.attention_check(a,m,'five independent opponent rounds');
  PERFORM pg_temp.sealed_assert((SELECT count(*)=n+1 FROM private.push_events WHERE match_id=m AND user_id=a AND kind='attention'),'five arrivals produce one event');
 END LOOP;
 PERFORM pg_temp.sealed_assert((SELECT cardinality(turn_keys)=5 AND cardinality(result_keys)=5 FROM private.async_match_attention(a,m)),'five turns plus five results remain accurate');
 SELECT id,epoch INTO event_i,old_epoch FROM private.push_events WHERE match_id=m AND user_id=a AND kind='attention' ORDER BY epoch DESC LIMIT 1;
 old_event:=event_i;
 UPDATE private.push_deliveries SET state='sending',lease=lease_i,lease_until=clock_timestamp()+interval '90 seconds' WHERE event_id=event_i AND subscription_id=device;
 job:=public.async_push_authorize(event_i,device,lease_i);
 PERFORM pg_temp.sealed_assert(job#>>'{payload,kind}'='turn' AND job#>>'{payload,activity}'='match','generic payload compatible with installed workers');
 PERFORM pg_temp.sealed_assert(job#>'{payload,badge}'=private.async_badge_snapshot(a),'push carries exact match badge');
 SELECT id INTO first_child FROM private.delayed_children WHERE match_id=m ORDER BY ordinal LIMIT 1;
 PERFORM pg_temp.sealed_empty(first_child,a);
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 FOR e IN SELECT id FROM private.delayed_current_review_events WHERE child_id=first_child AND kind='attempt' AND actor=b ORDER BY round LOOP PERFORM public.delayed_review_ack(e);END LOOP;
 PERFORM pg_temp.sealed_empty(first_child,b);
 PERFORM pg_temp.attention_check(a,m,'partial clearing then another opponent round');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=n+1 FROM private.push_events WHERE match_id=m AND user_id=a AND kind='attention'),'partial clearing cannot rearm');
 -- Reads, retries and repeated sync never reset a continuous cycle.
 PERFORM public.delayed_home(m);PERFORM public.delayed_lobby();PERFORM private.push_sync(m);PERFORM private.push_sync(m);
 PERFORM pg_temp.sealed_assert((SELECT attention_epoch=old_epoch FROM private.push_episodes WHERE match_id=m AND user_id=a),'opening/refresh/replay retains epoch');
 PERFORM pg_temp.sealed_assert(public.async_push_receipt(event_i,device,lease_i,'sent'),'receipt applies once');
 PERFORM pg_temp.sealed_assert(NOT public.async_push_receipt(event_i,device,lease_i,'sent'),'receipt replay inert');

 -- A second match gets an independent cycle; clearing results alone cannot clear turns.
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 m2:=public.delayed_create(gen_random_uuid(),b,false,'[{"game":"boxdrop","stake":3}]');
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM public.delayed_respond(m2,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m2),'accept');
 UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '12 hours' WHERE match_id=m2 RETURNING id INTO child;
 PERFORM pg_temp.sealed_empty(child,a);PERFORM pg_temp.attention_check(a,m2,'second match waiting');
 SELECT count(*) INTO n FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention';
 PERFORM pg_temp.sealed_empty(child,b);PERFORM pg_temp.attention_check(a,m2,'second match arrival');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=n+1 FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention'),'independent match event');
 PERFORM pg_temp.sealed_assert(private.async_badge_snapshot(a)->>'count'='2','two actionable matches count two');
 SELECT id INTO event_i FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention' ORDER BY epoch DESC LIMIT 1;
 SELECT * INTO event_row FROM private.push_events WHERE id=event_i;SELECT * INTO subscription FROM private.push_subscriptions WHERE id=device;
 PERFORM pg_temp.sealed_empty(child,a);
 PERFORM pg_temp.attention_check(a,m2,'result only keeps cycle');
 PERFORM pg_temp.sealed_assert(private.push_eligible(event_row,subscription),'event remains eligible after its initial turn clears');
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 FOR e IN SELECT id FROM private.delayed_current_review_events WHERE child_id=child AND kind='attempt' AND actor=b ORDER BY round LOOP PERFORM public.delayed_review_ack(e);PERFORM public.delayed_review_ack(e);END LOOP;
 PERFORM pg_temp.attention_check(a,m2,'all items cleared');
 PERFORM pg_temp.sealed_assert((SELECT NOT attention_active FROM private.push_episodes WHERE match_id=m2 AND user_id=a),'last ACK resets only empty match');
 PERFORM pg_temp.sealed_assert(NOT private.push_eligible(event_row,subscription),'old event cannot dispatch after clear');
 PERFORM pg_temp.sealed_empty(child,b);
 PERFORM pg_temp.attention_check(a,m2,'terminal results rearm after clear');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=n+2 FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention'),'new cycle one new event');
 PERFORM pg_temp.sealed_assert(NOT private.push_eligible(event_row,subscription),'previous cycle cannot replay into successor');
 SELECT id INTO event_i FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention' ORDER BY epoch DESC LIMIT 1;
 SELECT * INTO event_row FROM private.push_events WHERE id=event_i;
 PERFORM pg_temp.sealed_assert(private.push_eligible(event_row,subscription),'completed results are eligible');
 UPDATE private.push_deliveries SET state='sending',lease=lease_i,lease_until=clock_timestamp()+interval '90 seconds' WHERE event_id=event_i AND subscription_id=device;
 UPDATE private.push_defaults SET quiet_enabled=true,quiet_start='00:00',quiet_end='00:00' WHERE user_id=a;
 PERFORM pg_temp.sealed_assert(public.async_push_authorize(event_i,device,lease_i) IS NULL,'quiet deferral preserved');
 UPDATE private.push_defaults SET quiet_enabled=false WHERE user_id=a;
 UPDATE private.push_match_preferences SET enabled=false WHERE match_id=m2 AND user_id=a;
 PERFORM pg_temp.sealed_assert(NOT private.push_eligible(event_row,subscription),'per-match opt-out preserved');
 UPDATE private.push_match_preferences SET enabled=true WHERE match_id=m2 AND user_id=a;
 UPDATE private.push_events SET foreground_suppressed=true WHERE id=event_i;
 UPDATE private.push_deliveries SET state='sending',lease=lease_i,lease_until=clock_timestamp()+interval '90 seconds' WHERE event_id=event_i AND subscription_id=device;
 PERFORM pg_temp.sealed_assert(public.async_push_authorize(event_i,device,lease_i) IS NULL,'foreground suppression preserved');
 PERFORM private.push_sync(m2);
 PERFORM pg_temp.sealed_assert((SELECT count(*)=n+2 FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention'),'suppression does not rearm');
 -- Child-result to match-finale handoff is continuous attention, not another push.
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 FOR e IN SELECT id FROM private.delayed_current_review_events WHERE child_id=child AND (kind='child' OR actor=b)
  ORDER BY CASE WHEN kind='child' THEN 1 ELSE 0 END,round LOOP PERFORM public.delayed_review_ack(e);END LOOP;
 PERFORM pg_temp.attention_check(a,m2,'finale handoff');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=n+2 FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention'),'finale no additional push');
 PERFORM public.delayed_finale_ack(m2);PERFORM public.delayed_finale_ack(m2);
 PERFORM pg_temp.attention_check(a,m2,'finale cleared');
 PERFORM pg_temp.sealed_assert((SELECT NOT attention_active FROM private.push_episodes WHERE match_id=m2 AND user_id=a),'finale clears latch');
 PERFORM pg_temp.sealed_assert(NOT EXISTS(SELECT FROM private.push_events WHERE match_id IN(m,m2) AND kind IN('turn','result','last_call')),'no competing game/round/reminder events');
 PERFORM pg_temp.sealed_assert(NOT has_function_privilege('authenticated','private.push_sync(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.async_push_claim()','EXECUTE'),'internal ownership unchanged');
 PERFORM pg_temp.sealed_assert(position('INSERT INTO private.push_events' in pg_get_functiondef('public.admin_restore_async_availability(uuid,uuid,bigint,jsonb,text)'::regprocedure))=0,'admin restoration uses only shared latch');
END $$;
SELECT 'PASS: five arrivals; mixed actions; partial clearing; clear/rearm; independent matches; stale/replayed cycles; final results; quiet/preferences/foreground; authoritative counts' AS attention_cycle_proof;

