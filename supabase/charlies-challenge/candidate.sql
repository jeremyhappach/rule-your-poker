-- Isolated Arcade authority. Admission remains closed until qualification.
INSERT INTO private.arcade_rulesets(id,game,config,enabled) VALUES
 ('charlies-challenge/1','charlies-challenge','{"version":"charlies-challenge/1"}',false)
 ON CONFLICT(id) DO NOTHING;
CREATE INDEX IF NOT EXISTS arcade_charlie_difficulty ON private.arcade_results
 ((final_state#>>'{config,difficulty}'),ruleset,score DESC,completed_at,run_id)
 WHERE game='charlies-challenge' AND final_state->>'phase'='victory';

CREATE OR REPLACE FUNCTION public.arcade_charlie_start(p_actor uuid,p_request uuid,p_config jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r private.arcade_runs;receipt private.arcade_command_receipts;f text:='charlie:start:'||p_config::text;
BEGIN
 PERFORM private.require_account_enabled(p_actor);
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_request IS NULL OR p_config->>'version' IS DISTINCT FROM 'charlies-challenge/1'
  OR coalesce(p_config->>'hero','') NOT IN('blue','red','purple','orange')
  OR coalesce(p_config->>'difficulty','') NOT IN('simple','standard','challenge')
  OR jsonb_typeof(p_config->'rules') IS DISTINCT FROM 'object' OR jsonb_typeof(p_config->'values') IS DISTINCT FROM 'object'
 THEN RAISE EXCEPTION 'arcade:invalid_settings';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||'charlies-challenge',0));
 SELECT * INTO receipt FROM private.arcade_command_receipts WHERE user_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF receipt.fingerprint IS DISTINCT FROM f THEN RAISE EXCEPTION 'arcade:request_conflict';END IF;
  SELECT * INTO STRICT r FROM private.arcade_runs WHERE id=receipt.run_id;
 ELSE
  SELECT * INTO r FROM private.arcade_runs WHERE user_id=p_actor AND game='charlies-challenge' AND status='active';
  IF FOUND THEN
   IF r.config IS DISTINCT FROM p_config THEN RAISE EXCEPTION 'arcade:run_already_active';END IF;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id='charlies-challenge/1' AND enabled) THEN RAISE EXCEPTION 'arcade:unavailable';END IF;
   IF EXISTS(SELECT 1 FROM public.system_settings WHERE key='maintenance_mode' AND value->>'enabled'='true') AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_superuser) THEN RAISE EXCEPTION 'arcade:maintenance';END IF;
   IF NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND failure IS NULL AND last_completed_at>clock_timestamp()-interval '30 seconds') THEN RAISE EXCEPTION 'arcade:recovery_unavailable';END IF;
   INSERT INTO private.arcade_runs(user_id,game,ruleset,config,due_at)
    VALUES(p_actor,'charlies-challenge','charlies-challenge/1',p_config,floor(extract(epoch FROM clock_timestamp())*1000)) RETURNING * INTO r;
   INSERT INTO public.arcade_revisions VALUES(r.id,p_actor,0);
  END IF;
  INSERT INTO private.arcade_command_receipts VALUES(p_actor,p_request,r.id,f,r.revision);
 END IF;
 RETURN to_jsonb(r)||jsonb_build_object('server_at',floor(extract(epoch FROM clock_timestamp())*1000));
END $$;

