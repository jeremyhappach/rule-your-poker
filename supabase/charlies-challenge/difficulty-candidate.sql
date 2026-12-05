-- Independent settings, frozen only for new Charlie /4 runs. Admission stays closed.
ALTER TABLE public.game_defaults ADD COLUMN IF NOT EXISTS charlie_math_difficulty text NOT NULL DEFAULT 'standard' CHECK(charlie_math_difficulty IN('simple','standard','challenge'));
ALTER TABLE public.game_defaults ADD COLUMN IF NOT EXISTS charlie_gameplay_difficulty text NOT NULL DEFAULT 'standard' CHECK(charlie_gameplay_difficulty IN('simple','standard','challenge'));
INSERT INTO public.game_defaults(game_type) VALUES('charlies-challenge') ON CONFLICT(game_type) DO NOTHING;
INSERT INTO private.arcade_rulesets(id,game,config,enabled) VALUES('charlies-challenge/4','charlies-challenge','{"version":"charlies-challenge/4"}',false) ON CONFLICT(id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.arcade_charlie_start(p_actor uuid, p_request uuid, p_config jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r private.arcade_runs;receipt private.arcade_command_receipts;f text:='charlie:start:'||p_config::text;
BEGIN
 PERFORM private.require_kid_arcade(p_actor,'charlies-challenge');
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_request IS NULL OR coalesce(p_config->>'version','') NOT IN ('charlies-challenge/1','charlies-challenge/2','charlies-challenge/3','charlies-challenge/4')
  OR coalesce(p_config->>'hero','') NOT IN('blue','red','purple','orange')
  OR coalesce(p_config->>'difficulty','') NOT IN('simple','standard','challenge')
  OR (p_config->>'version'='charlies-challenge/4' AND (coalesce(p_config->>'mathDifficulty','') NOT IN('simple','standard','challenge') OR p_config->>'gameplayDifficulty' IS DISTINCT FROM p_config->>'difficulty'))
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
   IF NOT EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id=p_config->>'version' AND enabled) THEN RAISE EXCEPTION 'arcade:unavailable';END IF;
   IF EXISTS(SELECT 1 FROM public.system_settings WHERE key='maintenance_mode' AND value->>'enabled'='true') AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_superuser) THEN RAISE EXCEPTION 'arcade:maintenance';END IF;
   IF NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND failure IS NULL AND last_completed_at>clock_timestamp()-interval '30 seconds') THEN RAISE EXCEPTION 'arcade:recovery_unavailable';END IF;
   INSERT INTO private.arcade_runs(user_id,game,ruleset,config,due_at)
    VALUES(p_actor,'charlies-challenge',p_config->>'version',p_config,floor(extract(epoch FROM clock_timestamp())*1000)) RETURNING * INTO r;
   INSERT INTO public.arcade_revisions VALUES(r.id,p_actor,0);
  END IF;
  INSERT INTO private.arcade_command_receipts VALUES(p_actor,p_request,r.id,f,r.revision);
 END IF;
 RETURN to_jsonb(r)||jsonb_build_object('server_at',floor(extract(epoch FROM clock_timestamp())*1000));
