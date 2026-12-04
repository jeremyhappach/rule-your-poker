CREATE FUNCTION pg_temp.tri_display_assert(ok boolean,label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'tri_display_proof:%',label;END IF;END $$;
DO $$
DECLARE cfg jsonb:=private.tri_towers_rules(); b jsonb; raw jsonb; output jsonb; at_i bigint:=100000; i int;
BEGIN
 b:=public.delayed_tri_core('deal',cfg,40000,NULL,NULL,NULL,at_i);
 PERFORM pg_temp.tri_display_assert(b->>'highRun'='0','new round starts zero');
 -- A deterministic private board exercises the installed reducer and its real clock.
 b:=b||jsonb_build_object('phase','playing','deadline',at_i+120000,'deck',(SELECT jsonb_agg(card%13 ORDER BY card) FROM generate_series(0,51) AS cards(card)),'removed','[]'::jsonb,'waste',4,'run',0);
 FOR i IN 18..26 LOOP
  raw:=private.tri_towers_board_reduce(b,'remove',i,at_i+i);
  output:=public.delayed_tri_core('reduce',cfg,0,b,'remove',i,at_i+i);
  PERFORM pg_temp.tri_display_assert((output-'highRun')=(raw-'highRun'),'removal rules unchanged');b:=output;
 END LOOP;
 PERFORM pg_temp.tri_display_assert(b->>'highRun'='9','nine removals');
 raw:=private.tri_towers_board_reduce(b,'draw',NULL,at_i+50);
 b:=public.delayed_tri_core('reduce',cfg,0,b,'draw',NULL,at_i+50);
 PERFORM pg_temp.tri_display_assert(b->>'run'='0' AND b->>'highRun'='9' AND (b-'highRun')=(raw-'highRun'),'draw retains high and exact score');
 output:=public.delayed_tri_core('visible',NULL,0,b);
 PERFORM pg_temp.tri_display_assert(output->>'highRun'='9' AND NOT(output ?| ARRAY['deck','cursor']),'private redacted recovery');
 raw:=private.tri_towers_board_reduce(b,'take_score',NULL,at_i+70);
 b:=public.delayed_tri_core('reduce',cfg,0,b,'take_score',NULL,at_i+70);
 PERFORM pg_temp.tri_display_assert(b->>'highRun'='9' AND (b-'highRun')=(raw-'highRun'),'completion preserves exact result and deadline');
 PERFORM pg_temp.tri_display_assert(private.delayed_review_board('tri-towers',b)->>'highRun'='9','saved review retains high');
 BEGIN
  output:=public.delayed_tri_core('reduce',cfg,0,b,'tick',NULL,at_i+80);
  RAISE EXCEPTION 'tri_display_proof:finished board accepted another action';
 EXCEPTION WHEN raise_exception THEN
  PERFORM pg_temp.tri_display_assert(SQLERRM='tri_towers:phase','finished board still rejects actions');
 END;
 PERFORM pg_temp.tri_display_assert(public.delayed_tri_core('deal',cfg,87020,NULL,NULL,NULL,at_i+100)->>'highRun'='0','next round reset');
 PERFORM pg_temp.tri_display_assert(NOT has_function_privilege('authenticated','public.delayed_tri_core(text,jsonb,bigint,jsonb,text,integer,bigint)','execute') AND has_function_privilege('service_role','public.delayed_tri_core(text,jsonb,bigint,jsonb,text,integer,bigint)','execute'),'core grants preserved');
 PERFORM pg_temp.tri_display_assert(NOT has_function_privilege('authenticated','private.delayed_tri_display_board(jsonb,jsonb)','execute'),'reader remains private');
END $$;
DO $$
DECLARE child uuid; actor_i uuid:=gen_random_uuid(); other_i uuid:=gen_random_uuid(); r jsonb; b jsonb:='{"phase":"playing","run":2}'; i int; request_i uuid:=gen_random_uuid();
BEGIN
 SELECT id INTO child FROM private.delayed_children LIMIT 1;
 PERFORM pg_temp.tri_display_assert(child IS NOT NULL,'local receipt fixture exists');
 FOR i IN 1..12 LOOP
  INSERT INTO private.delayed_commands(actor,request_id,child_id,fingerprint,revision)
  VALUES(actor_i,CASE WHEN i=1 THEN request_i ELSE gen_random_uuid() END,child,jsonb_build_object('segment',41,'intent',jsonb_build_object('type',CASE WHEN i=10 THEN 'draw' ELSE 'remove' END)),i);
 END LOOP;
 -- Other actor, another round and a future revision must not change this round's high.
 FOR i IN 1..20 LOOP
  INSERT INTO private.delayed_commands(actor,request_id,child_id,fingerprint,revision)
  VALUES(other_i,gen_random_uuid(),child,'{"segment":41,"intent":{"type":"remove"}}',i),
   (actor_i,gen_random_uuid(),child,'{"segment":42,"intent":{"type":"remove"}}',i),
   (actor_i,gen_random_uuid(),child,'{"segment":41,"intent":{"type":"remove"}}',100+i);
 END LOOP;
 r:=jsonb_build_object('id',child,'actor',actor_i,'segment',41,'revision',12);
 PERFORM pg_temp.tri_display_assert(private.delayed_tri_display_board(r,b)->>'highRun'='9','receipt recovery isolated to actor round revision');
 PERFORM pg_temp.tri_display_assert(private.delayed_tri_display_board(r||'{"revision":4}',b)->>'highRun'='4','older projection cannot reveal later high');
 PERFORM pg_temp.tri_display_assert(private.delayed_tri_display_board(r,b||'{"highRun":3}')->>'highRun'='3','persisted statistic does not rescan receipts');
 PERFORM pg_temp.tri_display_assert(NOT(private.delayed_tri_display_board(r,b||'{"phase":"stage_complete"}') ? 'highRun'),'legacy history remains immutable');
 BEGIN
  INSERT INTO private.delayed_commands(actor,request_id,child_id,fingerprint,revision) VALUES(actor_i,request_i,child,'{}',13);
  RAISE EXCEPTION 'tri_display_proof:duplicate receipt accepted';
 EXCEPTION WHEN unique_violation THEN NULL;END;
END $$;
