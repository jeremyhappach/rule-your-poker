-- Run in a transaction with the bank state supplied by the raised replay, before and after install.
DO $proof$
DECLARE
 a uuid; b uuid; u uuid; req uuid; cmd uuid; rid uuid; first_id uuid;
 r jsonb; result jsonb; s jsonb; board jsonb; boat jsonb; successor jsonb;
 war jsonb; prize jsonb := $snapshot$:royal$snapshot$::jsonb;
 win text; bank jsonb := $snapshot$:bank$snapshot$::jsonb;
BEGIN
 SELECT id INTO a FROM public.profiles p WHERE p.is_active AND EXISTS(SELECT 1 FROM public.account_access ac WHERE ac.user_id=p.id AND ac.enabled AND NOT ac.kid) AND private.arcade_allowed(id)
  AND NOT EXISTS (SELECT 1 FROM private.arcade_runs WHERE user_id=p.id AND game='river-city-run' AND status='active') ORDER BY id LIMIT 1;
 SELECT id INTO b FROM public.profiles p WHERE p.is_active AND EXISTS(SELECT 1 FROM public.account_access ac WHERE ac.user_id=p.id AND ac.enabled AND NOT ac.kid) AND p.id<>a AND private.arcade_allowed(id)
  AND NOT EXISTS (SELECT 1 FROM private.arcade_runs WHERE user_id=p.id AND game='river-city-run' AND status='active') ORDER BY id LIMIT 1;
 IF a IS NULL OR b IS NULL THEN RAISE EXCEPTION 'missing actors'; END IF;
 IF has_function_privilege('anon','public.arcade_river_start(uuid,uuid,text)','EXECUTE')
  OR has_function_privilege('authenticated','public.arcade_river_board(uuid,text,text)','EXECUTE')
  OR has_function_privilege('authenticated','public.arcade_river_commit(uuid,uuid,bigint,jsonb,uuid,text,uuid)','EXECUTE') THEN RAISE EXCEPTION 'grants';END IF;
 war:=public.arcade_river_board(a,'war-drive','all');
 boat:=public.arcade_river_board(a,'the-boat','all');
 BEGIN PERFORM public.arcade_river_start(a,gen_random_uuid(),'other');RAISE EXCEPTION 'invalid start';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:invalid_course' THEN RAISE;END IF;END;
 BEGIN PERFORM public.arcade_river_board(a,NULL,'all');RAISE EXCEPTION 'invalid board';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:invalid_course' THEN RAISE;END IF;END;
 FOREACH u IN ARRAY ARRAY[a,b] LOOP
  req:=gen_random_uuid();cmd:=gen_random_uuid();
  r:=public.arcade_river_start(u,req,'main-ducks');rid:=(r->>'id')::uuid;
  IF u=a THEN first_id:=rid; END IF;
  IF r#>>'{config,id}' IS DISTINCT FROM 'main-ducks' OR (public.arcade_river_start(u,req,'main-ducks')->>'id')::uuid<>rid
   OR public.arcade_river_board(u,'main-ducks')->>'activeRun' IS DISTINCT FROM rid::text THEN RAISE EXCEPTION 'start';END IF;
  BEGIN PERFORM public.arcade_river_start(u,gen_random_uuid(),'the-boat');RAISE EXCEPTION 'two courses';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:other_course_active' THEN RAISE;END IF;END;
  s:=bank||jsonb_build_object('id',rid,'owner',u);
  BEGIN PERFORM public.arcade_river_commit(CASE WHEN u=a THEN b ELSE a END,rid,0,s);RAISE EXCEPTION 'foreign owner';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
  BEGIN PERFORM public.arcade_river_commit(u,rid,0,jsonb_set(s,'{config,id}','"the-boat"'));RAISE EXCEPTION 'wrong course';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:invalid_state' THEN RAISE;END IF;END;
  BEGIN PERFORM public.arcade_river_commit(u,rid,0,s||'{"score":0}');RAISE EXCEPTION 'bad points';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:invalid_score' THEN RAISE;END IF;END;
  BEGIN PERFORM public.arcade_river_commit(u,rid,0,jsonb_set(s,'{road,t}','246'));RAISE EXCEPTION 'long replay';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:invalid_state' THEN RAISE;END IF;END;
  result:=public.arcade_river_commit(u,rid,0,s,cmd,'bank');
  IF result->>'outcome' IS DISTINCT FROM 'committed' OR result#>>'{record,score}' IS DISTINCT FROM '2056800'
   OR public.arcade_river_commit(u,rid,0,s,cmd,'bank')->>'outcome'<>'duplicate'
   OR public.arcade_river_commit(u,rid,0,s,gen_random_uuid(),'bank')->>'outcome'<>'conflict' THEN RAISE EXCEPTION 'receipt';END IF;
  successor:=public.arcade_river_start(u,gen_random_uuid(),'the-boat');
  BEGIN PERFORM public.arcade_river_commit(u,(successor->>'id')::uuid,0,s||jsonb_build_object('id',successor->>'id','config',successor->'config'));RAISE EXCEPTION 'Boat clock';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:invalid_state' THEN RAISE;END IF;END;
  IF successor#>>'{config,id}'<>'the-boat' OR public.arcade_river_start(u,req,'main-ducks')->>'id'<>rid::text
   OR public.arcade_river_commit(u,rid,0,s,cmd,'bank')->>'outcome'<>'duplicate' THEN RAISE EXCEPTION 'late receipt';END IF;
  IF NOT EXISTS(SELECT 1 FROM private.arcade_runs WHERE id=(successor->>'id')::uuid AND status='active' AND revision=0) THEN RAISE EXCEPTION 'successor';END IF;
  PERFORM public.arcade_river_commit(u,(successor->>'id')::uuid,0,jsonb_build_object('id',successor->>'id','owner',u,'config',successor->'config','ruleset',successor->>'ruleset','status','abandoned','score',0,'road',jsonb_build_object('t',0)));
  IF EXISTS(SELECT 1 FROM private.arcade_results WHERE run_id=(successor->>'id')::uuid) THEN RAISE EXCEPTION 'abandoned';END IF;
 END LOOP;
 FOREACH win IN ARRAY ARRAY['30','all'] LOOP
  board:=public.arcade_river_board(a,'main-ducks',win);
  IF board#>>'{self,runId}' IS DISTINCT FROM first_id::text OR (board->>'personalBest')::numeric<>20568
   OR board#>>'{self,rank}' IS DISTINCT FROM public.arcade_river_board(b,'main-ducks',win)#>>'{self,rank}' THEN RAISE EXCEPTION 'tie';END IF;
 END LOOP;
 IF public.arcade_river_board(a,'the-boat','all') IS DISTINCT FROM boat THEN RAISE EXCEPTION 'Boat rankings';END IF;
 IF public.arcade_river_board(a,'war-drive','all') IS DISTINCT FROM war THEN RAISE EXCEPTION 'War rankings';END IF;
 r:=public.arcade_river_start(b,gen_random_uuid(),'main-ducks');rid:=(r->>'id')::uuid;
 s:=prize||jsonb_build_object('id',rid,'owner',b);
 BEGIN PERFORM public.arcade_river_commit(b,rid,0,jsonb_set(s,'{casino,phase}','"playing"'));RAISE EXCEPTION 'unfinished poker';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'arcade:invalid_completion' THEN RAISE;END IF;END;
 result:=public.arcade_river_commit(b,rid,0,s,gen_random_uuid(),'poker');
 IF result#>>'{record,score}' IS DISTINCT FROM '2081700' OR (public.arcade_river_board(b,'main-ducks')->>'personalBest')::numeric<>20817
   OR (SELECT count(*) FROM private.arcade_results WHERE run_id=rid)<>1 THEN RAISE EXCEPTION 'poker result';END IF;
END $proof$;
