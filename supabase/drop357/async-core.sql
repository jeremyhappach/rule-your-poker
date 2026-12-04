-- 357 Drop uses the existing versioned rules and sealed-round coordinator.
-- Admission stays closed until the client, recovery worker and proofs qualify.
CREATE TABLE private.delayed_drop357_release (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false, real_qualified boolean NOT NULL DEFAULT false
);
INSERT INTO private.delayed_drop357_release(singleton) VALUES(true);
ALTER TABLE private.delayed_drop357_release ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.delayed_drop357_release FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.delayed_drop357_visible(b jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT (SELECT jsonb_object_agg(key,value) FROM jsonb_each(b) WHERE key=ANY(ARRAY[
 'roundId','round','banked','score','phase','lanes','laneResults','current','passesLeft','placements',
 'startedAt','deadline','result','carryChoices']))||jsonb_build_object(
 'ruleset',b#>>'{config,version}','rounds',3,'allFilledMs',b#>'{config,allFilledMs}',
 'stockLeft',52-(b->>'cursor')::int,'completion',NULL)
$$;

CREATE FUNCTION public.delayed_drop357_core(p_child uuid,p_actor uuid,p_operation text,p_round integer,
 p_score bigint,p_board jsonb,p_action text,p_items integer[],p_at bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c private.delayed_children;m private.delayed_matches;b jsonb:=p_board;
BEGIN
 SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child;
 SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=c.match_id;
 IF c.game_type<>'357-drop' OR NOT private.delayed_sealed(c) OR p_actor NOT IN(m.organizer,m.opponent)
  OR p_actor IS NULL OR c.config IS DISTINCT FROM private.drop357_v7_rules()
  THEN RAISE EXCEPTION 'delayed:invalid_drop357_identity';END IF;
 CASE p_operation
 WHEN 'deal' THEN
  IF p_round NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'delayed:invalid_round';END IF;
  RETURN private.drop357_deal_dispatch(jsonb_build_object('config',c.config,'runId',c.id::text||':'||p_actor::text,
   'banked',p_score,'rounds','[]'::jsonb),p_at,p_round);
 WHEN 'reduce' THEN
  IF b->'config' IS DISTINCT FROM c.config OR b->>'runId' IS DISTINCT FROM c.id::text||':'||p_actor::text
   OR (b->>'round')::int IS DISTINCT FROM p_round THEN RAISE EXCEPTION 'delayed:invalid_board';END IF;
  IF b->>'phase'='stage_complete' THEN RETURN b;END IF;
  IF p_action='tick' THEN
   -- Stop at this board's next boundary. Async alone admits the next round.
   RETURN private.drop357_v4_advance(b,least(p_at,(b->>'deadline')::bigint));
  END IF;
  IF p_action NOT IN('place','pass','carry') OR p_items IS NULL THEN RAISE EXCEPTION 'delayed:invalid_action';END IF;
  RETURN private.drop357_v4_action(b,p_action,p_items,p_at);
 WHEN 'visible' THEN RETURN private.delayed_drop357_visible(b);
 ELSE RAISE EXCEPTION 'delayed:invalid_core_operation';END CASE;
END $$;
REVOKE ALL ON FUNCTION private.delayed_drop357_visible(jsonb),public.delayed_drop357_core(uuid,uuid,text,integer,bigint,jsonb,text,integer[],bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delayed_drop357_core(uuid,uuid,text,integer,bigint,jsonb,text,integer[],bigint) TO service_role;
