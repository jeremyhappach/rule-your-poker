BEGIN;
DO $guard$ BEGIN IF replace(pg_get_functiondef('private.tri_towers_board_reduce_v2(jsonb,text,integer,bigint)'::regprocedure),E'\r','') IS DISTINCT FROM $before$CREATE OR REPLACE FUNCTION private.tri_towers_board_reduce_v2(b jsonb, action text, idx integer, at_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE phase text:=b->>'phase'; run_i integer; points integer; before_i integer; cursor_i integer:=(b->>'cursor')::integer;
BEGIN
 IF phase NOT IN ('ready','playing') THEN RAISE EXCEPTION 'tri_towers:phase';END IF;
 IF at_ms>=(b->>'deadline')::bigint THEN RETURN private.tri_towers_board_finish_v2(b,CASE WHEN phase='ready' THEN 'ready_timeout' ELSE 'timeout' END,at_ms);END IF;
 IF action='tick' THEN RETURN b;END IF;
 -- Validate BEFORE admitting the playing clock. Invalid actions cannot start it.
 IF action='remove' THEN
  IF private.tri_towers_legal(b,idx) IS DISTINCT FROM true THEN RAISE EXCEPTION 'tri_towers:illegal_move';END IF;
 ELSIF action='draw' THEN
  IF cursor_i>=52 THEN RAISE EXCEPTION 'tri_towers:stock_empty';END IF;
 ELSIF action<>'take_score' OR phase<>'playing' THEN RAISE EXCEPTION 'tri_towers:invalid_action';END IF;
 IF phase='ready' THEN b:=b||jsonb_build_object('phase','playing','deadline',at_ms+(b#>>'{rules,stageMs}')::bigint);END IF;
 IF action='take_score' THEN RETURN private.tri_towers_board_finish_v2(b,'take_score',at_ms);END IF;
 IF action='remove' THEN
  run_i:=(b->>'run')::integer+1;
  points:=(b->'rules'->'streakAwards'->>least(run_i-1,jsonb_array_length(b#>'{rules,streakAwards}')-1))::integer;
  b:=b||jsonb_build_object('removed',(b->'removed')||to_jsonb(idx),'waste',b->'deck'->idx);
  IF idx<3 THEN points:=points+(b->'rules'->'peakBonuses'->>((SELECT count(*) FROM jsonb_array_elements_text(b->'removed') r WHERE r::integer<3)-1)::integer)::integer;END IF;
  b:=b||jsonb_build_object('run',run_i,'score',(b->>'score')::integer+points,'event',jsonb_build_object('label',CASE WHEN idx<3 THEN 'Tower cleared' ELSE 'Streak '||run_i END,'points',points));
 ELSE
  before_i:=(b->>'score')::integer;points:=greatest(0,before_i-(b#>>'{rules,drawPenalty}')::integer)-before_i;
  b:=b||jsonb_build_object('cursor',cursor_i+1,'waste',b->'deck'->cursor_i,'run',0,'score',before_i+points,'event',jsonb_build_object('label','Stock drawn','points',points));
 END IF;
 IF jsonb_array_length(b->'removed')=28 THEN RETURN private.tri_towers_board_finish_v2(b,'cleared',at_ms);END IF;
 IF b#>>'{rules,version}'<>'tri-towers/5' AND (b->>'cursor')::integer=52 AND NOT EXISTS(SELECT 1 FROM generate_series(0,27) i WHERE private.tri_towers_legal(b,i)) THEN
  RETURN private.tri_towers_board_finish_v2(b,'exhausted',at_ms);
 END IF;
 RETURN b;
END $function$
$before$ THEN RAISE EXCEPTION 'Tri start: unexpected reducer';END IF;END $guard$;
CREATE OR REPLACE FUNCTION private.tri_towers_board_reduce_v2(b jsonb, action text, idx integer, at_ms bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE phase text:=b->>'phase'; run_i integer; points integer; before_i integer; cursor_i integer:=(b->>'cursor')::integer;
BEGIN
 IF phase NOT IN ('ready','playing') THEN RAISE EXCEPTION 'tri_towers:phase';END IF;
 IF at_ms>=(b->>'deadline')::bigint THEN RETURN private.tri_towers_board_finish_v2(b,CASE WHEN phase='ready' THEN 'ready_timeout' ELSE 'timeout' END,at_ms);END IF;
 IF action='tick' THEN RETURN b;END IF;
 -- The first stock click reveals the already-reserved opening card. Only
 -- server receipt admits the clock; no extra card or draw penalty is consumed.
 IF phase='ready' AND action='draw' AND b#>>'{rules,version}'='tri-towers/5' THEN
  RETURN b||jsonb_build_object('phase','playing','deadline',at_ms+(b#>>'{rules,stageMs}')::bigint,
   'event',jsonb_build_object('label','Stage started','points',0));
 END IF;
 -- Validate BEFORE admitting the playing clock. Invalid actions cannot start it.
 IF action='remove' THEN
  IF private.tri_towers_legal(b,idx) IS DISTINCT FROM true THEN RAISE EXCEPTION 'tri_towers:illegal_move';END IF;
 ELSIF action='draw' THEN
  IF cursor_i>=52 THEN RAISE EXCEPTION 'tri_towers:stock_empty';END IF;
 ELSIF action<>'take_score' OR phase<>'playing' THEN RAISE EXCEPTION 'tri_towers:invalid_action';END IF;
 IF phase='ready' THEN b:=b||jsonb_build_object('phase','playing','deadline',at_ms+(b#>>'{rules,stageMs}')::bigint);END IF;
 IF action='take_score' THEN RETURN private.tri_towers_board_finish_v2(b,'take_score',at_ms);END IF;
 IF action='remove' THEN
  run_i:=(b->>'run')::integer+1;
  points:=(b->'rules'->'streakAwards'->>least(run_i-1,jsonb_array_length(b#>'{rules,streakAwards}')-1))::integer;
  b:=b||jsonb_build_object('removed',(b->'removed')||to_jsonb(idx),'waste',b->'deck'->idx);
  IF idx<3 THEN points:=points+(b->'rules'->'peakBonuses'->>((SELECT count(*) FROM jsonb_array_elements_text(b->'removed') r WHERE r::integer<3)-1)::integer)::integer;END IF;
  b:=b||jsonb_build_object('run',run_i,'score',(b->>'score')::integer+points,'event',jsonb_build_object('label',CASE WHEN idx<3 THEN 'Tower cleared' ELSE 'Streak '||run_i END,'points',points));
 ELSE
  before_i:=(b->>'score')::integer;points:=greatest(0,before_i-(b#>>'{rules,drawPenalty}')::integer)-before_i;
  b:=b||jsonb_build_object('cursor',cursor_i+1,'waste',b->'deck'->cursor_i,'run',0,'score',before_i+points,'event',jsonb_build_object('label','Stock drawn','points',points));
 END IF;
 IF jsonb_array_length(b->'removed')=28 THEN RETURN private.tri_towers_board_finish_v2(b,'cleared',at_ms);END IF;
 IF b#>>'{rules,version}'<>'tri-towers/5' AND (b->>'cursor')::integer=52 AND NOT EXISTS(SELECT 1 FROM generate_series(0,27) i WHERE private.tri_towers_legal(b,i)) THEN
  RETURN private.tri_towers_board_finish_v2(b,'exhausted',at_ms);
 END IF;
 RETURN b;
END $function$;

COMMIT;

