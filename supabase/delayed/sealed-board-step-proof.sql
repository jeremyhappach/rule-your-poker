DO $$
DECLARE a uuid;b uuid;outsider uuid;m uuid;child uuid;g text;r jsonb;v jsonb;request uuid;before_s jsonb;real_i boolean;
BEGIN
 SELECT x.a,x.b,x.outsider INTO a,b,outsider FROM sealed_actors x;
 FOREACH real_i IN ARRAY ARRAY[false,true] LOOP FOREACH g IN ARRAY ARRAY['quintzee','tri-towers','chucky-showdown'] LOOP
  m:=pg_temp.sealed_fixture(g,real_i);SELECT id INTO child FROM private.delayed_children WHERE match_id=m;
  r:=public.delayed_sealed_load(child,a);request:=gen_random_uuid();
  v:=public.delayed_sealed_board_step(child,a,request,(r->>'revision')::bigint,(r->>'segment')::bigint,'{"type":"start"}');
  PERFORM pg_temp.sealed_assert(v ? 'record' AND nullif(v->'visible','null') IS NOT NULL,'batched start projects own board');
  before_s:=v#>'{record,state}';
  v:=public.delayed_sealed_board_step(child,a,request,(r->>'revision')::bigint,(r->>'segment')::bigint,'{"type":"start"}');
  PERFORM pg_temp.sealed_assert(v#>'{record,state}'=before_s,'batched duplicate preserves state');
  BEGIN PERFORM public.delayed_sealed_board_step(child,b,request,(r->>'revision')::bigint,(r->>'segment')::bigint,'{"type":"start"}');EXCEPTION WHEN raise_exception THEN RAISE;END;
  v:=public.delayed_sealed_board_step(child,a,gen_random_uuid(),(r->>'revision')::bigint,(r->>'segment')::bigint,'{"type":"start"}');
  PERFORM pg_temp.sealed_assert(v->>'error'='delayed:stale_action','own stale request rejected');
  BEGIN PERFORM public.delayed_sealed_board_step(child,outsider);RAISE EXCEPTION 'sealed_proof:outsider accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
  BEGIN SET LOCAL ROLE authenticated;PERFORM public.delayed_sealed_board_step(child,a);RAISE EXCEPTION 'sealed_proof:browser service access';EXCEPTION WHEN insufficient_privilege THEN NULL;END;RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  PERFORM pg_temp.sealed_assert(public.delayed_activity()->'badge'=public.delayed_lobby()->'badge','summary uses canonical badge');
 END LOOP;END LOOP;
END $$;
SELECT 'PASS: batched start, duplicate, peer revision, stale own revision, authorization, canonical badge' sealed_board_step_proof;
