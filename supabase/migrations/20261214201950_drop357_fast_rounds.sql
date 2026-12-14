-- 357 Drop v7. Only new games can capture Fast. Existing games stay enforced.
CREATE SCHEMA drop357_fast;
REVOKE ALL ON SCHEMA drop357_fast FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE drop357_fast.actors (
 child uuid NOT NULL REFERENCES private.delayed_children(id),
 actor uuid NOT NULL, PRIMARY KEY(child,actor)
);
CREATE TABLE drop357_fast.rounds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 child uuid, arcade_run uuid REFERENCES private.arcade_runs(id), actor uuid NOT NULL, segment bigint NOT NULL,
 CHECK (num_nonnulls(child,arcade_run)=1),
 initial jsonb NOT NULL, secret text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32),'base64'),
 actions jsonb, saved_board jsonb, receipt jsonb,
 FOREIGN KEY(child,actor) REFERENCES drop357_fast.actors(child,actor),
 UNIQUE(arcade_run,actor,segment), UNIQUE(child,actor,segment)
);

-- Called only after normal Start/intro recovery. Do not convert a played board.
CREATE FUNCTION drop357_fast.admit(c_id uuid, who uuid) RETURNS uuid
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE r jsonb; b jsonb; k uuid;
BEGIN
 IF NOT EXISTS(SELECT FROM drop357_fast.actors WHERE child=c_id AND actor=who) THEN RETURN NULL; END IF;
 r:=public.delayed_sealed_load(c_id,who); b:=r#>'{state,board}';
 IF r->>'game_type' IS DISTINCT FROM '357-drop' OR r->>'actor' IS DISTINCT FROM who::text
    OR r->'config' IS DISTINCT FROM private.drop357_v7_rules() OR (r->>'held')::boolean
    OR (r->>'terminal')::boolean OR clock_timestamp()>=(r->>'expires_at')::timestamptz
    OR b->>'phase' IS DISTINCT FROM 'playing'
    OR b->>'runId' IS DISTINCT FROM c_id::text||':'||who::text
 THEN RETURN NULL; END IF;
 SELECT id INTO k FROM drop357_fast.rounds
 WHERE child=c_id AND actor=who AND segment=(r->>'segment')::bigint
   AND coalesce(saved_board,initial)=b AND receipt IS NULL;
 IF FOUND THEN RETURN k; END IF;
 IF (b->>'placements')::int<>0 OR (b->>'cursor')::int<>1 THEN RETURN NULL; END IF;
 INSERT INTO drop357_fast.rounds(child,actor,segment,initial)
 VALUES(c_id,who,(r->>'segment')::bigint,b) ON CONFLICT(child,actor,segment) DO NOTHING;
 SELECT id INTO STRICT k FROM drop357_fast.rounds WHERE child=c_id AND actor=who AND segment=(r->>'segment')::bigint AND initial=b;
 RETURN k;
END $$;

-- Both round adapters replay the same untrusted ordered intent format.
CREATE FUNCTION drop357_fast.validated_moves(journal jsonb) RETURNS SETOF jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE move jsonb;
BEGIN
 IF jsonb_typeof(journal) IS DISTINCT FROM 'array' OR jsonb_array_length(journal) NOT BETWEEN 1 AND 17
 THEN RAISE EXCEPTION '357:journal_length'; END IF;
 FOR move IN SELECT value FROM jsonb_array_elements(journal) LOOP
   IF jsonb_typeof(move) IS DISTINCT FROM 'object' OR NOT (move ?& ARRAY['type','items'])
      OR move-ARRAY['type','items'] <> '{}'::jsonb OR jsonb_typeof(move->'type') IS DISTINCT FROM 'string'
      OR move->>'type' NOT IN ('place','pass','carry') OR jsonb_typeof(move->'items') IS DISTINCT FROM 'array'
   THEN RAISE EXCEPTION '357:invalid_intent'; END IF;
   IF jsonb_array_length(move->'items')>3 OR EXISTS(SELECT FROM jsonb_array_elements(move->'items') x
      WHERE jsonb_typeof(x)<>'number' OR x::text !~ '^[0-6]$') THEN RAISE EXCEPTION '357:invalid_items'; END IF;
   RETURN NEXT move;
 END LOOP;
