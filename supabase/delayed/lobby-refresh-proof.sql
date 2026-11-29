-- Read-only installed proof. Run inside BEGIN READ ONLY / ROLLBACK.
DO $proof$
DECLARE who_i uuid; lobby jsonb; home jsonb; c private.delayed_children;
 expected uuid[]; actual uuid[]; player record; expected_score bigint;
 viewers integer:=0; homes integer:=0; five_alive integer:=0;
BEGIN
 FOR who_i IN SELECT organizer FROM private.delayed_matches UNION SELECT opponent FROM private.delayed_matches LOOP
  PERFORM set_config('request.jwt.claim.sub',who_i::text,true);
  lobby:=public.delayed_lobby();
  IF jsonb_typeof(lobby->'matches')<>'array' OR jsonb_typeof(lobby->'serverAt')<>'number' THEN RAISE EXCEPTION 'lobby_proof:invalid_response';END IF;
  SELECT array_agg(m.id ORDER BY m.id) INTO expected FROM private.delayed_matches m
   WHERE who_i IN(m.organizer,m.opponent) AND NOT EXISTS(SELECT FROM private.delayed_removals r WHERE r.match_id=m.id)
   AND (m.status IN('invited','active') OR m.status='settled' AND (NOT EXISTS(SELECT FROM private.delayed_current_finale_seen s WHERE s.match_id=m.id AND s.viewer=who_i) OR NOT private.delayed_reviews_complete(m.id,who_i)));
  SELECT array_agg((value->>'id')::uuid ORDER BY value->>'id') INTO actual FROM jsonb_array_elements(lobby->'matches');
  IF expected IS DISTINCT FROM actual THEN RAISE EXCEPTION 'lobby_proof:missing_or_extra_match';END IF;
  FOR home IN SELECT value FROM jsonb_array_elements(lobby->'matches') LOOP
   IF jsonb_typeof(home->'lineup')<>'array' THEN RAISE EXCEPTION 'lobby_proof:invalid_lineup';END IF;
   homes:=homes+1;
   FOR c IN SELECT * FROM private.delayed_children WHERE match_id=(home->>'id')::uuid AND game_type='five-alive' AND private.delayed_ordered_reviews(delayed_children) LOOP
    five_alive:=five_alive+1;
    FOR player IN SELECT p.id,p.n FROM jsonb_array_elements_text(c.state#>'{fiveAlive,players}') WITH ORDINALITY p(id,n) LOOP
     IF player.id=who_i::text THEN expected_score:=(c.state#>>ARRAY['fiveAlive','sharedScores',(player.n-1)::text])::bigint;
     ELSE
      SELECT coalesce(sum((rr.result->>'score')::bigint),0) INTO expected_score
       FROM jsonb_array_elements(c.state#>ARRAY['fiveAlive','rounds',(player.n-1)::text]) WITH ORDINALITY rr(result,round_number)
       WHERE EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who_i
        WHERE e.child_id=c.id AND e.actor::text=player.id AND e.kind='attempt' AND e.round=rr.round_number);
     END IF;
     IF (SELECT (item->'scores'->>player.id)::bigint FROM jsonb_array_elements(home->'lineup') item WHERE item->>'id'=c.id::text) IS DISTINCT FROM expected_score THEN RAISE EXCEPTION 'lobby_proof:score_disclosure';END IF;
    END LOOP;
   END LOOP;
  END LOOP;
  viewers:=viewers+1;
 END LOOP;
 IF five_alive=0 THEN RAISE EXCEPTION 'lobby_proof:sealed_five_alive_case_missing';END IF;
 PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 IF public.delayed_lobby()->'matches'<>'[]'::jsonb THEN RAISE EXCEPTION 'lobby_proof:outsider_leak';END IF;
 RAISE NOTICE 'PASS: % viewers, % visible homes, % sealed Five Alive projections, exact membership and ACK disclosure',viewers,homes,five_alive;
END
$proof$;
SELECT 'PASS: installed lobby response, exact match membership, Five Alive score disclosure and outsider isolation' AS result;
