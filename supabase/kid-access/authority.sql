CREATE OR REPLACE FUNCTION private.require_account_enabled(who uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE allowed boolean;
BEGIN
 PERFORM private.require_non_kid(who);
 -- Mutating requests hold this lock through commit: suspension and actions
 -- have a single database ordering, including old JWTs and service adapters.
 IF current_setting('transaction_read_only')='on' THEN
  SELECT enabled INTO allowed FROM public.account_access WHERE user_id=who;
 ELSE
  SELECT enabled INTO allowed FROM public.account_access WHERE user_id=who FOR SHARE;
 END IF;
 IF allowed IS DISTINCT FROM true THEN RAISE EXCEPTION 'account:access_disabled' USING ERRCODE='42501'; END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.account_request_guard()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF auth.jwt()->>'role'='authenticated' AND private.account_is_kid(auth.uid()) THEN
  IF trim(leading '/' FROM coalesce(current_setting('request.path',true),''))='rpc/account_access_snapshot' THEN RETURN; END IF;
  IF current_setting('request.method',true) IN('GET','HEAD')
   AND trim(leading '/' FROM coalesce(current_setting('request.path',true),'')) IN('arcade_revisions','account_access')
   AND private.account_enabled(auth.uid()) THEN RETURN; END IF;
  RAISE EXCEPTION 'account:kids_only' USING ERRCODE='42501';
 END IF;
 IF auth.jwt()->>'role'='anon' THEN RAISE EXCEPTION 'account:authentication_required' USING ERRCODE='42501'; END IF;
 IF auth.jwt()->>'role'='authenticated' AND trim(leading '/' FROM coalesce(current_setting('request.path',true),''))<>'rpc/account_access_snapshot' THEN
  IF trim(leading '/' FROM coalesce(current_setting('request.path',true),'')) IN('rpc/admin_set_account_access','rpc/admin_set_user_role') THEN
   IF NOT private.account_enabled(auth.uid()) THEN RAISE EXCEPTION 'account:access_disabled' USING ERRCODE='42501'; END IF;
  ELSE PERFORM private.require_account_enabled(auth.uid()); END IF;
 END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.account_access_snapshot()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT jsonb_build_object('userId',u.id,'enabled',a.enabled,'status',CASE WHEN a.enabled THEN 'enabled' WHEN a.ever_enabled THEN 'suspended' ELSE 'pending' END,
  'kid',a.kid,'revision',a.revision,'email',CASE WHEN a.kid THEN '' ELSE u.email END,'emailDelivery',coalesce((SELECT r.status FROM private.email_verification_requests r WHERE r.user_id=u.id AND r.email=u.email),'not_requested'),
  'verified',EXISTS(SELECT FROM private.email_ownership v WHERE v.user_id=u.id AND v.email=u.email),
  'admin',a.enabled AND NOT a.kid AND public.has_role(u.id,'admin'::public.app_role))
 FROM auth.users u JOIN public.account_access a ON a.user_id=u.id WHERE u.id=auth.uid()
$function$;

CREATE OR REPLACE FUNCTION public.admin_account_directory()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM private.require_non_kid(auth.uid());
 IF NOT private.account_enabled(auth.uid()) OR NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN RAISE EXCEPTION 'account:admin_required' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',u.id,'username',p.username,'email',u.email,'createdAt',u.created_at,'lastSeenAt',p.last_seen_at,
  'kid',a.kid,'enabled',a.enabled,'status',CASE WHEN a.enabled THEN 'enabled' WHEN a.ever_enabled THEN 'suspended' ELSE 'pending' END,
  'admin',public.has_role(u.id,'admin'::public.app_role),'emailDelivery',coalesce((SELECT r.status FROM private.email_verification_requests r WHERE r.user_id=u.id AND r.email=u.email),'not_requested'),
  'verified',EXISTS(SELECT FROM private.email_ownership v WHERE v.user_id=u.id AND v.email=u.email),
  'audit',(SELECT coalesce(jsonb_agg(jsonb_build_object('actorId',h.actor_id,'actor',ap.username,'at',h.changed_at,'from',h.previous_status,'to',h.new_status) ORDER BY h.changed_at DESC),'[]') FROM private.account_access_audit h JOIN public.profiles ap ON ap.id=h.actor_id WHERE h.user_id=u.id)
 ) ORDER BY u.created_at DESC),'[]') FROM auth.users u JOIN public.profiles p ON p.id=u.id JOIN public.account_access a ON a.user_id=u.id);
