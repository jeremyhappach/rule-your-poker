-- New-flow correction only. No historical row mutations.
DO $$ BEGIN
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_sealed_load') IS DISTINCT FROM 'bc0e72fe3ba8ef6576ce824b32b52a72' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_sealed_load';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_sealed_commit') IS DISTINCT FROM '38670d95f45010f734cf21eadfb11bb2' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_sealed_commit';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='delayed_sealed_record') IS DISTINCT FROM 'aaaf73de53c4cb5753f45f3c3e087131' THEN RAISE EXCEPTION 'sealed_review:preimage_changed private.delayed_sealed_record';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='delayed_sealed_eligible') IS DISTINCT FROM 'eb7745cce8401261f0b3ddee22c66e42' THEN RAISE EXCEPTION 'sealed_review:preimage_changed private.delayed_sealed_eligible';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='delayed_terms_guard') IS DISTINCT FROM '6313bed360158a4e583737a3bdd99a30' THEN RAISE EXCEPTION 'sealed_review:preimage_changed private.delayed_terms_guard';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='delayed_capture_reviews') IS DISTINCT FROM 'b0f01f96d888e5af4cdceecaa961f0e4' THEN RAISE EXCEPTION 'sealed_review:preimage_changed private.delayed_capture_reviews';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_home') IS DISTINCT FROM '6a745cacb4118a2645d310ba283cfbee' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_home';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_reviews') IS DISTINCT FROM '7df03c58edaf0c0059c570ca40bdbab6' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_reviews';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_review_begin') IS DISTINCT FROM '78b55b7c3c68ce307699e2debff07b18' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_review_begin';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_review_ack') IS DISTINCT FROM '45dc5d8522a1d02c77016ac824cce623' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_review_ack';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='delayed_reviews_complete') IS DISTINCT FROM '8802ff18a46b74ad25dd86da37a52ba1' THEN RAISE EXCEPTION 'sealed_review:preimage_changed private.delayed_reviews_complete';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_five_alive_review_load') IS DISTINCT FROM '84a22fb01af273c0de7846bcb494669f' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_five_alive_review_load';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='delayed_recovery_claim') IS DISTINCT FROM 'a89a22db264c2694a1ab12935c13f469' THEN RAISE EXCEPTION 'sealed_review:preimage_changed public.delayed_recovery_claim';END IF;
IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='delayed_words_recover') IS DISTINCT FROM 'f3d16b04d461fa7c9d6939339b5ae703' THEN RAISE EXCEPTION 'sealed_review:preimage_changed private.delayed_words_recover';END IF;
END $$;

