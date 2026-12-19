-- Diagnostic only. Run as a single batch. Never install this as a migration.
-- Evaluate the existing delayed parent at the proposed Golf binding boundary.
-- No gameplay endpoints, release flags, existing matches or real funds are touched.
BEGIN;
SET LOCAL lock_timeout='1500ms';
SET LOCAL statement_timeout='12s';
SET LOCAL idle_in_transaction_session_timeout='20s';

-- Permit the synthetic child in this transaction only. Preserve every installed type.
DO $allow$
DECLARE expr text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expr FROM pg_constraint
 WHERE conrelid='private.delayed_children'::regclass AND conname='delayed_children_game_type_check' AND convalidated;
 IF position('hill-country' in expr)=0 THEN
   EXECUTE format('ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check,
     ADD CONSTRAINT delayed_children_game_type_check CHECK (game_type=''hill-country'' OR (%s))',expr);
 END IF;
END $allow$;

CREATE TEMP TABLE observations(scenario text, viewer text, evidence jsonb) ON COMMIT DROP;
CREATE FUNCTION pg_temp.observe(who uuid, parent uuid, child uuid, participant boolean)
RETURNS jsonb LANGUAGE plpgsql AS $reader$
DECLARE evidence jsonb; h jsonb; r jsonb; hist jsonb;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',who::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',who,'role','authenticated')::text,true);
 PERFORM set_config('request.jwt.claim.role','authenticated',true);
 SET LOCAL ROLE authenticated;
 IF auth.uid() IS DISTINCT FROM who OR public.has_role(who,'admin') IS DISTINCT FROM participant
 THEN RAISE EXCEPTION 'incorrect reader identity';END IF;
 SELECT jsonb_build_object(
   'resultRows',(SELECT count(*) FROM public.game_results WHERE game_id=parent),
   'chipRows',(SELECT count(*) FROM public.players WHERE game_id=parent),
   'snapshotRows',(SELECT count(*) FROM public.session_player_snapshots WHERE game_id=parent),
   'transferRows',(SELECT count(*) FROM public.gameplay_transfer_batches WHERE game_id=parent),
   'winnerVisible',EXISTS(SELECT FROM public.game_results WHERE game_id=parent AND winner_username IS NOT NULL),
   'myChipDelta',(SELECT chips FROM public.players WHERE game_id=parent AND user_id=who)
 ) INTO evidence;
 IF participant THEN
   h:=public.delayed_home(parent);
   r:=public.delayed_reviews(child);
   SELECT item INTO hist FROM jsonb_array_elements(public.delayed_history(who,NULL,NULL)) item WHERE item->>'id'=parent::text;
   evidence:=evidence||jsonb_build_object(
    'homeNet',h->'net','homeReceipt',jsonb_typeof(h->'receipt')='object',
    'homeWinner',h#>>'{lineup,0,result,winner}' IS NOT NULL,
    'historyNet',hist->'net','reviewDelta',r#>'{events,0,receipt,opponentDelta}',
    'reviewWinner',r#>>'{events,0,receipt,winner}' IS NOT NULL,
    'reviewSeen',r#>'{events,0,seen}');
 END IF;
 RESET ROLE;
 PERFORM set_config('request.jwt.claim.sub','',true);
 PERFORM set_config('request.jwt.claims','{}',true);
 PERFORM set_config('request.jwt.claim.role','service_role',true);
 RETURN evidence;
END $reader$;

DO $fixture$
DECLARE
 people uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
 g uuid; d uuid; i int; step int; rev bigint; w uuid; reason text; delta int;
 cfg jsonb:='{"game":"hill-country","stake":5,"course":"qualification"}';
 first_receipt jsonb; failed boolean; report jsonb:='[]'; fixture_games uuid[]:='{}';
BEGIN
 BEGIN
 PERFORM set_config('request.jwt.claim.role','service_role',true);
 FOR i IN 1..3 LOOP
  INSERT INTO auth.users(id) VALUES(people[i]);
  UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=people[i];
  UPDATE public.profiles SET is_active=true,username='Golf proof '||people[i] WHERE id=people[i];
  IF i<3 THEN INSERT INTO public.user_roles(user_id,role) VALUES(people[i],'admin');END IF;
 END LOOP;
 FOR step IN 1..3 LOOP
  g:=gen_random_uuid();d:=gen_random_uuid();fixture_games:=array_append(fixture_games,g);
  w:=people[step];IF step=3 THEN w:=NULL; END IF;
  reason:=CASE WHEN w IS NULL THEN 'draw' ELSE 'normal' END;
  delta:=CASE step WHEN 1 THEN 5 WHEN 2 THEN -5 ELSE 0 END;
  INSERT INTO private.delayed_matches(id,organizer,opponent,status,real_money,offer,offer_hash,accepted_at)
   VALUES(g,people[1],people[2],'active',false,jsonb_build_array(cfg),md5(cfg::text),clock_timestamp());
  INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config)
   VALUES(d,g,1,'hill-country',5,cfg) RETURNING revision INTO rev;
  failed:=false;
  BEGIN
   PERFORM private.delayed_record_outcome(d,rev,'normal',people[3],'{}');
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'delayed:invalid_outcome' THEN RAISE;END IF;failed:=true;END;
  IF NOT failed THEN RAISE EXCEPTION 'outsider won';END IF;
  first_receipt:=private.delayed_record_outcome(d,rev,reason,w,'{}');
  IF private.delayed_record_outcome(d,rev,reason,w,'{}') IS DISTINCT FROM first_receipt THEN RAISE EXCEPTION 'replay mismatch';END IF;
  PERFORM private.delayed_finalize(g);
  SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;
  IF NOT (SELECT count(*)=2 AND sum(chips)=0 AND
       bool_and(chips=CASE user_id WHEN people[1] THEN delta WHEN people[2] THEN -delta END)
       FROM public.players WHERE game_id=g)
    OR NOT (SELECT count(*)=2 AND bool_and(s.chips=p.chips) FROM public.session_player_snapshots s
        JOIN public.players p ON p.id=s.player_id AND p.game_id=s.game_id WHERE s.game_id=g)
    OR (SELECT count(*) FROM public.game_results WHERE game_id=g)<>1
    OR (SELECT count(*) FROM public.gameplay_transfer_batches WHERE game_id=g AND unmatched_deltas='{}')<>abs(sign(delta))
    OR EXISTS(SELECT FROM public.player_transactions WHERE source_game_id=g)
    OR NOT EXISTS(SELECT FROM public.games WHERE id=g AND NOT real_money AND status='session_ended')
    OR EXISTS(SELECT FROM private.delayed_review_seen s JOIN private.delayed_review_events e ON e.id=s.event_id WHERE e.match_id=g)
  THEN RAISE EXCEPTION 'settlement or unopened fixture invalid';END IF;
  FOR i IN 1..3 LOOP
   report:=report||jsonb_build_array(jsonb_build_object(
     'scenario',(ARRAY['organizer wins','opponent wins','draw'])[step],
     'viewer',(ARRAY['organizer','opponent','unrelated'])[i],
     'evidence',pg_temp.observe(people[i],g,d,i<3)));
  END LOOP;
  IF private.delayed_record_outcome(d,rev,reason,w,'{}') IS DISTINCT FROM first_receipt
     OR (SELECT count(*) FROM public.game_results WHERE game_id=g)<>1 THEN RAISE EXCEPTION 'late replay';END IF;
 END LOOP;
 RAISE SQLSTATE 'PT901' USING MESSAGE='unwind Golf fixtures';
 EXCEPTION WHEN SQLSTATE 'PT901' THEN
   IF SQLERRM<>'unwind Golf fixtures' OR jsonb_array_length(report)<>9 THEN RAISE;END IF;
 END;
 IF EXISTS(SELECT FROM auth.users WHERE id=ANY(people))
 OR EXISTS(SELECT FROM public.user_roles WHERE user_id=ANY(people))
 OR EXISTS(SELECT FROM private.delayed_matches WHERE id=ANY(fixture_games))
 OR EXISTS(SELECT FROM private.delayed_children WHERE match_id=ANY(fixture_games))
 OR EXISTS(SELECT FROM private.delayed_outcomes WHERE match_id=ANY(fixture_games))
 OR EXISTS(SELECT FROM private.delayed_settlements WHERE match_id=ANY(fixture_games))
 OR EXISTS(SELECT FROM public.games WHERE id=ANY(fixture_games))
 OR EXISTS(SELECT FROM public.players WHERE game_id=ANY(fixture_games))
 OR EXISTS(SELECT FROM public.game_results WHERE game_id=ANY(fixture_games))
 OR EXISTS(SELECT FROM public.session_player_snapshots WHERE game_id=ANY(fixture_games))
 OR EXISTS(SELECT FROM public.gameplay_transfer_batches WHERE game_id=ANY(fixture_games))
 OR EXISTS(SELECT FROM public.player_transactions WHERE source_game_id=ANY(fixture_games))
 THEN RAISE EXCEPTION 'fixture cleanup failed';END IF;
 INSERT INTO observations SELECT * FROM jsonb_to_recordset(report) AS x(scenario text,viewer text,evidence jsonb);
END $fixture$;
SELECT scenario,viewer,evidence FROM observations ORDER BY scenario,viewer;
ROLLBACK;
