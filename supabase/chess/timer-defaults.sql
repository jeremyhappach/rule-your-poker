-- Staged admission: enable timer_defaults_enabled only after the matching client is published.
ALTER TABLE public.game_defaults ADD COLUMN chess_timer_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.game_defaults ADD COLUMN chess_turn_seconds integer NOT NULL DEFAULT 300 CHECK(chess_turn_seconds BETWEEN 30 AND 3600);
ALTER TABLE private.chess_release ADD COLUMN timer_defaults_enabled boolean NOT NULL DEFAULT false;

CREATE FUNCTION private.chess_admission_rules(real_i boolean) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN real_i AND (SELECT timer_defaults_enabled FROM private.chess_release WHERE singleton)
 THEN private.chess_rules()||jsonb_build_object('version','ptown-chess/2','timerEnabled',d.chess_timer_enabled,'turnMs',d.chess_turn_seconds*1000)
 ELSE private.chess_rules() END FROM public.game_defaults d WHERE game_type='chess'
$$;
CREATE FUNCTION private.chess_valid_rules(r jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(r=private.chess_rules() OR (
 r->>'version'='ptown-chess/2' AND jsonb_typeof(r->'timerEnabled')='boolean'
 AND jsonb_typeof(r->'turnMs')='number' AND (r->>'turnMs')::numeric BETWEEN 30000 AND 3600000
 AND mod((r->>'turnMs')::numeric,1000)=0
 AND r-ARRAY['version','timerEnabled','turnMs']=private.chess_rules()-ARRAY['version','turnMs']),false)
$$;
CREATE FUNCTION private.chess_play_timer_enabled(s jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(s->>'timingPolicy','') NOT IN ('play-money-untimed/1','play-timer-off/1') AND coalesce((s#>>'{rules,timerEnabled}')::boolean,true)
$$;
CREATE FUNCTION private.chess_has_deadline(s jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT s->>'timingPolicy' IS DISTINCT FROM 'play-money-untimed/1'
 AND (private.chess_play_timer_enabled(s) OR s->>'mode'='async' AND s->>'opened'='false')
$$;
REVOKE ALL ON FUNCTION private.chess_admission_rules(boolean),private.chess_valid_rules(jsonb),private.chess_play_timer_enabled(jsonb),private.chess_has_deadline(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.chess_timer_changes(
 id uuid PRIMARY KEY,child_id uuid NOT NULL REFERENCES private.delayed_children(id),
 actor uuid NOT NULL REFERENCES public.profiles(id),reason text NOT NULL,
 before_child jsonb NOT NULL,after_child jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE private.chess_timer_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.chess_timer_changes FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER chess_timer_changes_immutable BEFORE UPDATE OR DELETE ON private.chess_timer_changes FOR EACH ROW EXECUTE FUNCTION private.delayed_immutable();

DO $patch$
DECLARE src text:=pg_get_functiondef('public.chess_configure(uuid,uuid,integer,text,jsonb,timestamp with time zone)'::regprocedure);
BEGIN
 IF strpos(src,$old$'rules',private.chess_rules()$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:public.chess_configure(uuid,uuid,integer,text,jsonb,timestamp with time zone)';END IF;
 EXECUTE replace(src,$old$'rules',private.chess_rules()$old$,$new$'rules',private.chess_admission_rules(g.real_money)$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('public.delayed_create(uuid,uuid,boolean,jsonb)'::regprocedure);
BEGIN
 IF strpos(src,$old$cfg:=private.chess_rules();$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:public.delayed_create(uuid,uuid,boolean,jsonb)';END IF;
 EXECUTE replace(src,$old$cfg:=private.chess_rules();$old$,$new$cfg:=private.chess_admission_rules(p_real_money);$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('public.delayed_respond(uuid,uuid,text,text)'::regprocedure);
BEGIN
 IF strpos(src,$old$dealt:=private.chess_seed(jsonb_build_object('identity'$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:public.delayed_respond(uuid,uuid,text,text)';END IF;
 EXECUTE replace(src,$old$dealt:=private.chess_seed(jsonb_build_object('identity'$old$,$new$dealt:=private.chess_seed(jsonb_build_object('rules',c.config,'identity'$new$);
END $patch$;

CREATE OR REPLACE FUNCTION private.chess_seed(s jsonb, mode_i text, at_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE rules_i jsonb:=coalesce(s->'rules',private.chess_rules()); fen text:='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
BEGIN
 IF NOT private.chess_valid_rules(rules_i) THEN RAISE EXCEPTION 'chess:rules';END IF;
 IF jsonb_array_length(s->'players')<>2 OR NOT EXISTS(SELECT FROM jsonb_array_elements(s->'players') p WHERE NOT (p->>'isBot')::boolean) OR (EXISTS(SELECT FROM jsonb_array_elements(s->'players') p WHERE (p->>'isBot')::boolean) AND (mode_i<>'live' OR NOT EXISTS(SELECT FROM private.chess_release WHERE singleton AND bots_enabled))) THEN RAISE EXCEPTION 'chess:two_humans_required';END IF;
 RETURN s||jsonb_build_object('rules',rules_i,'mode',mode_i,'backgroundId',private.choose_game_background(),'initialFen',fen,'fen',fen,'phase','playing','turnIndex',0,'turn',1,'opened',mode_i='live','clockDuration',CASE WHEN mode_i='live' AND rules_i->>'timerEnabled'='false' THEN 0 ELSE (rules_i->>'turnMs')::bigint END,'deadline',CASE WHEN mode_i='live' AND rules_i->>'timerEnabled'='false' THEN NULL ELSE at_ms+(rules_i->>CASE WHEN mode_i='live' THEN 'turnMs' ELSE 'availabilityMs' END)::bigint END,'moves','[]'::jsonb,'captured','{"w":[],"b":[]}'::jsonb,'banks',(SELECT jsonb_object_agg(p->>'id','[]'::jsonb) FROM jsonb_array_elements(s->'players') p),'positions',jsonb_build_array('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -||'),'scores',(SELECT jsonb_object_agg(p->>'id',0) FROM jsonb_array_elements(s->'players') p),'winnerIds','[]'::jsonb);
END $function$;


DO $patch$
DECLARE src text:=pg_get_functiondef('private.delayed_turn_window()'::regprocedure);
BEGIN
 IF strpos(src,$old$ IF NOT NEW.terminal AND NEW.available_at IS NOT NULL THEN$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.delayed_turn_window()';END IF;
 EXECUTE replace(src,$old$ IF NOT NEW.terminal AND NEW.available_at IS NOT NULL THEN$old$,$new$ IF NEW.game_type='chess' AND NOT NEW.terminal AND NEW.state->>'opened'='true' AND NOT private.chess_play_timer_enabled(NEW.state) THEN
  NEW.state:=NEW.state||jsonb_build_object('deadline',NULL,'clockDuration',0);
  NEW.available_at:=NULL;NEW.last_call_at:=NULL;NEW.expires_at:=NULL;NEW.gameplay_due_at:=NULL;RETURN NEW;
 END IF;
 IF NOT NEW.terminal AND NEW.available_at IS NOT NULL THEN$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('private.chess_live_timing()'::regprocedure);
BEGIN
 IF strpos(src,$old$ RETURN NEW;$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.chess_live_timing()';END IF;
 EXECUTE replace(src,$old$ RETURN NEW;$old$,$new$ IF NOT NEW.finished AND NEW.settlement IS NULL AND NOT private.chess_play_timer_enabled(NEW.state) THEN
  NEW.state:=NEW.state||jsonb_build_object('deadline',NULL,'clockDuration',0);
 END IF;
 RETURN NEW;$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('private.chess_pause()'::regprocedure);
BEGIN
 IF strpos(src,$old$state->>'timingPolicy'='play-money-untimed/1'$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.chess_pause()';END IF;
 EXECUTE replace(src,$old$state->>'timingPolicy'='play-money-untimed/1'$old$,$new$state->>'deadline' IS NULL$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('private.chess_timeout_state(jsonb)'::regprocedure);
BEGIN
 IF strpos(src,$old$s->>'timingPolicy'='play-money-untimed/1'$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.chess_timeout_state(jsonb)';END IF;
 EXECUTE replace(src,$old$s->>'timingPolicy'='play-money-untimed/1'$old$,$new$NOT private.chess_has_deadline(s)$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('private.chess_sync(text,uuid)'::regprocedure);
BEGIN
 IF strpos(src,$old$AND (m.state->>'deadline')::bigint<=at_ms$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.chess_sync(text,uuid)';END IF;
 EXECUTE replace(src,$old$AND (m.state->>'deadline')::bigint<=at_ms$old$,$new$AND private.chess_has_deadline(m.state) AND (m.state->>'deadline')::bigint<=at_ms$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('private.chess_sync(text,uuid)'::regprocedure);
BEGIN
 IF strpos(src,$old$IF parent.real_money AND (c.state->>'deadline')::bigint<=at_ms$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.chess_sync(text,uuid)';END IF;
 EXECUTE replace(src,$old$IF parent.real_money AND (c.state->>'deadline')::bigint<=at_ms$old$,$new$IF parent.real_money AND private.chess_has_deadline(c.state) AND (c.state->>'deadline')::bigint<=at_ms$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('private.chess_commit_impl(text,uuid,uuid,bigint,jsonb,uuid,jsonb,boolean)'::regprocedure);
BEGIN
 IF strpos(src,$old$ IF before_s->>'timingPolicy'='play-money-untimed/1' AND (p_fingerprint#>>'{intent,type}'='bank' OR p_state->>'reason'='timeout' OR p_state->'timingPolicy' IS DISTINCT FROM before_s->'timingPolicy') THEN RAISE EXCEPTION 'chess:untimed';END IF;$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.chess_commit_impl(text,uuid,uuid,bigint,jsonb,uuid,jsonb,boolean)';END IF;
 EXECUTE replace(src,$old$ IF before_s->>'timingPolicy'='play-money-untimed/1' AND (p_fingerprint#>>'{intent,type}'='bank' OR p_state->>'reason'='timeout' OR p_state->'timingPolicy' IS DISTINCT FROM before_s->'timingPolicy') THEN RAISE EXCEPTION 'chess:untimed';END IF;$old$,$new$ IF p_state->'timingPolicy' IS DISTINCT FROM before_s->'timingPolicy' THEN RAISE EXCEPTION 'chess:timing_changed';END IF;
 IF (NOT private.chess_play_timer_enabled(before_s) AND p_fingerprint#>>'{intent,type}'='bank')
 OR (NOT private.chess_has_deadline(before_s) AND p_state->>'reason'='timeout') THEN RAISE EXCEPTION 'chess:untimed';END IF;$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('private.delayed_record_outcome(uuid,bigint,text,uuid,jsonb)'::regprocedure);
BEGIN
 IF strpos(src,$old$c.game_type='chess' AND NOT m.real_money AND reason_i='timeout_forfeit'$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:private.delayed_record_outcome(uuid,bigint,text,uuid,jsonb)';END IF;
 EXECUTE replace(src,$old$c.game_type='chess' AND NOT m.real_money AND reason_i='timeout_forfeit'$old$,$new$c.game_type='chess' AND (NOT m.real_money OR NOT private.chess_has_deadline(c.state)) AND reason_i='timeout_forfeit'$new$);
END $patch$;

DO $patch$
DECLARE src text:=pg_get_functiondef('public.delayed_home(uuid)'::regprocedure);
BEGIN
 IF strpos(src,$old$c.game_type='chess' AND NOT (h->>'realMoney')::boolean$old$)=0 THEN RAISE EXCEPTION 'chess_timer:definition_changed:public.delayed_home(uuid)';END IF;
 EXECUTE replace(src,$old$c.game_type='chess' AND NOT (h->>'realMoney')::boolean$old$,$new$c.game_type='chess' AND NOT private.chess_has_deadline(c.state)$new$);
END $patch$;
