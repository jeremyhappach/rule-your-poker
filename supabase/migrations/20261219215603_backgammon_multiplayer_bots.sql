-- Multiplayer only. The existing rules, human authorization and settlement
-- remain authoritative. Bot games require an explicitly play-money table.
SET LOCAL lock_timeout='900ms';
ALTER TABLE public.game_defaults ADD COLUMN backgammon_bot_difficulty text NOT NULL DEFAULT 'medium'
 CHECK (backgammon_bot_difficulty IN ('easy','medium','expert'));
ALTER TABLE private.backgammon_release ADD COLUMN bots_enabled boolean NOT NULL DEFAULT false,
 ADD COLUMN bot_tick timestamptz;
CREATE INDEX backgammon_bot_pending ON private.backgammon_matches (dealer_game_id)
 WHERE NOT finished AND settlement IS NULL AND state ? 'bot';

-- The worker runs even while admission is closed. Games already accepted
-- must still be able to finish. Only new admissions require a recent tick.
CREATE FUNCTION private.bg_bot_ready() RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT FROM private.backgammon_release WHERE singleton AND bots_enabled
  AND bot_tick>statement_timestamp()-interval '45 seconds')
$$;

-- Use the mover's perspective. Fewer pips, checkers off and hits are good.
-- Medium builds points. Expert also evaluates primes, anchors, direct
-- return shots and the strength of each home board.
CREATE FUNCTION private.bg_bot_value(b int[], level_i text) RETURNS int
 LANGUAGE plpgsql IMMUTABLE STRICT SET search_path='' AS $$
DECLARE
 score int:=25*(b[26]-b[25]); left_i int:=b[25]; last_i int:=0;
 home int:=0; enemy_home int:=0; streak int:=0; exposure int:=0;
BEGIN
 FOR i IN 1..24 LOOP
  IF b[i]>0 THEN
   left_i:=left_i+b[i];last_i:=i;score:=score-i*b[i];
  ELSE score:=score-(25-i)*b[i];END IF;
  IF level_i='easy' THEN CONTINUE;END IF;
  IF b[i]>=2 THEN
   streak:=streak+1;
   IF i<=6 THEN home:=home+1;END IF;
   score:=score+CASE WHEN i<=6 THEN 6 ELSE 3 END;
   IF level_i='expert' THEN
    score:=score+2*least(4,streak-1)-greatest(0,b[i]-3);
    IF i>=19 THEN score:=score+3;END IF;
   END IF;
  ELSE
   streak:=0;
   IF b[i]=1 THEN
    IF level_i='medium' THEN score:=score-2;
    ELSE
     IF i<=6 AND b[26]>0 THEN exposure:=exposure+1;END IF;
     FOR j IN greatest(1,i-6)..i-1 LOOP
      IF b[j]<0 THEN exposure:=exposure+1;END IF;
     END LOOP;
    END IF;
   ELSIF i>=19 AND b[i]<=-2 THEN enemy_home:=enemy_home+1;
   END IF;
  END IF;
 END LOOP;
 IF left_i=0 THEN RETURN 100000;END IF;
 score:=score+5*(15-left_i)+6*b[26];
 IF level_i='expert' THEN
  score:=score+home*b[26]*3-exposure*(3+enemy_home)-last_i/3;
 END IF;
 RETURN score;
END $$;

