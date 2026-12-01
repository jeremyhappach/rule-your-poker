-- Transport batching only: existing versioned reducers and sealed commit retain authority.
CREATE OR REPLACE FUNCTION private.delayed_sealed_board(r jsonb, operation text, board jsonb, at_i bigint, intent jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE s jsonb:=r->'state'; items integer[];
BEGIN
 IF intent ? 'items' THEN SELECT array_agg(value::integer ORDER BY ordinal) INTO items FROM jsonb_array_elements_text(intent->'items') WITH ORDINALITY a(value,ordinal);items:=coalesce(items,'{}');END IF;
 IF r->>'game_type'='tri-towers' THEN
  RETURN public.delayed_tri_core(operation,r->'config',(s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',(intent->>'index')::integer,at_i);
 ELSIF r->>'game_type'='quintzee' THEN
  RETURN public.delayed_board_core('quintzee',operation,r->'config',(s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',items,at_i);
 ELSIF r->>'game_type'='chucky-showdown' THEN
  RETURN public.delayed_originals_core((r->>'id')::uuid,operation,(s->>'round')::integer,(s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',items,at_i,(intent->>'level')::integer);
 END IF;
 RAISE EXCEPTION 'delayed:wrong_game';
END $$;

CREATE OR REPLACE FUNCTION private.delayed_sealed_board_transition(r jsonb, intent jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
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
  IF NOT((g='tri-towers' AND action_i IN('remove','draw','take_score')) OR (g='quintzee' AND action_i IN('roll','score','score_zero')) OR (g='chucky-showdown' AND action_i IN('fold','stay','press'))) THEN RAISE EXCEPTION 'delayed:invalid_action';END IF;
  b:=private.delayed_sealed_board(r,'reduce',b,at_i,intent);
 END IF;
 s:=jsonb_set(s,'{board}',b);
 IF b->>'phase'='stage_complete' THEN
  s:=jsonb_set(s,'{attempts}',(s->'attempts')||jsonb_build_array(jsonb_build_object('actor',player,'round',s->'round','score',(b->>'score')::bigint-(s->'totals'->>player)::bigint,'at',at_i,'board',b)));
  s:=jsonb_set(s,ARRAY['totals',player],b->'score');
  s:=s||jsonb_build_object('board',NULL,'deck',NULL,'segmentStartedAt',NULL);advanced:=true;
 END IF;
 RETURN jsonb_build_object('state',s,'advanced',advanced,'at',at_i);
END $$;

CREATE OR REPLACE FUNCTION public.delayed_sealed_board_step(p_child uuid,p_actor uuid,p_request uuid DEFAULT NULL,p_revision bigint DEFAULT NULL,p_segment bigint DEFAULT NULL,p_intent jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb; next_i jsonb; result_i jsonb; fingerprint jsonb; due_i bigint; b jsonb; a jsonb; visible jsonb; own_boards jsonb:='[]'; i integer;
BEGIN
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
END $$;
REVOKE ALL ON FUNCTION private.delayed_sealed_board(jsonb,text,jsonb,bigint,jsonb),private.delayed_sealed_board_transition(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.delayed_sealed_board_step(uuid,uuid,uuid,bigint,bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delayed_sealed_board_step(uuid,uuid,uuid,bigint,bigint,jsonb) TO service_role;

-- Badge authority is unchanged. Gameplay does not need every archived game card.
CREATE OR REPLACE FUNCTION public.delayed_activity()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid(); deadline timestamptz;
BEGIN
 PERFORM private.delayed_actor(who);
 WITH attention AS MATERIALIZED(SELECT * FROM private.async_match_attention(who)), deadlines AS (
  SELECT m.expires_at AS at_i FROM attention a JOIN private.delayed_matches m ON m.id=a.match_id WHERE a.invitation
  UNION ALL
  SELECT least(c.expires_at,CASE WHEN private.delayed_sealed(c) THEN to_timestamp((CASE WHEN c.game_type IN('crib-lab','chucky-showdown') THEN c.state#>>ARRAY['parts',who::text,'board','nextDue'] ELSE c.state#>>ARRAY['parts',who::text,'board','deadline'] END)::bigint/1000.0) ELSE c.gameplay_due_at END)
  FROM attention a CROSS JOIN LATERAL unnest(a.turn_keys) AS k(value)
  JOIN private.delayed_children c ON c.id=split_part(k.value,':',1)::uuid
  JOIN private.delayed_matches m ON m.id=c.match_id
  WHERE NOT(c.game_type='chess' AND NOT m.real_money)
 ) SELECT min(at_i) INTO deadline FROM deadlines WHERE at_i>statement_timestamp();
 RETURN jsonb_build_object('serverAt',floor(extract(epoch FROM statement_timestamp())*1000),'badge',private.async_badge_snapshot(who),'nextDeadline',floor(extract(epoch FROM deadline)*1000));
END $$;
REVOKE ALL ON FUNCTION public.delayed_activity() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delayed_activity() TO authenticated;
