-- Exercise attention exceptions, not just the ordinary fully seen archive.
SET LOCAL session_replication_role=replica;
DELETE FROM private.delayed_review_seen WHERE event_id IN
 (SELECT e.id FROM private.delayed_review_events e JOIN sample s ON s.id=e.match_id WHERE i=1);
DELETE FROM private.delayed_finale_seen WHERE match_id=(SELECT id FROM sample WHERE i=2);
UPDATE private.delayed_matches SET status='invited',accepted_at=NULL,organizer=opponent,opponent=organizer
 WHERE id=(SELECT id FROM sample WHERE i=0);
INSERT INTO public.platform_notifications(user_id,match_id,kind,actionable,payload)
 SELECT auth.uid(),id,'invitation',true,jsonb_build_object('opponentId',peer,'opponentName','untrusted') FROM sample WHERE i=0;
UPDATE private.delayed_children SET state=state||jsonb_build_object(
 'version','delayed/sealed/1','completed',false,'required',jsonb_build_array(auth.uid()),
 'competitiveResult',jsonb_build_object('winner',auth.uid()),
 'optionalBonus',jsonb_build_object('actor',auth.uid(),'choice','pending'),
 'parts',jsonb_build_object(auth.uid()::text,jsonb_build_object('submitted',false)))
 WHERE match_id=(SELECT id FROM sample WHERE i=3);
-- Put all three disclosure exceptions on page one. A newer ineligible row
-- must not consume a slot or truncate the page.
UPDATE private.delayed_matches SET settled_at=now()+interval '1 minute' WHERE id IN(SELECT id FROM sample WHERE i IN(1,2,3,4));
DELETE FROM private.delayed_settlements WHERE match_id=(SELECT id FROM sample WHERE i=4);
SET LOCAL session_replication_role=origin;
DO $$
DECLARE l jsonb; a jsonb; viewer uuid:=auth.uid();
BEGIN
 SET LOCAL ROLE authenticated;
 l:=public.delayed_lobby();
 a:=public.delayed_archive_page(viewer,NULL,NULL);
 IF public.platform_notification_center()#>>'{items,0,payload,verifiedInviter}' IS DISTINCT FROM 'Peer' THEN RAISE EXCEPTION 'inviter'; END IF;
 RESET ROLE;
 IF (l#>>'{badge,count}')::int<>6 OR jsonb_array_length(l->'matches')<>8
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(l->'matches') h WHERE h#>>'{lineup,0,bonusAvailable}'='true')
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(l->'matches') h WHERE h#>>'{attention,invitation}'='true')
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(l->'matches') h WHERE h#>>'{attention,finale}'='true')
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(l->'matches') h WHERE h#>>'{attention,reviewCount}'='1' AND h#>>'{lineup,0,viewed}'='false')
  THEN RAISE EXCEPTION 'attention exception %',l->'badge';END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(l->'matches') h WHERE h ?| ARRAY['receipt','net','offerHash']
  OR h#>'{lineup,0}' ?| ARRAY['scores','result','state','config','progress','lastMove']) THEN RAISE EXCEPTION 'detail leak';END IF;
 IF jsonb_array_length(a->'rows')<>20 OR (SELECT count(*) FROM jsonb_array_elements(a->'rows') r
   JOIN sample s ON s.id=(r->>'id')::uuid WHERE i IN(1,2,3) AND r->'net'='null'::jsonb)<>3
   THEN RAISE EXCEPTION 'ineligible row or early result';END IF;
 UPDATE public.platform_notifications SET payload=payload||jsonb_build_object('opponentId',viewer) WHERE user_id=viewer;
 IF public.platform_notification_center()#>>'{items,0,payload,verifiedInviter}' IS NOT NULL THEN RAISE EXCEPTION 'wrong inviter'; END IF;
 PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 IF public.delayed_lobby()->'matches'<>'[]'::jsonb OR public.delayed_archive_page(viewer,NULL,NULL)->'rows'<>'[]'::jsonb THEN RAISE EXCEPTION 'cross-account leak';END IF;
 PERFORM set_config('request.jwt.claim.sub',viewer::text,true);
END $$;
