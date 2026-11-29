-- Repair only the sealed Five Alive read projection; no match or financial writes.
-- Idempotent exact-preimage guard preserves every other game and deployed wrapper.
DO $fix$
DECLARE
 definition text:=pg_get_functiondef('public.delayed_home(uuid)'::regprocedure);
 original text:=$before$  SELECT jsonb_object_agg(person,CASE WHEN person=who::text THEN (c.state#>>ARRAY['fiveAlive','sharedScores',idx::text])::bigint ELSE coalesce((SELECT sum((r->>'score')::bigint) FROM jsonb_array_elements(c.state#>ARRAY['fiveAlive','rounds',idx::text]) WITH ORDINALITY rr(r,n) WHERE EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=person AND e.kind='attempt' AND e.round=n)),0) END) INTO scores
  FROM (SELECT person,n-1 idx FROM jsonb_array_elements_text(c.state#>'{fiveAlive,players}') WITH ORDINALITY p(person,n)) players;$before$;
 corrected text:=$after$  SELECT jsonb_object_agg(players.person,CASE WHEN players.person=who::text THEN (c.state#>>ARRAY['fiveAlive','sharedScores',players.idx::text])::bigint ELSE coalesce((SELECT sum((rr.r->>'score')::bigint) FROM jsonb_array_elements(c.state#>ARRAY['fiveAlive','rounds',players.idx::text]) WITH ORDINALITY rr(r,n) WHERE EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=players.person AND e.kind='attempt' AND e.round=rr.n)),0) END) INTO scores
  FROM (SELECT p.person,p.n-1 idx FROM jsonb_array_elements_text(c.state#>'{fiveAlive,players}') WITH ORDINALITY p(person,n)) players;$after$;
BEGIN
 IF position(corrected IN definition)>0 THEN RETURN;END IF;
 IF md5(definition)<>'904f4e166a7436d12b9b68140be278cf' OR position(original IN definition)=0 THEN
  RAISE EXCEPTION 'async_lobby_refresh:unexpected_delayed_home_definition';
 END IF;
 EXECUTE replace(definition,original,corrected);
END
$fix$;