CREATE OR REPLACE FUNCTION public.arcade_charlie_commit(p_actor uuid,p_run uuid,p_revision bigint,p_state jsonb,p_request uuid DEFAULT NULL,p_fingerprint text DEFAULT NULL,p_token uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r private.arcade_runs;receipt private.arcade_command_receipts;at_ms bigint;status_i text;phase_i text;score_i bigint;expected bigint;prior bigint;
BEGIN
 IF p_actor IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND token=p_token AND claimed AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION 'arcade:recovery_denied' USING ERRCODE='42501';END IF;
 ELSE
  PERFORM private.require_account_enabled(p_actor);
  IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 END IF;
 SELECT * INTO r FROM private.arcade_runs WHERE id=p_run FOR UPDATE;at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF NOT FOUND OR r.game<>'charlies-challenge' OR (p_actor IS NOT NULL AND r.user_id<>p_actor) THEN RAISE EXCEPTION 'arcade:not_found' USING ERRCODE='42501';END IF;
 IF p_request IS NOT NULL THEN
  SELECT * INTO receipt FROM private.arcade_command_receipts WHERE user_id=r.user_id AND request_id=p_request;
  IF FOUND THEN
   IF receipt.run_id<>r.id OR receipt.fingerprint IS DISTINCT FROM p_fingerprint THEN RAISE EXCEPTION 'arcade:request_conflict';END IF;
   RETURN jsonb_build_object('outcome','duplicate','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));
  END IF;
 END IF;
 IF r.revision IS DISTINCT FROM p_revision OR r.status<>'active' THEN RETURN jsonb_build_object('outcome','conflict','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));END IF;
 status_i:=p_state->>'status';phase_i:=p_state->>'phase';score_i:=(p_state->>'score')::bigint;
 IF p_state->>'id' IS DISTINCT FROM r.id::text OR p_state->>'owner' IS DISTINCT FROM r.user_id::text
  OR p_state->>'ruleset' IS DISTINCT FROM r.ruleset OR p_state->'config' IS DISTINCT FROM r.config
  OR coalesce(status_i,'') NOT IN('active','completed','abandoned')
  OR coalesce(phase_i,'') NOT IN('question','chase','entrance','battle','defeat','retry','victory','game_over')
  OR score_i IS NULL OR score_i<0 OR NOT coalesce((p_state->>'energy')::integer BETWEEN 0 AND 100,false)
  OR NOT coalesce((p_state->>'lives')::integer BETWEEN 0 AND 3,false)
  OR NOT coalesce((p_state->>'bosses')::integer BETWEEN 0 AND 3,false)
  OR NOT coalesce((p_state->>'stage')::integer BETWEEN 0 AND 2,false)
  OR NOT coalesce((p_state->>'firstAnswers')::integer BETWEEN 0 AND 3,false)
  OR (r.state IS NOT NULL AND ((p_state->>'bosses')::integer<(r.state->>'bosses')::integer OR (p_state->>'updatedAt')::bigint<(r.state->>'updatedAt')::bigint))
 THEN RAISE EXCEPTION 'arcade:invalid_state';END IF;
 IF status_i='completed' AND NOT ((phase_i='victory' AND (p_state->>'bosses')::int=3 AND (p_state->>'lives')::int>0) OR (phase_i='game_over' AND (p_state->>'lives')::int=0)) THEN RAISE EXCEPTION 'arcade:invalid_completion';END IF;
 IF status_i='active' AND phase_i IN('victory','game_over') THEN RAISE EXCEPTION 'arcade:invalid_completion';END IF;
 expected:=(p_state->>'bosses')::bigint*(r.config#>>'{values,bossPoints}')::bigint+(p_state->>'firstAnswers')::bigint*(r.config#>>'{values,firstAnswerPoints}')::bigint;
 IF phase_i='victory' THEN expected:=expected+(p_state->>'lives')::bigint*(r.config#>>'{values,lifePoints}')::bigint+(p_state->>'energy')::bigint;END IF;
 IF expected IS NULL OR score_i<>expected THEN RAISE EXCEPTION 'arcade:invalid_score';END IF;
 UPDATE private.arcade_runs SET state=p_state,status=status_i,score=score_i,revision=revision+1,
  due_at=CASE WHEN status_i='active' THEN (p_state->>'deadline')::bigint END,updated_at=clock_timestamp(),ended_at=CASE WHEN status_i<>'active' THEN clock_timestamp() END WHERE id=r.id RETURNING * INTO r;
 IF p_request IS NOT NULL THEN INSERT INTO private.arcade_command_receipts VALUES(r.user_id,p_request,r.id,p_fingerprint,r.revision);END IF;
 IF status_i='completed' THEN
  SELECT max(score) INTO prior FROM private.arcade_results WHERE user_id=r.user_id AND game=r.game AND ruleset=r.ruleset AND final_state#>>'{config,difficulty}'=r.config->>'difficulty' AND final_state->>'phase'='victory';
  INSERT INTO private.arcade_results(run_id,user_id,game,ruleset,score,revision,completed_at,final_state,record)
   VALUES(r.id,r.user_id,r.game,r.ruleset,r.score,r.revision,r.ended_at,p_state,jsonb_build_object('priorBest',prior,'kind',CASE WHEN prior IS NULL THEN 'first' WHEN r.score>prior THEN 'broken' WHEN r.score=prior THEN 'matched' ELSE 'lower' END));
 END IF;
 UPDATE public.arcade_revisions SET revision=r.revision WHERE run_id=r.id;
 RETURN jsonb_build_object('outcome','committed','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));
END $$;

CREATE OR REPLACE FUNCTION public.arcade_charlie_board(p_actor uuid,p_difficulty text DEFAULT 'simple',p_window text DEFAULT '30') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE answer jsonb;
BEGIN
 PERFORM private.require_account_enabled(p_actor);
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_difficulty NOT IN('simple','standard','challenge') OR p_difficulty IS NULL OR p_window NOT IN('30','all') OR p_window IS NULL THEN RAISE EXCEPTION 'arcade:invalid_settings';END IF;
 WITH eligible AS(SELECT r.*,rank() OVER(ORDER BY score DESC) place FROM private.arcade_results r
 WHERE game='charlies-challenge' AND ruleset='charlies-challenge/1' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state->>'phase'='victory'
 AND (p_window='all' OR completed_at>=clock_timestamp()-interval '30 days')),
 top_ten AS(SELECT * FROM eligible ORDER BY score DESC,completed_at,run_id LIMIT 10)
 SELECT jsonb_build_object('difficulty',p_difficulty,'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('runId',r.run_id,'name',p.username,'score',r.score,'rank',r.place,'completedAt',r.completed_at) ORDER BY r.score DESC,r.completed_at,r.run_id) FROM top_ten r JOIN public.profiles p ON p.id=r.user_id),'[]'::jsonb),
 'self',(SELECT jsonb_build_object('score',score,'rank',place) FROM eligible WHERE user_id=p_actor ORDER BY score DESC,completed_at,run_id LIMIT 1),
 'personalBest',(SELECT max(score) FROM private.arcade_results WHERE user_id=p_actor AND game='charlies-challenge' AND ruleset='charlies-challenge/1' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state->>'phase'='victory'),
 'activeRun',(SELECT id FROM private.arcade_runs WHERE game='charlies-challenge' AND user_id=p_actor AND status='active'),
 'admission',EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id='charlies-challenge/1' AND enabled)) INTO answer;
 RETURN answer;
END $$;
REVOKE ALL ON FUNCTION public.arcade_charlie_start(uuid,uuid,jsonb),public.arcade_charlie_commit(uuid,uuid,bigint,jsonb,uuid,text,uuid),public.arcade_charlie_board(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.arcade_charlie_start(uuid,uuid,jsonb),public.arcade_charlie_commit(uuid,uuid,bigint,jsonb,uuid,text,uuid),public.arcade_charlie_board(uuid,text,text) TO service_role;
