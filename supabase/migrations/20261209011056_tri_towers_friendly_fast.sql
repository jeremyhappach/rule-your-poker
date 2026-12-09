-- Friendly/Fast applies only to explicitly selected new simultaneous Async Tri-Towers games.
-- No existing child is opted in. Rules, acceptance, recovery and finances retain their owners.
ALTER TABLE private.delayed_children ADD COLUMN IF NOT EXISTS tri_mode text NOT NULL DEFAULT 'server_enforced'
 CHECK(tri_mode IN ('friendly_fast','server_enforced') AND (game_type='tri-towers' OR tri_mode='server_enforced'));
CREATE OR REPLACE FUNCTION private.tri_fast_mode_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.tri_mode IS DISTINCT FROM OLD.tri_mode THEN RAISE EXCEPTION 'delayed:immutable_mode';END IF;RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tri_fast_mode_immutable ON private.delayed_children;
CREATE TRIGGER tri_fast_mode_immutable BEFORE UPDATE OF tri_mode ON private.delayed_children FOR EACH ROW EXECUTE FUNCTION private.tri_fast_mode_immutable();

CREATE TABLE IF NOT EXISTS private.tri_fast_rounds(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),child_id uuid NOT NULL REFERENCES private.delayed_children(id) ON DELETE CASCADE,
 actor uuid NOT NULL,segment bigint NOT NULL,initial_board jsonb NOT NULL,secret text NOT NULL,
 actions jsonb NOT NULL DEFAULT '[]',last_revision bigint NOT NULL,
 UNIQUE(child_id,actor,segment),CHECK(jsonb_array_length(actions)<=52));
ALTER TABLE private.tri_fast_rounds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.tri_fast_rounds FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.tri_fast_journal_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.id<>OLD.id OR NEW.child_id<>OLD.child_id OR NEW.actor<>OLD.actor OR NEW.segment<>OLD.segment
 OR NEW.initial_board<>OLD.initial_board OR NEW.secret<>OLD.secret OR NEW.last_revision<OLD.last_revision
 OR jsonb_array_length(NEW.actions)<jsonb_array_length(OLD.actions)
 OR EXISTS(SELECT FROM jsonb_array_elements(OLD.actions) WITH ORDINALITY x(a,n) WHERE NEW.actions->(n::int-1) IS DISTINCT FROM a)
 THEN RAISE EXCEPTION 'delayed:immutable_journal';END IF;RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tri_fast_journal_immutable ON private.tri_fast_rounds;
CREATE TRIGGER tri_fast_journal_immutable BEFORE UPDATE ON private.tri_fast_rounds FOR EACH ROW EXECUTE FUNCTION private.tri_fast_journal_immutable();

