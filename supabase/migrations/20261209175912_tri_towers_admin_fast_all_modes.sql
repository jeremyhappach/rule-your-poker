-- Tri-Towers only. Existing sessions retain their frozen mode.
BEGIN;
CREATE TABLE private.tri_play_default (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 mode text NOT NULL CHECK(mode IN ('friendly_fast','server_enforced')),
 revision bigint NOT NULL DEFAULT 0
);
INSERT INTO private.tri_play_default VALUES(true,'friendly_fast',0);
ALTER TABLE private.tri_play_default ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.tri_play_default FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.tri_towers_play_default(p_mode text DEFAULT NULL,p_revision bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r private.tri_play_default;
BEGIN
 PERFORM private.require_account_enabled(auth.uid());
 IF NOT EXISTS(SELECT FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') THEN
  RAISE EXCEPTION 'tri_towers:admin_required' USING ERRCODE='42501';END IF;
 SELECT * INTO STRICT r FROM private.tri_play_default WHERE singleton FOR UPDATE;
 IF p_mode IS NOT NULL THEN
  IF p_mode NOT IN ('friendly_fast','server_enforced') THEN RAISE EXCEPTION 'tri_towers:invalid_mode';END IF;
  IF p_revision IS DISTINCT FROM r.revision THEN RAISE EXCEPTION 'tri_towers:settings_changed';END IF;
  UPDATE private.tri_play_default SET mode=p_mode,revision=revision+1 WHERE singleton RETURNING * INTO r;
 END IF;
 RETURN jsonb_build_object('mode',r.mode,'revision',r.revision);
END $$;
REVOKE ALL ON FUNCTION public.tri_towers_play_default(text,bigint) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.tri_towers_play_default(text,bigint) TO authenticated;

ALTER TABLE private.arcade_runs ADD COLUMN tri_mode text NOT NULL DEFAULT 'server_enforced' CHECK(tri_mode IN ('friendly_fast','server_enforced'));
ALTER TABLE private.tri_towers_matches ADD COLUMN tri_mode text NOT NULL DEFAULT 'server_enforced' CHECK(tri_mode IN ('friendly_fast','server_enforced'));
CREATE FUNCTION private.tri_snapshot_play_mode() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.tri_mode IS DISTINCT FROM OLD.tri_mode THEN RAISE EXCEPTION 'tri_towers:immutable_mode';END IF;
 ELSE
  NEW.tri_mode:='server_enforced';
  IF (TG_TABLE_NAME='arcade_runs' AND to_jsonb(NEW)->>'game'='tri-towers' AND to_jsonb(NEW)->>'ruleset'='tri-towers/5')
   OR (TG_TABLE_NAME='tri_towers_matches' AND to_jsonb(NEW)#>>'{state,rules,version}'='tri-towers/5') THEN
   IF TG_TABLE_NAME='arcade_runs' THEN SELECT mode INTO NEW.tri_mode FROM private.tri_play_default WHERE singleton;
   ELSE SELECT coalesce(config->>'triMode','server_enforced') INTO NEW.tri_mode FROM public.dealer_games WHERE id=(to_jsonb(NEW)->>'dealer_game_id')::uuid;END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.tri_snapshot_play_mode() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER tri_snapshot_play_mode BEFORE INSERT OR UPDATE OF tri_mode ON private.arcade_runs FOR EACH ROW EXECUTE FUNCTION private.tri_snapshot_play_mode();
CREATE TRIGGER tri_snapshot_play_mode BEFORE INSERT OR UPDATE OF tri_mode ON private.tri_towers_matches FOR EACH ROW EXECUTE FUNCTION private.tri_snapshot_play_mode();

CREATE TABLE private.tri_local_rounds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK(kind IN ('arcade','live')),
 session_id uuid NOT NULL, actor uuid NOT NULL, segment text NOT NULL,
 initial_board jsonb NOT NULL, secret text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32),'base64'),
 actions jsonb NOT NULL DEFAULT '[]', last_revision bigint NOT NULL,
 UNIQUE(kind,session_id,actor,segment),
 CHECK(jsonb_typeof(actions)='array' AND jsonb_array_length(actions)<=52)
);
ALTER TABLE private.tri_local_rounds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.tri_local_rounds FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.tri_local_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF (to_jsonb(NEW)-ARRAY['actions','last_revision']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['actions','last_revision'])
  OR NEW.last_revision<OLD.last_revision OR jsonb_array_length(NEW.actions)<jsonb_array_length(OLD.actions)
  OR EXISTS(SELECT FROM jsonb_array_elements(OLD.actions) WITH ORDINALITY a(v,i) WHERE NEW.actions->(i::int-1) IS DISTINCT FROM v)
 THEN RAISE EXCEPTION 'tri_towers:immutable_journal';END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.tri_local_immutable() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER tri_local_immutable BEFORE UPDATE ON private.tri_local_rounds FOR EACH ROW EXECUTE FUNCTION private.tri_local_immutable();

