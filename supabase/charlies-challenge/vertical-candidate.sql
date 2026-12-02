-- Charlie /2. Keep /1 runs, receipts, scores, board and Kids Arcade guards intact.
-- Admission is enabled only after artwork, browser, authority and worker qualification.
INSERT INTO private.arcade_rulesets(id,game,config,enabled) VALUES
 ('charlies-challenge/2','charlies-challenge','{"version":"charlies-challenge/2"}',false)
ON CONFLICT(id) DO NOTHING;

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
 IF p_request IS NULL OR coalesce(p_config->>'version','') NOT IN ('charlies-challenge/1','charlies-challenge/2')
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

CREATE OR REPLACE FUNCTION public.arcade_charlie_board_v2(p_actor uuid, p_difficulty text DEFAULT 'simple'::text, p_window text DEFAULT '30'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE answer jsonb;
BEGIN
 PERFORM private.require_kid_arcade(p_actor,'charlies-challenge');
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_difficulty NOT IN('simple','standard','challenge') OR p_difficulty IS NULL OR p_window NOT IN('30','all') OR p_window IS NULL THEN RAISE EXCEPTION 'arcade:invalid_settings';END IF;
 WITH eligible AS(SELECT r.*,rank() OVER(ORDER BY score DESC) place FROM private.arcade_results r
 WHERE game='charlies-challenge' AND ruleset='charlies-challenge/2' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state->>'phase'='victory'
 AND (p_window='all' OR completed_at>=clock_timestamp()-interval '30 days')),
 top_ten AS(SELECT * FROM eligible ORDER BY score DESC,completed_at,run_id LIMIT 10)
 SELECT jsonb_build_object('difficulty',p_difficulty,'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('runId',r.run_id,'name',p.username,'score',r.score,'rank',r.place,'completedAt',r.completed_at) ORDER BY r.score DESC,r.completed_at,r.run_id) FROM top_ten r JOIN public.profiles p ON p.id=r.user_id),'[]'::jsonb),
 'self',(SELECT jsonb_build_object('score',score,'rank',place) FROM eligible WHERE user_id=p_actor ORDER BY score DESC,completed_at,run_id LIMIT 1),
 'personalBest',(SELECT max(score) FROM private.arcade_results WHERE user_id=p_actor AND game='charlies-challenge' AND ruleset='charlies-challenge/2' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state->>'phase'='victory'),
 'activeRun',(SELECT id FROM private.arcade_runs WHERE game='charlies-challenge' AND user_id=p_actor AND status='active'),
 'admission',EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id='charlies-challenge/2' AND enabled)) INTO answer;
 RETURN answer;
END $function$
;
REVOKE ALL ON FUNCTION public.arcade_charlie_board_v2(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.arcade_charlie_board_v2(uuid,text,text) TO service_role;

