BEGIN;
CREATE TABLE private.run21_play_default (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 mode text NOT NULL CHECK(mode IN ('friendly_fast','server_enforced')),
 revision bigint NOT NULL DEFAULT 0
);
INSERT INTO private.run21_play_default VALUES(true,'friendly_fast',0);
ALTER TABLE private.run21_play_default ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.run21_play_default FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.run21_play_default(p_mode text DEFAULT NULL,p_revision bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r private.run21_play_default;
BEGIN
 PERFORM private.require_account_enabled(auth.uid());
 IF NOT EXISTS(SELECT FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') THEN
  RAISE EXCEPTION 'run21:admin_required' USING ERRCODE='42501';END IF;
 SELECT * INTO STRICT r FROM private.run21_play_default WHERE singleton FOR UPDATE;
 IF p_mode IS NOT NULL THEN
  IF p_mode NOT IN ('friendly_fast','server_enforced') THEN RAISE EXCEPTION 'run21:invalid_mode';END IF;
  IF p_revision IS DISTINCT FROM r.revision THEN RAISE EXCEPTION 'run21:settings_changed';END IF;
  UPDATE private.run21_play_default SET mode=p_mode,revision=revision+1 WHERE singleton RETURNING * INTO r;
 END IF;
 RETURN jsonb_build_object('mode',r.mode,'revision',r.revision);
END $$;
REVOKE ALL ON FUNCTION public.run21_play_default(text,bigint) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.run21_play_default(text,bigint) TO authenticated;

-- Existing rows retain Server-Enforced. Only new admission captures the default.
ALTER TABLE private.arcade_runs ADD COLUMN run21_mode text NOT NULL DEFAULT 'server_enforced' CHECK(run21_mode IN ('friendly_fast','server_enforced'));
ALTER TABLE private.run21_matches ADD COLUMN run21_mode text NOT NULL DEFAULT 'server_enforced' CHECK(run21_mode IN ('friendly_fast','server_enforced'));
ALTER TABLE private.delayed_children ADD COLUMN run21_mode text NOT NULL DEFAULT 'server_enforced' CHECK(run21_mode IN ('friendly_fast','server_enforced'));
CREATE FUNCTION private.run21_dealer_play_mode() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.game_type='run21' THEN
  IF TG_OP='INSERT' THEN
   NEW.config:=coalesce(NEW.config,'{}')||jsonb_build_object('run21Mode',(SELECT mode FROM private.run21_play_default WHERE singleton));
  ELSIF NEW.config->>'run21Mode' IS DISTINCT FROM OLD.config->>'run21Mode' THEN
   RAISE EXCEPTION 'run21:immutable_mode';
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.run21_dealer_play_mode() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER run21_dealer_play_mode BEFORE INSERT OR UPDATE OF config ON public.dealer_games FOR EACH ROW EXECUTE FUNCTION private.run21_dealer_play_mode();
CREATE FUNCTION private.run21_snapshot_play_mode() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.run21_mode IS DISTINCT FROM OLD.run21_mode THEN RAISE EXCEPTION 'run21:immutable_mode';END IF;
 ELSE
  NEW.run21_mode:='server_enforced';
  IF TG_TABLE_NAME='run21_matches' THEN
   SELECT coalesce(config->>'run21Mode','server_enforced') INTO NEW.run21_mode FROM public.dealer_games WHERE id=(to_jsonb(NEW)->>'dealer_game_id')::uuid;
  ELSIF coalesce(to_jsonb(NEW)->>'game',to_jsonb(NEW)->>'game_type')='run21' THEN
   SELECT mode INTO NEW.run21_mode FROM private.run21_play_default WHERE singleton;
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.run21_snapshot_play_mode() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER run21_snapshot_play_mode BEFORE INSERT OR UPDATE OF run21_mode ON private.arcade_runs FOR EACH ROW EXECUTE FUNCTION private.run21_snapshot_play_mode();
CREATE TRIGGER run21_snapshot_play_mode BEFORE INSERT OR UPDATE OF run21_mode ON private.run21_matches FOR EACH ROW EXECUTE FUNCTION private.run21_snapshot_play_mode();
CREATE TRIGGER run21_snapshot_play_mode BEFORE INSERT OR UPDATE OF run21_mode ON private.delayed_children FOR EACH ROW EXECUTE FUNCTION private.run21_snapshot_play_mode();
-- Keep the canonical transaction/settlement body; Fast identities use the exact
-- private player-board revision rather than the peer-shared child revision.
DO $migration$
DECLARE definition text;old_guard text:='OR (p_fingerprint->>''revision'')::bigint<(part->>''lastRevision'')::bigint';
 new_guard text:='OR (CASE WHEN c.game_type=''run21'' AND p_fingerprint->>''fast''=''true'' THEN c.run21_mode<>''friendly_fast'' OR (p_fingerprint->>''revision'')::bigint IS DISTINCT FROM (part#>>''{board,revision}'')::bigint ELSE (p_fingerprint->>''revision'')::bigint<(part->>''lastRevision'')::bigint END)';
BEGIN
 SELECT pg_get_functiondef('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)'::regprocedure) INTO definition;
 IF position(old_guard IN definition)=0 THEN RAISE EXCEPTION 'run21:unexpected_async_commit_definition';END IF;
 EXECUTE replace(definition,old_guard,new_guard);
END $migration$;
COMMIT;
