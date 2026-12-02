-- User access authority stays separate from roles, approval and financial data.
ALTER TABLE public.account_access ADD COLUMN kid boolean NOT NULL DEFAULT false;

CREATE FUNCTION private.account_is_kid(who uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT kid FROM public.account_access WHERE user_id=who),false)
$$;
REVOKE ALL ON FUNCTION private.account_is_kid(uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION private.account_is_kid(uuid) TO authenticated;

CREATE FUNCTION private.kid_game_allowed(game text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(game IN ('charlies-challenge','river-city-run'),false)
$$;
REVOKE ALL ON FUNCTION private.kid_game_allowed(text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.require_non_kid(who uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE restricted boolean;
BEGIN
 IF current_setting('transaction_read_only')='on' THEN
  SELECT kid INTO restricted FROM public.account_access WHERE user_id=who;
 ELSE
  SELECT kid INTO restricted FROM public.account_access WHERE user_id=who FOR SHARE;
 END IF;
 IF restricted THEN RAISE EXCEPTION 'account:kids_only' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION private.require_non_kid(uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.require_kid_arcade(who uuid,game text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.account_access;
BEGIN
 IF current_setting('transaction_read_only')='on' THEN
  SELECT * INTO a FROM public.account_access WHERE user_id=who;
 ELSE
  SELECT * INTO a FROM public.account_access WHERE user_id=who FOR SHARE;
 END IF;
 IF a.enabled IS DISTINCT FROM true THEN RAISE EXCEPTION 'account:access_disabled' USING ERRCODE='42501'; END IF;
 IF a.kid AND NOT private.kid_game_allowed(game) THEN RAISE EXCEPTION 'account:kids_only' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION private.require_kid_arcade(uuid,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.account_server_access(p_actor uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('userId',user_id,'enabled',enabled,'kid',kid,'revision',revision)
 FROM public.account_access WHERE user_id=p_actor
$$;
REVOKE ALL ON FUNCTION public.account_server_access(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.account_server_access(uuid) TO service_role;

CREATE FUNCTION private.guard_kid_attribute() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF (TG_OP='INSERT' AND NEW.kid) OR (TG_OP='UPDATE' AND NEW.kid IS DISTINCT FROM OLD.kid) THEN
  IF auth.uid() IS NULL OR NOT private.account_enabled(auth.uid()) OR private.account_is_kid(auth.uid())
   OR NOT public.has_role(auth.uid(),'admin'::public.app_role) THEN
   RAISE EXCEPTION 'account:admin_required' USING ERRCODE='42501';
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.guard_kid_attribute() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER guard_kid_attribute BEFORE INSERT OR UPDATE ON public.account_access
FOR EACH ROW EXECUTE FUNCTION private.guard_kid_attribute();

CREATE FUNCTION public.admin_set_kid(p_user_id uuid,p_kid boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous boolean;
BEGIN
 IF p_user_id IS NULL OR p_kid IS NULL THEN RAISE EXCEPTION 'account:invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ptown:admin-role',0));
 PERFORM private.require_enabled_admin();
 SELECT kid INTO previous FROM public.account_access WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'account:not_found' USING ERRCODE='22023'; END IF;
 IF previous=p_kid THEN RETURN jsonb_build_object('changed',false,'kid',p_kid); END IF;
 IF p_kid AND public.has_role(p_user_id,'admin'::public.app_role) AND NOT EXISTS(
  SELECT FROM public.account_access a JOIN public.user_roles r ON r.user_id=a.user_id
  WHERE a.enabled AND NOT a.kid AND a.user_id<>p_user_id AND r.role='admin') THEN
  RAISE EXCEPTION 'account:last_enabled_admin' USING ERRCODE='42501';
 END IF;
 UPDATE public.account_access SET kid=p_kid,revision=revision+1,updated_at=clock_timestamp() WHERE user_id=p_user_id;
 RETURN jsonb_build_object('changed',true,'kid',p_kid);
END $$;
REVOKE ALL ON FUNCTION public.admin_set_kid(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_kid(uuid,boolean) TO authenticated;

-- RLS protects direct table access, Storage and existing Realtime subscriptions.
CREATE FUNCTION private.kid_revision_allowed(run_id uuid,owner_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT owner_id=auth.uid() AND EXISTS(SELECT FROM private.arcade_runs r
 WHERE r.id=run_id AND r.user_id=owner_id AND private.kid_game_allowed(r.game))
$$;
REVOKE ALL ON FUNCTION private.kid_revision_allowed(uuid,uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION private.kid_revision_allowed(uuid,uuid) TO authenticated;

DO $$ DECLARE t record; predicate text; BEGIN
 FOR t IN SELECT n.nspname,c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE c.relkind IN('r','p') AND c.relrowsecurity AND (n.nspname='public' OR (n.nspname,c.relname) IN(('storage','objects'),('realtime','messages')))
  AND c.relname<>'account_access' LOOP
  predicate:='NOT (SELECT private.account_is_kid(auth.uid()))';
  IF t.nspname='public' AND t.relname='arcade_revisions' THEN
   predicate:=predicate||' OR private.kid_revision_allowed(run_id,user_id)';
  END IF;
  EXECUTE format('CREATE POLICY kid_access_required ON %I.%I AS RESTRICTIVE FOR ALL TO authenticated USING (%s) WITH CHECK (NOT (SELECT private.account_is_kid(auth.uid())))',t.nspname,t.relname,predicate);
 END LOOP;
END $$;

-- Auth endpoints bypass PostgREST. Login/refresh/logout housekeeping is allowed;
-- account changes, identity linking and MFA enrollment are not.
CREATE FUNCTION private.guard_kid_auth_account() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF private.account_is_kid(OLD.id) AND (
  NEW.email IS DISTINCT FROM OLD.email OR NEW.phone IS DISTINCT FROM OLD.phone
  OR NEW.encrypted_password IS DISTINCT FROM OLD.encrypted_password
  OR NEW.raw_user_meta_data IS DISTINCT FROM OLD.raw_user_meta_data
  OR NEW.raw_app_meta_data IS DISTINCT FROM OLD.raw_app_meta_data
  OR NEW.email_change IS DISTINCT FROM OLD.email_change OR NEW.phone_change IS DISTINCT FROM OLD.phone_change
 ) THEN RAISE EXCEPTION 'account:kids_only' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.guard_kid_auth_account() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER guard_kid_auth_account BEFORE UPDATE ON auth.users
FOR EACH ROW EXECUTE FUNCTION private.guard_kid_auth_account();

CREATE FUNCTION private.guard_kid_auth_factor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF private.account_is_kid(CASE WHEN TG_OP='DELETE' THEN OLD.user_id ELSE NEW.user_id END) THEN RAISE EXCEPTION 'account:kids_only' USING ERRCODE='42501'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
REVOKE ALL ON FUNCTION private.guard_kid_auth_factor() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER guard_kid_auth_factor BEFORE INSERT OR UPDATE OR DELETE ON auth.mfa_factors
FOR EACH ROW EXECUTE FUNCTION private.guard_kid_auth_factor();

CREATE FUNCTION private.guard_kid_auth_identity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF private.account_is_kid(CASE WHEN TG_OP='DELETE' THEN OLD.user_id ELSE NEW.user_id END)
  AND (TG_OP IN('INSERT','DELETE') OR NEW.identity_data IS DISTINCT FROM OLD.identity_data OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
  RAISE EXCEPTION 'account:kids_only' USING ERRCODE='42501';
 END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
REVOKE ALL ON FUNCTION private.guard_kid_auth_identity() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER guard_kid_auth_identity BEFORE INSERT OR UPDATE OR DELETE ON auth.identities
FOR EACH ROW EXECUTE FUNCTION private.guard_kid_auth_identity();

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

CREATE OR REPLACE FUNCTION public.admin_set_account_access(p_user_id uuid, p_enabled boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE old public.account_access; old_status text;
BEGIN
 IF p_enabled IS NULL THEN RAISE EXCEPTION 'account:invalid_request'; END IF;
 -- Role and account mutations serialize together, including concurrent admins.
 PERFORM pg_advisory_xact_lock(hashtextextended('ptown:admin-role',0));
 PERFORM private.require_enabled_admin();
 IF p_user_id=auth.uid() THEN RAISE EXCEPTION 'account:cannot_change_self' USING ERRCODE='42501'; END IF;
 SELECT * INTO STRICT old FROM public.account_access WHERE user_id=p_user_id FOR UPDATE;
 IF old.enabled=p_enabled THEN RETURN jsonb_build_object('changed',false); END IF;
 IF NOT p_enabled AND public.has_role(p_user_id,'admin'::public.app_role)
  AND NOT EXISTS(SELECT FROM public.account_access a JOIN public.user_roles r ON r.user_id=a.user_id WHERE a.enabled AND NOT a.kid AND a.user_id<>p_user_id AND r.role='admin') THEN
  RAISE EXCEPTION 'account:last_enabled_admin' USING ERRCODE='42501';
 END IF;
 old_status:=CASE WHEN old.enabled THEN 'enabled' WHEN old.ever_enabled THEN 'suspended' ELSE 'pending' END;
 UPDATE public.account_access SET enabled=p_enabled,ever_enabled=ever_enabled OR p_enabled,revision=revision+1,updated_at=clock_timestamp() WHERE user_id=p_user_id;
 -- Preserve the established host succession and game recovery integration.
 UPDATE public.profiles SET is_active=p_enabled WHERE id=p_user_id;
 INSERT INTO private.account_access_audit(user_id,actor_id,previous_enabled,enabled,previous_status,new_status)
 VALUES(p_user_id,auth.uid(),old.enabled,p_enabled,old_status,CASE WHEN p_enabled THEN 'enabled' WHEN old.ever_enabled THEN 'suspended' ELSE 'pending' END);
 RETURN jsonb_build_object('changed',true);
END $function$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_user_id uuid, p_enabled boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE v_actor uuid:=auth.uid(); v_changed integer:=0;
BEGIN
  IF p_user_id IS NULL OR p_enabled IS NULL THEN
    RAISE EXCEPTION 'admin_role:invalid_request' USING ERRCODE='22023';
  END IF;
  -- Serialize authorization changes so concurrent revocation cannot race a grant.
  PERFORM pg_advisory_xact_lock(hashtextextended('ptown:admin-role',0));
  PERFORM private.require_non_kid(v_actor);
  IF v_actor IS NULL OR NOT private.account_enabled(v_actor) OR NOT public.has_role(v_actor,'admin'::public.app_role) THEN
    RAISE EXCEPTION 'admin_role:admin_required' USING ERRCODE='42501';
  END IF;
  IF p_user_id=v_actor THEN
    RAISE EXCEPTION 'admin_role:cannot_change_own_role' USING ERRCODE='42501';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id=p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'admin_role:profile_not_found' USING ERRCODE='22023'; END IF;
  IF NOT p_enabled AND private.account_enabled(p_user_id) AND NOT EXISTS(
 SELECT FROM public.account_access a JOIN public.user_roles r ON r.user_id=a.user_id
 WHERE a.enabled AND NOT a.kid AND a.user_id<>p_user_id AND r.role='admin') THEN
 RAISE EXCEPTION 'account:last_enabled_admin' USING ERRCODE='42501'; END IF;
 IF p_enabled THEN
    INSERT INTO public.user_roles(user_id,role) VALUES(p_user_id,'admin'::public.app_role)
    ON CONFLICT (user_id,role) DO NOTHING;
  ELSE
    DELETE FROM public.user_roles WHERE user_id=p_user_id AND role='admin'::public.app_role;
  END IF;
  GET DIAGNOSTICS v_changed=ROW_COUNT;
  RETURN jsonb_build_object('user_id',p_user_id,'enabled',p_enabled,'changed',v_changed>0);
END;
$function$;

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