END $function$
;
CREATE OR REPLACE FUNCTION public.arcade_charlie_board_v4(p_actor uuid, p_difficulty text DEFAULT 'standard'::text, p_math text DEFAULT 'standard'::text, p_window text DEFAULT '30'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE answer jsonb;
BEGIN
 PERFORM private.require_kid_arcade(p_actor,'charlies-challenge');
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_math IS NULL OR p_math NOT IN('simple','standard','challenge') THEN RAISE EXCEPTION 'arcade:invalid_settings';END IF;
 IF p_difficulty NOT IN('simple','standard','challenge') OR p_difficulty IS NULL OR p_window NOT IN('30','all') OR p_window IS NULL THEN RAISE EXCEPTION 'arcade:invalid_settings';END IF;
 WITH eligible AS(SELECT r.*,rank() OVER(ORDER BY score DESC) place FROM private.arcade_results r
 WHERE game='charlies-challenge' AND ruleset='charlies-challenge/4' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state#>>'{config,mathDifficulty}'=p_math AND final_state->>'phase'='victory'
 AND (p_window='all' OR completed_at>=clock_timestamp()-interval '30 days')),
 top_ten AS(SELECT * FROM eligible ORDER BY score DESC,completed_at,run_id LIMIT 10)
 SELECT jsonb_build_object('difficulty',p_difficulty,'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('runId',r.run_id,'name',p.username,'score',r.score,'rank',r.place,'completedAt',r.completed_at) ORDER BY r.score DESC,r.completed_at,r.run_id) FROM top_ten r JOIN public.profiles p ON p.id=r.user_id),'[]'::jsonb),
 'self',(SELECT jsonb_build_object('score',score,'rank',place) FROM eligible WHERE user_id=p_actor ORDER BY score DESC,completed_at,run_id LIMIT 1),
 'personalBest',(SELECT max(score) FROM private.arcade_results WHERE user_id=p_actor AND game='charlies-challenge' AND ruleset='charlies-challenge/4' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state#>>'{config,mathDifficulty}'=p_math AND final_state->>'phase'='victory'),
 'activeRun',(SELECT id FROM private.arcade_runs WHERE game='charlies-challenge' AND user_id=p_actor AND status='active'),
 'admission',EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id='charlies-challenge/4' AND enabled)) INTO answer;
 RETURN answer;
END $function$
;
CREATE OR REPLACE FUNCTION public.arcade_charlie_commit(p_actor uuid, p_run uuid, p_revision bigint, p_state jsonb, p_request uuid DEFAULT NULL::uuid, p_fingerprint text DEFAULT NULL::text, p_token uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r private.arcade_runs;receipt private.arcade_command_receipts;at_ms bigint;status_i text;phase_i text;score_i bigint;expected bigint;prior bigint;
BEGIN
 IF p_actor IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND token=p_token AND claimed AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION 'arcade:recovery_denied' USING ERRCODE='42501';END IF;
 ELSE
  PERFORM private.require_kid_arcade(p_actor,'charlies-challenge');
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
  SELECT max(score) INTO prior FROM private.arcade_results WHERE user_id=r.user_id AND game=r.game AND ruleset=r.ruleset AND final_state#>>'{config,difficulty}'=r.config->>'difficulty' AND (r.ruleset<>'charlies-challenge/4' OR final_state#>>'{config,mathDifficulty}'=r.config->>'mathDifficulty') AND final_state->>'phase'='victory';
  INSERT INTO private.arcade_results(run_id,user_id,game,ruleset,score,revision,completed_at,final_state,record)
   VALUES(r.id,r.user_id,r.game,r.ruleset,r.score,r.revision,r.ended_at,p_state,jsonb_build_object('priorBest',prior,'kind',CASE WHEN prior IS NULL THEN 'first' WHEN r.score>prior THEN 'broken' WHEN r.score=prior THEN 'matched' ELSE 'lower' END));
 END IF;
 UPDATE public.arcade_revisions SET revision=r.revision WHERE run_id=r.id;
 RETURN jsonb_build_object('outcome','committed','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));
END $function$
;
CREATE OR REPLACE FUNCTION public.arcade_charlie_defaults(p_actor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM private.require_kid_arcade(p_actor,'charlies-challenge');
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 RETURN (SELECT jsonb_build_object('mathDifficulty',charlie_math_difficulty,'gameplayDifficulty',charlie_gameplay_difficulty) FROM public.game_defaults WHERE game_type='charlies-challenge');
END $$;
REVOKE ALL ON FUNCTION public.arcade_charlie_defaults(uuid),public.arcade_charlie_board_v4(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.arcade_charlie_defaults(uuid),public.arcade_charlie_board_v4(uuid,text,text,text) TO service_role;