-- Fail closed on unexpected deployed-owner drift; safe to reapply this exact candidate.
DO $guard$ BEGIN
 IF md5(pg_get_functiondef('public.delayed_create(uuid,uuid,boolean,jsonb)'::regprocedure)) NOT IN ('52ffa48c7e62e36274ed871a9bfe8965',md5($candidate$CREATE OR REPLACE FUNCTION public.delayed_create(p_request uuid, p_opponent uuid, p_real_money boolean, p_lineup jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor_i uuid:=auth.uid(); receipt private.delayed_requests; fingerprint jsonb; parent uuid:=gen_random_uuid(); item jsonb; i integer:=0;
 cfg jsonb; frozen jsonb:='[]';
BEGIN
 PERFORM pg_advisory_xact_lock_shared(731907241);
 PERFORM private.delayed_actor(actor_i);
 fingerprint:=jsonb_build_object('op','create','opponent',p_opponent,'realMoney',p_real_money,'lineup',p_lineup);
 IF p_request IS NULL THEN RAISE EXCEPTION 'delayed:request_required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor_i::text||p_request::text,317));
 SELECT * INTO receipt FROM private.delayed_requests WHERE delayed_requests.actor=actor_i AND request_id=p_request;
 IF FOUND THEN IF receipt.fingerprint IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict'; END IF; RETURN receipt.match_id; END IF;
 PERFORM private.delayed_actor(p_opponent);
 IF actor_i=p_opponent OR p_real_money IS NULL OR jsonb_typeof(p_lineup) IS DISTINCT FROM 'array' OR jsonb_array_length(p_lineup) NOT BETWEEN 1 AND 32
 THEN RAISE EXCEPTION 'delayed:invalid_offer'; END IF;
 IF NOT private.delayed_multi_enabled() AND (jsonb_array_length(p_lineup)<>1 OR p_lineup->0->>'game'<>'ptown-words') THEN RAISE EXCEPTION 'delayed:scope_closed';END IF;
 IF p_real_money AND NOT EXISTS(SELECT FROM private.delayed_release WHERE singleton AND real_qualified) THEN RAISE EXCEPTION 'delayed:real_money_closed';END IF;
 IF NOT EXISTS(SELECT FROM private.delayed_release WHERE singleton AND admission_enabled) THEN RAISE EXCEPTION 'delayed:admission_closed'; END IF;
 IF EXISTS(SELECT FROM public.system_settings WHERE key='maintenance_mode' AND value->>'enabled'='true') THEN RAISE EXCEPTION 'delayed:maintenance'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_lineup) LOOP
  IF coalesce(item->>'game','') NOT IN('five-alive','chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','357-drop') OR coalesce(item->>'stake','') !~ '^[1-9][0-9]{0,3}$'
   OR (item-ARRAY['game','stake','config','triMode'])<>'{}'::jsonb OR jsonb_typeof(item)<>'object' THEN RAISE EXCEPTION 'delayed:invalid_child'; END IF;
  IF item ? 'triMode' AND (item->>'game'<>'tri-towers' OR coalesce(item->>'triMode','') NOT IN('friendly_fast','server_enforced')) THEN RAISE EXCEPTION 'delayed:invalid_mode';END IF;
  IF item->>'triMode'='friendly_fast' AND NOT EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled) THEN RAISE EXCEPTION 'delayed:fast_unavailable';END IF;
  CASE item->>'game'
  WHEN 'chess' THEN
   IF NOT private.chess_actor_allowed(auth.uid()) OR NOT private.chess_actor_allowed(p_opponent) OR NOT EXISTS(SELECT FROM private.chess_release WHERE singleton AND enabled AND admission_enabled AND async_enabled AND (NOT p_real_money OR real_qualified)) THEN RAISE EXCEPTION 'chess:async_closed';END IF;
   cfg:=private.chess_admission_rules(p_real_money);
  WHEN 'ptown-words' THEN cfg:=private.ptown_words_rules();
  WHEN 'run21' THEN SELECT config INTO STRICT cfg FROM private.gameplay_rulesets WHERE id='run21/3' AND game='run21';
  WHEN 'tri-towers' THEN cfg:=private.tri_towers_rules();
  WHEN 'quintzee' THEN cfg:=private.quintzee_default_rules();
  WHEN 'boxdrop' THEN cfg:=private.boxdrop_rules();
  WHEN 'crib-lab','chucky-showdown' THEN
   IF NOT EXISTS(SELECT FROM private.originals_release WHERE game=item->>'game' AND async_enabled AND (NOT p_real_money OR async_real_qualified)) THEN RAISE EXCEPTION 'originals:async_closed';END IF;
   cfg:=private.originals_config(item->>'game',CASE WHEN item->>'game'='crib-lab' THEN coalesce((item#>>'{config,sharedDeck}')::boolean,true) ELSE false END);
  WHEN 'five-alive' THEN
   IF NOT EXISTS(SELECT FROM private.five_alive_release WHERE singleton AND async_enabled AND (NOT p_real_money OR async_real_qualified)) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   SELECT config INTO STRICT cfg FROM private.arcade_rulesets WHERE id='five-alive/3' AND game='five-alive';
  WHEN '357-drop' THEN
   IF NOT EXISTS(SELECT FROM private.delayed_drop357_release WHERE singleton AND enabled AND (NOT p_real_money OR real_qualified))
    OR NOT EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   cfg:=private.drop357_v7_rules();
  WHEN 'take-two' THEN
   IF NOT (SELECT enabled FROM private.delayed_take_two_release WHERE singleton) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   cfg:=private.take_two_rules('take-two/2');
  WHEN 'mega-card-golf' THEN
   IF NOT ((SELECT async_enabled FROM private.mega_competition_release WHERE singleton) OR private.mega_test_async_allowed(actor_i,p_opponent,p_request,NULL,p_real_money)) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   cfg:=private.mega_competition_config(item->'config');END CASE;
  IF item->>'triMode'='friendly_fast' AND cfg->>'version'<>'tri-towers/5' THEN RAISE EXCEPTION 'delayed:fast_rules';END IF;
  IF item ? 'config' AND item->'config' IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'delayed:unsupported_configuration'; END IF;
  frozen:=frozen||jsonb_build_array(item||jsonb_build_object('config',cfg));
 END LOOP;
 IF EXISTS(SELECT FROM private.mega_test_accounts WHERE user_id IN(actor_i,p_opponent)) THEN
  IF NOT private.mega_test_async_allowed(actor_i,p_opponent,p_request,NULL,p_real_money) OR jsonb_array_length(p_lineup)>4 OR EXISTS(SELECT FROM jsonb_array_elements(p_lineup) x WHERE x->>'game'<>'mega-card-golf') THEN RAISE EXCEPTION 'mega:test_offer_scope';END IF;
  UPDATE private.mega_test_async SET match_id=parent WHERE actor=actor_i AND request_id=p_request AND match_id IS NULL;
 END IF;
 INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,offer,offer_hash)
 VALUES(parent,actor_i,p_opponent,p_real_money,frozen,md5(frozen::text));
 FOR item IN SELECT value FROM jsonb_array_elements(frozen) LOOP
  i:=i+1;INSERT INTO private.delayed_children(match_id,ordinal,game_type,stake,config,tri_mode) VALUES(parent,i,item->>'game',(item->>'stake')::integer,item->'config',coalesce(item->>'triMode','server_enforced'));
 END LOOP;
 INSERT INTO private.delayed_requests VALUES(actor_i,p_request,fingerprint,parent,jsonb_build_object('id',parent));
 PERFORM private.delayed_notify(parent);
 RETURN parent;
END $function$
$candidate$)) THEN RAISE EXCEPTION 'tri_fast:owner_drift:delayed_create';END IF;
 EXECUTE $candidate$CREATE OR REPLACE FUNCTION public.delayed_create(p_request uuid, p_opponent uuid, p_real_money boolean, p_lineup jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor_i uuid:=auth.uid(); receipt private.delayed_requests; fingerprint jsonb; parent uuid:=gen_random_uuid(); item jsonb; i integer:=0;
 cfg jsonb; frozen jsonb:='[]';
BEGIN
 PERFORM pg_advisory_xact_lock_shared(731907241);
 PERFORM private.delayed_actor(actor_i);
 fingerprint:=jsonb_build_object('op','create','opponent',p_opponent,'realMoney',p_real_money,'lineup',p_lineup);
 IF p_request IS NULL THEN RAISE EXCEPTION 'delayed:request_required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor_i::text||p_request::text,317));
 SELECT * INTO receipt FROM private.delayed_requests WHERE delayed_requests.actor=actor_i AND request_id=p_request;
 IF FOUND THEN IF receipt.fingerprint IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict'; END IF; RETURN receipt.match_id; END IF;
 PERFORM private.delayed_actor(p_opponent);
 IF actor_i=p_opponent OR p_real_money IS NULL OR jsonb_typeof(p_lineup) IS DISTINCT FROM 'array' OR jsonb_array_length(p_lineup) NOT BETWEEN 1 AND 32
 THEN RAISE EXCEPTION 'delayed:invalid_offer'; END IF;
 IF NOT private.delayed_multi_enabled() AND (jsonb_array_length(p_lineup)<>1 OR p_lineup->0->>'game'<>'ptown-words') THEN RAISE EXCEPTION 'delayed:scope_closed';END IF;
 IF p_real_money AND NOT EXISTS(SELECT FROM private.delayed_release WHERE singleton AND real_qualified) THEN RAISE EXCEPTION 'delayed:real_money_closed';END IF;
 IF NOT EXISTS(SELECT FROM private.delayed_release WHERE singleton AND admission_enabled) THEN RAISE EXCEPTION 'delayed:admission_closed'; END IF;
 IF EXISTS(SELECT FROM public.system_settings WHERE key='maintenance_mode' AND value->>'enabled'='true') THEN RAISE EXCEPTION 'delayed:maintenance'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_lineup) LOOP
  IF coalesce(item->>'game','') NOT IN('five-alive','chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','357-drop') OR coalesce(item->>'stake','') !~ '^[1-9][0-9]{0,3}$'
   OR (item-ARRAY['game','stake','config','triMode'])<>'{}'::jsonb OR jsonb_typeof(item)<>'object' THEN RAISE EXCEPTION 'delayed:invalid_child'; END IF;
  IF item ? 'triMode' AND (item->>'game'<>'tri-towers' OR coalesce(item->>'triMode','') NOT IN('friendly_fast','server_enforced')) THEN RAISE EXCEPTION 'delayed:invalid_mode';END IF;
  IF item->>'triMode'='friendly_fast' AND NOT EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled) THEN RAISE EXCEPTION 'delayed:fast_unavailable';END IF;
  CASE item->>'game'
  WHEN 'chess' THEN
   IF NOT private.chess_actor_allowed(auth.uid()) OR NOT private.chess_actor_allowed(p_opponent) OR NOT EXISTS(SELECT FROM private.chess_release WHERE singleton AND enabled AND admission_enabled AND async_enabled AND (NOT p_real_money OR real_qualified)) THEN RAISE EXCEPTION 'chess:async_closed';END IF;
   cfg:=private.chess_admission_rules(p_real_money);
  WHEN 'ptown-words' THEN cfg:=private.ptown_words_rules();
  WHEN 'run21' THEN SELECT config INTO STRICT cfg FROM private.gameplay_rulesets WHERE id='run21/3' AND game='run21';
  WHEN 'tri-towers' THEN cfg:=private.tri_towers_rules();
  WHEN 'quintzee' THEN cfg:=private.quintzee_default_rules();
  WHEN 'boxdrop' THEN cfg:=private.boxdrop_rules();
  WHEN 'crib-lab','chucky-showdown' THEN
   IF NOT EXISTS(SELECT FROM private.originals_release WHERE game=item->>'game' AND async_enabled AND (NOT p_real_money OR async_real_qualified)) THEN RAISE EXCEPTION 'originals:async_closed';END IF;
   cfg:=private.originals_config(item->>'game',CASE WHEN item->>'game'='crib-lab' THEN coalesce((item#>>'{config,sharedDeck}')::boolean,true) ELSE false END);
  WHEN 'five-alive' THEN
   IF NOT EXISTS(SELECT FROM private.five_alive_release WHERE singleton AND async_enabled AND (NOT p_real_money OR async_real_qualified)) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   SELECT config INTO STRICT cfg FROM private.arcade_rulesets WHERE id='five-alive/3' AND game='five-alive';
  WHEN '357-drop' THEN
   IF NOT EXISTS(SELECT FROM private.delayed_drop357_release WHERE singleton AND enabled AND (NOT p_real_money OR real_qualified))
    OR NOT EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   cfg:=private.drop357_v7_rules();
  WHEN 'take-two' THEN
   IF NOT (SELECT enabled FROM private.delayed_take_two_release WHERE singleton) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   cfg:=private.take_two_rules('take-two/2');
  WHEN 'mega-card-golf' THEN
   IF NOT ((SELECT async_enabled FROM private.mega_competition_release WHERE singleton) OR private.mega_test_async_allowed(actor_i,p_opponent,p_request,NULL,p_real_money)) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   cfg:=private.mega_competition_config(item->'config');END CASE;
  IF item->>'triMode'='friendly_fast' AND cfg->>'version'<>'tri-towers/5' THEN RAISE EXCEPTION 'delayed:fast_rules';END IF;
  IF item ? 'config' AND item->'config' IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'delayed:unsupported_configuration'; END IF;
  frozen:=frozen||jsonb_build_array(item||jsonb_build_object('config',cfg));
 END LOOP;
 IF EXISTS(SELECT FROM private.mega_test_accounts WHERE user_id IN(actor_i,p_opponent)) THEN
  IF NOT private.mega_test_async_allowed(actor_i,p_opponent,p_request,NULL,p_real_money) OR jsonb_array_length(p_lineup)>4 OR EXISTS(SELECT FROM jsonb_array_elements(p_lineup) x WHERE x->>'game'<>'mega-card-golf') THEN RAISE EXCEPTION 'mega:test_offer_scope';END IF;
  UPDATE private.mega_test_async SET match_id=parent WHERE actor=actor_i AND request_id=p_request AND match_id IS NULL;
 END IF;
 INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,offer,offer_hash)
 VALUES(parent,actor_i,p_opponent,p_real_money,frozen,md5(frozen::text));
 FOR item IN SELECT value FROM jsonb_array_elements(frozen) LOOP
  i:=i+1;INSERT INTO private.delayed_children(match_id,ordinal,game_type,stake,config,tri_mode) VALUES(parent,i,item->>'game',(item->>'stake')::integer,item->'config',coalesce(item->>'triMode','server_enforced'));
 END LOOP;
 INSERT INTO private.delayed_requests VALUES(actor_i,p_request,fingerprint,parent,jsonb_build_object('id',parent));
 PERFORM private.delayed_notify(parent);
 RETURN parent;
END $function$
$candidate$;
END $guard$;

-- Fail closed on unexpected deployed-owner drift; safe to reapply this exact candidate.
DO $guard$ BEGIN
 IF md5(pg_get_functiondef('public.delayed_home(uuid)'::regprocedure)) NOT IN ('6a4cfcd106c8901bce9cd8ffa951fa72',md5($candidate$CREATE OR REPLACE FUNCTION public.delayed_home(p_match uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE h jsonb;c private.delayed_children;item jsonb;lineup jsonb:='[]';who uuid:=auth.uid();scores jsonb;progress jsonb;pending_counts jsonb;person text;pts bigint;shown bigint;pending_count int;seen_count int;next_round int;required int;f uuid;viewed boolean;
BEGIN
 IF NOT EXISTS(SELECT FROM private.delayed_matches WHERE id=p_match)
  AND EXISTS(SELECT FROM public.delayed_match_updates WHERE match_id=p_match AND user_id=who) THEN
  RAISE EXCEPTION 'delayed:invitation_cancelled' USING ERRCODE='P0002';
 END IF;
 h:=public.delayed_home_before_reviews(p_match);
 FOR item IN SELECT value FROM jsonb_array_elements(h->'lineup') LOOP
  SELECT * INTO STRICT c FROM private.delayed_children WHERE id=(item->>'id')::uuid;
  item:=item||jsonb_build_object('playable',
   h->>'status'='active' AND NOT (h->>'held')::boolean AND NOT c.terminal AND c.actor=who
   AND ((c.game_type='chess' AND NOT private.chess_has_deadline(c.state)) OR least(c.expires_at,c.gameplay_due_at)>statement_timestamp()),
   'untimed',c.game_type='chess' AND NOT private.chess_has_deadline(c.state),
   'playableDeadline',least(c.expires_at,c.gameplay_due_at),
   'opponentPlayableDeadline',least(c.expires_at,c.gameplay_due_at));
  -- Existing lobby ordering, presence and resume links use the current actionable deadline.
  IF (c.game_type='chess' OR c.game_type='ptown-words' AND c.config->>'version' IN ('ptown-words/2','ptown-words/4')) AND c.gameplay_due_at IS NOT NULL THEN
   item:=item||jsonb_build_object('availabilityExpiresAt',c.expires_at,'expiresAt',c.gameplay_due_at,'startedAt',c.started_at,'lastCallAt',NULL);
  END IF;
  SELECT id INTO f FROM private.delayed_current_review_events WHERE child_id=c.id AND kind='child';
  viewed:=f IS NULL OR EXISTS(SELECT FROM private.delayed_review_seen WHERE event_id=f AND viewer=who);
  scores:='{}';progress:='{}';pending_counts:='{}';
  IF c.game_type='chess' THEN scores:=NULL;
  ELSIF c.game_type='ptown-words' THEN
   FOR person IN SELECT jsonb_array_elements_text(jsonb_build_array(h->>'organizer',h->>'opponent')) LOOP
    SELECT count(*) INTO pending_count FROM private.delayed_current_review_events e
     WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor::text=person AND person<>who::text
      AND e.round>(private.delayed_words_reveal_state(c.id,who)->>'boundary')::integer
      AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who);
    IF person=who::text OR c.terminal AND viewed THEN shown:=coalesce((c.state->'scores'->>person)::bigint,0);
    ELSE
     SELECT (b.board->'scores'->>person)::bigint INTO shown
      FROM private.delayed_current_review_events e
      JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who
      JOIN private.delayed_review_boards b ON b.event_id=e.id
      WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor::text=person ORDER BY e.round DESC LIMIT 1;
     shown:=(private.delayed_words_reveal_state(c.id,who)#>>ARRAY['scores',person])::bigint;
    END IF;
    scores:=scores||jsonb_build_object(person,shown);
    pending_counts:=pending_counts||jsonb_build_object(person,least(pending_count,1));
   END LOOP;
   -- The latest move itself also carries unviewed points.
   item:=item-'lastMove';
  ELSIF c.game_type='five-alive' THEN
   IF c.state->'fiveAlive' IS NOT NULL THEN
    scores:=jsonb_build_object(c.state#>>'{fiveAlive,players,0}',c.state#>'{fiveAlive,sharedScores,0}',c.state#>>'{fiveAlive,players,1}',c.state#>'{fiveAlive,sharedScores,1}');
   END IF;
  ELSE
   FOR person IN SELECT jsonb_array_elements_text(coalesce(c.state->'players',jsonb_build_array(h->>'organizer',h->>'opponent'))) LOOP
    SELECT coalesce(sum((a->>'score')::bigint),0),coalesce(max((a->>'round')::int),0)+1 INTO pts,next_round FROM jsonb_array_elements(coalesce(c.state->'attempts','[]')) a WHERE a->>'actor'=person;
    SELECT coalesce(sum((a->>'score')::bigint) FILTER(WHERE visible),0),count(*) FILTER(WHERE visible),count(*) FILTER(WHERE NOT visible)
     INTO shown,seen_count,pending_count FROM (
      SELECT a,person=who::text OR c.terminal AND viewed OR EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen s ON s.event_id=e.id AND s.viewer=who
       WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor::text=person AND e.round>=(a->>'round')::int) visible
      FROM jsonb_array_elements(coalesce(c.state->'attempts','[]')) a WHERE a->>'actor'=person
     ) visible_attempts;
    scores:=scores||jsonb_build_object(person,CASE WHEN pending_count>0 AND seen_count=0 THEN NULL ELSE shown END);
    pending_counts:=pending_counts||jsonb_build_object(person,least(pending_count,1));
    required:=CASE c.game_type WHEN 'tri-towers' THEN (c.config->>'stages')::int+CASE WHEN private.tri_towers_bonus_qualified_v2(pts,c.config) THEN (c.config->>'maxBonusStages')::int ELSE 0 END
     WHEN 'crib-lab' THEN 3 WHEN 'chucky-showdown' THEN 3
     WHEN 'quintzee' THEN private.quintzee_required_rounds(pts)
     WHEN 'boxdrop' THEN private.boxdrop_required_rounds(pts)
     WHEN 'mega-card-golf' THEN (c.config#>>'{course,holes}')::int
     ELSE greatest((c.config->>'rounds')::int,coalesce((c.state->>'round')::int,1)) END;
    progress:=progress||jsonb_build_object(person,CASE WHEN c.terminal OR next_round>required THEN 'Complete' ELSE 'Next Round: '||next_round END);
   END LOOP;
  END IF;

 IF private.delayed_sealed(c) THEN
  SELECT jsonb_object_agg(q.person_key,q.score),jsonb_object_agg(q.person_key,q.completed),jsonb_object_agg(q.person_key,q.pending)
   INTO scores,progress,pending_counts FROM (
    SELECT player.id person_key,coalesce(sum((a->>'score')::bigint) FILTER(WHERE player.id=who::text OR NOT coalesce((a->>'nonCompetitive')::boolean,false) AND (a->>'round')::int<(c.state->>'round')::int AND EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=player.id AND e.kind='attempt' AND e.round=(a->>'round')::int)),0) score,
     count(a) completed,count(a) FILTER(WHERE player.id<>who::text AND NOT coalesce((a->>'nonCompetitive')::boolean,false) AND NOT EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=player.id AND e.kind='attempt' AND e.round=(a->>'round')::int)) pending
    FROM jsonb_array_elements_text(c.state->'players') player(id) LEFT JOIN LATERAL jsonb_array_elements(c.state->'attempts') a ON a->>'actor'=player.id GROUP BY player.id
   ) q;
  item:=item||jsonb_build_object('flowVersion','delayed/sealed/1','bonusAvailable',private.delayed_sealed_bonus_open(c,who),'roundSubmitted',EXISTS(SELECT FROM jsonb_array_elements(c.state->'attempts') a WHERE a->>'actor'=who::text AND a->'round'=c.state->'round'),'roundEligible',coalesce((c.state->'required')?who::text,false),'playableDeadline',least(c.expires_at,to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown') THEN c.state#>>ARRAY['parts',who::text,'board','nextDue'] ELSE c.state#>>ARRAY['parts',who::text,'board','deadline'] END)::bigint/1000.0)),'opponentPlayableDeadline',least(c.expires_at,to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown')
    THEN c.state#>>ARRAY['parts',CASE WHEN who::text=h->>'organizer' THEN h->>'opponent' ELSE h->>'organizer' END,'board','nextDue']
    ELSE c.state#>>ARRAY['parts',CASE WHEN who::text=h->>'organizer' THEN h->>'opponent' ELSE h->>'organizer' END,'board','deadline'] END)::bigint/1000.0)),
   'completedRounds',progress,'round',c.state->'round',
   'playable',(h->>'status'='active' OR private.delayed_sealed_bonus_open(c,who)) AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,who),
   'opponentPlayable',h->>'status'='active' AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,CASE WHEN who::text=h->>'organizer' THEN (h->>'opponent')::uuid ELSE (h->>'organizer')::uuid END),
   'startedAt',to_timestamp((c.state#>>ARRAY['parts',who::text,'segmentStartedAt'])::bigint/1000.0));
 END IF;
 IF private.delayed_ordered_reviews(c) THEN item:=item||jsonb_build_object('flowVersion','delayed/sealed/1',
  'regularRounds',private.delayed_regular_rounds(c),
  'regularComplete',CASE WHEN c.game_type='five-alive' THEN coalesce((c.state#>>'{fiveAlive,current}')::int,0)>=3
   ELSE (c.state->>'round')::int>private.delayed_regular_rounds(c) END);END IF;
 IF c.game_type='five-alive' AND private.delayed_ordered_reviews(c) THEN
  SELECT jsonb_object_agg(players.person,CASE WHEN players.person=who::text THEN (c.state#>>ARRAY['fiveAlive','sharedScores',players.idx::text])::bigint ELSE coalesce((SELECT sum((rr.r->>'score')::bigint) FROM jsonb_array_elements(c.state#>ARRAY['fiveAlive','rounds',players.idx::text]) WITH ORDINALITY rr(r,n) WHERE EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=players.person AND e.kind='attempt' AND e.round=rr.n)),0) END) INTO scores
  FROM (SELECT p.person,p.n-1 idx FROM jsonb_array_elements_text(c.state#>'{fiveAlive,players}') WITH ORDINALITY p(person,n)) players;
 END IF;
 item:=item||jsonb_build_object('reviewCount',(SELECT count(*) FROM private.delayed_current_review_events e
  WHERE e.child_id=c.id AND (c.terminal AND e.kind='child' OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)
   AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
   AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)));
 lineup:=lineup||jsonb_build_array(item||CASE WHEN c.game_type='tri-towers' THEN jsonb_build_object('triMode',c.tri_mode) ELSE '{}'::jsonb END||CASE WHEN c.game_type='five-alive' THEN jsonb_build_object('round',least(3,coalesce((c.state#>>'{fiveAlive,current}')::int,0)+1),'playable',h->>'status'='active' AND NOT (h->>'held')::boolean AND c.expires_at>statement_timestamp() AND private.five_alive_or_actor(c,who),'opponentPlayable',h->>'status'='active' AND NOT (h->>'held')::boolean AND c.expires_at>statement_timestamp() AND private.five_alive_or_actor(c,CASE WHEN who::text=(h->>'organizer') THEN (h->>'opponent')::uuid ELSE (h->>'organizer')::uuid END)) ELSE '{}'::jsonb END||jsonb_build_object('scores',scores,'holeResults',CASE WHEN c.game_type='mega-card-golf' THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('actor',a->>'actor','hole',a->'round','score',a->'score','at',a->'at')),'[]') FROM jsonb_array_elements(coalesce(c.state->'attempts','[]')) a WHERE a->>'actor'=who::text OR EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=a->>'actor' AND e.round>=(a->>'round')::int)) END,'pendingResults',pending_counts,'progress',progress,'bagCount',CASE WHEN c.game_type='ptown-words' THEN jsonb_array_length(c.state->'bag') END,'reviewId',f,'viewed',viewed,'result',CASE WHEN viewed THEN item->'result' ELSE NULL END));
 END LOOP;
 RETURN h||jsonb_build_object('lineup',lineup,'unsettled',(SELECT coalesce(sum(stake),0) FROM private.delayed_children WHERE match_id=p_match AND NOT terminal),
  'reviewsComplete',private.delayed_reviews_complete(p_match,who),'finaleViewed',EXISTS(SELECT FROM private.delayed_current_finale_seen WHERE match_id=p_match AND viewer=who));
END $function$
$candidate$)) THEN RAISE EXCEPTION 'tri_fast:owner_drift:delayed_home';END IF;
 EXECUTE $candidate$CREATE OR REPLACE FUNCTION public.delayed_home(p_match uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE h jsonb;c private.delayed_children;item jsonb;lineup jsonb:='[]';who uuid:=auth.uid();scores jsonb;progress jsonb;pending_counts jsonb;person text;pts bigint;shown bigint;pending_count int;seen_count int;next_round int;required int;f uuid;viewed boolean;
BEGIN
 IF NOT EXISTS(SELECT FROM private.delayed_matches WHERE id=p_match)
  AND EXISTS(SELECT FROM public.delayed_match_updates WHERE match_id=p_match AND user_id=who) THEN
  RAISE EXCEPTION 'delayed:invitation_cancelled' USING ERRCODE='P0002';
 END IF;
 h:=public.delayed_home_before_reviews(p_match);
 FOR item IN SELECT value FROM jsonb_array_elements(h->'lineup') LOOP
  SELECT * INTO STRICT c FROM private.delayed_children WHERE id=(item->>'id')::uuid;
  item:=item||jsonb_build_object('playable',
   h->>'status'='active' AND NOT (h->>'held')::boolean AND NOT c.terminal AND c.actor=who
   AND ((c.game_type='chess' AND NOT private.chess_has_deadline(c.state)) OR least(c.expires_at,c.gameplay_due_at)>statement_timestamp()),
   'untimed',c.game_type='chess' AND NOT private.chess_has_deadline(c.state),
   'playableDeadline',least(c.expires_at,c.gameplay_due_at),
   'opponentPlayableDeadline',least(c.expires_at,c.gameplay_due_at));
  -- Existing lobby ordering, presence and resume links use the current actionable deadline.
  IF (c.game_type='chess' OR c.game_type='ptown-words' AND c.config->>'version' IN ('ptown-words/2','ptown-words/4')) AND c.gameplay_due_at IS NOT NULL THEN
   item:=item||jsonb_build_object('availabilityExpiresAt',c.expires_at,'expiresAt',c.gameplay_due_at,'startedAt',c.started_at,'lastCallAt',NULL);
  END IF;
  SELECT id INTO f FROM private.delayed_current_review_events WHERE child_id=c.id AND kind='child';
  viewed:=f IS NULL OR EXISTS(SELECT FROM private.delayed_review_seen WHERE event_id=f AND viewer=who);
  scores:='{}';progress:='{}';pending_counts:='{}';
  IF c.game_type='chess' THEN scores:=NULL;
  ELSIF c.game_type='ptown-words' THEN
   FOR person IN SELECT jsonb_array_elements_text(jsonb_build_array(h->>'organizer',h->>'opponent')) LOOP
    SELECT count(*) INTO pending_count FROM private.delayed_current_review_events e
     WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor::text=person AND person<>who::text
      AND e.round>(private.delayed_words_reveal_state(c.id,who)->>'boundary')::integer
      AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who);
    IF person=who::text OR c.terminal AND viewed THEN shown:=coalesce((c.state->'scores'->>person)::bigint,0);
    ELSE
     SELECT (b.board->'scores'->>person)::bigint INTO shown
      FROM private.delayed_current_review_events e
      JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who
      JOIN private.delayed_review_boards b ON b.event_id=e.id
      WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor::text=person ORDER BY e.round DESC LIMIT 1;
     shown:=(private.delayed_words_reveal_state(c.id,who)#>>ARRAY['scores',person])::bigint;
    END IF;
    scores:=scores||jsonb_build_object(person,shown);
    pending_counts:=pending_counts||jsonb_build_object(person,least(pending_count,1));
   END LOOP;
   -- The latest move itself also carries unviewed points.
   item:=item-'lastMove';
  ELSIF c.game_type='five-alive' THEN
   IF c.state->'fiveAlive' IS NOT NULL THEN
    scores:=jsonb_build_object(c.state#>>'{fiveAlive,players,0}',c.state#>'{fiveAlive,sharedScores,0}',c.state#>>'{fiveAlive,players,1}',c.state#>'{fiveAlive,sharedScores,1}');
   END IF;
  ELSE
   FOR person IN SELECT jsonb_array_elements_text(coalesce(c.state->'players',jsonb_build_array(h->>'organizer',h->>'opponent'))) LOOP
    SELECT coalesce(sum((a->>'score')::bigint),0),coalesce(max((a->>'round')::int),0)+1 INTO pts,next_round FROM jsonb_array_elements(coalesce(c.state->'attempts','[]')) a WHERE a->>'actor'=person;
    SELECT coalesce(sum((a->>'score')::bigint) FILTER(WHERE visible),0),count(*) FILTER(WHERE visible),count(*) FILTER(WHERE NOT visible)
     INTO shown,seen_count,pending_count FROM (
      SELECT a,person=who::text OR c.terminal AND viewed OR EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen s ON s.event_id=e.id AND s.viewer=who
       WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor::text=person AND e.round>=(a->>'round')::int) visible
      FROM jsonb_array_elements(coalesce(c.state->'attempts','[]')) a WHERE a->>'actor'=person
     ) visible_attempts;
    scores:=scores||jsonb_build_object(person,CASE WHEN pending_count>0 AND seen_count=0 THEN NULL ELSE shown END);
    pending_counts:=pending_counts||jsonb_build_object(person,least(pending_count,1));
    required:=CASE c.game_type WHEN 'tri-towers' THEN (c.config->>'stages')::int+CASE WHEN private.tri_towers_bonus_qualified_v2(pts,c.config) THEN (c.config->>'maxBonusStages')::int ELSE 0 END
     WHEN 'crib-lab' THEN 3 WHEN 'chucky-showdown' THEN 3
     WHEN 'quintzee' THEN private.quintzee_required_rounds(pts)
     WHEN 'boxdrop' THEN private.boxdrop_required_rounds(pts)
     WHEN 'mega-card-golf' THEN (c.config#>>'{course,holes}')::int
     ELSE greatest((c.config->>'rounds')::int,coalesce((c.state->>'round')::int,1)) END;
    progress:=progress||jsonb_build_object(person,CASE WHEN c.terminal OR next_round>required THEN 'Complete' ELSE 'Next Round: '||next_round END);
   END LOOP;
  END IF;

 IF private.delayed_sealed(c) THEN
  SELECT jsonb_object_agg(q.person_key,q.score),jsonb_object_agg(q.person_key,q.completed),jsonb_object_agg(q.person_key,q.pending)
   INTO scores,progress,pending_counts FROM (
    SELECT player.id person_key,coalesce(sum((a->>'score')::bigint) FILTER(WHERE player.id=who::text OR NOT coalesce((a->>'nonCompetitive')::boolean,false) AND (a->>'round')::int<(c.state->>'round')::int AND EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=player.id AND e.kind='attempt' AND e.round=(a->>'round')::int)),0) score,
     count(a) completed,count(a) FILTER(WHERE player.id<>who::text AND NOT coalesce((a->>'nonCompetitive')::boolean,false) AND NOT EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=player.id AND e.kind='attempt' AND e.round=(a->>'round')::int)) pending
    FROM jsonb_array_elements_text(c.state->'players') player(id) LEFT JOIN LATERAL jsonb_array_elements(c.state->'attempts') a ON a->>'actor'=player.id GROUP BY player.id
   ) q;
  item:=item||jsonb_build_object('flowVersion','delayed/sealed/1','bonusAvailable',private.delayed_sealed_bonus_open(c,who),'roundSubmitted',EXISTS(SELECT FROM jsonb_array_elements(c.state->'attempts') a WHERE a->>'actor'=who::text AND a->'round'=c.state->'round'),'roundEligible',coalesce((c.state->'required')?who::text,false),'playableDeadline',least(c.expires_at,to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown') THEN c.state#>>ARRAY['parts',who::text,'board','nextDue'] ELSE c.state#>>ARRAY['parts',who::text,'board','deadline'] END)::bigint/1000.0)),'opponentPlayableDeadline',least(c.expires_at,to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown')
    THEN c.state#>>ARRAY['parts',CASE WHEN who::text=h->>'organizer' THEN h->>'opponent' ELSE h->>'organizer' END,'board','nextDue']
    ELSE c.state#>>ARRAY['parts',CASE WHEN who::text=h->>'organizer' THEN h->>'opponent' ELSE h->>'organizer' END,'board','deadline'] END)::bigint/1000.0)),
   'completedRounds',progress,'round',c.state->'round',
   'playable',(h->>'status'='active' OR private.delayed_sealed_bonus_open(c,who)) AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,who),
   'opponentPlayable',h->>'status'='active' AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,CASE WHEN who::text=h->>'organizer' THEN (h->>'opponent')::uuid ELSE (h->>'organizer')::uuid END),
   'startedAt',to_timestamp((c.state#>>ARRAY['parts',who::text,'segmentStartedAt'])::bigint/1000.0));
 END IF;
 IF private.delayed_ordered_reviews(c) THEN item:=item||jsonb_build_object('flowVersion','delayed/sealed/1',
  'regularRounds',private.delayed_regular_rounds(c),
  'regularComplete',CASE WHEN c.game_type='five-alive' THEN coalesce((c.state#>>'{fiveAlive,current}')::int,0)>=3
   ELSE (c.state->>'round')::int>private.delayed_regular_rounds(c) END);END IF;
 IF c.game_type='five-alive' AND private.delayed_ordered_reviews(c) THEN
  SELECT jsonb_object_agg(players.person,CASE WHEN players.person=who::text THEN (c.state#>>ARRAY['fiveAlive','sharedScores',players.idx::text])::bigint ELSE coalesce((SELECT sum((rr.r->>'score')::bigint) FROM jsonb_array_elements(c.state#>ARRAY['fiveAlive','rounds',players.idx::text]) WITH ORDINALITY rr(r,n) WHERE EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=players.person AND e.kind='attempt' AND e.round=rr.n)),0) END) INTO scores
  FROM (SELECT p.person,p.n-1 idx FROM jsonb_array_elements_text(c.state#>'{fiveAlive,players}') WITH ORDINALITY p(person,n)) players;
 END IF;
 item:=item||jsonb_build_object('reviewCount',(SELECT count(*) FROM private.delayed_current_review_events e
  WHERE e.child_id=c.id AND (c.terminal AND e.kind='child' OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)
   AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
   AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)));
 lineup:=lineup||jsonb_build_array(item||CASE WHEN c.game_type='tri-towers' THEN jsonb_build_object('triMode',c.tri_mode) ELSE '{}'::jsonb END||CASE WHEN c.game_type='five-alive' THEN jsonb_build_object('round',least(3,coalesce((c.state#>>'{fiveAlive,current}')::int,0)+1),'playable',h->>'status'='active' AND NOT (h->>'held')::boolean AND c.expires_at>statement_timestamp() AND private.five_alive_or_actor(c,who),'opponentPlayable',h->>'status'='active' AND NOT (h->>'held')::boolean AND c.expires_at>statement_timestamp() AND private.five_alive_or_actor(c,CASE WHEN who::text=(h->>'organizer') THEN (h->>'opponent')::uuid ELSE (h->>'organizer')::uuid END)) ELSE '{}'::jsonb END||jsonb_build_object('scores',scores,'holeResults',CASE WHEN c.game_type='mega-card-golf' THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('actor',a->>'actor','hole',a->'round','score',a->'score','at',a->'at')),'[]') FROM jsonb_array_elements(coalesce(c.state->'attempts','[]')) a WHERE a->>'actor'=who::text OR EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=a->>'actor' AND e.round>=(a->>'round')::int)) END,'pendingResults',pending_counts,'progress',progress,'bagCount',CASE WHEN c.game_type='ptown-words' THEN jsonb_array_length(c.state->'bag') END,'reviewId',f,'viewed',viewed,'result',CASE WHEN viewed THEN item->'result' ELSE NULL END));
 END LOOP;
 RETURN h||jsonb_build_object('lineup',lineup,'unsettled',(SELECT coalesce(sum(stake),0) FROM private.delayed_children WHERE match_id=p_match AND NOT terminal),
  'reviewsComplete',private.delayed_reviews_complete(p_match,who),'finaleViewed',EXISTS(SELECT FROM private.delayed_current_finale_seen WHERE match_id=p_match AND viewer=who));
END $function$
$candidate$;
END $guard$;

-- Fail closed on unexpected deployed-owner drift; safe to reapply this exact candidate.
DO $guard$ BEGIN
 IF md5(pg_get_functiondef('public.delayed_sealed_board_step(uuid,uuid,uuid,bigint,bigint,jsonb)'::regprocedure)) NOT IN ('4204af7e42099ba4e40fed3e029a67ce',md5($candidate$CREATE OR REPLACE FUNCTION public.delayed_sealed_board_step(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid, p_revision bigint DEFAULT NULL::bigint, p_segment bigint DEFAULT NULL::bigint, p_intent jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb; next_i jsonb; result_i jsonb; fingerprint jsonb; due_i bigint; b jsonb; a jsonb; visible jsonb; own_boards jsonb:='[]'; i integer;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 IF p_actor IS NULL OR p_child IS NULL THEN RAISE EXCEPTION 'delayed:invalid_request';END IF;
 IF p_intent IS NOT NULL AND (p_request IS NULL OR p_revision IS NULL OR p_segment IS NULL OR p_revision<0 OR p_segment<1 OR p_intent->>'type' IS NULL) THEN RAISE EXCEPTION 'delayed:invalid_command';END IF;
 IF p_intent IS NULL AND (p_request IS NOT NULL OR p_revision IS NOT NULL OR p_segment IS NOT NULL) THEN RAISE EXCEPTION 'delayed:invalid_request';END IF;
 PERFORM pg_advisory_xact_lock_shared(731907241);
 IF p_request IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||p_request::text,319));END IF;
 r:=public.delayed_sealed_load(p_child,p_actor,p_request);
 IF r->>'game_type' NOT IN('tri-towers','quintzee','chucky-showdown','357-drop') THEN RAISE EXCEPTION 'delayed:wrong_game';END IF;
 fingerprint:=jsonb_build_object('child',p_child,'revision',p_revision,'segment',p_segment,'intent',p_intent);
 IF nullif(r->'receipt','null') IS NOT NULL THEN
  IF r#>>'{receipt,child_id}' IS DISTINCT FROM p_child::text OR r#>'{receipt,fingerprint}' IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict';END IF;
 ELSE
  FOR i IN 1..129 LOOP
   b:=nullif(r#>'{state,board}','null');
   due_i:=CASE WHEN r->>'game_type'='chucky-showdown' THEN (b->>'nextDue')::bigint ELSE (b->>'deadline')::bigint END;
   IF r->>'game_type'<>'quintzee' OR due_i IS NULL THEN due_i:=least(due_i,floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000)::bigint);END IF;
   EXIT WHEN ((r->>'terminal')::boolean AND NOT coalesce((r->>'bonusAvailable')::boolean,false)) OR (r->>'held')::boolean OR r->>'actor'<>p_actor::text OR due_i>(r->>'server_at')::bigint;
   IF i=129 THEN RAISE EXCEPTION 'delayed:recovery_incomplete';END IF;
   next_i:=private.delayed_sealed_board_transition(r,'{"type":"tick"}');
   result_i:=public.delayed_sealed_commit(p_child,p_actor,(r->>'revision')::bigint,next_i->'state','tick',(next_i->>'at')::bigint,(next_i->>'advanced')::boolean);
   r:=result_i->'record';
  END LOOP;
  IF p_intent IS NOT NULL THEN
   IF r->>'game_type'='tri-towers' AND r->>'tri_mode'='friendly_fast'
    AND EXISTS(SELECT FROM private.tri_fast_rounds WHERE child_id=p_child AND actor=p_actor AND segment=p_segment)
    AND p_intent->>'type' IN('draw','remove','take_score') THEN RAISE EXCEPTION 'delayed:fast_journal_required';END IF;
   IF (r->>'held')::boolean OR ((r->>'terminal')::boolean AND NOT coalesce((r->>'bonusAvailable')::boolean,false)) OR r->>'actor'<>p_actor::text OR (r->>'segment')::bigint<>p_segment OR p_revision>(r->>'revision')::bigint OR p_revision<coalesce((r->>'partRevision')::bigint,(r->>'revision')::bigint) THEN RETURN jsonb_build_object('error','delayed:stale_action');END IF;
   IF p_intent->>'type' IN('bonus_play','bonus_skip') THEN
    IF r#>>'{state,optionalBonus,actor}' IS DISTINCT FROM p_actor::text OR r#>>'{state,optionalBonus,choice}' IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'delayed:bonus_unavailable';END IF;
    next_i:=jsonb_build_object('state',jsonb_set(r->'state','{optionalBonus}',jsonb_build_object('actor',p_actor,'choice',CASE WHEN p_intent->>'type'='bonus_play' THEN 'play' ELSE 'skip' END)),'at',r->'server_at','advanced',false);
   ELSE next_i:=private.delayed_sealed_board_transition(r,p_intent);END IF;
   result_i:=public.delayed_sealed_commit(p_child,p_actor,(r->>'revision')::bigint,next_i->'state','action',(next_i->>'at')::bigint,(next_i->>'advanced')::boolean,p_request,fingerprint);
   IF result_i->>'outcome' NOT IN('committed','duplicate') THEN
    PERFORM public.delayed_sealed_board_step(p_child,p_actor);
    RETURN jsonb_build_object('error','delayed:stale_action');
   END IF;
   r:=result_i->'record';
  END IF;
 END IF;
 IF r->>'actor'=p_actor::text AND nullif(r#>'{state,board}','null') IS NOT NULL THEN visible:=private.delayed_sealed_board(r,'visible',r#>'{state,board}',(r->>'server_at')::bigint);END IF;
 FOR a IN SELECT value FROM jsonb_array_elements(r#>'{state,attempts}') WHERE value->>'actor'=p_actor::text LOOP
  own_boards:=own_boards||jsonb_build_array(private.delayed_sealed_board(r,'visible',a->'board',(r->>'server_at')::bigint));
 END LOOP;
 RETURN jsonb_build_object('record',r,'visible',visible,'ownBoards',own_boards);
END $function$
$candidate$)) THEN RAISE EXCEPTION 'tri_fast:owner_drift:delayed_sealed_board_step';END IF;
 EXECUTE $candidate$CREATE OR REPLACE FUNCTION public.delayed_sealed_board_step(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid, p_revision bigint DEFAULT NULL::bigint, p_segment bigint DEFAULT NULL::bigint, p_intent jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb; next_i jsonb; result_i jsonb; fingerprint jsonb; due_i bigint; b jsonb; a jsonb; visible jsonb; own_boards jsonb:='[]'; i integer;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 IF p_actor IS NULL OR p_child IS NULL THEN RAISE EXCEPTION 'delayed:invalid_request';END IF;
 IF p_intent IS NOT NULL AND (p_request IS NULL OR p_revision IS NULL OR p_segment IS NULL OR p_revision<0 OR p_segment<1 OR p_intent->>'type' IS NULL) THEN RAISE EXCEPTION 'delayed:invalid_command';END IF;
 IF p_intent IS NULL AND (p_request IS NOT NULL OR p_revision IS NOT NULL OR p_segment IS NOT NULL) THEN RAISE EXCEPTION 'delayed:invalid_request';END IF;
 PERFORM pg_advisory_xact_lock_shared(731907241);
 IF p_request IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||p_request::text,319));END IF;
 r:=public.delayed_sealed_load(p_child,p_actor,p_request);
 IF r->>'game_type' NOT IN('tri-towers','quintzee','chucky-showdown','357-drop') THEN RAISE EXCEPTION 'delayed:wrong_game';END IF;
 fingerprint:=jsonb_build_object('child',p_child,'revision',p_revision,'segment',p_segment,'intent',p_intent);
 IF nullif(r->'receipt','null') IS NOT NULL THEN
  IF r#>>'{receipt,child_id}' IS DISTINCT FROM p_child::text OR r#>'{receipt,fingerprint}' IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict';END IF;
 ELSE
  FOR i IN 1..129 LOOP
   b:=nullif(r#>'{state,board}','null');
   due_i:=CASE WHEN r->>'game_type'='chucky-showdown' THEN (b->>'nextDue')::bigint ELSE (b->>'deadline')::bigint END;
   IF r->>'game_type'<>'quintzee' OR due_i IS NULL THEN due_i:=least(due_i,floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000)::bigint);END IF;
   EXIT WHEN ((r->>'terminal')::boolean AND NOT coalesce((r->>'bonusAvailable')::boolean,false)) OR (r->>'held')::boolean OR r->>'actor'<>p_actor::text OR due_i>(r->>'server_at')::bigint;
   IF i=129 THEN RAISE EXCEPTION 'delayed:recovery_incomplete';END IF;
   next_i:=private.delayed_sealed_board_transition(r,'{"type":"tick"}');
   result_i:=public.delayed_sealed_commit(p_child,p_actor,(r->>'revision')::bigint,next_i->'state','tick',(next_i->>'at')::bigint,(next_i->>'advanced')::boolean);
   r:=result_i->'record';
  END LOOP;
  IF p_intent IS NOT NULL THEN
   IF r->>'game_type'='tri-towers' AND r->>'tri_mode'='friendly_fast'
    AND EXISTS(SELECT FROM private.tri_fast_rounds WHERE child_id=p_child AND actor=p_actor AND segment=p_segment)
    AND p_intent->>'type' IN('draw','remove','take_score') THEN RAISE EXCEPTION 'delayed:fast_journal_required';END IF;
   IF (r->>'held')::boolean OR ((r->>'terminal')::boolean AND NOT coalesce((r->>'bonusAvailable')::boolean,false)) OR r->>'actor'<>p_actor::text OR (r->>'segment')::bigint<>p_segment OR p_revision>(r->>'revision')::bigint OR p_revision<coalesce((r->>'partRevision')::bigint,(r->>'revision')::bigint) THEN RETURN jsonb_build_object('error','delayed:stale_action');END IF;
   IF p_intent->>'type' IN('bonus_play','bonus_skip') THEN
    IF r#>>'{state,optionalBonus,actor}' IS DISTINCT FROM p_actor::text OR r#>>'{state,optionalBonus,choice}' IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'delayed:bonus_unavailable';END IF;
    next_i:=jsonb_build_object('state',jsonb_set(r->'state','{optionalBonus}',jsonb_build_object('actor',p_actor,'choice',CASE WHEN p_intent->>'type'='bonus_play' THEN 'play' ELSE 'skip' END)),'at',r->'server_at','advanced',false);
   ELSE next_i:=private.delayed_sealed_board_transition(r,p_intent);END IF;
   result_i:=public.delayed_sealed_commit(p_child,p_actor,(r->>'revision')::bigint,next_i->'state','action',(next_i->>'at')::bigint,(next_i->>'advanced')::boolean,p_request,fingerprint);
   IF result_i->>'outcome' NOT IN('committed','duplicate') THEN
    PERFORM public.delayed_sealed_board_step(p_child,p_actor);
    RETURN jsonb_build_object('error','delayed:stale_action');
   END IF;
   r:=result_i->'record';
  END IF;
 END IF;
 IF r->>'actor'=p_actor::text AND nullif(r#>'{state,board}','null') IS NOT NULL THEN visible:=private.delayed_sealed_board(r,'visible',r#>'{state,board}',(r->>'server_at')::bigint);END IF;
 FOR a IN SELECT value FROM jsonb_array_elements(r#>'{state,attempts}') WHERE value->>'actor'=p_actor::text LOOP
  own_boards:=own_boards||jsonb_build_array(private.delayed_sealed_board(r,'visible',a->'board',(r->>'server_at')::bigint));
 END LOOP;
 RETURN jsonb_build_object('record',r,'visible',visible,'ownBoards',own_boards);
END $function$
$candidate$;
END $guard$;

-- Service-only: participant membership and enabled-account admission come from the existing locked load.
CREATE OR REPLACE FUNCTION public.delayed_tri_fast_open(p_child uuid,p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb;b jsonb;f private.tri_fast_rounds;
BEGIN
 r:=public.delayed_sealed_load(p_child,p_actor);b:=nullif(r#>'{state,board}','null');
 IF r->>'game_type'<>'tri-towers' OR r->>'tri_mode'<>'friendly_fast' OR r->>'actor'<>p_actor::text
 OR coalesce((r->>'held')::boolean,true) OR b->>'phase' IS DISTINCT FROM 'playing'
 OR (b->>'deadline')::bigint<=(r->>'server_at')::bigint THEN RETURN NULL;END IF;
 IF b#>>'{rules,version}'<>'tri-towers/5' THEN RAISE EXCEPTION 'delayed:fast_rules';END IF;
 INSERT INTO private.tri_fast_rounds(child_id,actor,segment,initial_board,secret,last_revision)
 VALUES(p_child,p_actor,(r->>'segment')::bigint,b,encode(extensions.gen_random_bytes(32),'base64'),(r->>'partRevision')::bigint)
 ON CONFLICT(child_id,actor,segment) DO NOTHING;
 SELECT * INTO STRICT f FROM private.tri_fast_rounds WHERE child_id=p_child AND actor=p_actor AND segment=(r->>'segment')::bigint;
 RETURN to_jsonb(f);
END $$;

CREATE OR REPLACE FUNCTION public.delayed_tri_fast_checkpoint(p_child uuid,p_actor uuid,p_round uuid,p_actions jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb;f private.tri_fast_rounds;n int;i int;intent jsonb;next_i jsonb;result_i jsonb;
 revision_i bigint;fingerprint jsonb;request_i uuid:=gen_random_uuid();at_i bigint;count_i int;
BEGIN
 IF p_actions IS NULL OR jsonb_typeof(p_actions)<>'array' OR jsonb_array_length(p_actions)>52 THEN RAISE EXCEPTION 'delayed:invalid_journal';END IF;
 PERFORM pg_advisory_xact_lock_shared(731907241);
 r:=public.delayed_sealed_load(p_child,p_actor);
 IF r->>'game_type'<>'tri-towers' OR r->>'tri_mode'<>'friendly_fast' THEN RAISE EXCEPTION 'delayed:fast_unavailable';END IF;
 SELECT * INTO STRICT f FROM private.tri_fast_rounds WHERE id=p_round AND child_id=p_child AND actor=p_actor FOR UPDATE;
 n:=jsonb_array_length(p_actions);count_i:=jsonb_array_length(f.actions);
 -- Every overlap must be identical, including late replay after round/match continuation.
 IF EXISTS(SELECT FROM generate_series(0,least(n,count_i)-1) AS overlap(position) WHERE f.actions->overlap.position IS DISTINCT FROM p_actions->overlap.position) THEN RAISE EXCEPTION 'delayed:journal_conflict';END IF;
 IF n<=count_i THEN RETURN jsonb_build_object('ack',count_i,'roundId',f.id);END IF;
 IF (r->>'held')::boolean OR r->>'actor'<>p_actor::text OR (r->>'segment')::bigint<>f.segment
 OR (r->>'partRevision')::bigint<>f.last_revision OR nullif(r#>'{state,board}','null') IS NULL THEN RAISE EXCEPTION 'delayed:journal_stale';END IF;
 at_i:=floor(extract(epoch FROM clock_timestamp())*1000)::bigint;
 IF at_i>=least((r#>>'{state,board,deadline}')::bigint,floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000)::bigint)
 THEN RAISE EXCEPTION 'delayed:journal_expired';END IF;
 revision_i:=(r->>'revision')::bigint;
 FOR i IN count_i..n-1 LOOP
  intent:=p_actions->i;
  IF jsonb_typeof(intent)<>'object' OR (intent-ARRAY['type','index'])<>'{}'::jsonb
   OR coalesce(intent->>'type','') NOT IN ('remove','draw','take_score')
   OR (intent->>'type'='remove' AND (coalesce(intent->>'index','')!~ '^[0-9]+$' OR (intent->>'index')::int NOT BETWEEN 0 AND 27))
   OR (intent->>'type'<>'remove' AND intent ? 'index') THEN RAISE EXCEPTION 'delayed:invalid_journal';END IF;
  r:=jsonb_set(r,'{server_at}',to_jsonb(at_i));
  -- The deployed v5 SQL core owns legality, score, high-run, bonuses and completion.
  next_i:=private.delayed_sealed_board_transition(r,intent);
  IF (next_i->>'advanced')::boolean AND i<>n-1 THEN RAISE EXCEPTION 'delayed:journal_after_completion';END IF;
  r:=jsonb_set(r,'{state}',next_i->'state');
 END LOOP;
 fingerprint:=jsonb_build_object('child',p_child,'revision',revision_i,'segment',f.segment,
 'intent',jsonb_build_object('type','fast_checkpoint','roundId',f.id,'through',n));
 result_i:=public.delayed_sealed_commit(p_child,p_actor,revision_i,next_i->'state','action',at_i,(next_i->>'advanced')::boolean,request_i,fingerprint);
 IF result_i->>'outcome'<>'committed' THEN RAISE EXCEPTION 'delayed:journal_stale';END IF;
 UPDATE private.tri_fast_rounds SET actions=p_actions,last_revision=(result_i#>>'{record,partRevision}')::bigint WHERE id=f.id;
 RETURN jsonb_build_object('ack',n,'roundId',f.id);
END $$;
REVOKE ALL ON FUNCTION private.tri_fast_mode_immutable(),private.tri_fast_journal_immutable() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.delayed_tri_fast_open(uuid,uuid),public.delayed_tri_fast_checkpoint(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delayed_tri_fast_open(uuid,uuid),public.delayed_tri_fast_checkpoint(uuid,uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
