CREATE OR REPLACE FUNCTION public.run21_server_authorize(p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 SELECT private.require_non_kid(p_user_id); SELECT private.run21_actor_allowed(p_user_id) $function$;

CREATE OR REPLACE FUNCTION public.run21_server_admit(p_user_id uuid, p_game_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE allowed boolean; record jsonb; started timestamptz:=clock_timestamp(); gate_ms numeric; member_ms numeric;
BEGIN
 IF p_user_id IS NOT NULL THEN PERFORM private.require_non_kid(p_user_id); END IF;
 allowed:=private.run21_actor_allowed(p_user_id);
 gate_ms:=extract(epoch FROM clock_timestamp()-started)*1000;
 IF NOT coalesce(allowed,false) THEN RETURN jsonb_build_object('allowed',false); END IF;
 started:=clock_timestamp();
 SELECT to_jsonb(m)||jsonb_build_object('dealer_user_id',d.dealer_user_id) INTO record
 FROM private.run21_matches m JOIN public.games g ON g.id=m.game_id
 JOIN public.dealer_games d ON d.id=m.dealer_game_id
 WHERE m.game_id=p_game_id
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(m.participants) p WHERE p->>'userId'=p_user_id::text AND p->>'kind'='human')
 ORDER BY m.created_at DESC LIMIT 1;
 member_ms:=extract(epoch FROM clock_timestamp()-started)*1000;
 RETURN jsonb_build_object('allowed',true,'record',record,'gateMs',gate_ms,'membershipMs',member_ms);
END $function$;

CREATE OR REPLACE FUNCTION public.chess_load(p_mode text, p_id uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE receipt private.chess_requests;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 PERFORM private.chess_authorize(p_mode,p_id,p_actor);PERFORM private.chess_sync(p_mode,p_id);
 SELECT * INTO receipt FROM private.chess_requests WHERE mode=p_mode AND match_id=p_id AND request_id=p_request;
 RETURN private.chess_record(p_mode,p_id,p_actor)||jsonb_build_object('receipt',CASE WHEN receipt.request_id IS NOT NULL THEN to_jsonb(receipt) END);
END $function$;

CREATE OR REPLACE FUNCTION public.chess_commit(p_mode text, p_id uuid, p_actor uuid, p_revision bigint, p_state jsonb, p_request uuid, p_fingerprint jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT private.require_non_kid(p_actor); SELECT private.chess_commit_impl(p_mode,p_id,p_actor,p_revision,p_state,p_request,p_fingerprint,false) $function$;

CREATE OR REPLACE FUNCTION public.chess_request_pause(p_id uuid, p_actor uuid, p_request uuid, p_revision bigint, p_intent jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m private.chess_matches;g public.games;prior private.chess_requests;v jsonb;fingerprint jsonb:=jsonb_build_object('revision',p_revision,'intent',p_intent);
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 PERFORM private.chess_authorize('live',p_id,p_actor);
 PERFORM private.chess_sync('live',p_id);
 SELECT * INTO STRICT m FROM private.chess_matches WHERE dealer_game_id=p_id FOR UPDATE;
 SELECT * INTO STRICT g FROM public.games WHERE id=m.game_id;
 SELECT * INTO prior FROM private.chess_requests WHERE mode='live' AND match_id=p_id AND request_id=p_request;
 IF FOUND THEN
  IF prior.actor IS DISTINCT FROM p_actor OR prior.fingerprint IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'chess:request_conflict';END IF;
  RETURN private.chess_record('live',p_id,p_actor);
 END IF;
 IF p_request IS NULL OR p_revision IS DISTINCT FROM m.revision THEN RAISE EXCEPTION 'chess:stale_action';END IF;
 v:=private.chess_record('live',p_id,p_actor);
 IF m.finished OR m.settlement IS NOT NULL OR m.paused_at IS NOT NULL OR m.state->>'phase'<>'playing' OR p_actor=g.current_host
 THEN RAISE EXCEPTION 'chess:pause_request_unavailable';END IF;
 IF p_intent=jsonb_build_object('type','request_pause') THEN
  IF NOT (m.state ? 'pauseRequest') THEN
   UPDATE private.chess_matches SET state=state||jsonb_build_object('pauseRequest',jsonb_build_object('id',p_request,'playerId',v->>'viewerId','hostUserId',g.current_host,'pauseVersion',g.pause_version)),revision=revision+1 WHERE dealer_game_id=p_id;
  END IF;
 ELSIF p_intent->>'type'='cancel_pause_request' AND p_intent=jsonb_build_object('type','cancel_pause_request','requestId',m.state#>>'{pauseRequest,id}')
  AND m.state#>>'{pauseRequest,playerId}'=v->>'viewerId' THEN
  UPDATE private.chess_matches SET state=state-'pauseRequest',revision=revision+1 WHERE dealer_game_id=p_id;
 ELSE RAISE EXCEPTION 'chess:pause_request_unavailable';END IF;
 INSERT INTO private.chess_requests(mode,match_id,request_id,actor,fingerprint) VALUES('live',p_id,p_request,p_actor,fingerprint);
 RETURN private.chess_record('live',p_id,p_actor);
END $function$;

CREATE OR REPLACE FUNCTION public.delayed_board_action(p_child uuid, p_actor uuid, p_game text, p_request uuid, p_revision bigint, p_segment bigint, p_intent jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 r jsonb; s jsonb; board jsonb; reduced jsonb; committed jsonb; visible jsonb;
 saved jsonb; own_boards jsonb:='[]'; items integer[]; action text:=p_intent->>'type';
 fingerprint jsonb:=jsonb_build_object('child',p_child,'revision',p_revision,'segment',p_segment,'intent',p_intent);
 at_ms bigint;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 IF EXISTS(SELECT FROM private.delayed_children WHERE id=p_child AND private.delayed_sealed(delayed_children)) THEN RAISE EXCEPTION 'delayed:sealed_flow_required';END IF;
 IF p_actor IS NULL OR p_request IS NULL OR p_revision IS NULL OR p_segment IS NULL
    OR p_game IS NULL OR p_game NOT IN('take-two','quintzee','boxdrop') THEN RAISE EXCEPTION 'delayed:invalid_request'; END IF;
 PERFORM pg_advisory_xact_lock_shared(731907241);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||p_request::text,319));
 r:=public.delayed_load(p_child,p_actor,p_request);
 IF r->>'game_type' IS DISTINCT FROM p_game THEN RAISE EXCEPTION 'delayed:wrong_game'; END IF;
 s:=r->'state'; board:=s->'board'; at_ms:=(r->>'server_at')::bigint;
 IF nullif(r->'receipt','null') IS NOT NULL OR (r->>'held')::boolean OR (r->>'terminal')::boolean
    OR r->>'actor' IS DISTINCT FROM p_actor::text OR (r->>'revision')::bigint<>p_revision OR (r->>'segment')::bigint<>p_segment
    OR nullif(board,'null') IS NULL OR least((board->>'deadline')::bigint,floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000)::bigint)<=at_ms
 THEN RETURN jsonb_build_object('fallback',true); END IF;
 IF s->>'child' IS DISTINCT FROM p_child::text OR s->>'game' IS DISTINCT FROM p_game
    OR s->'players'->>((s->>'turn')::integer) IS DISTINCT FROM p_actor::text OR (s->>'completed')::boolean THEN RAISE EXCEPTION 'delayed:identity'; END IF;
 IF action IS NULL OR NOT (CASE p_game WHEN 'take-two' THEN action IN('pair','draw','take_score')
  WHEN 'quintzee' THEN action IN('roll','score','score_zero') ELSE action IN('place','recycle','take_score') END)
 THEN RAISE EXCEPTION 'delayed:invalid_action'; END IF;
 IF p_intent ? 'items' THEN
  IF jsonb_typeof(p_intent->'items')<>'array' OR jsonb_array_length(p_intent->'items')>5 THEN RAISE EXCEPTION 'delayed:invalid_items';END IF;
  IF EXISTS(SELECT FROM jsonb_array_elements(p_intent->'items') i WHERE jsonb_typeof(i)<>'number' OR i::text !~ '^-?[0-9]+$'
    OR i::text::numeric NOT BETWEEN (CASE WHEN action='pair' THEN -1 ELSE 0 END) AND (CASE WHEN action='pair' THEN 32 ELSE 2147483647 END)) THEN RAISE EXCEPTION 'delayed:invalid_items'; END IF;
  items:=ARRAY(SELECT value::integer FROM jsonb_array_elements_text(p_intent->'items') WITH ORDINALITY ORDER BY ordinality);
 ELSIF action IN('pair','roll','score','score_zero','place','recycle') THEN RAISE EXCEPTION 'delayed:invalid_items'; END IF;
 IF action='pair' AND (cardinality(items)<>2 OR items[1]=items[2]) THEN RAISE EXCEPTION 'delayed:invalid_items'; END IF;
 IF p_game='take-two' THEN
  reduced:=public.delayed_take_two_core(p_child,'reduce',(s->>'round')::int,(s->'totals'->>p_actor::text)::bigint,board,action,items,at_ms);
 ELSE
  reduced:=public.delayed_board_core(p_game,'reduce',r->'config',(s->'totals'->>p_actor::text)::bigint,board,action,items,at_ms);
 END IF;
 -- Reuse this exact roll/deal at a stage boundary. The existing adapter owns
 -- advancement, bonuses, authoritative settlement and revision conflict recovery.
 IF reduced->>'phase'='stage_complete' THEN RETURN jsonb_build_object('boundary',r,'reduced',reduced); END IF;
 committed:=public.delayed_commit(p_child,p_actor,p_revision,jsonb_set(s,'{board}',reduced),'action',at_ms,false,p_request,fingerprint);
 IF committed->>'outcome'<>'committed' THEN RETURN jsonb_build_object('fallback',true); END IF;
 r:=(committed->'record')||jsonb_build_object('reviewed',r->'reviewed');
 IF p_game='take-two' THEN visible:=public.delayed_take_two_core(p_child,'visible',p_board=>reduced);
 ELSE visible:=public.delayed_board_core(p_game,'visible',p_board=>reduced); END IF;
 FOR saved IN SELECT value->'board' FROM jsonb_array_elements(s->'attempts') WHERE value->>'actor'=p_actor::text LOOP
  own_boards:=own_boards||jsonb_build_array(CASE WHEN p_game='take-two' THEN public.delayed_take_two_core(p_child,'visible',p_board=>saved)
   ELSE public.delayed_board_core(p_game,'visible',p_board=>saved) END);
 END LOOP;
 RETURN jsonb_build_object('record',r,'visible',visible,'ownBoards',own_boards);
END $function$;

CREATE OR REPLACE FUNCTION public.delayed_five_alive_review_load(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c private.delayed_children;m private.delayed_matches;result jsonb;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 -- Delegate authorization, expiry and canonical locks to the existing owner.
 result:=public.delayed_five_alive_load(p_child,p_actor,p_request);
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=c.match_id;
 -- Materialize immutable review identities from mutually completed server words.
 -- Parent lock above serializes both viewers and replay; gameplay state is untouched.
 INSERT INTO private.delayed_review_events(child_id,match_id,event_key,kind,actor,round,score,completed_at,receipt)
 SELECT c.id,c.match_id,c.id||':five-alive-review:'||word_review.word_index||':'||v.actor,
  'attempt',v.actor,word_review.word_index+1,NULL,clock_timestamp(),
  jsonb_build_object('game','five-alive','rules',c.config)
 FROM generate_series(0,least(3,(c.state#>>'{fiveAlive,current}')::int)-1) word_review(word_index)
 CROSS JOIN (VALUES(m.organizer),(m.opponent)) v(actor)
 WHERE (c.state#>>ARRAY['fiveAlive','rounds','0',word_review.word_index::text,'completed'])::boolean
   AND (c.state#>>ARRAY['fiveAlive','rounds','1',word_review.word_index::text,'completed'])::boolean
 ON CONFLICT(event_key) DO NOTHING;
 RETURN result||jsonb_build_object(
  'orderedReviews',private.delayed_ordered_reviews(c),'reviewRevision',(SELECT revision FROM private.delayed_matches WHERE id=m.id),
  'wordReviews',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'round',e.round,
    'seen',EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=p_actor))
    ORDER BY e.round),'[]'::jsonb) FROM private.delayed_current_review_events e
    WHERE e.child_id=c.id AND e.actor<>p_actor AND e.event_key LIKE c.id||':five-alive-review:%')
 );
END $function$;

CREATE OR REPLACE FUNCTION public.delayed_sealed_load(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid, p_recovery boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c private.delayed_children;m private.delayed_matches;receipt private.delayed_commands;
BEGIN
 IF p_actor IS NOT NULL AND NOT p_recovery THEN PERFORM private.require_non_kid(p_actor); END IF;
 -- Only the service role can call this RPC. The recovery worker may read a
 -- disabled participant's saved board; action commits still require access.
 IF NOT coalesce(p_recovery,false) THEN PERFORM private.delayed_actor(p_actor);END IF;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=(SELECT match_id FROM private.delayed_children WHERE id=p_child) FOR UPDATE;
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child FOR UPDATE;
 IF p_actor IS NULL OR p_actor NOT IN(m.organizer,m.opponent) OR NOT private.delayed_sealed(c) OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'delayed:not_authorized' USING ERRCODE='42501';END IF;
 SELECT * INTO receipt FROM private.delayed_commands WHERE actor=p_actor AND request_id=p_request;
 RETURN private.delayed_sealed_record(c,p_actor)||jsonb_build_object('receipt',CASE WHEN receipt.request_id IS NOT NULL THEN to_jsonb(receipt) END);
END $function$;

CREATE OR REPLACE FUNCTION public.delayed_sealed_commit(p_child uuid, p_actor uuid, p_revision bigint, p_state jsonb, p_event text, p_at bigint, p_advanced boolean, p_request uuid DEFAULT NULL::uuid, p_fingerprint jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c private.delayed_children;m private.delayed_matches;receipt private.delayed_commands;s jsonb;part jsonb;attempt jsonb;old_count int;new_count int;
 now_i timestamptz:=clock_timestamp();at_i timestamptz:=to_timestamp(p_at/1000.0);due_i timestamptz;board_due bigint;round_i int;required jsonb;who text;winner uuid;done boolean:=false;next_due bigint;bonus text;b jsonb;skipped boolean:=false;prior jsonb;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 PERFORM pg_advisory_xact_lock_shared(731907241);
 IF p_request IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||p_request::text,319));END IF;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=(SELECT match_id FROM private.delayed_children WHERE id=p_child) FOR UPDATE;
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child FOR UPDATE;
 IF p_actor IS NULL OR p_actor NOT IN(m.organizer,m.opponent) OR NOT private.delayed_sealed(c) OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'delayed:not_authorized' USING ERRCODE='42501';END IF;
 IF p_request IS NOT NULL THEN
  SELECT * INTO receipt FROM private.delayed_commands WHERE actor=p_actor AND request_id=p_request;
  IF FOUND THEN
   IF receipt.child_id<>p_child OR receipt.fingerprint IS DISTINCT FROM p_fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict';END IF;
   RETURN jsonb_build_object('outcome','duplicate','record',private.delayed_sealed_record(c,p_actor));
  END IF;
 END IF;
 IF (c.terminal AND NOT private.delayed_sealed_bonus_open(c,p_actor)) OR c.revision<>p_revision THEN RETURN jsonb_build_object('outcome','conflict','record',private.delayed_sealed_record(c,p_actor));END IF;
 IF (m.status<>'active' AND NOT(m.status='settled' AND private.delayed_sealed_bonus_open(c,p_actor))) OR private.delayed_held(m.id) THEN RAISE EXCEPTION 'delayed:held';END IF;
 s:=c.state;part:=s#>ARRAY['parts',p_actor::text];round_i:=(s->>'round')::int;
 IF NOT private.delayed_sealed_can_play(c,p_actor) THEN RAISE EXCEPTION 'delayed:round_submitted';END IF;
 board_due:=CASE WHEN c.game_type IN('crib-lab','chucky-showdown') THEN (part#>>'{board,nextDue}')::bigint ELSE (part#>>'{board,deadline}')::bigint END;
 due_i:=CASE WHEN c.game_type='quintzee' AND board_due IS NOT NULL THEN to_timestamp(board_due/1000.0) ELSE least(c.expires_at,to_timestamp(board_due/1000.0)) END;
 IF p_event='action' THEN
  PERFORM private.delayed_actor(p_actor);
  IF p_request IS NULL OR p_fingerprint IS NULL OR (p_fingerprint->>'segment')::bigint IS DISTINCT FROM (part->>'segment')::bigint
   OR (p_fingerprint->>'revision')::bigint<(part->>'lastRevision')::bigint THEN RAISE EXCEPTION 'delayed:stale_action';END IF;
  IF now_i>=due_i THEN RETURN jsonb_build_object('outcome','deadline','record',private.delayed_sealed_record(c,p_actor));END IF;
 ELSIF p_event='tick' THEN
  IF p_request IS NOT NULL OR now_i<due_i OR abs(extract(epoch FROM due_i)*1000-p_at)>=1 THEN RAISE EXCEPTION 'delayed:invalid_tick';END IF;
  IF c.terminal AND (board_due IS NULL OR due_i=c.expires_at AND c.game_type<>'quintzee') THEN
   s:=jsonb_set(s,'{optionalBonus,choice}','"expired"')||jsonb_build_object('completed',true,'required','[]'::jsonb);
   UPDATE private.delayed_children SET state=s,revision=revision+1,gameplay_due_at=NULL WHERE id=c.id RETURNING * INTO c;
   UPDATE private.delayed_matches SET revision=revision+1 WHERE id=m.id;PERFORM private.delayed_notify(m.id);
   RETURN jsonb_build_object('outcome','committed','record',private.delayed_sealed_record(c,p_actor));
  END IF;
  IF due_i=c.expires_at AND (board_due IS NULL OR c.expires_at<=to_timestamp(board_due/1000.0)) AND c.game_type<>'quintzee' THEN
   SELECT a::uuid INTO winner FROM jsonb_array_elements_text(s->'required') a WHERE (s#>>ARRAY['parts',a,'submitted'])::boolean;
   PERFORM private.delayed_record_outcome(c.id,c.revision,CASE WHEN winner IS NULL THEN 'draw' ELSE 'timeout_forfeit' END,winner,jsonb_build_object('round',round_i,'expiredAt',c.expires_at));
   SELECT * INTO c FROM private.delayed_children WHERE id=p_child;
   RETURN jsonb_build_object('outcome','committed','record',private.delayed_sealed_record(c,p_actor));
  ELSIF c.game_type='quintzee' AND board_due IS NULL THEN
   b:=public.delayed_board_core('quintzee','deal',c.config,(s->'totals'->>p_actor::text)::bigint,NULL,NULL,NULL,p_at-(c.config->>'durationMs')::bigint-(c.config->>'introMs')::bigint);
   b:=public.delayed_board_core('quintzee','reduce',c.config,0,b,'tick',ARRAY[]::int[],(b->>'deadline')::bigint);
   p_state:=(private.delayed_sealed_record(c,p_actor)->'state')||jsonb_build_object('board',NULL,'deck',NULL,'segmentStartedAt',NULL,'attempts',(s->'attempts')||jsonb_build_array(jsonb_build_object('actor',p_actor,'round',round_i,'score',0,'at',p_at,'board',b,'availabilityExpired',true)));
   p_advanced:=true;
  END IF;
 ELSE RAISE EXCEPTION 'delayed:invalid_event';END IF;
 IF at_i>now_i OR at_i<c.available_at-interval '1 millisecond' OR p_state->>'child' IS DISTINCT FROM c.id::text OR p_state->>'game' IS DISTINCT FROM c.game_type
  OR p_state->>'version' IS DISTINCT FROM 'delayed/1' OR p_state->'players' IS DISTINCT FROM s->'players' OR (p_state->>'round')::int<>round_i OR p_advanced IS NULL THEN RAISE EXCEPTION 'delayed:invalid_state';END IF;
 old_count:=jsonb_array_length(s->'attempts');new_count:=jsonb_array_length(p_state->'attempts');
 IF new_count<>old_count+(CASE WHEN p_advanced THEN 1 ELSE 0 END) OR EXISTS(SELECT FROM generate_series(0,old_count-1) i WHERE s->'attempts'->i IS DISTINCT FROM p_state->'attempts'->i) THEN RAISE EXCEPTION 'delayed:immutable_attempt';END IF;
 IF p_advanced THEN
  attempt:=p_state->'attempts'->-1;
  IF attempt->>'actor' IS DISTINCT FROM p_actor::text OR (attempt->>'round')::int<>round_i OR nullif(p_state->'board','null') IS NOT NULL THEN RAISE EXCEPTION 'delayed:invalid_attempt';END IF;
  IF c.terminal THEN attempt:=attempt||jsonb_build_object('nonCompetitive',true);p_state:=jsonb_set(p_state,ARRAY['attempts',(new_count-1)::text],attempt);END IF;
  s:=jsonb_set(s,'{attempts}',p_state->'attempts');s:=jsonb_set(s,ARRAY['totals',p_actor::text],to_jsonb((s->'totals'->>p_actor::text)::bigint+(attempt->>'score')::bigint));
 END IF;
 IF p_fingerprint#>>'{intent,type}' IN('bonus_play','bonus_skip') THEN
  IF s#>>'{optionalBonus,actor}' IS DISTINCT FROM p_actor::text OR s#>>'{optionalBonus,choice}' IS DISTINCT FROM 'pending' OR p_advanced THEN RAISE EXCEPTION 'delayed:bonus_unavailable';END IF;
  skipped:=p_fingerprint#>>'{intent,type}'='bonus_skip';
  s:=jsonb_set(s,'{optionalBonus,choice}',to_jsonb(CASE WHEN skipped THEN 'skip' ELSE 'play' END));
 END IF;
 IF c.game_type='mega-card-golf' THEN
  prior:=nullif(part->'board','null');
  IF prior IS NULL THEN SELECT a->'board' INTO prior FROM jsonb_array_elements(c.state->'attempts') a WHERE a->>'actor'=p_actor::text ORDER BY (a->>'round')::int DESC LIMIT 1;END IF;
  IF nullif(p_state->'board','null') IS NOT NULL THEN PERFORM private.mega_assert_board(p_state->'board',c.config,prior);END IF;
  IF p_advanced THEN PERFORM private.mega_assert_board(attempt->'board',c.config,part->'board');
   IF (attempt->>'score')::bigint IS DISTINCT FROM (attempt#>>'{board,results,-1,score}')::bigint OR attempt#>>'{board,phase}'<>'scoring' THEN RAISE EXCEPTION 'mega:invalid_hole_score';END IF;
  END IF;
 END IF;
 part:=part||jsonb_build_object('board',p_state->'board','deck',p_state->'deck','segmentStartedAt',p_state->'segmentStartedAt','lastRevision',c.revision+1,'submitted',p_advanced OR skipped,'segment',(part->>'segment')::bigint+CASE WHEN p_advanced OR skipped THEN 1 ELSE 0 END);
 s:=jsonb_set(s,ARRAY['parts',p_actor::text],part);
 IF s#>>'{optionalBonus,actor}'=p_actor::text AND s#>>'{optionalBonus,choice}'='pending' AND nullif(part->'board','null') IS NOT NULL THEN s:=jsonb_set(s,'{optionalBonus,choice}','"play"');END IF;
 IF NOT EXISTS(SELECT FROM jsonb_array_elements_text(s->'required') a WHERE NOT (s#>>ARRAY['parts',a,'submitted'])::boolean) THEN
  round_i:=round_i+1;
  SELECT coalesce(jsonb_agg(a),'[]') INTO required FROM jsonb_array_elements_text(s->'players') a WHERE private.delayed_sealed_eligible(c,s,a,round_i);
  done:=jsonb_array_length(required)=0;s:=(s-'optionalBonus')||jsonb_build_object('round',round_i,'required',required,'completed',done);
  IF done AND NOT c.terminal THEN
   IF (s->'totals'->>(s->'players'->>0))::bigint<>(s->'totals'->>(s->'players'->>1))::bigint THEN
    winner:=(s->'players'->>CASE WHEN ((s->'totals'->>(s->'players'->>0))::bigint>(s->'totals'->>(s->'players'->>1))::bigint)<>(c.game_type='mega-card-golf') THEN 0 ELSE 1 END)::uuid;
   END IF;
   s:=s||jsonb_build_object('winner',winner);
  ELSIF NOT done THEN
   FOR who IN SELECT jsonb_array_elements_text(s->'players') LOOP
    s:=jsonb_set(s,ARRAY['parts',who,'submitted'],to_jsonb(NOT(required?who)));
    s:=jsonb_set(s,ARRAY['parts',who,'segment'],to_jsonb((s#>>ARRAY['parts',who,'segment'])::bigint+1));
   END LOOP;
   bonus:=private.optional_bonus_async_actor(c.game_type,c.config,s);IF bonus IS NOT NULL THEN
    s:=s||jsonb_build_object('optionalBonus',jsonb_build_object('actor',bonus,'choice','pending'),'competitiveResult',jsonb_build_object('winner',bonus,'totals',s->'totals','throughRound',round_i-1));
   END IF;
   c.available_at:=at_i;c.segment:=c.segment+1;
  END IF;
 END IF;
 SELECT min(CASE WHEN c.game_type IN('crib-lab','chucky-showdown') THEN (value#>>'{board,nextDue}')::bigint ELSE (value#>>'{board,deadline}')::bigint END) INTO next_due FROM jsonb_each(s->'parts');
 UPDATE private.delayed_children SET state=s,revision=revision+1,available_at=c.available_at,segment=c.segment,started_at=NULL,gameplay_due_at=to_timestamp(next_due/1000.0) WHERE id=c.id RETURNING * INTO c;
 IF NOT c.terminal AND (done OR bonus IS NOT NULL) THEN PERFORM private.delayed_record_outcome(c.id,c.revision,CASE WHEN coalesce(winner,bonus::uuid) IS NULL THEN 'draw' ELSE 'normal' END,coalesce(winner,bonus::uuid),jsonb_build_object('rules',c.config,'finalState',s));
 ELSE UPDATE private.delayed_matches SET revision=revision+1 WHERE id=m.id;PERFORM private.delayed_notify(m.id);END IF;
 SELECT * INTO c FROM private.delayed_children WHERE id=p_child;
 IF p_request IS NOT NULL THEN INSERT INTO private.delayed_commands VALUES(p_actor,p_request,p_child,p_fingerprint,c.revision);END IF;
 RETURN jsonb_build_object('outcome','committed','record',private.delayed_sealed_record(c,p_actor));
END $function$;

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
 IF r->>'game_type' NOT IN('tri-towers','quintzee','chucky-showdown') THEN RAISE EXCEPTION 'delayed:wrong_game';END IF;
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
END $function$;

CREATE OR REPLACE FUNCTION public.delayed_bonus_choice(p_child uuid, p_actor uuid, p_request uuid, p_revision bigint, p_segment bigint, p_choice text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb;s jsonb;fingerprint jsonb;at_ms bigint;committed jsonb;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 IF EXISTS(SELECT FROM private.delayed_children WHERE id=p_child AND private.delayed_sealed(delayed_children)) THEN RAISE EXCEPTION 'delayed:sealed_flow_required';END IF;
 IF p_actor IS NULL OR p_request IS NULL OR p_revision IS NULL OR p_segment IS NULL OR p_choice IS NULL OR p_choice NOT IN('play','skip') THEN RAISE EXCEPTION 'bonus:invalid_command';END IF;
 PERFORM pg_advisory_xact_lock_shared(731907241);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||p_request::text,319));
 r:=public.delayed_load(p_child,p_actor,p_request);s:=r->'state';at_ms:=(r->>'server_at')::bigint;
 fingerprint:=jsonb_build_object('child',p_child,'revision',p_revision,'segment',p_segment,'intent',jsonb_build_object('type','bonus_'||p_choice));
 IF nullif(r->'receipt','null') IS NOT NULL THEN
  IF r#>>'{receipt,child_id}' IS DISTINCT FROM p_child::text OR r#>'{receipt,fingerprint}' IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict';END IF;
  RETURN r;
 END IF;
 IF (r->>'held')::boolean OR (r->>'terminal')::boolean OR r->>'actor' IS DISTINCT FROM p_actor::text
  OR (r->>'revision')::bigint<>p_revision OR (r->>'segment')::bigint<>p_segment THEN RAISE EXCEPTION 'delayed:stale_action';END IF;
 IF at_ms>=floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000) THEN RAISE EXCEPTION 'bonus:deadline';END IF;
 IF NOT EXISTS(SELECT FROM private.delayed_matches WHERE id=(r->>'match_id')::uuid AND real_money AND status='active')
  OR s#>>'{optionalBonus,choice}' IS DISTINCT FROM 'pending' OR s#>>'{optionalBonus,actor}' IS DISTINCT FROM p_actor::text
  OR private.optional_bonus_async_actor(r->>'game_type',r->'config',s) IS DISTINCT FROM p_actor::text THEN RAISE EXCEPTION 'bonus:not_eligible' USING ERRCODE='42501';END IF;
 s:=jsonb_set(s,'{optionalBonus,choice}',to_jsonb(p_choice));
 IF p_choice='skip' THEN s:=s||jsonb_build_object('completed',true,'winner',p_actor);END IF;
 -- Existing commit owns immutable outcome, actual finances, notices and archival.
 -- Play preserves segment/availability/deadline. Skip adds no synthetic attempt.
 committed:=public.delayed_commit(p_child,p_actor,p_revision,s,'action',at_ms,p_choice='skip',p_request,fingerprint);
 IF committed->>'outcome' NOT IN('committed','duplicate') THEN RAISE EXCEPTION 'delayed:stale_action';END IF;
 RETURN committed->'record';
END $function$;

CREATE OR REPLACE FUNCTION public.delayed_tri_bonus_step(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid, p_revision bigint DEFAULT NULL::bigint, p_segment bigint DEFAULT NULL::bigint, p_intent jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v jsonb;decision jsonb;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 IF EXISTS(SELECT FROM private.delayed_children WHERE id=p_child AND private.delayed_sealed(delayed_children)) THEN RAISE EXCEPTION 'delayed:sealed_flow_required';END IF;
 v:=public.delayed_tri_step(p_child,p_actor,p_request,p_revision,p_segment,p_intent);
 SELECT state->'optionalBonus' INTO decision FROM private.delayed_children WHERE id=p_child;
 RETURN v||CASE WHEN decision IS NOT NULL AND (decision->>'actor'=p_actor::text OR (v->>'terminal')::boolean) THEN jsonb_build_object('optionalBonus',decision) ELSE '{}'::jsonb END;
END $function$;

CREATE OR REPLACE FUNCTION public.delayed_tri_step(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid, p_revision bigint DEFAULT NULL::bigint, p_segment bigint DEFAULT NULL::bigint, p_intent jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb; next_i jsonb; result_i jsonb; fingerprint jsonb; reviewed jsonb; due_i bigint;
 i integer; stale boolean:=false; action_i text:=p_intent->>'type';
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_non_kid(p_actor); END IF;
 IF p_actor IS NULL OR p_child IS NULL THEN RAISE EXCEPTION 'delayed:invalid_request';END IF;
 IF p_intent IS NOT NULL AND (p_request IS NULL OR p_revision IS NULL OR p_segment IS NULL OR p_revision<0 OR p_segment<1
  OR action_i IS NULL OR action_i NOT IN('start','remove','draw','take_score')
  OR (action_i='remove' AND (jsonb_typeof(p_intent->'index') IS DISTINCT FROM 'number' OR (p_intent->>'index')::numeric<>trunc((p_intent->>'index')::numeric) OR (p_intent->>'index')::integer NOT BETWEEN 0 AND 27))) THEN RAISE EXCEPTION 'delayed:invalid_command';END IF;
 IF p_intent IS NULL AND (p_request IS NOT NULL OR p_revision IS NOT NULL OR p_segment IS NOT NULL) THEN RAISE EXCEPTION 'delayed:invalid_request';END IF;
 -- Same ordering as commit: global shared lock, request lock, match, child.
 PERFORM pg_advisory_xact_lock_shared(731907241);
 IF p_request IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||p_request::text,319));END IF;
 r:=public.delayed_load(p_child,p_actor,p_request);
 IF r->>'game_type'<>'tri-towers' THEN RAISE EXCEPTION 'delayed:wrong_game';END IF;
 reviewed:=r->'reviewed';
 fingerprint:=jsonb_build_object('child',p_child,'revision',p_revision,'segment',p_segment,'intent',p_intent);
 IF nullif(r->'receipt','null') IS NOT NULL THEN
  IF r#>>'{receipt,child_id}' IS DISTINCT FROM p_child::text OR r#>'{receipt,fingerprint}' IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'delayed:request_conflict';END IF;
  RETURN private.delayed_tri_project(r,p_actor);
 END IF;
 -- Tick recovery is committed even when a subsequently stale action is rejected.
 FOR i IN 1..9 LOOP
  due_i:=least(floor(extract(epoch FROM (r->>'expires_at')::timestamptz)*1000)::bigint,(r#>>'{state,board,deadline}')::bigint);
  EXIT WHEN (r->>'terminal')::boolean OR (r->>'held')::boolean OR due_i>(r->>'server_at')::bigint;
  IF i=9 THEN RAISE EXCEPTION 'delayed:recovery_incomplete';END IF;
  next_i:=private.delayed_tri_transition(r,'{"type":"tick"}');
  result_i:=public.delayed_commit(p_child,p_actor,(r->>'revision')::bigint,next_i->'state','tick',(next_i->>'at')::bigint,(next_i->>'advanced')::boolean);
  r:=(result_i->'record')||jsonb_build_object('reviewed',reviewed);
 END LOOP;
 IF p_intent IS NOT NULL THEN
  IF (r->>'held')::boolean THEN RAISE EXCEPTION 'delayed:held';END IF;
  IF (r->>'terminal')::boolean OR r->>'actor'<>p_actor::text OR (r->>'revision')::bigint<>p_revision OR (r->>'segment')::integer<>p_segment THEN RETURN jsonb_build_object('error','delayed:stale_action');END IF;
  next_i:=private.delayed_tri_transition(r,p_intent);
  result_i:=public.delayed_commit(p_child,p_actor,p_revision,next_i->'state','action',(next_i->>'at')::bigint,(next_i->>'advanced')::boolean,p_request,fingerprint);
  IF result_i->>'outcome' NOT IN('committed','duplicate') THEN
   -- The boundary can expire during SQL execution. Reuse this operation's state
   -- recovery without recording the rejected request or rolling back the tick.
   PERFORM public.delayed_tri_step(p_child,p_actor);
   RETURN jsonb_build_object('error','delayed:stale_action');
  END IF;
  r:=(result_i->'record')||jsonb_build_object('reviewed',reviewed);
 END IF;
 RETURN private.delayed_tri_project(r,p_actor);
END $function$;
