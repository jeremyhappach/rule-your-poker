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
