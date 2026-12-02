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