-- New-match orchestration only. Admission remains off until client and worker publication.
CREATE TABLE IF NOT EXISTS private.delayed_sealed_release(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),enabled boolean NOT NULL DEFAULT false);
INSERT INTO private.delayed_sealed_release(singleton) VALUES(true) ON CONFLICT DO NOTHING;
ALTER TABLE private.delayed_sealed_release ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.delayed_sealed_release FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.delayed_sealed(c private.delayed_children) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(c.state->>'version'='delayed/sealed/1',false)
$$;
CREATE OR REPLACE FUNCTION private.delayed_sealed_bonus_open(c private.delayed_children,who uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(c.terminal AND c.state#>>'{competitiveResult,winner}'=who::text
 AND c.state#>>'{optionalBonus,actor}'=who::text AND c.state#>>'{optionalBonus,choice}' IN('pending','play')
 AND NOT coalesce((c.state->>'completed')::boolean,true),false)
$$;
CREATE OR REPLACE FUNCTION private.delayed_sealed_can_play(c private.delayed_children,who uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT (NOT c.terminal OR private.delayed_sealed_bonus_open(c,who)) AND coalesce((c.state->'required')?who::text,false)
 AND NOT coalesce((c.state#>>ARRAY['parts',who::text,'submitted'])::boolean,true)
$$;
CREATE OR REPLACE FUNCTION private.delayed_sealed_policy() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF (SELECT enabled FROM private.delayed_sealed_release WHERE singleton) THEN NEW.policy_version:='delayed/sealed/1';END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS delayed_sealed_policy ON private.delayed_matches;
CREATE TRIGGER delayed_sealed_policy BEFORE INSERT ON private.delayed_matches FOR EACH ROW EXECUTE FUNCTION private.delayed_sealed_policy();

CREATE OR REPLACE FUNCTION private.delayed_sealed_initial(c private.delayed_children,m private.delayed_matches) RETURNS jsonb LANGUAGE sql SET search_path='' AS $$
 SELECT jsonb_build_object('version','delayed/sealed/1','game',c.game_type,'child',c.id,'players',jsonb_build_array(m.organizer,m.opponent),
 'round',1,'turn',0,'totals',jsonb_build_object(m.organizer::text,0,m.opponent::text,0),'attempts','[]'::jsonb,'board',NULL,'completed',false,'winner',NULL,
 'required',jsonb_build_array(m.organizer,m.opponent),'parts',(SELECT jsonb_object_agg(who::text,jsonb_build_object('board',NULL,'deck',NULL,'segmentStartedAt',NULL,'segment',1,'lastRevision',1,'submitted',false)) FROM unnest(ARRAY[m.organizer,m.opponent]) who))
$$;

CREATE OR REPLACE FUNCTION private.delayed_sealed_record(c private.delayed_children,who uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE r jsonb:=private.delayed_child_record(c);s jsonb:=c.state;part jsonb:=s#>ARRAY['parts',who::text];idx int;available boolean;
BEGIN
 idx:=CASE WHEN s->'players'->>0=who::text THEN 0 ELSE 1 END;available:=private.delayed_sealed_can_play(c,who);
 RETURN r||jsonb_build_object('sealed',true,'bonusAvailable',private.delayed_sealed_bonus_open(c,who),'partRevision',part->'lastRevision','segment',part->'segment',
 'reviewed',(SELECT coalesce(jsonb_agg(e.actor::text||':'||e.round),'[]') FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.kind='attempt'),
 'actor',CASE WHEN available OR c.terminal THEN to_jsonb(who) ELSE s->'players'->(1-idx) END,
 'started_at',to_timestamp((part->>'segmentStartedAt')::bigint/1000.0),
 'state',(s-ARRAY['parts','required','optionalBonus'])||jsonb_build_object('version','delayed/1','turn',idx,'board',part->'board','deck',part->'deck','segmentStartedAt',part->'segmentStartedAt')||
 CASE WHEN s#>>'{optionalBonus,actor}'=who::text THEN jsonb_build_object('optionalBonus',s->'optionalBonus') ELSE '{}' END);
END $$;

CREATE OR REPLACE FUNCTION public.delayed_sealed_load(p_child uuid,p_actor uuid,p_request uuid DEFAULT NULL,p_recovery boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c private.delayed_children;m private.delayed_matches;receipt private.delayed_commands;
BEGIN
 -- Only the service role can call this RPC. The recovery worker may read a
 -- disabled participant's saved board; action commits still require access.
 IF NOT coalesce(p_recovery,false) THEN PERFORM private.delayed_actor(p_actor);END IF;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=(SELECT match_id FROM private.delayed_children WHERE id=p_child) FOR UPDATE;
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child FOR UPDATE;
 IF p_actor IS NULL OR p_actor NOT IN(m.organizer,m.opponent) OR NOT private.delayed_sealed(c) OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'delayed:not_authorized' USING ERRCODE='42501';END IF;
 SELECT * INTO receipt FROM private.delayed_commands WHERE actor=p_actor AND request_id=p_request;
 RETURN private.delayed_sealed_record(c,p_actor)||jsonb_build_object('receipt',CASE WHEN receipt.request_id IS NOT NULL THEN to_jsonb(receipt) END);
END $$;

CREATE OR REPLACE FUNCTION private.delayed_sealed_eligible(c private.delayed_children,s jsonb,who text,round_i int) RETURNS boolean LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE cfg jsonb:=c.config;score_i bigint:=(s->'totals'->>who)::bigint;
BEGIN
 RETURN CASE c.game_type
 WHEN 'run21' THEN round_i<=(cfg->>'rounds')::int OR (s->'totals'->>(s->'players'->>0))::bigint=(s->'totals'->>(s->'players'->>1))::bigint
 WHEN 'tri-towers' THEN round_i<=(cfg->>'stages')::int OR round_i<=(cfg->>'stages')::int+(cfg->>'maxBonusStages')::int AND private.tri_towers_bonus_qualified_v2(score_i,cfg)
 WHEN 'quintzee' THEN round_i<=private.quintzee_required_rounds(score_i)
 WHEN 'boxdrop' THEN round_i<=private.boxdrop_required_rounds(score_i)
 WHEN 'mega-card-golf' THEN round_i<=(cfg#>>'{course,holes}')::int
 ELSE round_i<=3 END;
END $$;

CREATE OR REPLACE FUNCTION public.delayed_sealed_commit(p_child uuid,p_actor uuid,p_revision bigint,p_state jsonb,p_event text,p_at bigint,p_advanced boolean,p_request uuid DEFAULT NULL,p_fingerprint jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c private.delayed_children;m private.delayed_matches;receipt private.delayed_commands;s jsonb;part jsonb;attempt jsonb;old_count int;new_count int;
 now_i timestamptz:=clock_timestamp();at_i timestamptz:=to_timestamp(p_at/1000.0);due_i timestamptz;board_due bigint;round_i int;required jsonb;who text;winner uuid;done boolean:=false;next_due bigint;bonus text;b jsonb;skipped boolean:=false;prior jsonb;
BEGIN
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
END $$;

REVOKE ALL ON FUNCTION public.delayed_sealed_load(uuid,uuid,uuid,boolean),public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delayed_sealed_load(uuid,uuid,uuid,boolean),public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb) TO service_role;
REVOKE ALL ON FUNCTION private.delayed_sealed(private.delayed_children),private.delayed_sealed_bonus_open(private.delayed_children,uuid),private.delayed_sealed_can_play(private.delayed_children,uuid),private.delayed_sealed_policy(),private.delayed_sealed_initial(private.delayed_children,private.delayed_matches),private.delayed_sealed_record(private.delayed_children,uuid),private.delayed_sealed_eligible(private.delayed_children,jsonb,text,integer) FROM PUBLIC,anon,authenticated,service_role;



CREATE OR REPLACE FUNCTION private.delayed_ordered_reviews(c private.delayed_children) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT private.delayed_sealed(c) OR c.game_type='five-alive' AND EXISTS(SELECT FROM private.delayed_matches m WHERE m.id=c.match_id AND m.policy_version='delayed/sealed/1')
$$;
CREATE OR REPLACE FUNCTION private.delayed_pending_round_reviews(c private.delayed_children,who uuid) RETURNS integer LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT count(*)::integer FROM private.delayed_current_review_events e WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor<>who
 AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
 AND NOT EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=who)
$$;
REVOKE ALL ON FUNCTION private.delayed_ordered_reviews(private.delayed_children),private.delayed_pending_round_reviews(private.delayed_children,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.delayed_terms_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF TG_TABLE_NAME='delayed_matches' THEN
  IF (to_jsonb(NEW)-ARRAY['status','accepted_at','settled_at','revision']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['status','accepted_at','settled_at','revision']) THEN RAISE EXCEPTION 'delayed:frozen_offer'; END IF;
 ELSE
  IF (NEW.id,NEW.match_id,NEW.ordinal,NEW.game_type,NEW.stake,NEW.config) IS DISTINCT FROM
     (OLD.id,OLD.match_id,OLD.ordinal,OLD.game_type,OLD.stake,OLD.config) OR
     (OLD.starter IS NOT NULL AND NEW.starter IS DISTINCT FROM OLD.starter) OR
     (OLD.terminal AND NEW IS DISTINCT FROM OLD AND NOT (
 private.delayed_sealed(OLD) AND private.delayed_sealed_bonus_open(OLD,(OLD.state#>>'{competitiveResult,winner}')::uuid)
 AND NEW.state->'competitiveResult' IS NOT DISTINCT FROM OLD.state->'competitiveResult'
 AND (to_jsonb(NEW)-ARRAY['state','revision','gameplay_due_at','started_at','available_at','expires_at','last_call_at','segment']) IS NOT DISTINCT FROM (to_jsonb(OLD)-ARRAY['state','revision','gameplay_due_at','started_at','available_at','expires_at','last_call_at','segment'])
 ) AND NOT EXISTS(SELECT FROM private.delayed_corrections x WHERE x.child_id=OLD.id AND x.transaction_id=txid_current() AND x.executor_role=session_user AND x.before_child=to_jsonb(OLD) AND x.restored_child=to_jsonb(NEW)) AND NOT EXISTS(SELECT FROM private.delayed_timeout_restored_children r JOIN private.delayed_corrections x ON x.id=r.correction_id WHERE r.child_id=OLD.id AND x.transaction_id=txid_current() AND x.executor_role=session_user AND r.before_child=to_jsonb(OLD) AND r.restored_child=to_jsonb(NEW))) THEN RAISE EXCEPTION 'delayed:frozen_child'; END IF;
 END IF;
 RETURN NEW;
END $function$
;

CREATE OR REPLACE FUNCTION private.delayed_capture_reviews()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a jsonb; e uuid; o private.delayed_outcomes; move jsonb;
BEGIN
 IF TG_OP='UPDATE' AND EXISTS(SELECT FROM private.board_undo_audits WHERE match_id=NEW.id AND mode='async' AND transaction_id=txid_current() AND NEW.revision=(restored_row->>'revision')::bigint) THEN RETURN NEW;END IF;
 IF NEW.game_type<>'ptown-words' THEN
  FOR a IN SELECT value FROM jsonb_array_elements(coalesce(NEW.state->'attempts','[]')) WHERE NOT coalesce((value->>'nonCompetitive')::boolean,false) LOOP
   e:=NULL;
   INSERT INTO private.delayed_review_events(child_id,match_id,event_key,kind,actor,round,score,completed_at,receipt)
   VALUES(NEW.id,NEW.match_id,NEW.id||':'||(a->>'actor')||':'||(a->>'round'),'attempt',(a->>'actor')::uuid,
    (a->>'round')::int,(a->>'score')::bigint,to_timestamp((a->>'at')::numeric/1000),
    jsonb_build_object('game',NEW.game_type,'rules',NEW.config,'result',a#>'{board,result}'))
   ON CONFLICT(event_key) DO NOTHING RETURNING id INTO e;
   IF e IS NOT NULL THEN INSERT INTO private.delayed_review_boards VALUES(e,private.delayed_review_board(NEW.game_type,a->'board'));END IF;
  END LOOP;
 ELSIF OLD.state->>'turn' IS DISTINCT FROM NEW.state->>'turn' THEN
  move:=NEW.state->'moves'->-1;
  IF move IS NOT NULL THEN
   INSERT INTO private.delayed_review_events(child_id,match_id,event_key,kind,actor,round,score,completed_at,receipt)
   VALUES(NEW.id,NEW.match_id,NEW.id||':word:'||(move->>'turn')||coalesce(':'||(NEW.state->>'adminUndoId'),''),'attempt',(move->>'playerId')::uuid,
    (move->>'turn')::int,(move->>'points')::bigint,clock_timestamp(),jsonb_build_object('game',NEW.game_type,'rules',NEW.config,'move',move))
   ON CONFLICT(event_key) DO NOTHING RETURNING id INTO e;
   IF e IS NOT NULL THEN INSERT INTO private.delayed_review_boards VALUES(e,private.delayed_review_board(NEW.game_type,NEW.state));END IF;
  END IF;
 END IF;
 IF NEW.terminal AND NOT OLD.terminal THEN
  SELECT * INTO STRICT o FROM private.delayed_current_outcomes WHERE child_id=NEW.id;
  INSERT INTO private.delayed_review_events(child_id,match_id,event_key,kind,actor,round,score,completed_at,receipt)
  VALUES(NEW.id,NEW.match_id,NEW.id||':final'||coalesce((SELECT ':'||id::text FROM private.delayed_effective_child_corrections WHERE child_id=NEW.id),''),'child',NULL,0,NULL,o.completed_at,
   jsonb_build_object('game',NEW.game_type,'rules',NEW.config,'reason',o.reason,'winner',o.winner,
    'organizerDelta',o.organizer_delta,'opponentDelta',o.opponent_delta,'stake',NEW.stake))
  ON CONFLICT(event_key) DO NOTHING;
 END IF;
 RETURN NEW;
END $function$
;

CREATE OR REPLACE FUNCTION public.delayed_home(p_match uuid)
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
   AND ((c.game_type='chess' AND NOT (h->>'realMoney')::boolean) OR least(c.expires_at,c.gameplay_due_at)>statement_timestamp()),
   'untimed',c.game_type='chess' AND NOT (h->>'realMoney')::boolean,
   'playableDeadline',least(c.expires_at,c.gameplay_due_at));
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
  item:=item||jsonb_build_object('flowVersion','delayed/sealed/1','bonusAvailable',private.delayed_sealed_bonus_open(c,who),'roundSubmitted',EXISTS(SELECT FROM jsonb_array_elements(c.state->'attempts') a WHERE a->>'actor'=who::text AND a->'round'=c.state->'round'),'roundEligible',coalesce((c.state->'required')?who::text,false),'playableDeadline',least(c.expires_at,to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown') THEN c.state#>>ARRAY['parts',who::text,'board','nextDue'] ELSE c.state#>>ARRAY['parts',who::text,'board','deadline'] END)::bigint/1000.0)),'completedRounds',progress,'round',c.state->'round',
   'playable',(h->>'status'='active' OR private.delayed_sealed_bonus_open(c,who)) AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,who),
   'opponentPlayable',h->>'status'='active' AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,CASE WHEN who::text=h->>'organizer' THEN (h->>'opponent')::uuid ELSE (h->>'organizer')::uuid END),
   'startedAt',to_timestamp((c.state#>>ARRAY['parts',who::text,'segmentStartedAt'])::bigint/1000.0));
 END IF;
 IF private.delayed_ordered_reviews(c) THEN item:=item||jsonb_build_object('flowVersion','delayed/sealed/1');END IF;
 IF c.game_type='five-alive' AND private.delayed_ordered_reviews(c) THEN
  SELECT jsonb_object_agg(person,CASE WHEN person=who::text THEN (c.state#>>ARRAY['fiveAlive','sharedScores',idx::text])::bigint ELSE coalesce((SELECT sum((r->>'score')::bigint) FROM jsonb_array_elements(c.state#>ARRAY['fiveAlive','rounds',idx::text]) WITH ORDINALITY rr(r,n) WHERE EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=person AND e.kind='attempt' AND e.round=n)),0) END) INTO scores
  FROM (SELECT person,n-1 idx FROM jsonb_array_elements_text(c.state#>'{fiveAlive,players}') WITH ORDINALITY p(person,n)) players;
 END IF;
 item:=item||jsonb_build_object('reviewCount',(SELECT count(*) FROM private.delayed_current_review_events e
  WHERE e.child_id=c.id AND (c.terminal AND e.kind='child' OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)
   AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
   AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=e.id AND seen.viewer=who)));
 lineup:=lineup||jsonb_build_array(item||CASE WHEN c.game_type='five-alive' THEN jsonb_build_object('round',least(3,coalesce((c.state#>>'{fiveAlive,current}')::int,0)+1),'playable',h->>'status'='active' AND NOT (h->>'held')::boolean AND c.expires_at>statement_timestamp() AND private.five_alive_or_actor(c,who),'opponentPlayable',h->>'status'='active' AND NOT (h->>'held')::boolean AND c.expires_at>statement_timestamp() AND private.five_alive_or_actor(c,CASE WHEN who::text=(h->>'organizer') THEN (h->>'opponent')::uuid ELSE (h->>'organizer')::uuid END)) ELSE '{}'::jsonb END||jsonb_build_object('scores',scores,'holeResults',CASE WHEN c.game_type='mega-card-golf' THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('actor',a->>'actor','hole',a->'round','score',a->'score','at',a->'at')),'[]') FROM jsonb_array_elements(coalesce(c.state->'attempts','[]')) a WHERE a->>'actor'=who::text OR EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=a->>'actor' AND e.round>=(a->>'round')::int)) END,'pendingResults',pending_counts,'progress',progress,'bagCount',CASE WHEN c.game_type='ptown-words' THEN jsonb_array_length(c.state->'bag') END,'reviewId',f,'viewed',viewed,'result',CASE WHEN viewed THEN item->'result' ELSE NULL END));
 END LOOP;
 RETURN h||jsonb_build_object('lineup',lineup,'unsettled',(SELECT coalesce(sum(stake),0) FROM private.delayed_children WHERE match_id=p_match AND NOT terminal),
  'reviewsComplete',private.delayed_reviews_complete(p_match,who),'finaleViewed',EXISTS(SELECT FROM private.delayed_current_finale_seen WHERE match_id=p_match AND viewer=who));
END $function$
;

CREATE OR REPLACE FUNCTION public.delayed_reviews(p_child uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c private.delayed_children;m private.delayed_matches;who uuid:=auth.uid();answer jsonb;
BEGIN
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child;
 SELECT * INTO m FROM private.delayed_matches WHERE id=c.match_id AND who IN(organizer,opponent);
 IF NOT FOUND OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'delayed:not_found' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'actor',e.actor,'round',e.round,'score',e.score,
  'at',e.completed_at,'receipt',e.receipt,'actorName',(SELECT username FROM public.profiles WHERE id=e.actor),'board',b.board,
 'beforeScore',CASE WHEN c.game_type='ptown-words' AND e.kind='attempt'
 THEN (b.board#>>ARRAY['scores',e.actor::text])::bigint-e.score END,
 'afterScore',CASE WHEN c.game_type='ptown-words' AND e.kind='attempt'
 THEN (b.board#>>ARRAY['scores',e.actor::text])::bigint END,'seen',EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=who)) ORDER BY e.completed_at,e.kind DESC),'[]') INTO answer
 FROM private.delayed_current_review_events e LEFT JOIN private.delayed_review_boards b ON b.event_id=e.id WHERE e.child_id=c.id AND (e.actor IS DISTINCT FROM who OR e.kind='child') AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who);
 RETURN jsonb_build_object('events',answer,
 'turnReviewId',(SELECT e->>'id' FROM jsonb_array_elements(answer) e
 WHERE e->>'kind'='attempt'
 ORDER BY (e->>'round')::integer DESC,(e->>'at')::timestamptz DESC LIMIT 1),
 'revealedThrough',CASE WHEN c.game_type='ptown-words' THEN (private.delayed_words_reveal_state(c.id,who)->>'boundary')::integer END,
 'finalBoard',CASE WHEN c.terminal AND c.game_type='ptown-words'
  THEN private.delayed_words_view(c.id,who)||private.ptown_words_visible(c.state,who::text) END,'orderedReviews',private.delayed_ordered_reviews(c),'bonusAvailable',private.delayed_sealed_bonus_open(c,who),'terminal',c.terminal,'actor',CASE WHEN private.delayed_sealed(c) THEN (private.delayed_sealed_record(c,who)->>'actor')::uuid ELSE c.actor END,'segment',CASE WHEN private.delayed_sealed(c) THEN (c.state#>>ARRAY['parts',who::text,'segment'])::bigint ELSE c.segment END,'revision',c.revision,'started',CASE WHEN private.delayed_sealed(c) THEN nullif(c.state#>ARRAY['parts',who::text,'board'],'null') IS NOT NULL ELSE c.started_at IS NOT NULL END,'expiresAt',c.expires_at,'held',private.delayed_held(m.id),'serverAt',floor(extract(epoch FROM clock_timestamp())*1000));
END $function$
;

CREATE OR REPLACE FUNCTION public.delayed_review_begin(p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE e private.delayed_review_events;who uuid:=auth.uid();started timestamptz;
BEGIN
 SELECT * INTO e FROM private.delayed_current_review_events WHERE id=p_event;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM private.delayed_matches WHERE id=e.match_id AND who IN(organizer,opponent)) OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=e.match_id)
 THEN RAISE EXCEPTION 'delayed:not_found' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM private.delayed_matches WHERE id=e.match_id FOR UPDATE;
 IF EXISTS(SELECT FROM private.delayed_removals WHERE match_id=e.match_id) THEN RAISE EXCEPTION 'delayed:not_found' USING ERRCODE='42501';END IF;
 IF NOT private.delayed_take_two_review_allowed(e,who) THEN RAISE EXCEPTION 'delayed:review_unavailable' USING ERRCODE='42501';END IF;
 INSERT INTO private.delayed_review_playback(event_id,viewer) VALUES(e.id,who)
 ON CONFLICT(event_id,viewer) DO UPDATE SET lease_until=clock_timestamp()+interval '5 minutes'
 RETURNING started_at INTO started;
 RETURN jsonb_build_object('elapsed',CASE WHEN EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) THEN 0 ELSE greatest(0,floor(extract(epoch FROM clock_timestamp()-started)*1000)) END,'seen',EXISTS(SELECT FROM private.delayed_review_seen WHERE event_id=e.id AND viewer=who));
END $function$
;

CREATE OR REPLACE FUNCTION public.delayed_review_ack(p_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE e private.delayed_review_events;m private.delayed_matches;who uuid:=auth.uid();inserted integer;
BEGIN
 SELECT * INTO STRICT e FROM private.delayed_current_review_events WHERE id=p_event;
 SELECT * INTO m FROM private.delayed_matches WHERE id=e.match_id AND who IN(organizer,opponent) FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'delayed:not_found' USING ERRCODE='42501';END IF;
 IF NOT private.delayed_take_two_review_allowed(e,who) THEN RAISE EXCEPTION 'delayed:review_unavailable' USING ERRCODE='42501';END IF;
 IF EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) AND EXISTS(
  SELECT FROM private.delayed_current_review_events pending WHERE pending.child_id=e.child_id AND pending.kind='attempt' AND pending.actor<>who
  AND (e.kind='child' OR pending.round<e.round) AND private.delayed_take_two_review_allowed(ROW(pending.*)::private.delayed_review_events,who)
  AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=pending.id AND seen.viewer=who)) THEN RAISE EXCEPTION 'delayed:pending_round_reviews';END IF;
 INSERT INTO private.delayed_review_seen(event_id,viewer) VALUES(e.id,who) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 IF inserted=0 THEN RETURN;END IF;
 PERFORM private.delayed_notify(m.id);
 UPDATE private.delayed_matches SET revision=revision+1 WHERE id=m.id;
END $function$
;

CREATE OR REPLACE FUNCTION private.delayed_reviews_complete(parent uuid, who uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT EXISTS(SELECT FROM private.delayed_matches m
  JOIN private.delayed_current_settlements s ON s.match_id=m.id
  WHERE m.id=parent AND who IN(m.organizer,m.opponent) AND m.status='settled')
 AND EXISTS(SELECT FROM private.delayed_children c WHERE c.match_id=parent)
 AND NOT EXISTS(SELECT FROM private.delayed_children c WHERE c.match_id=parent AND
  (NOT c.terminal OR NOT EXISTS(SELECT FROM private.delayed_current_review_events e
    WHERE e.child_id=c.id AND e.kind='child')))
 AND NOT EXISTS(SELECT FROM private.delayed_current_review_events e WHERE e.match_id=parent
  AND (e.kind='child' OR e.kind='attempt' AND e.actor<>who AND EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who))
  AND NOT EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=who))
$function$
;

CREATE OR REPLACE FUNCTION public.delayed_five_alive_review_load(p_child uuid, p_actor uuid, p_request uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c private.delayed_children;m private.delayed_matches;result jsonb;
BEGIN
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
END $function$
;

CREATE OR REPLACE FUNCTION public.delayed_recovery_claim(p_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s private.delayed_recovery_state;records jsonb;
BEGIN
 PERFORM private.delayed_words_check_health();
 PERFORM pg_advisory_xact_lock_shared(731907241);
 PERFORM 1 FROM private.delayed_words_health WHERE singleton FOR UPDATE;
 SELECT * INTO STRICT s FROM private.delayed_recovery_state WHERE singleton FOR UPDATE;
 IF p_token IS NULL OR s.token IS DISTINCT FROM p_token OR s.claimed OR s.expires_at<=clock_timestamp() OR NOT s.enabled
 THEN RAISE EXCEPTION 'delayed:recovery_denied';END IF;
 UPDATE private.delayed_recovery_state SET claimed=true WHERE singleton;
 SELECT coalesce(jsonb_agg(private.delayed_child_record(c::private.delayed_children)),'[]') INTO records FROM (
  SELECT c.* FROM private.delayed_children c JOIN private.delayed_matches m ON m.id=c.match_id
  WHERE ((NOT c.terminal AND m.status='active') OR (private.delayed_sealed(c) AND m.status IN('active','settled') AND private.delayed_sealed_bonus_open(c,(c.state#>>'{competitiveResult,winner}')::uuid))) AND NOT private.delayed_held(m.id) AND c.game_type NOT IN('ptown-words','chess')
   AND least(c.expires_at,c.gameplay_due_at)<=clock_timestamp()
  ORDER BY least(c.expires_at,c.gameplay_due_at),c.id LIMIT 20) c;
 RETURN records;
END $function$
;

CREATE OR REPLACE FUNCTION private.delayed_words_recover()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s private.delayed_recovery_state;last_tick_i timestamptz;t uuid:=gen_random_uuid();n integer;
BEGIN
 PERFORM private.chess_recover();
 PERFORM private.delayed_words_check_health();
 SELECT last_tick INTO last_tick_i FROM private.delayed_words_health WHERE singleton;
 n:=private.delayed_words_recover_local();
 SELECT * INTO STRICT s FROM private.delayed_recovery_state WHERE singleton FOR UPDATE;
 IF NOT s.enabled THEN RETURN n;END IF;
 IF s.token IS NOT NULL AND s.expires_at>clock_timestamp() THEN
  UPDATE private.delayed_words_health SET last_tick=last_tick_i WHERE singleton;RETURN n;
 END IF;
 IF NOT EXISTS(SELECT FROM private.delayed_children c JOIN private.delayed_matches m ON m.id=c.match_id
  WHERE ((NOT c.terminal AND m.status='active') OR (private.delayed_sealed(c) AND m.status IN('active','settled') AND private.delayed_sealed_bonus_open(c,(c.state#>>'{competitiveResult,winner}')::uuid))) AND NOT private.delayed_held(m.id) AND c.game_type NOT IN('ptown-words','chess')
   AND least(c.expires_at,c.gameplay_due_at)<=clock_timestamp()) AND NOT EXISTS(SELECT FROM private.originals_live_matches WHERE NOT finished AND paused_at IS NULL AND CASE WHEN settlement IS NULL THEN (state->>'deadline')::bigint ELSE (state#>>'{terminal,deadline}')::bigint END<=floor(extract(epoch FROM clock_timestamp())*1000)) AND NOT EXISTS(SELECT FROM private.mega_live_matches WHERE NOT finished AND paused_at IS NULL AND CASE WHEN settlement IS NULL THEN (state->>'deadline')::bigint ELSE (state#>>'{terminal,deadline}')::bigint END<=floor(extract(epoch FROM clock_timestamp())*1000)) THEN RETURN n;END IF;
 UPDATE private.delayed_words_health SET last_tick=last_tick_i WHERE singleton;
 UPDATE private.delayed_recovery_state SET token=t,claimed=false,expires_at=clock_timestamp()+interval '25 seconds',
  failure=CASE WHEN s.token IS NOT NULL THEN 'delayed:lease_expired' ELSE failure END WHERE singleton;
 PERFORM net.http_post(url:='https://xvhmbuppghwmwpwrkzao.supabase.co/functions/v1/delayed-recovery',
  headers:=jsonb_build_object('Content-Type','application/json','x-delayed-dispatch',t::text),body:='{}'::jsonb,timeout_milliseconds:=20000);
 RETURN n;
END $function$
;