END $$;

-- Called with the round locked. Only a strictly extending prefix can change the board.
-- Old checkpoints may arrive after the next award, the final receipt or expiry.
CREATE FUNCTION drop357_fast.prior_reply(frozen drop357_fast.rounds, journal jsonb, is_final boolean)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE accepted int:=coalesce(jsonb_array_length(frozen.actions),0); n int;
BEGIN
 IF is_final AND frozen.receipt IS NOT NULL THEN
   IF frozen.actions IS DISTINCT FROM journal THEN RAISE EXCEPTION '357:journal_conflict'; END IF;
   RETURN frozen.receipt;
 END IF;
 IF jsonb_typeof(journal) IS DISTINCT FROM 'array' OR jsonb_array_length(journal) NOT BETWEEN 1 AND 17
 THEN RAISE EXCEPTION '357:journal_length'; END IF;
 n:=jsonb_array_length(journal);
 IF EXISTS(SELECT FROM generate_series(0,least(n,accepted)-1) i WHERE journal->i <> frozen.actions->i)
 THEN RAISE EXCEPTION '357:journal_conflict'; END IF;
 IF n<=accepted THEN
   IF is_final THEN RAISE EXCEPTION '357:incomplete_round'; END IF;
   RETURN jsonb_build_object('roundId',frozen.id,'ack',accepted);
 END IF;
 IF frozen.receipt IS NOT NULL THEN RAISE EXCEPTION '357:round_complete'; END IF;
 RETURN NULL;
END $$;

-- A checkpoint must end on the action that actually scores 3s or 5s.
-- This includes a carry into an otherwise full lane.
CREATE FUNCTION drop357_fast.require_boundary(is_final boolean, finished boolean, prior jsonb, board jsonb)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF is_final THEN
   IF finished IS NOT TRUE THEN RAISE EXCEPTION '357:incomplete_round'; END IF;
 ELSIF finished IS NOT FALSE OR NOT EXISTS (
   SELECT FROM generate_series(0,1) i
   WHERE prior->'laneResults'->i='null'::jsonb AND jsonb_typeof(board->'laneResults'->i)='object'
 ) THEN RAISE EXCEPTION '357:invalid_checkpoint'; END IF;
END $$;

