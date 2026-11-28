CREATE OR REPLACE FUNCTION private.delayed_terms_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF TG_TABLE_NAME='delayed_matches' THEN
  IF (to_jsonb(NEW)-ARRAY['status','accepted_at','settled_at','revision']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['status','accepted_at','settled_at','revision']) THEN RAISE EXCEPTION 'delayed:frozen_offer'; END IF;
 ELSE
  IF (NEW.id,NEW.match_id,NEW.ordinal,NEW.game_type,NEW.stake,NEW.config) IS DISTINCT FROM
     (OLD.id,OLD.match_id,OLD.ordinal,OLD.game_type,OLD.stake,OLD.config) OR
     (OLD.starter IS NOT NULL AND NEW.starter IS DISTINCT FROM OLD.starter) OR
     (OLD.terminal AND NEW IS DISTINCT FROM OLD AND NOT EXISTS(SELECT FROM private.delayed_corrections x WHERE x.child_id=OLD.id AND x.transaction_id=txid_current() AND x.executor_role=session_user AND x.before_child=to_jsonb(OLD) AND x.restored_child=to_jsonb(NEW)) AND NOT EXISTS(SELECT FROM private.delayed_timeout_restored_children r JOIN private.delayed_corrections x ON x.id=r.correction_id WHERE r.child_id=OLD.id AND x.transaction_id=txid_current() AND x.executor_role=session_user AND r.before_child=to_jsonb(OLD) AND r.restored_child=to_jsonb(NEW))) THEN RAISE EXCEPTION 'delayed:frozen_child'; END IF;
 END IF;
 RETURN NEW;
END $function$
