-- Projection parity on real participants, then isolated asymmetric-clock fixtures.
DO $proof$
DECLARE who uuid;m uuid;before_h jsonb;after_h jsonb;c private.delayed_children;
 a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();outsider uuid:=gen_random_uuid();t bigint:=floor(extract(epoch FROM statement_timestamp())*1000);
 viewer jsonb;peer jsonb;deadline_key text;before_rows text;before_seen text;
BEGIN
 SELECT md5(coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.id)::text,'')) INTO before_rows FROM private.delayed_children d;
 SELECT md5(coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.event_id,s.viewer)::text,'')) INTO before_seen FROM private.delayed_review_seen s;
 FOREACH who IN ARRAY ARRAY['d7dc1928-3727-4351-b0ff-0e80c81c2953'::uuid,'e13e2dd9-6b38-4073-a313-2286877af40c'::uuid] LOOP
  PERFORM set_config('request.jwt.claim.sub',who::text,true);
  FOR m IN SELECT id FROM private.delayed_matches WHERE who IN(organizer,opponent) LOOP
   before_h:=pg_temp.nav_original_home(m)-'serverAt';
   after_h:=public.delayed_home(m)-'serverAt';
   after_h:=jsonb_set(after_h,'{lineup}',(SELECT jsonb_agg(x-'opponentPlayableDeadline') FROM jsonb_array_elements(after_h->'lineup') x));
   PERFORM pg_temp.badge_check(before_h=after_h,'only additive deadline projection for actual participant match');
  END LOOP;
 END LOOP;
 PERFORM pg_temp.badge_check(before_rows=(SELECT md5(coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.id)::text,'')) FROM private.delayed_children d),'real gameplay rows untouched');
 PERFORM pg_temp.badge_check(before_seen=(SELECT md5(coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.event_id,s.viewer)::text,'')) FROM private.delayed_review_seen s),'real ACK rows untouched');
 FOREACH who IN ARRAY ARRAY[a,b,outsider] LOOP
  INSERT INTO auth.users(id) VALUES(who);
  UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=who;
  UPDATE public.profiles SET is_active=true WHERE id=who;
 END LOOP;
 UPDATE private.delayed_sealed_release SET enabled=true WHERE singleton;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 m:=public.delayed_create(gen_random_uuid(),b,false,'[{"game":"run21","stake":5},{"game":"chucky-showdown","stake":5},{"game":"chess","stake":5}]');
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM public.delayed_respond(m,gen_random_uuid(),(SELECT offer_hash FROM private.delayed_matches WHERE id=m),'accept');
 FOR c IN SELECT * FROM private.delayed_children WHERE match_id=m AND game_type<>'chess' LOOP
  PERFORM pg_temp.badge_check(private.delayed_sealed_can_play(c,a) AND private.delayed_sealed_can_play(c,b),'both players independently eligible once');
  deadline_key:=CASE WHEN c.game_type='chucky-showdown' THEN 'nextDue' ELSE 'deadline' END;
  UPDATE private.delayed_children SET state=jsonb_set(jsonb_set(state,ARRAY['parts',a::text,'board'],jsonb_build_object(deadline_key,t-1000)),ARRAY['parts',b::text,'board'],jsonb_build_object(deadline_key,t+60000)) WHERE id=c.id;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SELECT x INTO viewer FROM jsonb_array_elements(public.delayed_home(m)->'lineup') x WHERE x->>'id'=c.id::text;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  SELECT x INTO peer FROM jsonb_array_elements(public.delayed_home(m)->'lineup') x WHERE x->>'id'=c.id::text;
  PERFORM pg_temp.badge_check((viewer->>'playableDeadline')::timestamptz<statement_timestamp() AND (viewer->>'opponentPlayableDeadline')::timestamptz>statement_timestamp(),'expired viewer cannot hide independent opponent clock');
  PERFORM pg_temp.badge_check(viewer->'playableDeadline'=peer->'opponentPlayableDeadline' AND viewer->'opponentPlayableDeadline'=peer->'playableDeadline','per-player deadlines transpose across participants');
  UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',b::text,'board'],jsonb_build_object(deadline_key,t+400000000)) WHERE id=c.id;
  SELECT x INTO peer FROM jsonb_array_elements(public.delayed_home(m)->'lineup') x WHERE x->>'id'=c.id::text;
  PERFORM pg_temp.badge_check(peer->'playableDeadline'=peer->'expiresAt','availability deadline remains upper bound');
 END LOOP;
 SELECT x INTO peer FROM jsonb_array_elements(public.delayed_home(m)->'lineup') x WHERE x->>'game'='chess';
 PERFORM pg_temp.badge_check(peer->>'untimed'='true' AND peer->>'opponentPlayableDeadline' IS NULL,'untimed chess preserved');
 PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
 BEGIN PERFORM public.delayed_home(m);RAISE EXCEPTION 'outsider home accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $proof$;
SELECT 'PASS: original home parity; no gameplay or ACK writes; independent deadline/nextDue; shared availability cap; simultaneous eligibility; untimed Chess; outsider isolation' AS navigation_proof;
