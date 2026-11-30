-- One authoritative attention snapshot drives both lobby inclusion and badges.
-- Read-only projection: no gameplay, result, ACK or settlement writes.
CREATE OR REPLACE FUNCTION public.delayed_lobby() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH attention AS MATERIALIZED (
  SELECT a.*,a.invitation OR cardinality(a.turn_keys)>0 OR cardinality(a.result_keys)>0 AS actionable
  FROM private.async_match_attention(auth.uid()) a
 ), candidates AS MATERIALIZED (
  SELECT m.id,m.created_at,jsonb_build_object(
   'invitation',a.invitation,
   'turnChildIds',ARRAY(SELECT split_part(k,':',1) FROM unnest(a.turn_keys) k),
   'reviewCount',(SELECT count(*) FROM unnest(a.result_keys) k WHERE k LIKE 'review:%'),
   'finale',EXISTS(SELECT FROM unnest(a.result_keys) k WHERE k LIKE 'finale:%')) AS attention
  FROM attention a JOIN private.delayed_matches m ON m.id=a.match_id
  WHERE m.status IN('invited','active') OR a.actionable
 )
 SELECT jsonb_build_object('serverAt',floor(extract(epoch FROM statement_timestamp())*1000),
  'badge',jsonb_build_object('basis','actionable-matches/1',
   'count',(SELECT count(*) FROM attention WHERE actionable),
   'version',floor(extract(epoch FROM statement_timestamp())*1000000)),
  'matches',coalesce((SELECT jsonb_agg(public.delayed_home(id)||jsonb_build_object('attention',attention)
   ORDER BY created_at DESC,id DESC) FROM candidates),'[]'::jsonb))
$$;
REVOKE ALL ON FUNCTION public.delayed_lobby() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delayed_lobby() TO authenticated;