END $function$;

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
END $function$;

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
  SELECT max(score) INTO prior FROM private.arcade_results WHERE user_id=r.user_id AND game=r.game AND ruleset=r.ruleset AND final_state#>>'{config,difficulty}'=r.config->>'difficulty' AND final_state->>'phase'='victory';
  INSERT INTO private.arcade_results(run_id,user_id,game,ruleset,score,revision,completed_at,final_state,record)
   VALUES(r.id,r.user_id,r.game,r.ruleset,r.score,r.revision,r.ended_at,p_state,jsonb_build_object('priorBest',prior,'kind',CASE WHEN prior IS NULL THEN 'first' WHEN r.score>prior THEN 'broken' WHEN r.score=prior THEN 'matched' ELSE 'lower' END));
 END IF;
 UPDATE public.arcade_revisions SET revision=r.revision WHERE run_id=r.id;
 RETURN jsonb_build_object('outcome','committed','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));
END $function$;

CREATE OR REPLACE FUNCTION public.arcade_charlie_board(p_actor uuid, p_difficulty text DEFAULT 'simple'::text, p_window text DEFAULT '30'::text)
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
 WHERE game='charlies-challenge' AND ruleset='charlies-challenge/1' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state->>'phase'='victory'
 AND (p_window='all' OR completed_at>=clock_timestamp()-interval '30 days')),
 top_ten AS(SELECT * FROM eligible ORDER BY score DESC,completed_at,run_id LIMIT 10)
 SELECT jsonb_build_object('difficulty',p_difficulty,'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('runId',r.run_id,'name',p.username,'score',r.score,'rank',r.place,'completedAt',r.completed_at) ORDER BY r.score DESC,r.completed_at,r.run_id) FROM top_ten r JOIN public.profiles p ON p.id=r.user_id),'[]'::jsonb),
 'self',(SELECT jsonb_build_object('score',score,'rank',place) FROM eligible WHERE user_id=p_actor ORDER BY score DESC,completed_at,run_id LIMIT 1),
 'personalBest',(SELECT max(score) FROM private.arcade_results WHERE user_id=p_actor AND game='charlies-challenge' AND ruleset='charlies-challenge/1' AND final_state#>>'{config,difficulty}'=p_difficulty AND final_state->>'phase'='victory'),
 'activeRun',(SELECT id FROM private.arcade_runs WHERE game='charlies-challenge' AND user_id=p_actor AND status='active'),
 'admission',EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id='charlies-challenge/1' AND enabled)) INTO answer;
 RETURN answer;
END $function$;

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
 IF p_request IS NULL OR p_course IS DISTINCT FROM 'the-boat' THEN RAISE EXCEPTION 'arcade:invalid_course';END IF;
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
    VALUES(p_actor,'river-city-run','river-city-run/1','{"id":"the-boat","version":"river-city-run/1"}',floor(extract(epoch FROM clock_timestamp())*1000)) RETURNING * INTO r;
   INSERT INTO public.arcade_revisions VALUES(r.id,p_actor,0);
  END IF;
  INSERT INTO private.arcade_command_receipts VALUES(p_actor,p_request,r.id,f,r.revision);
 END IF;
 RETURN to_jsonb(r)||jsonb_build_object('server_at',floor(extract(epoch FROM clock_timestamp())*1000));
END $function$;

