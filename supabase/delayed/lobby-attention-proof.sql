CREATE FUNCTION pg_temp.lobby_attention_check(who uuid,parent uuid,expected boolean) RETURNS void LANGUAGE plpgsql AS $$
DECLARE lobby jsonb;h jsonb;n integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',who::text,true);
 SET LOCAL ROLE authenticated;
 lobby:=public.delayed_lobby();
 RESET ROLE;
 SELECT value INTO h FROM jsonb_array_elements(lobby->'matches') WHERE value->>'id'=parent::text;
 PERFORM pg_temp.sealed_assert((h IS NOT NULL)=expected,'settled bonus lobby membership');
 SELECT count(*) INTO n FROM jsonb_array_elements(lobby->'matches') x WHERE
  x#>>'{attention,invitation}'='true' OR jsonb_array_length(x#>'{attention,turnChildIds}')>0
  OR (x#>>'{attention,reviewCount}')::int>0 OR x#>>'{attention,finale}'='true';
 PERFORM pg_temp.sealed_assert((lobby#>>'{badge,count}')::int=n,'every counted match has a visible action');
 PERFORM pg_temp.sealed_assert(lobby->'badge'=private.async_badge_snapshot(who),'push and lobby badge parity');
 IF expected THEN
  PERFORM pg_temp.sealed_assert(jsonb_array_length(h#>'{attention,turnChildIds}')=1
   AND h#>>'{attention,reviewCount}'='0' AND h#>>'{attention,finale}'='false','exact bonus action, no stale result');
 END IF;
END $$;

-- All current real participants: read-only equivalence, no fixture assumptions.
DO $$
DECLARE who uuid;lobby jsonb;expected integer;actual integer;before_hash text;after_hash text;
BEGIN
 SELECT md5(string_agg(to_jsonb(c)::text,'' ORDER BY c.id)) INTO before_hash FROM private.delayed_children c;
 FOR who IN SELECT organizer FROM private.delayed_matches UNION SELECT opponent FROM private.delayed_matches LOOP
  PERFORM set_config('request.jwt.claim.sub',who::text,true);lobby:=public.delayed_lobby();
  SELECT count(*) INTO expected FROM private.async_match_attention(who) a WHERE invitation OR cardinality(turn_keys)>0 OR cardinality(result_keys)>0;
  SELECT count(*) INTO actual FROM jsonb_array_elements(lobby->'matches') h WHERE
   h#>>'{attention,invitation}'='true' OR jsonb_array_length(h#>'{attention,turnChildIds}')>0
   OR (h#>>'{attention,reviewCount}')::int>0 OR h#>>'{attention,finale}'='true';
  PERFORM pg_temp.sealed_assert(expected=actual AND expected=(lobby#>>'{badge,count}')::int,'real participant parity');
 END LOOP;
 SELECT md5(string_agg(to_jsonb(c)::text,'' ORDER BY c.id)) INTO after_hash FROM private.delayed_children c;
 PERFORM pg_temp.sealed_assert(before_hash=after_hash,'lobby reads preserve gameplay');
END $$;