CREATE FUNCTION drop357_fast.save_checkpoint(round_key uuid, journal jsonb, board jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 UPDATE drop357_fast.rounds SET actions=journal,saved_board=board WHERE id=round_key;
 RETURN jsonb_build_object('roundId',round_key,'ack',jsonb_array_length(journal));
END $$;

CREATE FUNCTION drop357_fast.finish(c_id uuid, who uuid, round_key uuid, journal jsonb, is_final boolean DEFAULT true)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE frozen drop357_fast.rounds; r jsonb; step jsonb; move jsonb; committed jsonb;
        initial_board jsonb; prior jsonb; at_ms bigint; response jsonb; finished boolean:=false;
BEGIN
 -- Use the same lock order as sealed commit, including the stable request ID.
 PERFORM pg_advisory_xact_lock_shared(731907241);
 PERFORM pg_advisory_xact_lock(hashtextextended(who::text||round_key::text,319));
 PERFORM 1 FROM private.delayed_matches WHERE id=(SELECT match_id FROM private.delayed_children WHERE id=c_id) FOR UPDATE;
 PERFORM 1 FROM private.delayed_children WHERE id=c_id FOR UPDATE;
 SELECT * INTO STRICT frozen FROM drop357_fast.rounds
 WHERE id=round_key AND child=c_id AND actor=who FOR UPDATE;
 r:=public.delayed_sealed_load(c_id,who);
 response:=drop357_fast.prior_reply(frozen,journal,is_final);
 IF response IS NOT NULL THEN RETURN response; END IF;
 initial_board:=r#>'{state,board}'; at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF r->>'game_type' IS DISTINCT FROM '357-drop' OR r->>'actor' IS DISTINCT FROM who::text
    OR (r->>'held')::boolean OR (r->>'terminal')::boolean OR (r->>'segment')::bigint<>frozen.segment
    OR initial_board IS DISTINCT FROM coalesce(frozen.saved_board,frozen.initial) THEN RAISE EXCEPTION '357:round_changed'; END IF;
 IF at_ms >= least((initial_board->>'deadline')::bigint,extract(epoch FROM (r->>'expires_at')::timestamptz)*1000)
 THEN RAISE EXCEPTION '357:expired'; END IF;
 r:=jsonb_set(r,'{server_at}',to_jsonb(at_ms));
 FOR move IN SELECT value FROM drop357_fast.validated_moves(journal) WITH ORDINALITY AS m(value,idx)
             WHERE idx>coalesce(jsonb_array_length(frozen.actions),0) ORDER BY idx LOOP
   IF finished THEN RAISE EXCEPTION '357:round_complete'; END IF;
   prior:=r#>'{state,board}';
   step:=private.delayed_sealed_board_transition(r,move);
   finished:=(step->>'advanced')::boolean;
   r:=jsonb_set(r,'{state}',step->'state');
 END LOOP;
 PERFORM drop357_fast.require_boundary(is_final,finished,prior,r#>'{state,board}');
 committed:=public.delayed_sealed_commit(c_id,who,(r->>'revision')::bigint,r->'state','action',at_ms,finished,
    CASE WHEN is_final THEN frozen.id ELSE gen_random_uuid() END,
    jsonb_build_object('protocol','drop357-fast/1','round',frozen.id,'actions',journal,
       'segment',frozen.segment,'revision',r->'revision','child',c_id));
 IF committed->>'outcome' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION '357:commit_conflict'; END IF;
 IF NOT is_final THEN RETURN drop357_fast.save_checkpoint(round_key,journal,r#>'{state,board}'); END IF;
 response:=jsonb_build_object('roundId',frozen.id,'actions',journal,'acceptedAt',at_ms,
    'roundScore',r#>'{state,attempts,-1,score}','result',r#>'{state,attempts,-1,board,result}');
 UPDATE drop357_fast.rounds SET actions=journal,receipt=response WHERE id=frozen.id;
 RETURN response;
END $$;

CREATE SCHEMA drop357_play;
REVOKE ALL ON SCHEMA drop357_play FROM PUBLIC;

CREATE TABLE drop357_play.setting (
  singleton boolean PRIMARY KEY CHECK (singleton),
  mode text NOT NULL CHECK (mode IN ('server_enforced', 'friendly_fast')),
  revision bigint NOT NULL CHECK (revision >= 0)
);
INSERT INTO drop357_play.setting VALUES (true, 'server_enforced', 0);

CREATE FUNCTION public.drop357_play_default(p_mode text DEFAULT NULL, p_revision bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE saved drop357_play.setting;
BEGIN
  PERFORM private.require_account_enabled(auth.uid());
  IF NOT EXISTS (SELECT FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION '357:admin_required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO STRICT saved FROM drop357_play.setting WHERE singleton FOR UPDATE;
  IF p_mode IS NOT NULL THEN
    IF p_mode NOT IN ('friendly_fast', 'server_enforced') THEN RAISE EXCEPTION '357:invalid_mode'; END IF;
    IF saved.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION '357:settings_changed'; END IF;
    UPDATE drop357_play.setting SET mode = p_mode, revision = revision + 1
      WHERE singleton RETURNING * INTO saved;
  END IF;
  RETURN jsonb_build_object('mode', saved.mode, 'revision', saved.revision);
END $$;

CREATE TABLE drop357_play.captures (
  kind text NOT NULL CHECK (kind IN ('async', 'arcade')),
  game_id uuid NOT NULL,
  mode text NOT NULL CHECK (mode IN ('server_enforced', 'friendly_fast')),
  setting_revision bigint NOT NULL,
  PRIMARY KEY (kind, game_id)
);
CREATE FUNCTION drop357_play.immutable_capture() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  RAISE EXCEPTION '357:immutable_mode';
END $$;
CREATE TRIGGER immutable_capture BEFORE UPDATE OR DELETE ON drop357_play.captures
FOR EACH ROW EXECUTE FUNCTION drop357_play.immutable_capture();

CREATE FUNCTION drop357_play.capture() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  selected drop357_play.setting;
  kind text := TG_ARGV[0];
  parent private.delayed_matches;
  mode text := 'server_enforced';
BEGIN
  -- Concurrent creations can share the lock. An admin change serializes with
  -- the entire create transaction, including an invitation with several children.
  SELECT * INTO STRICT selected FROM drop357_play.setting WHERE singleton FOR SHARE;
  IF kind = 'async' THEN
    SELECT * INTO STRICT parent FROM private.delayed_matches WHERE id = NEW.match_id;
    IF parent.policy_version = 'delayed/sealed/1' AND NEW.config = private.drop357_v7_rules() THEN
      mode := selected.mode;
      IF mode = 'friendly_fast' THEN
        INSERT INTO drop357_fast.actors VALUES (NEW.id, parent.organizer), (NEW.id, parent.opponent);
      END IF;
    END IF;
  ELSIF kind = 'arcade' AND NEW.ruleset = '357-drop/7' AND NEW.config = private.drop357_v7_rules() THEN
    mode := selected.mode;
  END IF;
  INSERT INTO drop357_play.captures VALUES (kind, NEW.id, mode, selected.revision);
  RETURN NULL;
END $$;
CREATE TRIGGER drop357_fast_child_created AFTER INSERT ON private.delayed_children
FOR EACH ROW WHEN (NEW.game_type = '357-drop') EXECUTE FUNCTION drop357_play.capture('async');
CREATE TRIGGER drop357_fast_run_created AFTER INSERT ON private.arcade_runs
FOR EACH ROW WHEN (NEW.game = '357-drop') EXECUTE FUNCTION drop357_play.capture('arcade');

-- Old identities have no capture. Reading them never consults the current default.
CREATE FUNCTION drop357_play.captured_mode(p_kind text, p_game_id uuid) RETURNS text
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce((SELECT mode FROM drop357_play.captures
    WHERE kind = p_kind AND game_id = p_game_id), 'server_enforced');
$$;
REVOKE ALL ON ALL TABLES IN SCHEMA drop357_play FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA drop357_play FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.drop357_play_default(text, bigint) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.drop357_play_default(text, bigint) TO authenticated;

CREATE FUNCTION drop357_fast.arcade_admit(run_id uuid, who uuid) RETURNS uuid
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  run private.arcade_runs;
  board jsonb;
  round_key uuid;
BEGIN
  PERFORM private.require_account_enabled(who);
  IF NOT private.arcade_allowed(who) THEN RAISE EXCEPTION 'arcade:forbidden'; END IF;
  SELECT * INTO STRICT run FROM private.arcade_runs
    WHERE id=run_id AND user_id=who AND game='357-drop' FOR UPDATE;
  board := run.state;
  IF drop357_play.captured_mode('arcade',run_id) <> 'friendly_fast'
     OR run.status <> 'active' OR run.config IS DISTINCT FROM private.drop357_v7_rules()
     OR board->>'phase' IS DISTINCT FROM 'playing'
     OR (board->>'deadline')::bigint <= floor(extract(epoch FROM clock_timestamp())*1000)
  THEN RETURN NULL; END IF;
  SELECT id INTO round_key FROM drop357_fast.rounds
    WHERE arcade_run=run_id AND actor=who AND segment=(board->>'round')::int
      AND coalesce(saved_board,initial)=board AND receipt IS NULL;
  IF FOUND THEN RETURN round_key; END IF;
  IF (board->>'placements')::int<>0 OR (board->>'cursor')::int<>1 THEN RETURN NULL; END IF;
  INSERT INTO drop357_fast.rounds(arcade_run,actor,segment,initial)
    VALUES(run_id,who,(board->>'round')::int,board)
    ON CONFLICT(arcade_run,actor,segment) DO NOTHING;
  SELECT id INTO STRICT round_key FROM drop357_fast.rounds
    WHERE arcade_run=run_id AND actor=who AND segment=(board->>'round')::int AND initial=board;
  RETURN round_key;
END $$;

CREATE FUNCTION drop357_fast.arcade_finish(run_id uuid, who uuid, round_key uuid, journal jsonb, is_final boolean DEFAULT true)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  run private.arcade_runs;
  frozen drop357_fast.rounds;
  prior jsonb;
  board jsonb;
  move jsonb;
  at_ms bigint;
  committed jsonb;
  saved_reply jsonb;
BEGIN
  PERFORM private.require_account_enabled(who);
  IF NOT private.arcade_allowed(who) THEN RAISE EXCEPTION 'arcade:forbidden'; END IF;
  SELECT * INTO STRICT run FROM private.arcade_runs
    WHERE id=run_id AND game='357-drop' AND user_id=who FOR UPDATE;
  SELECT * INTO STRICT frozen FROM drop357_fast.rounds
    WHERE id=round_key AND arcade_run=run_id AND actor=who FOR UPDATE;
  saved_reply:=drop357_fast.prior_reply(frozen,journal,is_final);
  IF saved_reply IS NOT NULL THEN RETURN saved_reply; END IF;
  board := run.state;
  IF run.status <> 'active' OR run.ruleset <> '357-drop/7' OR board IS DISTINCT FROM coalesce(frozen.saved_board,frozen.initial) THEN
    RAISE EXCEPTION '357:round_changed';
  END IF;
  at_ms := floor(extract(epoch FROM clock_timestamp())*1000);
  IF at_ms >= (board->>'deadline')::bigint THEN RAISE EXCEPTION '357:expired'; END IF;
  FOR move IN SELECT value FROM drop357_fast.validated_moves(journal) WITH ORDINALITY AS m(value,idx)
              WHERE idx>coalesce(jsonb_array_length(frozen.actions),0) ORDER BY idx LOOP
    prior:=board;
    board := private.drop357_v4_action(board,move->>'type',
      ARRAY(SELECT value::integer FROM jsonb_array_elements_text(move->'items')),at_ms);
  END LOOP;
  PERFORM drop357_fast.require_boundary(is_final,coalesce(board#>>'{result,reason}'='filled',false),prior,board);
  committed := public.arcade_commit(who,run_id,run.revision,board,(board->>'deadline')::bigint,
    CASE WHEN is_final THEN round_key ELSE gen_random_uuid() END,
    jsonb_build_array('drop357-fast/1',run_id,round_key,journal)::text,NULL);
  IF committed->>'outcome' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION '357:commit_conflict'; END IF;
  IF NOT is_final THEN RETURN drop357_fast.save_checkpoint(round_key,journal,board); END IF;
  saved_reply := jsonb_build_object('roundId',round_key,'actions',journal,'acceptedAt',at_ms,
    'roundScore',board#>'{result,roundScore}','result',board->'result');
  UPDATE drop357_fast.rounds SET actions=journal,receipt=saved_reply WHERE id=round_key;
  RETURN saved_reply;
END $$;

-- Preserve each canonical step implementation. Legacy clients cannot mix a
-- per-card command into an admitted local journal. Starts, expiry and abandon
-- still use those owners. Stop if either reviewed definition has changed.
DO $guard$
DECLARE f regprocedure; original text; marker text; replacement text;
BEGIN
 f:='public.delayed_sealed_board_step(uuid,uuid,uuid,bigint,bigint,jsonb)'::regprocedure;
 original:=replace(pg_get_functiondef(f),chr(13),'');
 marker:=' r:=public.delayed_sealed_load(p_child,p_actor,p_request);';
 IF md5(original)<>'7d1748058c5c8bab621462ec68a4d395' OR strpos(original,marker)=0 THEN
   RAISE EXCEPTION '357:async_authority_changed';
 END IF;
 replacement:=marker||$step$
 IF r->>'game_type'='357-drop' AND p_intent->>'type' IN ('place','carry','pass')
   AND drop357_play.captured_mode('async',p_child)='friendly_fast'
 THEN RAISE EXCEPTION 'delayed:357_journal_required'; END IF;$step$;
 EXECUTE replace(original,marker,replacement);
 f:='public.arcade_drop357_step(uuid,uuid,bigint,text,uuid,text,integer[],uuid)'::regprocedure;
 original:=replace(pg_get_functiondef(f),chr(13),'');
 marker:=' IF run.ruleset=''357-drop/1'' THEN';
 IF md5(original)<>'51f50004b6e09aa78a1902e96cd0151f' OR strpos(original,marker)=0 THEN
   RAISE EXCEPTION '357:arcade_authority_changed';
 END IF;
 replacement:=$step$ IF p_action IN ('place','carry','pass') AND drop357_play.captured_mode('arcade',p_run)='friendly_fast'
 THEN RAISE EXCEPTION 'arcade:357_journal_required'; END IF;
$step$||marker;
 EXECUTE replace(original,marker,replacement);
END $guard$;

-- Only the authenticated application server may issue a deal or replay moves.
-- The server encrypts the opening before responding to the browser.
CREATE FUNCTION public.drop357_fast_round(p_kind text,p_id uuid,p_actor uuid,p_op text,
 p_round uuid DEFAULT NULL,p_actions jsonb DEFAULT NULL,p_board text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE k uuid; saved drop357_fast.rounds; receipts jsonb;
BEGIN
 IF p_actor IS NULL OR p_id IS NULL OR p_kind NOT IN ('async','arcade') OR p_kind IS NULL
 THEN RAISE EXCEPTION '357:invalid_scope'; END IF;
 IF drop357_play.captured_mode(p_kind,p_id)<>'friendly_fast' THEN
    IF p_op='state' THEN RETURN NULL; END IF;
    RAISE EXCEPTION '357:wrong_mode';
 END IF;
 PERFORM private.require_account_enabled(p_actor);
 IF p_kind='async' THEN
   IF NOT EXISTS(SELECT FROM drop357_fast.actors WHERE child=p_id AND actor=p_actor)
   THEN RAISE EXCEPTION '357:unauthorized'; END IF;
 ELSIF NOT private.arcade_allowed(p_actor) OR NOT EXISTS(
    SELECT FROM private.arcade_runs WHERE id=p_id AND user_id=p_actor AND game='357-drop')
 THEN RAISE EXCEPTION '357:unauthorized'; END IF;
 IF p_op IN ('checkpoint','finish') THEN
   IF p_kind='async' THEN RETURN drop357_fast.finish(p_id,p_actor,p_round,p_actions,p_op='finish'); END IF;
   RETURN drop357_fast.arcade_finish(p_id,p_actor,p_round,p_actions,p_op='finish');
 END IF;
 IF p_op='open' OR (p_op='state' AND p_board IS NOT NULL) THEN
   k:=CASE WHEN p_kind='async' THEN drop357_fast.admit(p_id,p_actor)
           ELSE drop357_fast.arcade_admit(p_id,p_actor) END;
   SELECT * INTO saved FROM drop357_fast.rounds WHERE id=k AND actor=p_actor AND receipt IS NULL;
   IF NOT FOUND OR (saved.initial->>'deadline')::bigint<=floor(extract(epoch FROM clock_timestamp())*1000)
     OR (p_board IS NOT NULL AND saved.initial->>'roundId' IS DISTINCT FROM p_board)
   THEN RAISE EXCEPTION '357:round_unavailable'; END IF;
 END IF;
 IF p_op='open' AND p_round=k THEN
   RETURN jsonb_build_object('id',k,'secret',saved.secret,'segment',saved.segment,
    'actions',coalesce(saved.actions,'[]'::jsonb),'initial_board',jsonb_build_object(
     'id',k,'child',p_id,'actor',p_actor,'board',private.delayed_drop357_visible(saved.initial),
     'deck',saved.initial->'deck','rules',saved.initial->'config'));
 ELSIF p_op='state' THEN
   SELECT jsonb_agg(jsonb_build_object('roundId',id,'actions',actions) ORDER BY segment) INTO receipts
   FROM drop357_fast.rounds WHERE actor=p_actor AND receipt IS NOT NULL AND
    ((p_kind='async' AND child=p_id) OR (p_kind='arcade' AND arcade_run=p_id));
   RETURN jsonb_build_object('fastRound',k,'verifiedRounds',receipts);
 END IF;
 RAISE EXCEPTION '357:round_unavailable';
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA drop357_fast FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA drop357_fast FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.drop357_fast_round(text,uuid,uuid,text,uuid,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.drop357_fast_round(text,uuid,uuid,text,uuid,jsonb,text) TO service_role;
NOTIFY pgrst,'reload schema';
