-- Existing admissions keep their original server-only transport. No rule, score,
-- stake or deadline is configurable by the client.
ALTER TABLE private.arcade_runs ADD COLUMN IF NOT EXISTS mega_fast boolean NOT NULL DEFAULT false;
ALTER TABLE private.delayed_children ADD COLUMN IF NOT EXISTS mega_fast boolean NOT NULL DEFAULT false;
ALTER TABLE private.mega_live_matches ADD COLUMN IF NOT EXISTS mega_fast boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION private.capture_mega_fast() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.mega_fast IS DISTINCT FROM OLD.mega_fast THEN RAISE EXCEPTION 'mega:mode_frozen'; END IF;
 ELSIF TG_TABLE_NAME='arcade_runs' THEN
  NEW.mega_fast:=NEW.game='mega-card-golf';
 ELSIF TG_TABLE_NAME='delayed_children' THEN
  NEW.mega_fast:=NEW.game_type='mega-card-golf';
 ELSE
  NEW.mega_fast:=EXISTS(SELECT FROM public.games g WHERE g.id=NEW.game_id AND g.real_money IS FALSE);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.capture_mega_fast() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE TRIGGER capture_mega_fast BEFORE INSERT OR UPDATE OF mega_fast ON private.arcade_runs
 FOR EACH ROW EXECUTE FUNCTION private.capture_mega_fast();
CREATE OR REPLACE TRIGGER capture_mega_fast BEFORE INSERT OR UPDATE OF mega_fast ON private.delayed_children
 FOR EACH ROW EXECUTE FUNCTION private.capture_mega_fast();
CREATE OR REPLACE TRIGGER capture_mega_fast BEFORE INSERT OR UPDATE OF mega_fast ON private.mega_live_matches
 FOR EACH ROW EXECUTE FUNCTION private.capture_mega_fast();

-- One explicit decision, locked against corrections, ordinary ACKs and other
-- devices. A stale card can never acknowledge a replacement result.
CREATE OR REPLACE FUNCTION public.delayed_skip_final(p_match uuid,p_child uuid,p_event uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid(); c private.delayed_children; n integer;
BEGIN
 PERFORM 1 FROM private.delayed_matches m WHERE m.id=p_match AND who IN(m.organizer,m.opponent)
  AND private.hill_shared(m.id) FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=p_match) THEN
  RAISE EXCEPTION 'delayed:not_found' USING ERRCODE='42501';
 END IF;
 SELECT * INTO c FROM private.delayed_children WHERE id=p_child AND match_id=p_match;
 IF NOT FOUND OR NOT c.terminal OR private.delayed_sealed_bonus_open(c,who)
  OR NOT EXISTS(SELECT FROM private.delayed_current_review_events e
   WHERE e.id=p_event AND e.child_id=c.id AND e.match_id=p_match AND e.kind='child'
   AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)) THEN
  RAISE EXCEPTION 'delayed:review_unavailable' USING ERRCODE='42501';
 END IF;
 INSERT INTO private.delayed_review_seen(event_id,viewer)
 SELECT e.id,who FROM private.delayed_current_review_events e
 WHERE e.child_id=c.id AND e.match_id=p_match
 AND (e.id=p_event OR (e.kind='attempt' AND e.actor<>who))
 AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
 ORDER BY e.kind='child',e.round
 ON CONFLICT(event_id,viewer) DO NOTHING;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n>0 THEN
  PERFORM private.delayed_notify(p_match);
  UPDATE private.delayed_matches SET revision=revision+1 WHERE id=p_match;
 END IF;
 RETURN public.delayed_home(p_match);
END $$;
REVOKE ALL ON FUNCTION public.delayed_skip_final(uuid,uuid,uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.delayed_skip_final(uuid,uuid,uuid) TO authenticated;
