-- New 357 Drop Async admission only. No historical rows or rule changes.
DO $$ BEGIN
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='public.delayed_create' AND p.prokind='f'))) IS DISTINCT FROM '38f48899b2841fe2ccf6a1c57e83f210' THEN RAISE EXCEPTION 'drop357:owner_changed public.delayed_create';END IF;
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='public.delayed_respond' AND p.prokind='f'))) IS DISTINCT FROM '3a5ef964b686430dbfbfa95a34a79c35' THEN RAISE EXCEPTION 'drop357:owner_changed public.delayed_respond';END IF;
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='public.delayed_load' AND p.prokind='f'))) IS DISTINCT FROM '845f05c2911a05d8a41ff767a28a9efc' THEN RAISE EXCEPTION 'drop357:owner_changed public.delayed_load';END IF;
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='public.delayed_capabilities' AND p.prokind='f'))) IS DISTINCT FROM '62ff106ade2c25dbdcc8ed99df7d209f' THEN RAISE EXCEPTION 'drop357:owner_changed public.delayed_capabilities';END IF;
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='private.delayed_sealed_board' AND p.prokind='f'))) IS DISTINCT FROM '32c3d207ec4c864940750160a5298e50' THEN RAISE EXCEPTION 'drop357:owner_changed private.delayed_sealed_board';END IF;
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='private.delayed_sealed_board_transition' AND p.prokind='f'))) IS DISTINCT FROM '70d7211aa62655f7c7f05070a048381d' THEN RAISE EXCEPTION 'drop357:owner_changed private.delayed_sealed_board_transition';END IF;
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='public.delayed_sealed_board_step' AND p.prokind='f'))) IS DISTINCT FROM 'dafe110b3195246672f6bd690eb58391' THEN RAISE EXCEPTION 'drop357:owner_changed public.delayed_sealed_board_step';END IF;
IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='private.delayed_review_board' AND p.prokind='f'))) IS DISTINCT FROM '46dec864becc2480452ed6ef1f692340' THEN RAISE EXCEPTION 'drop357:owner_changed private.delayed_review_board';END IF;
END $$;
-- 357 Drop uses the existing versioned rules and sealed-round coordinator.
-- Admission stays closed until the client, recovery worker and proofs qualify.
CREATE TABLE private.delayed_drop357_release (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false, real_qualified boolean NOT NULL DEFAULT false
);
INSERT INTO private.delayed_drop357_release(singleton) VALUES(true);
ALTER TABLE private.delayed_drop357_release ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.delayed_drop357_release FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.delayed_drop357_visible(b jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT (SELECT jsonb_object_agg(key,value) FROM jsonb_each(b) WHERE key=ANY(ARRAY[
 'roundId','round','banked','score','phase','lanes','laneResults','current','passesLeft','placements',
 'startedAt','deadline','result','carryChoices']))||jsonb_build_object(
 'ruleset',b#>>'{config,version}','rounds',3,'allFilledMs',b#>'{config,allFilledMs}',
 'stockLeft',52-(b->>'cursor')::int,'completion',NULL)
$$;

CREATE FUNCTION public.delayed_drop357_core(p_child uuid,p_actor uuid,p_operation text,p_round integer,
 p_score bigint,p_board jsonb,p_action text,p_items integer[],p_at bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c private.delayed_children;m private.delayed_matches;b jsonb:=p_board;
BEGIN
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=c.match_id;
 IF c.game_type<>'357-drop' OR NOT private.delayed_sealed(c) OR p_actor NOT IN(m.organizer,m.opponent)
  OR p_actor IS NULL OR c.config IS DISTINCT FROM private.drop357_v7_rules()
  THEN RAISE EXCEPTION 'delayed:invalid_drop357_identity';END IF;
 CASE p_operation
 WHEN 'deal' THEN
  IF p_round NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'delayed:invalid_round';END IF;
  RETURN private.drop357_deal_dispatch(jsonb_build_object('config',c.config,'runId',c.id::text||':'||p_actor::text,
   'banked',p_score,'rounds','[]'::jsonb),p_at,p_round);
 WHEN 'reduce' THEN
  IF b->'config' IS DISTINCT FROM c.config OR b->>'runId' IS DISTINCT FROM c.id::text||':'||p_actor::text
   OR (b->>'round')::int IS DISTINCT FROM p_round THEN RAISE EXCEPTION 'delayed:invalid_board';END IF;
  IF b->>'phase'='stage_complete' THEN RETURN b;END IF;
  IF p_action='tick' THEN
   -- Stop at this board's next boundary. Async alone admits the next round.
   RETURN private.drop357_v4_advance(b,least(p_at,(b->>'deadline')::bigint));
  END IF;
  IF p_action NOT IN('place','pass','carry') OR p_items IS NULL THEN RAISE EXCEPTION 'delayed:invalid_action';END IF;
  RETURN private.drop357_v4_action(b,p_action,p_items,p_at);
 WHEN 'visible' THEN RETURN private.delayed_drop357_visible(b);
 ELSE RAISE EXCEPTION 'delayed:invalid_core_operation';END CASE;
END $$;
REVOKE ALL ON FUNCTION private.delayed_drop357_visible(jsonb),public.delayed_drop357_core(uuid,uuid,text,integer,bigint,jsonb,text,integer[],bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delayed_drop357_core(uuid,uuid,text,integer,bigint,jsonb,text,integer[],bigint) TO service_role;

ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check;
ALTER TABLE private.delayed_children ADD CONSTRAINT delayed_children_game_type_check CHECK(game_type IN('chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','five-alive','357-drop'));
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
   OR (item-ARRAY['game','stake','config'])<>'{}'::jsonb OR jsonb_typeof(item)<>'object' THEN RAISE EXCEPTION 'delayed:invalid_child'; END IF;
  CASE item->>'game'
  WHEN 'chess' THEN
   IF NOT private.chess_actor_allowed(auth.uid()) OR NOT private.chess_actor_allowed(p_opponent) OR NOT EXISTS(SELECT FROM private.chess_release WHERE singleton AND enabled AND admission_enabled AND async_enabled AND (NOT p_real_money OR real_qualified)) THEN RAISE EXCEPTION 'chess:async_closed';END IF;
   cfg:=private.chess_rules();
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
  i:=i+1;INSERT INTO private.delayed_children(match_id,ordinal,game_type,stake,config) VALUES(parent,i,item->>'game',(item->>'stake')::integer,item->'config');
 END LOOP;
 INSERT INTO private.delayed_requests VALUES(actor_i,p_request,fingerprint,parent,jsonb_build_object('id',parent));
 PERFORM private.delayed_notify(parent);
 RETURN parent;
END $function$
;
CREATE OR REPLACE FUNCTION public.delayed_respond(p_match uuid, p_request uuid, p_offer_hash text, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor_i uuid:=auth.uid(); m private.delayed_matches; receipt private.delayed_requests; fingerprint jsonb;
 c private.delayed_children; first_actor uuid; at_time timestamptz; response jsonb; dealt jsonb;
BEGIN
 PERFORM private.delayed_words_check_health();
 PERFORM pg_advisory_xact_lock_shared(731907241);
 PERFORM private.delayed_actor(actor_i);
 IF p_request IS NULL THEN RAISE EXCEPTION 'delayed:request_required'; END IF;
 fingerprint:=jsonb_build_object('op',p_action,'match',p_match,'hash',p_offer_hash);
 PERFORM pg_advisory_xact_lock(hashtextextended(actor_i::text||p_request::text,317));
 SELECT * INTO receipt FROM private.delayed_requests WHERE delayed_requests.actor=actor_i AND request_id=p_request;
 IF FOUND THEN IF receipt.fingerprint IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict'; END IF; RETURN receipt.response; END IF;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=p_match FOR UPDATE;
 IF p_action IS NULL OR p_action NOT IN('accept','decline','cancel') OR
  actor_i IS DISTINCT FROM (CASE WHEN p_action='cancel' THEN m.organizer ELSE m.opponent END) THEN RAISE EXCEPTION 'delayed:not_authorized' USING ERRCODE='42501'; END IF;
 IF m.status<>'invited' OR p_offer_hash IS DISTINCT FROM m.offer_hash THEN RAISE EXCEPTION 'delayed:offer_changed'; END IF;
 IF p_action='cancel' THEN
  PERFORM private.delayed_delete_pending_invitation(m.id);
  response:=jsonb_build_object('status','cancelled','deleted',true);
  INSERT INTO private.delayed_requests VALUES(actor_i,p_request,fingerprint,m.id,response);
  RETURN response;
 END IF;
 at_time:=clock_timestamp();
 IF at_time>=m.expires_at THEN UPDATE private.delayed_matches SET status='expired',revision=revision+1 WHERE id=m.id; response:='{"status":"expired"}';
 ELSIF p_action='accept' THEN
  PERFORM private.delayed_actor(m.organizer);
  IF EXISTS(SELECT FROM public.system_settings WHERE key='maintenance_mode' AND value->>'enabled'='true') THEN RAISE EXCEPTION 'delayed:maintenance'; END IF;
  IF NOT EXISTS(SELECT FROM private.delayed_release WHERE singleton AND admission_enabled) OR private.delayed_held(m.id) THEN RAISE EXCEPTION 'delayed:admission_closed'; END IF;
  IF EXISTS(SELECT FROM private.delayed_children WHERE match_id=m.id AND game_type='mega-card-golf') AND NOT ((SELECT async_enabled FROM private.mega_competition_release WHERE singleton) OR private.mega_test_async_allowed(m.organizer,m.opponent,NULL,m.id,m.real_money)) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
 IF m.real_money AND NOT EXISTS(SELECT FROM private.delayed_release WHERE singleton AND real_qualified) THEN RAISE EXCEPTION 'delayed:real_money_closed';END IF;
  IF NOT private.delayed_multi_enabled() AND ((SELECT count(*) FROM private.delayed_children WHERE match_id=m.id)<>1 OR EXISTS(SELECT FROM private.delayed_children WHERE match_id=m.id AND game_type<>'ptown-words')) THEN RAISE EXCEPTION 'delayed:scope_closed';END IF;
  IF EXISTS(SELECT FROM private.delayed_children WHERE match_id=m.id AND game_type='take-two')
   AND NOT (SELECT enabled FROM private.delayed_take_two_release WHERE singleton) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
  FOR c IN SELECT * FROM private.delayed_children WHERE match_id=m.id ORDER BY ordinal FOR UPDATE LOOP
   IF c.game_type NOT IN('five-alive','chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','357-drop') THEN RAISE EXCEPTION 'delayed:scope_closed';END IF;
   IF c.game_type IN('crib-lab','chucky-showdown') AND NOT EXISTS(SELECT FROM private.originals_release WHERE game=c.game_type AND async_enabled AND (NOT m.real_money OR async_real_qualified)) THEN RAISE EXCEPTION 'originals:async_closed';END IF;
   IF c.game_type='357-drop' AND (m.policy_version<>'delayed/sealed/1' OR c.config IS DISTINCT FROM private.drop357_v7_rules()
    OR NOT EXISTS(SELECT FROM private.delayed_drop357_release WHERE singleton AND enabled AND (NOT m.real_money OR real_qualified))) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   dealt:=NULL;
   IF c.game_type='five-alive' THEN
    IF NOT EXISTS(SELECT FROM private.five_alive_release WHERE singleton AND async_enabled AND (NOT m.real_money OR async_real_qualified)) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
    dealt:=private.five_alive_async_deal(c.id,m.organizer,m.opponent,c.config->>'poolVersion');
   END IF;
   IF c.game_type='ptown-words' THEN dealt:=private.ptown_words_deal(jsonb_build_object('rules',c.config,'players',(SELECT jsonb_agg(jsonb_build_object('id',p.id,'userId',p.id,'name',p.username,'seat',CASE WHEN p.id=m.organizer THEN 1 ELSE 2 END,'isBot',false) ORDER BY CASE WHEN p.id=m.organizer THEN 1 ELSE 2 END) FROM public.profiles p WHERE p.id IN(m.organizer,m.opponent))),floor(extract(epoch FROM at_time)*1000)::bigint);
   first_actor:=(dealt->'players'->(dealt->>'turnIndex')::int->>'id')::uuid;
   ELSE first_actor:=CASE WHEN get_byte(extensions.gen_random_bytes(1),0)%2=0 THEN m.organizer ELSE m.opponent END;END IF;
   IF c.game_type='take-two' THEN
    INSERT INTO private.delayed_take_two_deals(child_id,round,deck)
    SELECT c.id,r,private.take_two_shuffle() FROM generate_series(1,3) r;
   END IF;
   IF c.game_type='chess' THEN
    IF NOT private.chess_actor_allowed(m.organizer) OR NOT private.chess_actor_allowed(m.opponent) OR NOT EXISTS(SELECT FROM private.chess_release WHERE singleton AND enabled AND admission_enabled AND async_enabled AND (NOT m.real_money OR real_qualified)) THEN RAISE EXCEPTION 'chess:async_closed';END IF;
    dealt:=private.chess_seed(jsonb_build_object('identity',jsonb_build_object('sessionId',m.id,'dealerGameId',c.id,'roundId',c.id),'players',(SELECT jsonb_agg(jsonb_build_object('id',p.id,'userId',p.id,'name',p.username,'seat',CASE WHEN p.id=first_actor THEN 1 ELSE 2 END,'isBot',false) ORDER BY CASE WHEN p.id=first_actor THEN 1 ELSE 2 END) FROM public.profiles p WHERE p.id IN(m.organizer,m.opponent))),'async',floor(extract(epoch FROM at_time)*1000)::bigint);
   END IF;
   IF m.policy_version='delayed/sealed/1' AND c.game_type IN('run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','357-drop') THEN
    first_actor:=m.organizer;dealt:=private.delayed_sealed_initial(c,m);
   END IF;
   UPDATE private.delayed_children SET state=dealt,starter=first_actor,actor=first_actor,segment=1,revision=1,
    available_at=at_time,last_call_at=at_time+interval '24 hours',expires_at=at_time+interval '36 hours' WHERE id=c.id;
  END LOOP;
  UPDATE private.delayed_matches SET status='active',accepted_at=at_time,revision=revision+1 WHERE id=m.id;
  response:='{"status":"active"}';
 ELSE
  UPDATE private.delayed_matches SET status=CASE p_action WHEN 'decline' THEN 'declined' ELSE 'cancelled' END,revision=revision+1 WHERE id=m.id;
  response:=jsonb_build_object('status',CASE p_action WHEN 'decline' THEN 'declined' ELSE 'cancelled' END);
 END IF;
 INSERT INTO private.delayed_requests VALUES(actor_i,p_request,fingerprint,m.id,response);
 PERFORM private.delayed_notify(m.id); RETURN response;
END $function$
;
CREATE OR REPLACE FUNCTION public.delayed_load(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c private.delayed_children;m private.delayed_matches;r private.delayed_commands;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_account_enabled(p_actor); END IF;
 PERFORM private.delayed_words_check_health();
 PERFORM pg_advisory_xact_lock_shared(731907241);
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=(SELECT match_id FROM private.delayed_children WHERE id=p_child) FOR UPDATE;
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child FOR UPDATE;
 IF p_actor IS NOT NULL THEN
  PERFORM private.delayed_actor(p_actor);
  IF p_actor NOT IN(m.organizer,m.opponent) THEN RAISE EXCEPTION 'delayed:not_authorized' USING ERRCODE='42501'; END IF;
 END IF;
 IF c.game_type NOT IN('run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','357-drop') OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'delayed:removed_or_unavailable';END IF;
 IF m.status NOT IN('active','settled') THEN RAISE EXCEPTION 'delayed:not_active';END IF;
 SELECT * INTO r FROM private.delayed_commands WHERE actor=p_actor AND request_id=p_request;
 IF private.delayed_sealed(c) AND p_actor IS NOT NULL THEN RETURN public.delayed_sealed_load(p_child,p_actor,p_request);END IF;
 RETURN private.delayed_child_record(c)||jsonb_build_object('reviewed',(SELECT coalesce(jsonb_agg(e.actor::text||':'||e.round),'[]') FROM private.delayed_current_review_events e WHERE e.child_id=c.id AND e.kind='attempt' AND EXISTS(SELECT FROM private.delayed_current_review_events acknowledged JOIN private.delayed_review_seen s ON s.event_id=acknowledged.id AND s.viewer=p_actor WHERE acknowledged.child_id=e.child_id AND acknowledged.actor=e.actor AND acknowledged.kind='attempt' AND acknowledged.round>=e.round)),'receipt',CASE WHEN r.request_id IS NOT NULL THEN to_jsonb(r) END);
END $function$
;
CREATE OR REPLACE FUNCTION public.delayed_capabilities()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT CASE WHEN private.chess_actor_allowed(auth.uid()) AND private.delayed_multi_enabled() AND EXISTS(SELECT FROM private.chess_release WHERE singleton AND enabled AND admission_enabled AND async_enabled) THEN jsonb_set(v,'{games}',(v->'games')||jsonb_build_array(jsonb_build_object('id','chess','stake',(SELECT ante_amount FROM public.game_defaults WHERE game_type='chess'),'rules',private.chess_rules()))) ELSE v END FROM (SELECT CASE WHEN private.delayed_multi_enabled()
 AND EXISTS(SELECT FROM private.delayed_drop357_release WHERE singleton AND enabled)
 AND EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled)
 THEN jsonb_set(base,'{games}',(base->'games')||jsonb_build_array(jsonb_build_object('id','357-drop','stake',5,'rules',private.drop357_v7_rules())))
 ELSE base END v FROM (SELECT private.chess_prior_delayed_capabilities() base) original)t $function$
;
CREATE OR REPLACE FUNCTION private.delayed_sealed_board(r jsonb, operation text, board jsonb, at_i bigint, intent jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE s jsonb:=r->'state'; items integer[];
BEGIN
 IF intent ? 'items' THEN SELECT array_agg(value::integer ORDER BY ordinal) INTO items FROM jsonb_array_elements_text(intent->'items') WITH ORDINALITY a(value,ordinal);items:=coalesce(items,'{}');END IF;
 IF r->>'game_type'='357-drop' THEN
  RETURN public.delayed_drop357_core((r->>'id')::uuid,(r->>'actor')::uuid,operation,(s->>'round')::int,
   (s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',items,at_i);
 ELSIF r->>'game_type'='tri-towers' THEN board:=private.delayed_tri_display_board(r,board);
  RETURN public.delayed_tri_core(operation,r->'config',(s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',(intent->>'index')::integer,at_i);
 ELSIF r->>'game_type'='quintzee' THEN
  RETURN public.delayed_board_core('quintzee',operation,r->'config',(s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',items,at_i);
 ELSIF r->>'game_type'='chucky-showdown' THEN
  RETURN public.delayed_originals_core((r->>'id')::uuid,operation,(s->>'round')::integer,(s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',items,at_i,(intent->>'level')::integer);
 END IF;
 RAISE EXCEPTION 'delayed:wrong_game';
END $function$
;
CREATE OR REPLACE FUNCTION private.delayed_sealed_board_transition(r jsonb, intent jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE s jsonb:=r->'state'; b jsonb:=nullif(s->'board','null'); g text:=r->>'game_type'; player text:=r->>'actor';
 at_i bigint:=(r->>'server_at')::bigint; due_i bigint; expiry bigint; advanced boolean:=false; action_i text:=intent->>'type';
BEGIN
 IF s->>'child' IS DISTINCT FROM r->>'id' OR s->>'game' IS DISTINCT FROM g OR s->'players'->>((s->>'turn')::integer) IS DISTINCT FROM player OR (s->>'completed')::boolean THEN RAISE EXCEPTION 'delayed:identity';END IF;
 due_i:=CASE WHEN g='chucky-showdown' THEN (b->>'nextDue')::bigint ELSE (b->>'deadline')::bigint END;
 expiry:=floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000)::bigint;
 IF at_i>=expiry AND (due_i IS NULL OR expiry<=due_i) AND NOT(g='quintzee' AND due_i IS NOT NULL) THEN
  RETURN jsonb_build_object('state',s,'advanced',false,'at',expiry);
 END IF;
 IF due_i IS NOT NULL AND at_i>=due_i THEN
  at_i:=due_i;b:=private.delayed_sealed_board(r,'reduce',b,at_i,'{"type":"tick"}');
 ELSIF action_i='tick' THEN RETURN jsonb_build_object('state',s,'advanced',false,'at',at_i);
 ELSIF action_i='start' THEN
  IF b IS NOT NULL THEN RAISE EXCEPTION 'delayed:already_started';END IF;
  b:=private.delayed_sealed_board(r,'deal',NULL,at_i);
  s:=jsonb_set(s,'{segmentStartedAt}',to_jsonb(at_i));
 ELSE
  IF b IS NULL THEN RAISE EXCEPTION 'delayed:not_started';END IF;
  IF NOT((g='357-drop' AND action_i IN('place','pass','carry')) OR (g='tri-towers' AND action_i IN('remove','draw','take_score')) OR (g='quintzee' AND action_i IN('roll','score','score_zero')) OR (g='chucky-showdown' AND action_i IN('fold','stay','press'))) THEN RAISE EXCEPTION 'delayed:invalid_action';END IF;
  b:=private.delayed_sealed_board(r,'reduce',b,at_i,intent);
 END IF;
 s:=jsonb_set(s,'{board}',b);
 IF b->>'phase'='stage_complete' THEN
  s:=jsonb_set(s,'{attempts}',(s->'attempts')||jsonb_build_array(jsonb_build_object('actor',player,'round',s->'round','score',(b->>'score')::bigint-(s->'totals'->>player)::bigint,'at',at_i,'board',b)));
  s:=jsonb_set(s,ARRAY['totals',player],b->'score');
  s:=s||jsonb_build_object('board',NULL,'deck',NULL,'segmentStartedAt',NULL);advanced:=true;
 END IF;
 RETURN jsonb_build_object('state',s,'advanced',advanced,'at',at_i);
END $function$
;
CREATE OR REPLACE FUNCTION public.delayed_sealed_board_step(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid, p_revision bigint DEFAULT NULL::bigint, p_segment bigint DEFAULT NULL::bigint, p_intent jsonb DEFAULT NULL::jsonb)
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
;
CREATE OR REPLACE FUNCTION private.delayed_review_board(game text, b jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT CASE game WHEN '357-drop' THEN private.delayed_drop357_visible(b) WHEN 'run21' THEN (SELECT jsonb_object_agg(key,value) FROM jsonb_each(b) WHERE key=ANY(ARRAY['playerId','columns','passesUsed','presented','current','cardIndex','revision','startedAt','deadline','result']))
 WHEN 'tri-towers' THEN private.tri_towers_visible(b)||CASE WHEN b ? 'highRun' THEN jsonb_build_object('highRun',b->'highRun') ELSE '{}'::jsonb END
 WHEN 'quintzee' THEN private.quintzee_present_board(b)
 WHEN 'boxdrop' THEN private.boxdrop_visible(b)
 WHEN 'mega-card-golf' THEN b-ARRAY['decks','owner']||jsonb_build_object('serverAt',0,'dueAt',(b->>'deadline')::bigint,'stockRemaining',(b#>>'{config,stockAllowance}')::int-(b->>'draws')::int,'discardsRemaining',(b#>>'{config,discardAllowance}')::int-(b->>'discards')::int)
 WHEN 'crib-lab' THEN private.originals_visible(game,b)
 WHEN 'chucky-showdown' THEN private.originals_visible(game,b)
 WHEN 'take-two' THEN private.take_two_visible(b)
 WHEN 'ptown-words' THEN private.ptown_words_visible(b,NULL)-ARRAY['rack','rackCounts'] END
$function$
;