CREATE FUNCTION private.bg_bot_intent(s jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE actor_i int:=private.bg_actor(s);phase_i text:=s->>'phase';level_i text:=s#>>'{bot,difficulty}';
 b int[];dice int[];play jsonb;edge int;action_i text;
BEGIN
 IF s->>'mode' IS DISTINCT FROM 'live' OR s#>>'{bot,version}' IS DISTINCT FROM 'backgammon-bot/1'
  OR coalesce(level_i,'') NOT IN ('easy','medium','expert')
  OR s#>>ARRAY['players',actor_i::text,'isBot'] IS DISTINCT FROM 'true'
 THEN RAISE EXCEPTION 'backgammon:bot_identity';END IF;
 SELECT array_agg(x::int ORDER BY i) INTO b FROM jsonb_array_elements_text(s->'board') WITH ORDINALITY el(x,i);
 IF actor_i=1 THEN b:=private.bg_flip(b);END IF;
 IF phase_i='rolled' THEN
  SELECT array_agg(x::int ORDER BY i) INTO dice FROM jsonb_array_elements_text(s->'dice') WITH ORDINALITY el(x,i);
  -- Equivalent paths have the same board. Evaluate each position only once.
  WITH positions AS MATERIALIZED (
   SELECT DISTINCT ON (after_board) steps,after_board FROM private.bg_plays(b,dice) ORDER BY after_board,steps
  )
  SELECT steps INTO STRICT play FROM positions
  ORDER BY private.bg_bot_value(after_board,level_i) DESC,steps LIMIT 1;
  RETURN jsonb_build_object('type','play','steps',play);
 END IF;
 edge:=private.bg_bot_value(b,level_i)-private.bg_bot_value(private.bg_flip(b),level_i);
 IF phase_i='offer' THEN
  action_i:=CASE WHEN edge < (CASE level_i WHEN 'easy' THEN -100 WHEN 'medium' THEN -72 ELSE -60 END)
   THEN 'drop' ELSE 'take' END;
 ELSIF phase_i='roll' THEN
  action_i:=CASE WHEN (s->>'cube')::int<(s#>>'{rules,liveCubeCap}')::int
    AND coalesce((s->>'owner')::int,actor_i)=actor_i
    AND edge>=(CASE level_i WHEN 'easy' THEN 80 WHEN 'medium' THEN 54 ELSE 40 END)
   THEN 'double' ELSE 'roll' END;
 ELSE RAISE EXCEPTION 'backgammon:bot_phase';END IF;
 RETURN jsonb_build_object('type',action_i);
END $$;

-- Same lock order as backgammon_turn. A stale wake or a concurrent
-- request cannot advance a second move for the same revision.
CREATE FUNCTION private.bg_bot_step(dealer_i uuid, expected_revision bigint) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m private.backgammon_matches;g public.games;actor_i jsonb;intent jsonb;next_state jsonb;
BEGIN
 SELECT * INTO m FROM private.backgammon_matches WHERE dealer_game_id=dealer_i;
 IF NOT FOUND OR m.revision IS DISTINCT FROM expected_revision THEN RETURN false;END IF;
 PERFORM 1 FROM public.rounds WHERE id=m.round_id AND game_id=m.game_id AND dealer_game_id=dealer_i
  AND status<>'completed' FOR UPDATE SKIP LOCKED;
 IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO g FROM public.games WHERE id=m.game_id FOR UPDATE SKIP LOCKED;
 IF NOT FOUND OR g.real_money IS DISTINCT FROM false OR g.is_paused OR g.status IS DISTINCT FROM 'in_progress'
  OR g.game_type IS DISTINCT FROM 'backgammon' OR g.current_game_uuid IS DISTINCT FROM dealer_i
 THEN RETURN false;END IF;
 SELECT * INTO m FROM private.backgammon_matches WHERE dealer_game_id=dealer_i AND game_id=g.id
  AND revision=expected_revision AND NOT finished AND settlement IS NULL AND state ? 'bot' FOR UPDATE SKIP LOCKED;
 IF NOT FOUND THEN RETURN false;END IF;
 actor_i:=m.state->'players'->private.bg_actor(m.state);
 IF actor_i->>'isBot' IS DISTINCT FROM 'true' OR actor_i->>'id' IS DISTINCT FROM m.state#>>'{bot,playerId}'
  OR m.state#>>'{identity,roundId}' IS DISTINCT FROM m.round_id::text
  OR m.state#>>'{identity,dealerGameId}' IS DISTINCT FROM dealer_i::text
  OR m.state#>>'{identity,sessionId}' IS DISTINCT FROM g.id::text
  OR NOT EXISTS(SELECT FROM public.players WHERE game_id=g.id AND id=(actor_i->>'id')::uuid
    AND user_id=(actor_i->>'userId')::uuid AND is_bot AND status='active')
 THEN RETURN false;END IF;
 intent:=private.bg_bot_intent(m.state);
 next_state:=private.bg_reduce(m.state,intent);
 INSERT INTO private.backgammon_requests(mode,match_id,request_id,actor,revision,intent)
 VALUES('live',dealer_i,gen_random_uuid(),(actor_i->>'userId')::uuid,expected_revision,intent);
 UPDATE private.backgammon_matches SET state=next_state,revision=revision+1 WHERE dealer_game_id=dealer_i;
 IF next_state->>'phase'='complete' THEN PERFORM private.backgammon_settle(dealer_i);END IF;
 RETURN true;
END $$;

CREATE FUNCTION private.bg_drive_bots() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item record;
BEGIN
 FOR item IN
  SELECT m.dealer_game_id,m.revision FROM private.backgammon_matches m JOIN public.games g ON g.id=m.game_id
  WHERE NOT m.finished AND m.settlement IS NULL AND m.state ? 'bot'
   AND g.real_money IS FALSE AND NOT g.is_paused AND g.status='in_progress' AND g.current_game_uuid=m.dealer_game_id
   AND m.state->'players'->private.bg_actor(m.state)->>'isBot'='true'
  ORDER BY m.revision,m.dealer_game_id LIMIT 8
 LOOP
  BEGIN
   PERFORM private.bg_bot_step(item.dealer_game_id,item.revision);
  EXCEPTION WHEN OTHERS THEN
   RAISE WARNING 'backgammon bot % revision % failed %',item.dealer_game_id,item.revision,SQLSTATE;
  END;
 END LOOP;
 UPDATE private.backgammon_release SET bot_tick=clock_timestamp()
  WHERE singleton AND (bot_tick IS NULL OR bot_tick<clock_timestamp()-interval '12 seconds');
END $$;
REVOKE ALL ON FUNCTION private.bg_bot_ready(), private.bg_bot_value(int[],text), private.bg_bot_intent(jsonb),
 private.bg_bot_step(uuid,bigint), private.bg_drive_bots() FROM PUBLIC, anon, authenticated, service_role;

-- Only these four inspected definitions change. The shared begin function
-- retains all non-Backgammon branches. No Async owner or money flag changes.
DO $install$
DECLARE src text;
BEGIN
 SELECT replace(pg_get_functiondef('public.backgammon_capabilities(uuid)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'9c059a2d98048483fc9af276a740e831' THEN RAISE EXCEPTION 'backgammon:drift:backgammon_capabilities';END IF;
 IF position($old$AND (p_session_id IS NULL OR EXISTS(SELECT FROM public.games WHERE id=p_session_id AND (NOT real_money OR r.real_qualified)))$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:anchor:backgammon_capabilities';END IF;
 src:=replace(src,$old$AND (p_session_id IS NULL OR EXISTS(SELECT FROM public.games WHERE id=p_session_id AND (NOT real_money OR r.real_qualified)))$old$,$new$AND (p_session_id IS NULL OR EXISTS(SELECT FROM public.games WHERE id=p_session_id AND (NOT real_money OR r.real_qualified)
   AND (NOT EXISTS(SELECT FROM public.players p WHERE p.game_id=p_session_id AND p.status='active' AND NOT p.waiting
     AND NOT p.sitting_out AND p.position IS NOT NULL AND p.is_bot)
     OR (real_money IS FALSE AND private.bg_bot_ready()))))$new$);
 EXECUTE src;

 SELECT replace(pg_get_functiondef('public.backgammon_configure(uuid,uuid,integer,text,jsonb,timestamp with time zone)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'37c636d064701eeccb77e50aef3ae668' THEN RAISE EXCEPTION 'backgammon:drift:backgammon_configure';END IF;
 IF position($old$IF EXISTS(SELECT FROM jsonb_array_elements(people) p WHERE (p->>'isBot')::boolean) THEN RAISE EXCEPTION 'backgammon:two_humans_required';END IF;$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:anchor:backgammon_configure';END IF;
 src:=replace(src,$old$IF EXISTS(SELECT FROM jsonb_array_elements(people) p WHERE (p->>'isBot')::boolean) THEN RAISE EXCEPTION 'backgammon:two_humans_required';END IF;$old$,$new$IF EXISTS(SELECT FROM jsonb_array_elements(people) p WHERE (p->>'isBot')::boolean) AND
    (g.real_money IS DISTINCT FROM false OR NOT private.bg_bot_ready())
 THEN RAISE EXCEPTION 'backgammon:bot_unavailable';END IF;$new$);
 IF position($old$jsonb_build_object('ante_amount',stake_i,'rules',private.backgammon_rules())$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:anchor:backgammon_configure';END IF;
 src:=replace(src,$old$jsonb_build_object('ante_amount',stake_i,'rules',private.backgammon_rules())$old$,$new$jsonb_build_object('ante_amount',stake_i,'rules',private.backgammon_rules())||
   coalesce((SELECT jsonb_build_object('bot',jsonb_build_object('version','backgammon-bot/1','playerId',p->>'id',
    'difficulty',(SELECT backgammon_bot_difficulty FROM public.game_defaults WHERE game_type='backgammon')))
    FROM jsonb_array_elements(people) p WHERE (p->>'isBot')::boolean),'{}'::jsonb)$new$);
 EXECUTE src;

 SELECT replace(pg_get_functiondef('private.megatouch_begin(uuid,uuid)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'f9e862df6406c5ffac626cadbcbf89c8' THEN RAISE EXCEPTION 'backgammon:drift:megatouch_begin';END IF;
 IF position($old$OR EXISTS(SELECT FROM jsonb_array_elements(people)p WHERE NOT private.backgammon_actor_allowed((p->>'userId')::uuid))
   THEN RAISE EXCEPTION 'backgammon:admission_closed';END IF;
   s:=private.bg_seed(s,'live');$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:anchor:megatouch_begin';END IF;
 src:=replace(src,$old$OR EXISTS(SELECT FROM jsonb_array_elements(people)p WHERE NOT private.backgammon_actor_allowed((p->>'userId')::uuid))
   THEN RAISE EXCEPTION 'backgammon:admission_closed';END IF;
   s:=private.bg_seed(s,'live');$old$,$new$OR EXISTS(SELECT FROM jsonb_array_elements(people)p WHERE NOT (p->>'isBot')::boolean AND NOT private.backgammon_actor_allowed((p->>'userId')::uuid))
   THEN RAISE EXCEPTION 'backgammon:admission_closed';END IF;
   IF EXISTS(SELECT FROM jsonb_array_elements(people) p WHERE (p->>'isBot')::boolean) OR dg.config ? 'bot' THEN
    IF g.real_money IS DISTINCT FROM false OR NOT private.bg_bot_ready()
      OR (SELECT count(*) FROM jsonb_array_elements(people)p WHERE (p->>'isBot')::boolean)<>1
      OR dg.config#>>'{bot,version}' IS DISTINCT FROM 'backgammon-bot/1'
      OR coalesce(dg.config#>>'{bot,difficulty}','') NOT IN ('easy','medium','expert')
    THEN RAISE EXCEPTION 'backgammon:bot_unavailable';END IF;
    s:=s||jsonb_build_object('bot',dg.config->'bot');
   END IF;
   s:=private.bg_seed(s,'live');$new$);
 EXECUTE src;

 SELECT replace(pg_get_functiondef('private.bg_seed(jsonb,text)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'2bc973f04a3bd296b4529e7a5dac0142' THEN RAISE EXCEPTION 'backgammon:drift:bg_seed';END IF;
 IF position($old$WHERE (p->>'isBot')::boolean OR p->>'userId' IS NULL)$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:anchor:bg_seed';END IF;
 src:=replace(src,$old$WHERE (p->>'isBot')::boolean OR p->>'userId' IS NULL)$old$,$new$WHERE p->>'userId' IS NULL
    OR ((p->>'isBot')::boolean AND (mode_i IS DISTINCT FROM 'live' OR p->>'id' IS DISTINCT FROM seed#>>'{bot,playerId}'
        OR seed#>>'{bot,version}' IS DISTINCT FROM 'backgammon-bot/1')))
 OR (seed ? 'bot' AND (mode_i IS DISTINCT FROM 'live' OR
    (SELECT count(*) FROM jsonb_array_elements(seed->'players') p WHERE (p->>'isBot')::boolean)<>1))$new$);
 EXECUTE src;
 IF EXISTS(SELECT FROM cron.job WHERE jobname='backgammon-bot-recovery') THEN RAISE EXCEPTION 'duplicate worker';END IF;
 PERFORM cron.schedule('backgammon-bot-recovery','2 seconds','SELECT private.bg_drive_bots()');
END $install$;