-- One locked context for each lifecycle; projection remains owned by that lifecycle.
CREATE FUNCTION private.tri_local_context(p_kind text,p_session uuid,p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m private.tri_towers_matches; r private.arcade_runs; g public.games; v jsonb; player uuid; at_ms bigint;
BEGIN
 PERFORM private.require_account_enabled(p_actor);
 IF p_kind='arcade' THEN
  v:=public.arcade_tri_step(p_actor,p_session);
  SELECT * INTO STRICT r FROM private.arcade_runs WHERE id=p_session;
  RETURN jsonb_build_object('mode',r.tri_mode,'revision',r.revision,'state',r.state,'board',r.state->'board',
   'segment',r.state->>'roundId','active',r.status='active','projection',v->'projection');
 ELSIF p_kind='live' THEN
  PERFORM set_config('request.jwt.claim.sub',p_actor::text,true);
  SELECT * INTO STRICT m FROM private.tri_towers_matches WHERE dealer_game_id=p_session;
  PERFORM 1 FROM public.rounds WHERE id=m.round_id FOR UPDATE;
  SELECT * INTO STRICT g FROM public.games WHERE id=m.game_id FOR UPDATE;
  SELECT * INTO STRICT m FROM private.tri_towers_matches WHERE dealer_game_id=p_session FOR UPDATE;
  SELECT id INTO player FROM public.players WHERE game_id=m.game_id AND user_id=p_actor AND status<>'left' AND NOT is_bot;
  IF player IS NULL OR NOT private.tri_towers_actor_allowed(p_actor)
   OR NOT EXISTS(SELECT FROM jsonb_array_elements(m.state->'players') p WHERE p->>'id'=player::text)
  THEN RAISE EXCEPTION 'tri_towers:participant_required' USING ERRCODE='42501';END IF;
  v:=public.tri_towers_present_celebration(p_session);
  RETURN jsonb_build_object('mode',m.tri_mode,'revision',m.revision,'state',m.state,'board',m.state,
   'segment',concat_ws(':',m.round_id,m.state->>'turnIndex',m.state->>'stage'),
   'active',g.current_game_uuid=m.dealer_game_id AND g.game_type='tri-towers' AND g.status='in_progress' AND NOT m.finished AND NOT g.is_paused
     AND m.state->'players'->(m.state->>'turnIndex')::int->>'id'=player::text,
   'projection',v);
 END IF;
 RAISE EXCEPTION 'tri_towers:invalid_kind';
END $$;
REVOKE ALL ON FUNCTION private.tri_local_context(text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.tri_local_open(p_kind text,p_session uuid,p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c jsonb; j private.tri_local_rounds;
BEGIN
 c:=private.tri_local_context(p_kind,p_session,p_actor);
 IF c->>'mode'<>'friendly_fast' OR NOT coalesce((c->>'active')::boolean,false)
  OR c#>>'{board,phase}'<>'playing' OR c#>>'{board,rules,version}'<>'tri-towers/5'
  OR (c#>>'{board,deadline}')::bigint<=floor(extract(epoch FROM clock_timestamp())*1000) THEN RETURN NULL;END IF;
 INSERT INTO private.tri_local_rounds(kind,session_id,actor,segment,initial_board,last_revision)
 VALUES(p_kind,p_session,p_actor,c->>'segment',c->'board',(c->>'revision')::bigint)
 ON CONFLICT(kind,session_id,actor,segment) DO NOTHING;
 SELECT * INTO STRICT j FROM private.tri_local_rounds WHERE kind=p_kind AND session_id=p_session AND actor=p_actor AND segment=c->>'segment' FOR UPDATE;
 -- Pause/resume may advance revision and deadline, but never alters accepted actions.
 -- All gameplay writes after initialization use this journal. Changed round/phase
 -- is excluded above, and direct per-move writes are rejected below.
 IF j.last_revision<>(c->>'revision')::bigint THEN
  IF p_kind<>'live' THEN RAISE EXCEPTION 'tri_towers:stale_journal';END IF;
  UPDATE private.tri_local_rounds SET last_revision=(c->>'revision')::bigint WHERE id=j.id RETURNING * INTO j;
 END IF;
 RETURN to_jsonb(j)||jsonb_build_object('segment',0,'initial_board',
  jsonb_set(j.initial_board,'{deadline}',c#>'{board,deadline}'));
END $$;
REVOKE ALL ON FUNCTION public.tri_local_open(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.tri_local_open(text,uuid,uuid) TO service_role;

CREATE FUNCTION public.tri_local_checkpoint(p_kind text,p_session uuid,p_actor uuid,p_round uuid,p_actions jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c jsonb; j private.tri_local_rounds; a jsonb; s jsonb; at_ms bigint; n int; i int; committed jsonb;
BEGIN
 c:=private.tri_local_context(p_kind,p_session,p_actor);
 IF c->>'mode'<>'friendly_fast' THEN RAISE EXCEPTION 'tri_towers:server_enforced';END IF;
 SELECT * INTO j FROM private.tri_local_rounds WHERE id=p_round AND kind=p_kind AND session_id=p_session AND actor=p_actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'tri_towers:round_identity';END IF;
 IF jsonb_typeof(p_actions) IS DISTINCT FROM 'array' OR jsonb_array_length(p_actions)>52 THEN RAISE EXCEPTION 'tri_towers:invalid_journal';END IF;
 n:=jsonb_array_length(p_actions);
 FOR i IN 0..least(n,jsonb_array_length(j.actions))-1 LOOP
  IF p_actions->i IS DISTINCT FROM j.actions->i THEN RAISE EXCEPTION 'tri_towers:journal_conflict';END IF;
 END LOOP;
 IF n<=jsonb_array_length(j.actions) THEN RETURN jsonb_build_object('ack',jsonb_array_length(j.actions),'snapshot',c->'projection');END IF;
 at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF NOT coalesce((c->>'active')::boolean,false) OR c->>'segment' IS DISTINCT FROM j.segment
  OR (c->>'revision')::bigint<>j.last_revision OR c#>>'{board,phase}'<>'playing' OR at_ms>=(c#>>'{board,deadline}')::bigint
 THEN RAISE EXCEPTION 'tri_towers:stale_journal';END IF;
 s:=c->'state';
 FOR i IN jsonb_array_length(j.actions)..n-1 LOOP
  a:=p_actions->i;
  IF jsonb_typeof(a)<>'object' OR coalesce(a->>'type','') NOT IN ('remove','draw','take_score')
   OR (a-CASE WHEN a->>'type'='remove' THEN ARRAY['type','index'] ELSE ARRAY['type'] END)<>'{}'
   OR (a->>'type'='remove' AND (jsonb_typeof(a->'index') IS DISTINCT FROM 'number' OR coalesce(a->>'index','') !~ '^[0-9]+$' OR (a->>'index')::int NOT BETWEEN 0 AND 27))
  THEN RAISE EXCEPTION 'tri_towers:invalid_action';END IF;
  IF p_kind='arcade' THEN
   s:=jsonb_set(s,'{board}',private.tri_towers_board_reduce(s->'board',a->>'type',(a->>'index')::int,at_ms));
   s:=s||jsonb_build_object('score',s#>'{board,score}');
   s:=private.arcade_tri_finish_round(s);
   committed:=public.arcade_commit(p_actor,p_session,(SELECT revision FROM private.arcade_runs WHERE id=p_session),s,(s#>>'{board,deadline}')::bigint);
   IF committed->>'outcome' NOT IN ('committed','duplicate') THEN RAISE EXCEPTION 'tri_towers:commit_conflict';END IF;
  ELSE
   IF s#>>'{optionalBonus,choice}'='pending' THEN s:=jsonb_set(s,'{optionalBonus,choice}','"play"');END IF;
   s:=private.tri_towers_reduce(s,a->>'type',(a->>'index')::int,at_ms);
   UPDATE private.tri_towers_matches SET state=s,revision=revision+1 WHERE dealer_game_id=p_session;
   IF s->>'phase'='complete' THEN PERFORM private.tri_towers_settle(p_session);END IF;
  END IF;
 END LOOP;
 UPDATE private.tri_local_rounds SET actions=p_actions,last_revision=CASE WHEN p_kind='arcade'
  THEN (SELECT revision FROM private.arcade_runs WHERE id=p_session)
  ELSE (SELECT revision FROM private.tri_towers_matches WHERE dealer_game_id=p_session) END WHERE id=j.id;
 c:=private.tri_local_context(p_kind,p_session,p_actor);
 RETURN jsonb_build_object('ack',n,'snapshot',c->'projection');
END $$;
REVOKE ALL ON FUNCTION public.tri_local_checkpoint(text,uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.tri_local_checkpoint(text,uuid,uuid,uuid,jsonb) TO service_role;

DO $guard$ BEGIN IF replace(pg_get_functiondef('public.delayed_create(uuid,uuid,boolean,jsonb)'::regprocedure),E'\r','') IS DISTINCT FROM replace($before$CREATE OR REPLACE FUNCTION public.delayed_create(p_request uuid, p_opponent uuid, p_real_money boolean, p_lineup jsonb)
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
$before$,E'\r','') THEN RAISE EXCEPTION 'delayed_create: unexpected production definition';END IF;END $guard$;
CREATE OR REPLACE FUNCTION public.delayed_create(p_request uuid, p_opponent uuid, p_real_money boolean, p_lineup jsonb)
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
  IF item->>'game'='tri-towers' THEN item:=item||jsonb_build_object('triMode',(SELECT mode FROM private.tri_play_default WHERE singleton));END IF;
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
;

DO $guard$ BEGIN IF replace(pg_get_functiondef('private.arcade_tri_projection(private.arcade_runs,bigint)'::regprocedure),E'\r','') IS DISTINCT FROM replace($before$CREATE OR REPLACE FUNCTION private.arcade_tri_projection(run private.arcade_runs, at_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE s jsonb:=run.state; b jsonb:=s->'board'; v jsonb; result jsonb:=s->'results'->-1;
BEGIN
 v:=private.tri_towers_visible(b)-ARRAY['activePlayerId','cursor'];
 SELECT jsonb_object_agg(k,v->k) INTO v FROM unnest(ARRAY['rules','phase','cards','removed','waste','run','score','deadline','event','stockRemaining']) k;
 RETURN jsonb_build_object('id',run.id,'game',run.game,'ruleset',run.ruleset,'revision',run.revision,'status',run.status,
  'serverAt',at_ms,'score',run.score,'dueAt',run.due_at,'events','[]'::jsonb,
  'highRun',private.arcade_tri_high_run(run),
  'completion',(SELECT record FROM private.arcade_results WHERE run_id=run.id),
  'view',v||jsonb_build_object('roundId',s->>'roundId','round',s->'round','result',CASE WHEN b->>'phase'='stage_complete' THEN result ELSE NULL END,
   'scorePresentation',CASE WHEN b->>'phase'='stage_complete' THEN jsonb_build_object('startedAt',CASE WHEN run.ruleset IN ('tri-towers/4','tri-towers/5') THEN (result->>'completedAt')::bigint ELSE (b->>'deadline')::bigint-(run.config->>'holdMs')::bigint END,
    'endsAt',(b->>'deadline')::bigint,'from',result->'scoreBefore','to',result->'score') ELSE NULL END));
END $function$
$before$,E'\r','') THEN RAISE EXCEPTION 'arcade_tri_projection: unexpected production definition';END IF;END $guard$;
CREATE OR REPLACE FUNCTION private.arcade_tri_projection(run private.arcade_runs, at_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE s jsonb:=run.state; b jsonb:=s->'board'; v jsonb; result jsonb:=s->'results'->-1;
BEGIN
 v:=private.tri_towers_visible(b)-ARRAY['activePlayerId','cursor'];
 SELECT jsonb_object_agg(k,v->k) INTO v FROM unnest(ARRAY['rules','phase','cards','removed','waste','run','score','deadline','event','stockRemaining']) k;
 RETURN jsonb_build_object('triMode',run.tri_mode,'id',run.id,'game',run.game,'ruleset',run.ruleset,'revision',run.revision,'status',run.status,
  'serverAt',at_ms,'score',run.score,'dueAt',run.due_at,'events','[]'::jsonb,
  'highRun',private.arcade_tri_high_run(run),
  'completion',(SELECT record FROM private.arcade_results WHERE run_id=run.id),
  'view',v||jsonb_build_object('roundId',s->>'roundId','round',s->'round','result',CASE WHEN b->>'phase'='stage_complete' THEN result ELSE NULL END,
   'scorePresentation',CASE WHEN b->>'phase'='stage_complete' THEN jsonb_build_object('startedAt',CASE WHEN run.ruleset IN ('tri-towers/4','tri-towers/5') THEN (result->>'completedAt')::bigint ELSE (b->>'deadline')::bigint-(run.config->>'holdMs')::bigint END,
    'endsAt',(b->>'deadline')::bigint,'from',result->'scoreBefore','to',result->'score') ELSE NULL END));
END $function$
;

DO $guard$ BEGIN IF replace(pg_get_functiondef('public.tri_towers_snapshot(uuid)'::regprocedure),E'\r','') IS DISTINCT FROM replace($before$CREATE OR REPLACE FUNCTION public.tri_towers_snapshot(p_dealer_game_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v jsonb; balances jsonb; batch public.gameplay_transfer_batches; result_id uuid;
BEGIN
 v:=public.tri_towers_snapshot_v1(p_dealer_game_id);
 IF v->'settlement'<>'null'::jsonb THEN
  SELECT jsonb_object_agg(player_id::text,chips) INTO balances FROM public.session_player_snapshots WHERE dealer_game_id=p_dealer_game_id;
 ELSE
  SELECT jsonb_object_agg(id::text,chips) INTO balances FROM public.players WHERE game_id=(v#>>'{identity,sessionId}')::uuid;
 END IF;
 SELECT * INTO batch FROM public.gameplay_transfer_batches WHERE dealer_game_id=p_dealer_game_id ORDER BY cursor DESC LIMIT 1;
 SELECT id INTO result_id FROM public.game_results WHERE dealer_game_id=p_dealer_game_id AND settlement_key='tri_towers_terminal';
 RETURN v||jsonb_build_object('financial',jsonb_build_object('balances',coalesce(balances,'{}'::jsonb),'resultId',result_id,
  'batch',CASE WHEN batch.id IS NOT NULL THEN to_jsonb(batch) ELSE NULL END));
END $function$
$before$,E'\r','') THEN RAISE EXCEPTION 'tri_towers_snapshot: unexpected production definition';END IF;END $guard$;
CREATE OR REPLACE FUNCTION public.tri_towers_snapshot(p_dealer_game_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v jsonb; balances jsonb; batch public.gameplay_transfer_batches; result_id uuid;
BEGIN
 v:=public.tri_towers_snapshot_v1(p_dealer_game_id);
 IF v->'settlement'<>'null'::jsonb THEN
  SELECT jsonb_object_agg(player_id::text,chips) INTO balances FROM public.session_player_snapshots WHERE dealer_game_id=p_dealer_game_id;
 ELSE
  SELECT jsonb_object_agg(id::text,chips) INTO balances FROM public.players WHERE game_id=(v#>>'{identity,sessionId}')::uuid;
 END IF;
 SELECT * INTO batch FROM public.gameplay_transfer_batches WHERE dealer_game_id=p_dealer_game_id ORDER BY cursor DESC LIMIT 1;
 SELECT id INTO result_id FROM public.game_results WHERE dealer_game_id=p_dealer_game_id AND settlement_key='tri_towers_terminal';
 RETURN v||jsonb_build_object('triMode',(SELECT tri_mode FROM private.tri_towers_matches WHERE dealer_game_id=p_dealer_game_id),'financial',jsonb_build_object('balances',coalesce(balances,'{}'::jsonb),'resultId',result_id,
  'batch',CASE WHEN batch.id IS NOT NULL THEN to_jsonb(batch) ELSE NULL END));
END $function$
;

DO $guard$ BEGIN IF replace(pg_get_functiondef('public.tri_towers_action(uuid,uuid,bigint,text,integer)'::regprocedure),E'\r','') IS DISTINCT FROM replace($before$CREATE OR REPLACE FUNCTION public.tri_towers_action(p_dealer_game_id uuid, p_request_id uuid, p_revision bigint, p_action text, p_index integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m private.tri_towers_matches; g public.games; actor uuid:=auth.uid(); player uuid; prior private.tri_towers_requests;
 command jsonb:=jsonb_build_object('revision',p_revision,'action',p_action,'index',p_index); at_ms bigint:=floor(extract(epoch FROM clock_timestamp())*1000);
BEGIN
 SELECT * INTO STRICT m FROM private.tri_towers_matches WHERE dealer_game_id=p_dealer_game_id;
 PERFORM 1 FROM public.rounds WHERE id=m.round_id FOR UPDATE;
 SELECT * INTO STRICT g FROM public.games WHERE id=m.game_id FOR UPDATE;
 SELECT * INTO STRICT m FROM private.tri_towers_matches WHERE dealer_game_id=p_dealer_game_id FOR UPDATE;
 SELECT id INTO player FROM public.players WHERE game_id=m.game_id AND user_id=actor AND status<>'left' AND NOT is_bot;
 at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF player IS NULL OR NOT private.tri_towers_actor_allowed(actor) OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(m.state->'players') p WHERE p->>'id'=player::text) THEN RAISE EXCEPTION 'tri_towers:participant_required' USING ERRCODE='42501'; END IF;
 IF p_request_id IS NULL OR p_revision IS NULL OR p_action IS NULL OR p_action NOT IN ('start','remove','draw','continue','give_up','take_score') THEN RAISE EXCEPTION 'tri_towers:invalid_command'; END IF;
 SELECT * INTO prior FROM private.tri_towers_requests WHERE dealer_game_id=p_dealer_game_id AND request_id=p_request_id;
 IF FOUND THEN
  IF prior.actor<>actor OR prior.command<>command THEN RAISE EXCEPTION 'tri_towers:replay_conflict'; END IF;
  RETURN public.tri_towers_snapshot(p_dealer_game_id);
 END IF;
 IF g.current_game_uuid IS DISTINCT FROM m.dealer_game_id OR g.game_type IS DISTINCT FROM 'tri-towers' OR g.status<>'in_progress' OR m.finished OR g.is_paused THEN RAISE EXCEPTION 'tri_towers:inactive'; END IF;
 IF m.revision<>p_revision THEN RAISE EXCEPTION 'tri_towers:stale_revision'; END IF;
 IF m.state->'players'->(m.state->>'turnIndex')::integer->>'id' IS DISTINCT FROM player::text THEN RAISE EXCEPTION 'tri_towers:spectator' USING ERRCODE='42501'; END IF;
 IF m.state#>>'{optionalBonus,choice}'='pending' THEN m.state:=jsonb_set(m.state,'{optionalBonus,choice}','"play"');END IF;
 m.state:=private.tri_towers_reduce(m.state,p_action,p_index,at_ms);
 INSERT INTO private.tri_towers_requests VALUES(m.dealer_game_id,p_request_id,actor,command);
 UPDATE private.tri_towers_matches SET state=m.state,revision=revision+1 WHERE dealer_game_id=m.dealer_game_id;
 IF m.state->>'phase'='complete' THEN PERFORM private.tri_towers_settle(m.dealer_game_id); END IF;
 RETURN public.tri_towers_snapshot(m.dealer_game_id);
END $function$
$before$,E'\r','') THEN RAISE EXCEPTION 'tri_towers_action: unexpected production definition';END IF;END $guard$;
CREATE OR REPLACE FUNCTION public.tri_towers_action(p_dealer_game_id uuid, p_request_id uuid, p_revision bigint, p_action text, p_index integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m private.tri_towers_matches; g public.games; actor uuid:=auth.uid(); player uuid; prior private.tri_towers_requests;
 command jsonb:=jsonb_build_object('revision',p_revision,'action',p_action,'index',p_index); at_ms bigint:=floor(extract(epoch FROM clock_timestamp())*1000);
BEGIN
 SELECT * INTO STRICT m FROM private.tri_towers_matches WHERE dealer_game_id=p_dealer_game_id;
 PERFORM 1 FROM public.rounds WHERE id=m.round_id FOR UPDATE;
 SELECT * INTO STRICT g FROM public.games WHERE id=m.game_id FOR UPDATE;
 SELECT * INTO STRICT m FROM private.tri_towers_matches WHERE dealer_game_id=p_dealer_game_id FOR UPDATE;
 SELECT id INTO player FROM public.players WHERE game_id=m.game_id AND user_id=actor AND status<>'left' AND NOT is_bot;
 at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF player IS NULL OR NOT private.tri_towers_actor_allowed(actor) OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(m.state->'players') p WHERE p->>'id'=player::text) THEN RAISE EXCEPTION 'tri_towers:participant_required' USING ERRCODE='42501'; END IF;
 IF p_request_id IS NULL OR p_revision IS NULL OR p_action IS NULL OR p_action NOT IN ('start','remove','draw','continue','give_up','take_score') THEN RAISE EXCEPTION 'tri_towers:invalid_command'; END IF;
 SELECT * INTO prior FROM private.tri_towers_requests WHERE dealer_game_id=p_dealer_game_id AND request_id=p_request_id;
 IF FOUND THEN
  IF prior.actor<>actor OR prior.command<>command THEN RAISE EXCEPTION 'tri_towers:replay_conflict'; END IF;
  RETURN public.tri_towers_snapshot(p_dealer_game_id);
 END IF;
 IF g.current_game_uuid IS DISTINCT FROM m.dealer_game_id OR g.game_type IS DISTINCT FROM 'tri-towers' OR g.status<>'in_progress' OR m.finished OR g.is_paused THEN RAISE EXCEPTION 'tri_towers:inactive'; END IF;
 IF m.revision<>p_revision THEN RAISE EXCEPTION 'tri_towers:stale_revision'; END IF;
 IF m.state->'players'->(m.state->>'turnIndex')::integer->>'id' IS DISTINCT FROM player::text THEN RAISE EXCEPTION 'tri_towers:spectator' USING ERRCODE='42501'; END IF;
 IF p_action IN ('remove','draw','take_score','give_up') AND EXISTS(SELECT FROM private.tri_local_rounds WHERE kind='live' AND session_id=p_dealer_game_id AND segment=concat_ws(':',m.round_id,m.state->>'turnIndex',m.state->>'stage')) THEN RAISE EXCEPTION 'tri_towers:journal_required';END IF;
 IF m.state#>>'{optionalBonus,choice}'='pending' THEN m.state:=jsonb_set(m.state,'{optionalBonus,choice}','"play"');END IF;
 m.state:=private.tri_towers_reduce(m.state,p_action,p_index,at_ms);
 INSERT INTO private.tri_towers_requests VALUES(m.dealer_game_id,p_request_id,actor,command);
 UPDATE private.tri_towers_matches SET state=m.state,revision=revision+1 WHERE dealer_game_id=m.dealer_game_id;
 IF m.state->>'phase'='complete' THEN PERFORM private.tri_towers_settle(m.dealer_game_id); END IF;
 RETURN public.tri_towers_snapshot(m.dealer_game_id);
END $function$
;

DO $guard$ BEGIN IF replace(pg_get_functiondef('public.arcade_tri_step(uuid,uuid,bigint,text,uuid,text,integer,uuid)'::regprocedure),E'\r','') IS DISTINCT FROM replace($before$CREATE OR REPLACE FUNCTION public.arcade_tri_step(p_actor uuid, p_run uuid, p_revision bigint DEFAULT NULL::bigint, p_round text DEFAULT NULL::text, p_request uuid DEFAULT NULL::uuid, p_action text DEFAULT NULL::text, p_index integer DEFAULT NULL::integer, p_token uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE run private.arcade_runs;s jsonb;next_s jsonb;receipt private.arcade_command_receipts;fingerprint text;
 at_ms bigint;outcome text:='current';committed jsonb;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_account_enabled(p_actor); END IF;
 IF p_actor IS NULL THEN
  IF p_action IS NOT NULL OR NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND token=p_token AND claimed AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION 'arcade:recovery_denied' USING ERRCODE='42501';END IF;
 ELSIF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 SELECT * INTO run FROM private.arcade_runs WHERE id=p_run FOR UPDATE;
 IF NOT FOUND OR run.game<>'tri-towers' OR (p_actor IS NOT NULL AND run.user_id<>p_actor) THEN RAISE EXCEPTION 'arcade:not_found' USING ERRCODE='42501';END IF;
 at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF p_action IS NOT NULL THEN
  IF p_request IS NULL OR p_revision IS NULL OR p_round IS NULL OR p_action NOT IN('remove','draw','take_score','abandon') THEN RAISE EXCEPTION 'arcade:invalid_command';END IF;
  fingerprint:=jsonb_build_array(p_run,p_revision,p_round,p_action,p_index)::text;
  SELECT * INTO receipt FROM private.arcade_command_receipts WHERE user_id=run.user_id AND request_id=p_request;
  IF FOUND THEN
   IF receipt.run_id<>p_run OR receipt.fingerprint IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'arcade:request_conflict';END IF;
   RETURN jsonb_build_object('outcome','duplicate','record',private.arcade_record(run),'projection',private.arcade_tri_projection(run,at_ms));
  END IF;
 END IF;
 s:=run.state;
 IF run.status='active' THEN
  IF s IS NULL THEN
   s:=jsonb_build_object('runId',run.id,'userId',run.user_id,'config',run.config,'round',1,'roundId',run.id||':1','status','active','score',0,'results','[]'::jsonb,
    'board',private.tri_towers_board_deal(jsonb_build_object('rules',run.config,'score',0),floor(extract(epoch FROM run.created_at)*1000)::bigint));
  END IF;
  next_s:=private.arcade_tri_advance(s,at_ms);
  IF next_s IS DISTINCT FROM run.state THEN
   committed:=public.arcade_commit(p_actor,run.id,run.revision,next_s,(next_s#>>'{board,deadline}')::bigint,NULL,NULL,p_token);
   SELECT * INTO run FROM private.arcade_runs WHERE id=p_run;
  END IF;
 END IF;
 IF p_action IS NOT NULL THEN
  IF run.status<>'active' OR run.revision<>p_revision OR run.state->>'roundId' IS DISTINCT FROM p_round THEN outcome:='stale';
  ELSE
   s:=run.state;
   IF p_action='abandon' THEN s:=s||jsonb_build_object('status','abandoned');
   ELSE
    s:=jsonb_set(s,'{board}',private.tri_towers_board_reduce(s->'board',p_action,p_index,at_ms));
    s:=s||jsonb_build_object('score',s#>'{board,score}');s:=private.arcade_tri_finish_round(s);
   END IF;
   committed:=public.arcade_commit(p_actor,run.id,run.revision,s,(s#>>'{board,deadline}')::bigint,p_request,fingerprint,p_token);
   SELECT * INTO run FROM private.arcade_runs WHERE id=p_run;outcome:='committed';
  END IF;
 END IF;
 RETURN jsonb_build_object('outcome',outcome,'record',private.arcade_record(run),'projection',private.arcade_tri_projection(run,at_ms));
END $function$
$before$,E'\r','') THEN RAISE EXCEPTION 'arcade_tri_step: unexpected production definition';END IF;END $guard$;
CREATE OR REPLACE FUNCTION public.arcade_tri_step(p_actor uuid, p_run uuid, p_revision bigint DEFAULT NULL::bigint, p_round text DEFAULT NULL::text, p_request uuid DEFAULT NULL::uuid, p_action text DEFAULT NULL::text, p_index integer DEFAULT NULL::integer, p_token uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE run private.arcade_runs;s jsonb;next_s jsonb;receipt private.arcade_command_receipts;fingerprint text;
 at_ms bigint;outcome text:='current';committed jsonb;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_account_enabled(p_actor); END IF;
 IF p_actor IS NULL THEN
  IF p_action IS NOT NULL OR NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND token=p_token AND claimed AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION 'arcade:recovery_denied' USING ERRCODE='42501';END IF;
 ELSIF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 SELECT * INTO run FROM private.arcade_runs WHERE id=p_run FOR UPDATE;
 IF NOT FOUND OR run.game<>'tri-towers' OR (p_actor IS NOT NULL AND run.user_id<>p_actor) THEN RAISE EXCEPTION 'arcade:not_found' USING ERRCODE='42501';END IF;
 at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF p_action IS NOT NULL THEN
  IF p_request IS NULL OR p_revision IS NULL OR p_round IS NULL OR p_action NOT IN('remove','draw','take_score','abandon') THEN RAISE EXCEPTION 'arcade:invalid_command';END IF;
  fingerprint:=jsonb_build_array(p_run,p_revision,p_round,p_action,p_index)::text;
  SELECT * INTO receipt FROM private.arcade_command_receipts WHERE user_id=run.user_id AND request_id=p_request;
  IF FOUND THEN
   IF receipt.run_id<>p_run OR receipt.fingerprint IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'arcade:request_conflict';END IF;
   RETURN jsonb_build_object('outcome','duplicate','record',private.arcade_record(run),'projection',private.arcade_tri_projection(run,at_ms));
  END IF;
 END IF;
 IF p_action IN ('remove','draw','take_score') AND EXISTS(SELECT FROM private.tri_local_rounds WHERE kind='arcade' AND session_id=p_run AND actor=p_actor AND segment=run.state->>'roundId') THEN RAISE EXCEPTION 'arcade:journal_required';END IF;
 s:=run.state;
 IF run.status='active' THEN
  IF s IS NULL THEN
   s:=jsonb_build_object('runId',run.id,'userId',run.user_id,'config',run.config,'round',1,'roundId',run.id||':1','status','active','score',0,'results','[]'::jsonb,
    'board',private.tri_towers_board_deal(jsonb_build_object('rules',run.config,'score',0),floor(extract(epoch FROM run.created_at)*1000)::bigint));
  END IF;
  next_s:=private.arcade_tri_advance(s,at_ms);
  IF next_s IS DISTINCT FROM run.state THEN
   committed:=public.arcade_commit(p_actor,run.id,run.revision,next_s,(next_s#>>'{board,deadline}')::bigint,NULL,NULL,p_token);
   SELECT * INTO run FROM private.arcade_runs WHERE id=p_run;
  END IF;
 END IF;
 IF p_action IS NOT NULL THEN
  IF run.status<>'active' OR run.revision<>p_revision OR run.state->>'roundId' IS DISTINCT FROM p_round THEN outcome:='stale';
  ELSE
   s:=run.state;
   IF p_action='abandon' THEN s:=s||jsonb_build_object('status','abandoned');
   ELSE
    s:=jsonb_set(s,'{board}',private.tri_towers_board_reduce(s->'board',p_action,p_index,at_ms));
    s:=s||jsonb_build_object('score',s#>'{board,score}');s:=private.arcade_tri_finish_round(s);
   END IF;
   committed:=public.arcade_commit(p_actor,run.id,run.revision,s,(s#>>'{board,deadline}')::bigint,p_request,fingerprint,p_token);
   SELECT * INTO run FROM private.arcade_runs WHERE id=p_run;outcome:='committed';
  END IF;
 END IF;
 RETURN jsonb_build_object('outcome',outcome,'record',private.arcade_record(run),'projection',private.arcade_tri_projection(run,at_ms));
END $function$
;

DO $guard$ BEGIN IF replace(pg_get_functiondef('public.tri_towers_configure(uuid,uuid,integer,text,jsonb,timestamptz)'::regprocedure),E'\r','') IS DISTINCT FROM replace($before$CREATE OR REPLACE FUNCTION public.tri_towers_configure(p_game_id uuid, p_dealer_player_id uuid, p_expected_dealer_position integer, p_game_type text, p_config jsonb, p_expected_config_deadline timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE g public.games; d public.players; dg public.dealer_games; r uuid:=gen_random_uuid(); actor uuid:=auth.uid();
 claim private.dealer_game_setup_commits; hash text; stake_i integer; people jsonb; s jsonb; result jsonb; setup_players jsonb;
BEGIN
 IF NOT private.tri_towers_actor_allowed(actor) OR p_game_type IS DISTINCT FROM 'tri-towers' THEN RAISE EXCEPTION 'tri_towers:release_closed' USING ERRCODE='42501';END IF;
 SELECT * INTO STRICT g FROM public.games WHERE id=p_game_id FOR UPDATE;
 SELECT * INTO STRICT d FROM public.players WHERE id=p_dealer_player_id AND game_id=g.id;
 IF d.user_id IS DISTINCT FROM actor OR d.is_bot THEN RAISE EXCEPTION 'tri_towers:dealer_required' USING ERRCODE='42501';END IF;

 IF coalesce(p_config->>'ante_amount','') !~ '^[1-9][0-9]{0,3}$' OR p_expected_config_deadline IS NULL THEN RAISE EXCEPTION 'tri_towers:config';END IF;stake_i:=(p_config->>'ante_amount')::integer;
 hash:=md5(jsonb_build_array(p_game_id,p_dealer_player_id,p_expected_dealer_position,p_config,p_expected_config_deadline)::text);
 SELECT * INTO claim FROM private.dealer_game_setup_commits WHERE game_id=g.id AND expected_config_deadline=p_expected_config_deadline AND expected_dealer_position=p_expected_dealer_position;
 IF FOUND THEN
  IF claim.request_hash<>hash THEN RAISE EXCEPTION 'tri_towers:setup_replay_conflict';END IF;
  IF g.current_game_uuid IS DISTINCT FROM claim.dealer_game_id THEN RAISE EXCEPTION 'tri_towers:setup_retired';END IF;
  RETURN claim.result||'{"outcome":"already_configured","deduped":true}'::jsonb;
 END IF;
 -- Admission controls creation only; existing setup retries and match authority remain live.
 IF NOT EXISTS(SELECT 1 FROM private.tri_towers_release WHERE singleton AND admission_enabled) THEN RAISE EXCEPTION 'tri_towers:admission_closed' USING ERRCODE='42501';END IF;
 IF d.user_id<>actor OR d.is_bot OR d.sitting_out OR d.status<>'active' OR d.position<>p_expected_dealer_position
 OR g.dealer_position IS DISTINCT FROM p_expected_dealer_position OR g.status NOT IN ('game_selection','configuring')
 OR g.config_deadline IS DISTINCT FROM p_expected_config_deadline OR clock_timestamp()>g.config_deadline OR g.is_paused OR g.pending_session_end THEN RAISE EXCEPTION 'tri_towers:setup_identity';END IF;
 PERFORM 1 FROM public.players WHERE game_id=g.id ORDER BY id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.players WHERE game_id=g.id AND status<>'left' AND NOT is_bot AND NOT private.tri_towers_actor_allowed(user_id)) THEN RAISE EXCEPTION 'tri_towers:tester_required' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.players WHERE game_id=g.id AND status='active' AND NOT sitting_out AND NOT waiting AND position IS NOT NULL AND NOT is_bot) THEN RAISE EXCEPTION 'tri_towers:human_required';END IF;
 SELECT jsonb_agg(jsonb_build_object('id',p.id,'userId',p.user_id,'name',coalesce(pr.username,'Player'),'seat',p.position,'isBot',p.is_bot)
 ORDER BY CASE WHEN p.position<g.dealer_position THEN 0 ELSE 1 END,p.position DESC,p.id) INTO people
 FROM public.players p LEFT JOIN public.profiles pr ON pr.id=p.user_id WHERE p.game_id=g.id AND p.status='active' AND NOT p.sitting_out AND NOT p.waiting AND p.position IS NOT NULL;
 IF coalesce(jsonb_array_length(people),0) NOT BETWEEN 2 AND 7 THEN RAISE EXCEPTION 'tri_towers:player_count';END IF;
 IF coalesce(g.pot,0)<>0 THEN RAISE EXCEPTION 'tri_towers:unfinished_pot';END IF;
 -- Established setup-authority handoff flags, scoped to this validated RPC.
 PERFORM set_config('app.cribbage_authoritative_write','on',true);
 PERFORM set_config('app.gin_rummy_authoritative_write','on',true);
 PERFORM set_config('app.three_five_seven_authoritative_write','on',true);
 PERFORM set_config('app.yahtzee_authoritative_write','on',true);
 IF g.game_type='farkle' THEN PERFORM private.farkle_claim_v1(g.id,g.current_game_uuid,NULL,'configure');END IF;
 INSERT INTO public.dealer_games(session_id,dealer_user_id,game_type,config) VALUES(g.id,actor,'tri-towers',jsonb_build_object('ante_amount',stake_i,'rules',private.tri_towers_rules())) RETURNING * INTO dg;
 UPDATE public.players SET ante_decision=CASE WHEN id=p_dealer_player_id THEN 'ante_up' ELSE NULL END,current_decision=NULL,decision_locked=false,auto_fold=false WHERE game_id=g.id AND id IN(SELECT (p->>'id')::uuid FROM jsonb_array_elements(people) p);
 UPDATE public.games SET game_type='tri-towers',current_game_uuid=dg.id,config_complete=true,config_deadline=NULL,ante_decision_deadline=clock_timestamp()+make_interval(secs=>greatest(1,coalesce(g.ante_decision_timer_seconds,30))),status='ante_decision',ante_amount=stake_i,current_round=NULL,total_hands=0,replay_contract_version=NULL,all_decisions_in=false,all_decisions_in_round_id=NULL WHERE id=g.id RETURNING * INTO g;
 SELECT jsonb_agg(to_jsonb(p) ORDER BY position) INTO setup_players FROM public.players p WHERE game_id=g.id;
 result:=jsonb_build_object('outcome','configured','deduped',false,'setup_identity',jsonb_build_object('game_id',g.id,'dealer_position',p_expected_dealer_position,'expected_config_deadline',p_expected_config_deadline),'game',to_jsonb(g),'dealer_game',to_jsonb(dg),'players',setup_players);
 INSERT INTO private.dealer_game_setup_commits(game_id,expected_config_deadline,expected_dealer_position,request_hash,dealer_game_id,result) VALUES(g.id,p_expected_config_deadline,p_expected_dealer_position,hash,dg.id,result);
 RETURN result;
END $function$
$before$,E'\r','') THEN RAISE EXCEPTION 'tri_towers_configure: unexpected production definition';END IF;END $guard$;
CREATE OR REPLACE FUNCTION public.tri_towers_configure(p_game_id uuid, p_dealer_player_id uuid, p_expected_dealer_position integer, p_game_type text, p_config jsonb, p_expected_config_deadline timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE g public.games; d public.players; dg public.dealer_games; r uuid:=gen_random_uuid(); actor uuid:=auth.uid();
 claim private.dealer_game_setup_commits; hash text; stake_i integer; people jsonb; s jsonb; result jsonb; setup_players jsonb;
BEGIN
 IF NOT private.tri_towers_actor_allowed(actor) OR p_game_type IS DISTINCT FROM 'tri-towers' THEN RAISE EXCEPTION 'tri_towers:release_closed' USING ERRCODE='42501';END IF;
 SELECT * INTO STRICT g FROM public.games WHERE id=p_game_id FOR UPDATE;
 SELECT * INTO STRICT d FROM public.players WHERE id=p_dealer_player_id AND game_id=g.id;
 IF d.user_id IS DISTINCT FROM actor OR d.is_bot THEN RAISE EXCEPTION 'tri_towers:dealer_required' USING ERRCODE='42501';END IF;

 IF coalesce(p_config->>'ante_amount','') !~ '^[1-9][0-9]{0,3}$' OR p_expected_config_deadline IS NULL THEN RAISE EXCEPTION 'tri_towers:config';END IF;stake_i:=(p_config->>'ante_amount')::integer;
 hash:=md5(jsonb_build_array(p_game_id,p_dealer_player_id,p_expected_dealer_position,p_config,p_expected_config_deadline)::text);
 SELECT * INTO claim FROM private.dealer_game_setup_commits WHERE game_id=g.id AND expected_config_deadline=p_expected_config_deadline AND expected_dealer_position=p_expected_dealer_position;
 IF FOUND THEN
  IF claim.request_hash<>hash THEN RAISE EXCEPTION 'tri_towers:setup_replay_conflict';END IF;
  IF g.current_game_uuid IS DISTINCT FROM claim.dealer_game_id THEN RAISE EXCEPTION 'tri_towers:setup_retired';END IF;
  RETURN claim.result||'{"outcome":"already_configured","deduped":true}'::jsonb;
 END IF;
 -- Admission controls creation only; existing setup retries and match authority remain live.
 IF NOT EXISTS(SELECT 1 FROM private.tri_towers_release WHERE singleton AND admission_enabled) THEN RAISE EXCEPTION 'tri_towers:admission_closed' USING ERRCODE='42501';END IF;
 IF d.user_id<>actor OR d.is_bot OR d.sitting_out OR d.status<>'active' OR d.position<>p_expected_dealer_position
 OR g.dealer_position IS DISTINCT FROM p_expected_dealer_position OR g.status NOT IN ('game_selection','configuring')
 OR g.config_deadline IS DISTINCT FROM p_expected_config_deadline OR clock_timestamp()>g.config_deadline OR g.is_paused OR g.pending_session_end THEN RAISE EXCEPTION 'tri_towers:setup_identity';END IF;
 PERFORM 1 FROM public.players WHERE game_id=g.id ORDER BY id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.players WHERE game_id=g.id AND status<>'left' AND NOT is_bot AND NOT private.tri_towers_actor_allowed(user_id)) THEN RAISE EXCEPTION 'tri_towers:tester_required' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.players WHERE game_id=g.id AND status='active' AND NOT sitting_out AND NOT waiting AND position IS NOT NULL AND NOT is_bot) THEN RAISE EXCEPTION 'tri_towers:human_required';END IF;
 SELECT jsonb_agg(jsonb_build_object('id',p.id,'userId',p.user_id,'name',coalesce(pr.username,'Player'),'seat',p.position,'isBot',p.is_bot)
 ORDER BY CASE WHEN p.position<g.dealer_position THEN 0 ELSE 1 END,p.position DESC,p.id) INTO people
 FROM public.players p LEFT JOIN public.profiles pr ON pr.id=p.user_id WHERE p.game_id=g.id AND p.status='active' AND NOT p.sitting_out AND NOT p.waiting AND p.position IS NOT NULL;
 IF coalesce(jsonb_array_length(people),0) NOT BETWEEN 2 AND 7 THEN RAISE EXCEPTION 'tri_towers:player_count';END IF;
 IF coalesce(g.pot,0)<>0 THEN RAISE EXCEPTION 'tri_towers:unfinished_pot';END IF;
 -- Established setup-authority handoff flags, scoped to this validated RPC.
 PERFORM set_config('app.cribbage_authoritative_write','on',true);
 PERFORM set_config('app.gin_rummy_authoritative_write','on',true);
 PERFORM set_config('app.three_five_seven_authoritative_write','on',true);
 PERFORM set_config('app.yahtzee_authoritative_write','on',true);
 IF g.game_type='farkle' THEN PERFORM private.farkle_claim_v1(g.id,g.current_game_uuid,NULL,'configure');END IF;
 INSERT INTO public.dealer_games(session_id,dealer_user_id,game_type,config) VALUES(g.id,actor,'tri-towers',jsonb_build_object('ante_amount',stake_i,'rules',private.tri_towers_rules(),'triMode',(SELECT mode FROM private.tri_play_default WHERE singleton))) RETURNING * INTO dg;
 UPDATE public.players SET ante_decision=CASE WHEN id=p_dealer_player_id THEN 'ante_up' ELSE NULL END,current_decision=NULL,decision_locked=false,auto_fold=false WHERE game_id=g.id AND id IN(SELECT (p->>'id')::uuid FROM jsonb_array_elements(people) p);
 UPDATE public.games SET game_type='tri-towers',current_game_uuid=dg.id,config_complete=true,config_deadline=NULL,ante_decision_deadline=clock_timestamp()+make_interval(secs=>greatest(1,coalesce(g.ante_decision_timer_seconds,30))),status='ante_decision',ante_amount=stake_i,current_round=NULL,total_hands=0,replay_contract_version=NULL,all_decisions_in=false,all_decisions_in_round_id=NULL WHERE id=g.id RETURNING * INTO g;
 SELECT jsonb_agg(to_jsonb(p) ORDER BY position) INTO setup_players FROM public.players p WHERE game_id=g.id;
 result:=jsonb_build_object('outcome','configured','deduped',false,'setup_identity',jsonb_build_object('game_id',g.id,'dealer_position',p_expected_dealer_position,'expected_config_deadline',p_expected_config_deadline),'game',to_jsonb(g),'dealer_game',to_jsonb(dg),'players',setup_players);
 INSERT INTO private.dealer_game_setup_commits(game_id,expected_config_deadline,expected_dealer_position,request_hash,dealer_game_id,result) VALUES(g.id,p_expected_config_deadline,p_expected_dealer_position,hash,dg.id,result);
 RETURN result;
END $function$
;
NOTIFY pgrst,'reload schema';
COMMIT;
