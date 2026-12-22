-- Keep the existing River ruleset, per-course board index, ownership checks and grants.
-- Install only with a worker that replays both courses.
CREATE OR REPLACE FUNCTION public.arcade_river_start(p_actor uuid, p_request uuid, p_course text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r private.arcade_runs;receipt private.arcade_command_receipts;f text:='river:start:'||p_course;
BEGIN
 PERFORM private.require_kid_arcade(p_actor,'river-city-run');
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_request IS NULL OR (p_course IS NULL OR p_course NOT IN ('the-boat','war-drive')) THEN RAISE EXCEPTION 'arcade:invalid_course';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_actor::text||'river-city-run',0));
 SELECT * INTO receipt FROM private.arcade_command_receipts WHERE user_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF receipt.fingerprint IS DISTINCT FROM f THEN RAISE EXCEPTION 'arcade:request_conflict';END IF;
  SELECT * INTO STRICT r FROM private.arcade_runs WHERE id=receipt.run_id;
 ELSE
  SELECT * INTO r FROM private.arcade_runs WHERE user_id=p_actor AND game='river-city-run' AND status='active';
  IF FOUND THEN
   IF r.config->>'id' IS DISTINCT FROM p_course THEN RAISE EXCEPTION 'arcade:other_course_active';END IF;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id='river-city-run/1' AND enabled) THEN RAISE EXCEPTION 'arcade:unavailable';END IF;
   IF EXISTS(SELECT 1 FROM public.system_settings WHERE key='maintenance_mode' AND value->>'enabled'='true') AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_superuser) THEN RAISE EXCEPTION 'arcade:maintenance';END IF;
   IF NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND failure IS NULL AND last_completed_at>clock_timestamp()-interval '30 seconds') THEN RAISE EXCEPTION 'arcade:recovery_unavailable';END IF;
   INSERT INTO private.arcade_runs(user_id,game,ruleset,config,due_at)
    VALUES(p_actor,'river-city-run','river-city-run/1',jsonb_build_object('id',p_course,'version','river-city-run/1'),floor(extract(epoch FROM clock_timestamp())*1000)) RETURNING * INTO r;
   INSERT INTO public.arcade_revisions VALUES(r.id,p_actor,0);
  END IF;
  INSERT INTO private.arcade_command_receipts VALUES(p_actor,p_request,r.id,f,r.revision);
 END IF;
 RETURN to_jsonb(r)||jsonb_build_object('server_at',floor(extract(epoch FROM clock_timestamp())*1000));
END $function$;

CREATE OR REPLACE FUNCTION public.arcade_river_board(p_actor uuid, p_course text, p_window text DEFAULT '30'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE answer jsonb;
BEGIN
 PERFORM private.require_kid_arcade(p_actor,'river-city-run');
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF (p_course IS NULL OR p_course NOT IN ('the-boat','war-drive')) THEN RAISE EXCEPTION 'arcade:invalid_course';END IF;
 IF p_window IS NULL OR p_window NOT IN('30','all') THEN RAISE EXCEPTION 'arcade:invalid_window';END IF;
 WITH eligible AS(SELECT r.*,rank() OVER(ORDER BY score DESC) place FROM private.arcade_results r
  WHERE game='river-city-run' AND ruleset='river-city-run/1' AND final_state#>>'{config,id}'=p_course AND (p_window='all' OR completed_at>=statement_timestamp()-interval '30 days')),
 named AS(SELECT e.*,jsonb_build_object('runId',e.run_id,'name',coalesce(p.username,'Player'),'score',e.score/100.0,'rank',place,'completedAt',completed_at) item FROM eligible e LEFT JOIN public.profiles p ON p.id=e.user_id)
 SELECT jsonb_build_object('courseId',p_course,'rows',coalesce((SELECT jsonb_agg(item ORDER BY score DESC,completed_at,run_id) FROM(SELECT * FROM named ORDER BY score DESC,completed_at,run_id LIMIT 10)t),'[]'),
  'self',(SELECT item FROM named WHERE user_id=p_actor ORDER BY score DESC,completed_at,run_id LIMIT 1),
  'personalBest',(SELECT max(score)/100.0 FROM private.arcade_results WHERE game='river-city-run' AND ruleset='river-city-run/1' AND user_id=p_actor AND final_state#>>'{config,id}'=p_course),
  'activeRun',(SELECT id FROM private.arcade_runs WHERE game='river-city-run' AND config->>'id'=p_course AND user_id=p_actor AND status='active'),
  'admission',EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id='river-city-run/1' AND enabled)) INTO answer;
 RETURN answer;
END $function$;