CREATE OR REPLACE FUNCTION public.arcade_river_commit(p_actor uuid, p_run uuid, p_revision bigint, p_state jsonb, p_request uuid DEFAULT NULL::uuid, p_fingerprint text DEFAULT NULL::text, p_token uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r private.arcade_runs;receipt private.arcade_command_receipts;at_ms bigint;status_i text;score_i bigint;expected numeric;prior bigint;
BEGIN
 IF p_actor IS NULL THEN
  IF NOT EXISTS(SELECT 1 FROM private.arcade_recovery_state WHERE singleton AND token=p_token AND claimed AND expires_at>clock_timestamp()) THEN RAISE EXCEPTION 'arcade:recovery_denied' USING ERRCODE='42501';END IF;
 ELSE
  PERFORM private.require_kid_arcade(p_actor,'river-city-run');
  IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 END IF;
 SELECT * INTO r FROM private.arcade_runs WHERE id=p_run FOR UPDATE;at_ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 IF NOT FOUND OR r.game<>'river-city-run' OR (p_actor IS NOT NULL AND r.user_id<>p_actor) THEN RAISE EXCEPTION 'arcade:not_found' USING ERRCODE='42501';END IF;
 IF p_request IS NOT NULL THEN
  SELECT * INTO receipt FROM private.arcade_command_receipts WHERE user_id=r.user_id AND request_id=p_request;
  IF FOUND THEN
   IF receipt.run_id<>r.id OR receipt.fingerprint IS DISTINCT FROM p_fingerprint THEN RAISE EXCEPTION 'arcade:request_conflict';END IF;
   RETURN jsonb_build_object('outcome','duplicate','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));
  END IF;
 END IF;
 IF r.revision IS DISTINCT FROM p_revision OR r.status<>'active' THEN RETURN jsonb_build_object('outcome','conflict','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));END IF;
 status_i:=p_state->>'status';score_i:=round((p_state->>'score')::numeric*100);
 IF p_state->>'id' IS DISTINCT FROM r.id::text OR p_state->>'owner' IS DISTINCT FROM r.user_id::text
  OR p_state->>'ruleset' IS DISTINCT FROM r.ruleset OR p_state->'config' IS DISTINCT FROM r.config
  OR status_i NOT IN('active','completed','abandoned') OR status_i IS NULL OR score_i IS NULL OR score_i<0
  OR p_state#>'{road,practice}' IS NOT NULL OR p_state#>'{road,previewSample}' IS NOT NULL
  OR (p_state#>>'{road,t}')::numeric NOT BETWEEN 0 AND 186
  OR (r.state IS NOT NULL AND (p_state#>>'{road,t}')::numeric<(r.state#>>'{road,t}')::numeric)
 THEN RAISE EXCEPTION 'arcade:invalid_state';END IF;
 IF status_i='completed' THEN
  IF p_state->'casino'<>'null'::jsonb THEN
   IF p_state#>>'{casino,phase}' IS DISTINCT FROM 'closed' THEN RAISE EXCEPTION 'arcade:invalid_completion';END IF;
   expected:=(p_state#>>'{casino,balance}')::numeric;
  ELSE
   IF p_state#>>'{road,phase}' NOT IN('finished','crashed') THEN RAISE EXCEPTION 'arcade:invalid_completion';END IF;
   expected:=floor((p_state#>>'{road,distance}')::numeric)+(p_state#>>'{road,money}')::numeric
    +CASE WHEN p_state#>>'{road,resultKind}'='arrival' AND (p_state#>>'{road,hitCount}')::integer=0 THEN 500 ELSE 0 END;
  END IF;
  IF expected IS NULL OR score_i<>round(expected*100) THEN RAISE EXCEPTION 'arcade:invalid_score';END IF;
 END IF;
 UPDATE private.arcade_runs SET state=p_state,status=status_i,score=score_i,revision=revision+1,
  due_at=CASE WHEN status_i='active' THEN (p_state->>'deadline')::bigint END,updated_at=clock_timestamp(),ended_at=CASE WHEN status_i<>'active' THEN clock_timestamp() END WHERE id=r.id RETURNING * INTO r;
 IF p_request IS NOT NULL THEN INSERT INTO private.arcade_command_receipts VALUES(r.user_id,p_request,r.id,p_fingerprint,r.revision);END IF;
 IF status_i='completed' THEN
  SELECT max(score) INTO prior FROM private.arcade_results WHERE user_id=r.user_id AND game=r.game AND ruleset=r.ruleset AND final_state#>>'{config,id}'=r.config->>'id';
  INSERT INTO private.arcade_results(run_id,user_id,game,ruleset,score,revision,completed_at,final_state,record)
   VALUES(r.id,r.user_id,r.game,r.ruleset,r.score,r.revision,r.ended_at,p_state,jsonb_build_object('priorBest',prior,'kind',CASE WHEN prior IS NULL THEN 'first' WHEN r.score>prior THEN 'broken' WHEN r.score=prior THEN 'matched' ELSE 'lower' END));
 END IF;
 UPDATE public.arcade_revisions SET revision=r.revision WHERE run_id=r.id;
 RETURN jsonb_build_object('outcome','committed','record',to_jsonb(r)||jsonb_build_object('server_at',at_ms));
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
 IF p_course IS DISTINCT FROM 'the-boat' THEN RAISE EXCEPTION 'arcade:invalid_course';END IF;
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

CREATE OR REPLACE FUNCTION public.arcade_load(p_actor uuid, p_run uuid, p_request uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE run private.arcade_runs;receipt private.arcade_command_receipts;
BEGIN
 IF p_actor IS NOT NULL THEN PERFORM private.require_kid_arcade(p_actor,(SELECT game FROM private.arcade_runs WHERE id=p_run AND user_id=p_actor)); END IF;
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 SELECT * INTO run FROM private.arcade_runs WHERE id=p_run AND user_id=p_actor;
 IF NOT FOUND THEN RAISE EXCEPTION 'arcade:not_found' USING ERRCODE='42501';END IF;
 SELECT * INTO receipt FROM private.arcade_command_receipts WHERE user_id=p_actor AND request_id=p_request;
 RETURN private.arcade_record(run)||jsonb_build_object('server_at',floor(extract(epoch FROM clock_timestamp())*1000),'receipt',CASE WHEN receipt.request_id IS NULL THEN NULL ELSE to_jsonb(receipt) END);
END $function$;

CREATE OR REPLACE FUNCTION public.arcade_leaderboard(p_actor uuid, p_game text, p_window text, p_result uuid DEFAULT NULL::uuid, p_ruleset text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE version_i text;current_i text;answer jsonb;
BEGIN
 PERFORM private.require_non_kid(p_actor);
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_window NOT IN('30','all') THEN RAISE EXCEPTION 'arcade:invalid_window';END IF;
 SELECT id INTO current_i FROM private.arcade_rulesets WHERE game=p_game AND enabled ORDER BY id DESC LIMIT 1;
 version_i:=coalesce(p_ruleset,current_i);
 IF NOT EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE id=version_i AND game=p_game) THEN RAISE EXCEPTION 'arcade:unavailable';END IF;
 IF version_i IS NULL THEN RAISE EXCEPTION 'arcade:unavailable';END IF;
 WITH eligible AS (
  SELECT user_id,score,completed_at,run_id FROM private.all_score_results
   WHERE game=p_game AND private.arcade_score_group(game,ruleset)=private.arcade_score_group(p_game,version_i) AND (p_window='all' OR completed_at>=statement_timestamp()-interval '30 days')
 ), ranked AS (
  SELECT b.*,rank() OVER(ORDER BY score DESC) place FROM eligible b
 ), named AS (
  SELECT jsonb_build_object('runId',r.run_id,'userId',r.user_id,'name',coalesce(p.username,'Player'),'score',r.score,'rank',r.place,'completedAt',r.completed_at) item,r.*
   FROM ranked r LEFT JOIN public.profiles p ON p.id=r.user_id
 )
 SELECT jsonb_build_object('ruleset',version_i,'currentRuleset',current_i,'compatibleRulesets',(SELECT jsonb_agg(id ORDER BY id) FROM private.arcade_rulesets WHERE game=p_game AND private.arcade_score_group(game,id)=private.arcade_score_group(p_game,version_i)),'availableRulesets',(SELECT jsonb_agg(id ORDER BY id DESC) FROM(SELECT max(id) id FROM private.arcade_rulesets WHERE game=p_game AND (p_game<>'tri-towers' OR enabled OR EXISTS(SELECT 1 FROM private.all_score_results r WHERE r.ruleset=private.arcade_rulesets.id)) GROUP BY private.arcade_score_group(game,id)) groups),
  'rows',coalesce((SELECT jsonb_agg(item ORDER BY score DESC,completed_at,run_id) FROM(SELECT * FROM named ORDER BY score DESC,completed_at,run_id LIMIT 10)t),'[]'),
  'self',(SELECT item FROM named WHERE user_id=p_actor ORDER BY score DESC,completed_at,run_id LIMIT 1),
  'personalBest',(SELECT max(score) FROM private.all_score_results WHERE user_id=p_actor AND game=p_game AND private.arcade_score_group(game,ruleset)=private.arcade_score_group(p_game,version_i)),
  'previousBests',coalesce((SELECT jsonb_agg(to_jsonb(b)) FROM(SELECT ruleset,max(score) score FROM private.all_score_results WHERE user_id=p_actor AND game=p_game AND private.arcade_score_group(game,ruleset)<>private.arcade_score_group(p_game,version_i) GROUP BY ruleset)b),'[]'),
  'activeRun',(SELECT id FROM private.arcade_runs WHERE user_id=p_actor AND game=p_game AND status='active'),
  'latestResult',(SELECT jsonb_build_object('id',id,'score',score,'status',status,'ruleset',ruleset,'rank',(SELECT place FROM ranked WHERE run_id=p_result)) FROM private.arcade_runs WHERE id=p_result AND user_id=p_actor AND game=p_game AND status<>'active')) INTO answer;
 RETURN answer;
END $function$;

CREATE OR REPLACE FUNCTION public.arcade_mega_board(p_actor uuid, p_course text, p_board uuid DEFAULT NULL::uuid, p_window text DEFAULT '30'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE board_i uuid:=p_board;answer jsonb; BEGIN
 PERFORM private.require_non_kid(p_actor);
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 IF p_window IS NULL OR p_window NOT IN('30','all') THEN RAISE EXCEPTION 'arcade:invalid_window';END IF;
 IF board_i IS NULL THEN SELECT c.board_id INTO board_i FROM private.arcade_mega_configs c JOIN private.arcade_mega_courses p ON p.config_id=c.id WHERE p.id=p_course;END IF;
 IF NOT EXISTS(SELECT 1 FROM private.arcade_mega_configs WHERE course=p_course AND board_id=board_i) THEN RAISE EXCEPTION 'arcade:invalid_board';END IF;
 WITH eligible AS(SELECT r.*,rank() OVER(ORDER BY score) place FROM private.arcade_results r WHERE game='mega-card-golf' AND final_state#>>'{config,id}'=p_course AND final_state#>>'{config,boardId}'=board_i::text AND (p_window='all' OR completed_at>=statement_timestamp()-interval '30 days')),
 named AS(SELECT e.*,jsonb_build_object('runId',e.run_id,'name',coalesce(p.username,'Player'),'score',e.score,'rank',place,'configId',final_state#>>'{config,configId}','completedAt',completed_at) item FROM eligible e LEFT JOIN public.profiles p ON p.id=e.user_id)
 SELECT jsonb_build_object('id',p_course,'boardId',board_i,'rows',coalesce((SELECT jsonb_agg(item ORDER BY score,completed_at,run_id) FROM(SELECT * FROM named ORDER BY score,completed_at,run_id LIMIT 10)t),'[]'),
  'self',(SELECT item FROM named WHERE user_id=p_actor ORDER BY score,completed_at,run_id LIMIT 1),
  'personalBest',(SELECT min(score) FROM private.arcade_results WHERE game='mega-card-golf' AND user_id=p_actor AND final_state#>>'{config,id}'=p_course AND final_state#>>'{config,boardId}'=board_i::text)) INTO answer;
 RETURN answer;
END $function$;

CREATE OR REPLACE FUNCTION public.arcade_mega_catalog(p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM private.require_non_kid(p_actor);
 IF NOT private.arcade_allowed(p_actor) THEN RAISE EXCEPTION 'arcade:forbidden' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('admission',EXISTS(SELECT 1 FROM private.arcade_rulesets WHERE game='mega-card-golf' AND id IN('mega-card-golf/1','mega-card-golf/2','mega-card-golf/3','mega-card-golf/4') AND enabled),
  'isAdmin',EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_superuser),
  'courses',(SELECT jsonb_agg(private.mega_config(c) ORDER BY CASE c.course WHEN 'sunny-meadows' THEN 1 WHEN 'coastal-links' THEN 2 ELSE 3 END) FROM private.arcade_mega_configs c JOIN private.arcade_mega_courses p ON p.config_id=c.id),
  'boards',(SELECT jsonb_agg(public.arcade_mega_board(p_actor,id)) FROM private.arcade_mega_courses),
  'archives',coalesce((SELECT jsonb_agg(jsonb_build_object('config',private.mega_config(c),'rows',public.arcade_mega_board(p_actor,c.course,c.board_id,'all')->'rows')) FROM(SELECT DISTINCT ON(c.board_id) c.* FROM private.arcade_mega_configs c WHERE NOT EXISTS(SELECT 1 FROM private.arcade_mega_courses p JOIN private.arcade_mega_configs active ON active.id=p.config_id WHERE active.board_id=c.board_id) ORDER BY c.board_id,c.revision)c),'[]'),
  'active',(SELECT id FROM private.arcade_runs WHERE user_id=p_actor AND game='mega-card-golf' AND status='active'));
END $function$;

CREATE OR REPLACE FUNCTION public.arcade_five_alive_start(p_actor uuid, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE start_row jsonb;run private.arcade_runs;answers jsonb;rounds jsonb;s jsonb;result jsonb;
BEGIN
 PERFORM private.require_non_kid(p_actor);
 start_row:=public.arcade_start(p_actor,p_request,'five-alive');
 SELECT * INTO STRICT run FROM private.arcade_runs WHERE id=(start_row->>'id')::uuid FOR UPDATE;
 IF run.game<>'five-alive' OR run.user_id IS DISTINCT FROM p_actor THEN RAISE EXCEPTION 'arcade:not_found' USING ERRCODE='42501';END IF;
 IF run.state IS NULL THEN
  answers:=private.five_alive_allocate('arcade',run.id,run.config->>'poolVersion');
  SELECT jsonb_agg(jsonb_build_object('answer',a->>'word','difficulty',a->'difficulty','guesses','[]'::jsonb,'completed',false) ORDER BY ord)
   INTO rounds FROM jsonb_array_elements(answers) WITH ORDINALITY x(a,ord);
  s:=jsonb_build_object('runId',run.id,'userId',run.user_id,'config',run.config,'round',1,'status','active','score',0,'rounds',rounds,'current',0);
  result:=public.arcade_commit(p_actor,run.id,run.revision,s,NULL,NULL,NULL,NULL);
  IF result->>'outcome'<>'committed' THEN RAISE EXCEPTION 'five_alive:initialization_conflict';END IF;
  SELECT * INTO STRICT run FROM private.arcade_runs WHERE id=run.id;
 END IF;
 RETURN private.arcade_record(run)||jsonb_build_object('server_at',floor(extract(epoch FROM clock_timestamp())*1000));
END $function$;

CREATE OR REPLACE FUNCTION public.account_email_dispatch_start(p_actor uuid, p_target uuid, p_initial boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE address text; attempt uuid:=gen_random_uuid();
BEGIN
 PERFORM private.require_non_kid(p_actor);
 IF p_actor IS NULL OR (p_actor<>p_target AND (NOT private.account_enabled(p_actor) OR NOT public.has_role(p_actor,'admin'::public.app_role))) THEN
  RAISE EXCEPTION 'account:forbidden' USING ERRCODE='42501'; END IF;
 SELECT email INTO STRICT address FROM auth.users WHERE id=p_target FOR SHARE;
 IF p_initial AND EXISTS(SELECT FROM private.email_ownership WHERE user_id=p_target AND email=address)
 THEN RETURN jsonb_build_object('skipped',true); END IF;
 INSERT INTO private.email_verification_requests(user_id,email,attempt_id,status)
 VALUES(p_target,address,attempt,'requested')
 ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,attempt_id=excluded.attempt_id,
  requested_at=clock_timestamp(),status='requested'
 WHERE private.email_verification_requests.email IS DISTINCT FROM excluded.email
  OR (NOT p_initial AND private.email_verification_requests.requested_at<clock_timestamp()-interval '60 seconds');
 IF NOT FOUND THEN
  IF p_initial THEN RETURN jsonb_build_object('skipped',true); END IF;
  RAISE EXCEPTION 'account:resend_wait';
 END IF;
 RETURN jsonb_build_object('email',address,'attemptId',attempt,'skipped',false);
END $function$;

CREATE OR REPLACE FUNCTION public.account_email_verified(p_user uuid, p_email text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM private.require_non_kid(p_user);
 PERFORM 1 FROM auth.users WHERE id=p_user AND email=p_email FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'account:email_changed'; END IF;
 INSERT INTO private.email_ownership(user_id,email) VALUES(p_user,p_email)
 ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,
  verified_at=clock_timestamp(),method=excluded.method;
 UPDATE public.account_access SET revision=revision+1,updated_at=clock_timestamp() WHERE user_id=p_user;
END $function$;

CREATE OR REPLACE FUNCTION private.push_eligible(e private.push_events, s private.push_subscriptions)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT NOT private.account_is_kid(s.user_id) AND NOT s.disabled AND s.user_id=e.user_id
 AND EXISTS(SELECT FROM auth.sessions WHERE id=s.session_id AND user_id=s.user_id AND (not_after IS NULL OR not_after>clock_timestamp()))
 AND EXISTS(SELECT FROM public.profiles WHERE id=s.user_id AND is_active)
 AND ((e.kind='registration' AND public.has_role(e.user_id,'admin'::public.app_role)
   AND EXISTS(SELECT FROM private.push_defaults WHERE user_id=e.user_id AND registrations_enabled)
   AND EXISTS(SELECT FROM public.account_access WHERE user_id=e.registration_user_id AND NOT enabled AND NOT ever_enabled))
 OR (e.kind='table_open'
  AND e.created_at+interval '5 minutes'>clock_timestamp()
  AND EXISTS(SELECT FROM private.push_defaults WHERE user_id=e.user_id AND new_table_enabled)
  AND EXISTS(SELECT FROM private.push_table_openings WHERE session_id=e.table_id AND host_id IS DISTINCT FROM e.user_id)
  AND private.push_table_allowed(e.table_id,e.user_id)
  -- Drop a table alert if any quiet minute has elapsed since its opening, even
  -- when the worker was asleep for that entire (short) window. No morning backlog.
  AND NOT EXISTS(SELECT FROM private.push_defaults p, LATERAL generate_series(date_trunc('minute',e.created_at),clock_timestamp(),interval '1 minute') t
   WHERE p.user_id=e.user_id AND private.push_quiet_at(p,t)))
 OR (e.kind='invite'
  AND EXISTS(SELECT FROM private.push_defaults WHERE user_id=e.user_id AND invitations_enabled)
  AND EXISTS(SELECT FROM private.delayed_matches m WHERE m.id=e.match_id AND m.opponent=e.user_id
   AND m.status='invited' AND m.accepted_at IS NULL AND m.expires_at>clock_timestamp()
   AND NOT private.delayed_held(m.id) AND NOT EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id)))
 OR (e.kind='attention'
  AND NOT private.delayed_held(e.match_id)
  AND EXISTS(SELECT FROM private.push_match_preferences WHERE match_id=e.match_id AND user_id=e.user_id AND enabled)
  AND EXISTS(SELECT FROM private.push_episodes WHERE match_id=e.match_id AND user_id=e.user_id
   AND attention_active AND attention_epoch=e.epoch)
  AND EXISTS(SELECT FROM private.async_match_attention(e.user_id,e.match_id) a
   WHERE cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0)));
$function$;

NOTIFY pgrst,'reload schema';
