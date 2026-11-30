-- Runs with app-badge-proof and sealed_empty helpers in a rollback transaction.
DO $$
DECLARE a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();u uuid;m uuid;m2 uuid;m3 uuid;m4 uuid;
 c uuid;c2 uuid;e uuid;event_i uuid;device uuid:=gen_random_uuid();sid uuid:=gen_random_uuid();lease_i uuid:=gen_random_uuid();
 job jsonb;n integer;before_row jsonb;keys_before text[];
BEGIN
 FOREACH u IN ARRAY ARRAY[a,b] LOOP
  INSERT INTO auth.users(id) VALUES(u);
  UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=u;
  UPDATE public.profiles SET is_active=true WHERE id=u;
 END LOOP;
 UPDATE private.delayed_sealed_release SET enabled=true WHERE singleton;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 m:=public.delayed_create(gen_random_uuid(),b,false,'[{"game":"boxdrop","stake":3},{"game":"boxdrop","stake":3},{"game":"boxdrop","stake":3}]');
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='0','outgoing invitation is not actionable');
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(b)->>'count'='1','incoming invitation is one match');
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM public.delayed_respond(m,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m),'accept');
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='1','three available games count as one match');
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 m2:=public.delayed_create(gen_random_uuid(),b,false,'[{"game":"boxdrop","stake":3}]');
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM public.delayed_respond(m2,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m2),'accept');
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='2','four combined games in two matches count as two');
 -- Add two matches, then submit all own rounds through actual sealed authority.
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 m3:=public.delayed_create(gen_random_uuid(),b,false,'[{"game":"boxdrop","stake":3}]');
 m4:=public.delayed_create(gen_random_uuid(),b,false,'[{"game":"boxdrop","stake":3}]');
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM public.delayed_respond(m3,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m3),'accept');
 PERFORM public.delayed_respond(m4,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m4),'accept');
 UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '12 hours' WHERE match_id IN(m,m2,m3,m4);
 FOR c IN SELECT id FROM private.delayed_children WHERE match_id IN(m,m2,m3,m4) LOOP
  PERFORM pg_temp.sealed_empty(c,a);
 END LOOP;
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='0','four active opponent-only matches count zero');
 PERFORM pg_temp.badge_check((SELECT count(*)=4 FROM private.delayed_matches WHERE id IN(m,m2,m3,m4) AND status='active'),'zero is not active-match counting');
 SET CONSTRAINTS ALL IMMEDIATE;
 INSERT INTO auth.sessions(id,user_id) VALUES(sid,a);
 INSERT INTO private.push_defaults(user_id,enabled,invitations_enabled) VALUES(a,true,true)
  ON CONFLICT(user_id) DO UPDATE SET enabled=true,invitations_enabled=true;
 UPDATE private.push_match_preferences SET enabled=true WHERE match_id=m2 AND user_id=a;
 INSERT INTO private.push_subscriptions(id,user_id,session_id,endpoint,p256dh,auth_secret)
  VALUES(device,a,sid,'https://web.push.apple.com/rollback-match-attention-'||device,repeat('B',87),repeat('A',22));
 SELECT id INTO c2 FROM private.delayed_children WHERE match_id=m2;
 PERFORM pg_temp.sealed_empty(c2,b);
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='1','available turn and unread opponent round count once');
 PERFORM pg_temp.sealed_empty(c2,a);
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='1','unviewed opponent result counts while waiting');
 SELECT id INTO e FROM private.delayed_current_review_events WHERE child_id=c2 AND kind='attempt' AND actor=b AND round=1;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 PERFORM public.delayed_review_ack(e);PERFORM public.delayed_review_ack(e);
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='0','last actionable result ACK clears count');
 PERFORM pg_temp.sealed_empty(c2,b);
 PERFORM pg_temp.badge_check((SELECT terminal FROM private.delayed_children WHERE id=c2),'actual round completion ends fixture');
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='1','completed match with round and final results counts once');
 SELECT id INTO event_i FROM private.push_events WHERE match_id=m2 AND user_id=a AND kind='attention' ORDER BY epoch DESC LIMIT 1;
 PERFORM pg_temp.badge_check(event_i IS NOT NULL,'result-only completion creates a visible push event');
 SELECT count(*) INTO n FROM private.push_events WHERE match_id=m2 AND user_id=a;
 PERFORM private.push_sync(m2);PERFORM private.push_sync(m2);
 PERFORM pg_temp.badge_check((SELECT count(*)=n FROM private.push_events WHERE match_id=m2 AND user_id=a),'attention events dedupe by continuous cycle');
 UPDATE private.push_deliveries SET state='sending',lease=lease_i,lease_until=clock_timestamp()+interval '90 seconds'
  WHERE event_id=event_i AND subscription_id=device;
 SET LOCAL ROLE service_role;job:=public.async_push_authorize(event_i,device,lease_i);RESET ROLE;
 PERFORM pg_temp.badge_check(job#>>'{payload,activity}'='match' AND job#>>'{payload,kind}'='turn','result payload supports older installed workers');
 PERFORM pg_temp.badge_check(job#>'{payload,badge}'=private.async_badge_snapshot(a) AND job#>>'{payload,badge,count}'='1','background push uses exact authoritative match count');
 UPDATE private.push_match_preferences SET enabled=false WHERE match_id=m2 AND user_id=a;
 PERFORM pg_temp.badge_check(public.async_push_authorize(event_i,device,lease_i) IS NULL,'result push respects opt-out');
 UPDATE private.push_match_preferences SET enabled=true WHERE match_id=m2 AND user_id=a;
 UPDATE private.push_defaults SET quiet_enabled=true,quiet_start='00:00',quiet_end='00:00' WHERE user_id=a;
 PERFORM pg_temp.badge_check(public.async_push_authorize(event_i,device,lease_i) IS NULL,'result push respects quiet hours');
 UPDATE private.push_defaults SET quiet_enabled=false WHERE user_id=a;
 FOR e IN SELECT id FROM private.delayed_current_review_events WHERE child_id=c2
  AND (kind='child' OR actor=b) ORDER BY CASE WHEN kind='child' THEN 1 ELSE 0 END,round LOOP
  PERFORM public.delayed_review_ack(e);
 END LOOP;
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='1','unviewed match finale retains one obligation');
 PERFORM public.delayed_finale_ack(m2);
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='0','last finale ACK clears count');
 UPDATE private.push_deliveries SET state='sending',lease=lease_i,lease_until=clock_timestamp()+interval '90 seconds'
  WHERE event_id=event_i AND subscription_id=device;
 PERFORM pg_temp.badge_check(public.async_push_authorize(event_i,device,lease_i) IS NULL,'acknowledged results cannot dispatch stale push');
 -- Declining and expired invitations use the existing admission owners.
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 m:=public.delayed_create(gen_random_uuid(),a,false,'[{"game":"boxdrop","stake":3}]');
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='1','new invitation adds one');
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 PERFORM public.delayed_respond(m,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m),'decline');
 PERFORM pg_temp.badge_check(private.async_badge_snapshot(a)->>'count'='0','decline clears invitation');
 PERFORM pg_temp.badge_check(NOT has_function_privilege('authenticated','private.async_match_attention(uuid,uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','private.async_match_attention(uuid,uuid)','EXECUTE'),'attention helper remains private');
END $$;
SELECT 'PASS: 3 games/1 match; 4 games/2 matches; 4 waiting matches/zero; actual sealed round submission, result-only attention, ACK/finale zero; deduped result push; opt-out/quiet/old-worker/stale-delivery guards' AS proof;
