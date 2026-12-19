-- Run after proof.sql in the same rollback-only transaction.
DO $rules$
DECLARE
 b int[]:=array_fill(0,ARRAY[26]); e int[]:=b; s jsonb; r jsonb; t jsonb; rejected boolean;
BEGIN
 b[25]:=1;b[24]:=-2;b[23]:=-1;b[5]:=1;
 PERFORM pg_temp.backgammon_assert((SELECT bool_and(steps->0='[25,23,2]' AND after_board[26]=1 AND jsonb_array_length(steps)=2)
    FROM private.bg_plays(b,ARRAY[1,2])),'enter first, closed point and hit');
 b[23]:=-2;
 PERFORM pg_temp.backgammon_assert(NOT EXISTS(SELECT FROM private.bg_plays(b,ARRAY[1,2])),'locked bar');
 b:=e;b[4]:=1;b[2]:=1;
 PERFORM pg_temp.backgammon_assert((SELECT bool_and(steps->0='[4,0,6]') FROM private.bg_plays(b,ARRAY[6,5]))=false
   AND NOT EXISTS(SELECT FROM private.bg_plays(b,ARRAY[6,5]) WHERE steps#>>'{0,0}'='2'),'oversize must remove farthest');
 b:=e;b[2]:=1;
 PERFORM pg_temp.backgammon_assert((SELECT count(*)=1 AND bool_and(steps='[[2,0,6]]') FROM private.bg_plays(b,ARRAY[2,6])),'higher die');
 b:=e;b[7]:=1;b[2]:=1;
 PERFORM pg_temp.backgammon_assert((SELECT bool_and(steps#>>'{0,1}'<>'0') FROM private.bg_plays(b,ARRAY[2,1])),'outside home');
 b:=e;b[2]:=1;
 PERFORM pg_temp.backgammon_assert((SELECT bool_and(steps='[[2,1,1],[1,0,2]]') FROM private.bg_plays(b,ARRAY[2,1])),'must play two even if one bears off');
 b:=e;b[12]:=1;
 PERFORM pg_temp.backgammon_assert((SELECT bool_and(jsonb_array_length(steps)=4 AND after_board[4]=1) FROM private.bg_plays(b,ARRAY[2,2])),'four doubles');
 b[6]:=-2;
 PERFORM pg_temp.backgammon_assert((SELECT bool_and(jsonb_array_length(steps)=2) FROM private.bg_plays(b,ARRAY[2,2])),'partial doubles');
 b:=e;b[12]:=-14;
 PERFORM pg_temp.backgammon_assert(private.bg_win(b)='single','one off');
 b[26]:=1;
 PERFORM pg_temp.backgammon_assert(private.bg_win(b)='backgammon' AND private.bg_flip(private.bg_flip(b))=b,'bar backgammon and orientation');
 s:=private.bg_seed(jsonb_build_object('players','[{"id":"a","userId":"a"},{"id":"b","userId":"b"}]'::jsonb,'rules',private.backgammon_rules()),'live');
 PERFORM pg_temp.backgammon_assert((SELECT sum(abs(n::int))=30 FROM jsonb_array_elements_text(s->'board') n) AND
   (s->>'turnIndex')::int=CASE WHEN (s#>>'{opening,0}')::int>(s#>>'{opening,1}')::int THEN 0 ELSE 1 END,'opening setup');
 rejected:=false;
 BEGIN PERFORM private.bg_reduce(s,jsonb_build_object('type','play','steps',jsonb_build_array(s#>'{plays,0,0}')));
 EXCEPTION WHEN OTHERS THEN rejected:=SQLERRM='backgammon:illegal_play';END;
 PERFORM pg_temp.backgammon_assert(rejected,'truncated turn');
 t:=private.bg_reduce(s,jsonb_build_object('type','play','steps',s#>'{plays,0}'));
 PERFORM pg_temp.backgammon_assert(t->>'turn'='2' AND t->>'phase'='roll' AND private.bg_actor(t)<>private.bg_actor(s),'end of opening turn');
 r:=private.bg_reduce(t,'{"type":"double"}');
 PERFORM pg_temp.backgammon_assert(private.bg_actor(r)=private.bg_actor(s) AND r->>'phase'='offer','responder');
 t:=private.bg_reduce(r,'{"type":"take"}');
 PERFORM pg_temp.backgammon_assert(t->>'cube'='2' AND (t->>'owner')::int=private.bg_actor(s) AND private.bg_actor(t)<>private.bg_actor(s),'take ownership and restore roller');
 rejected:=false;
 BEGIN PERFORM private.bg_reduce(t,'{"type":"double"}');EXCEPTION WHEN OTHERS THEN rejected:=SQLERRM='backgammon:illegal_cube';END;
 PERFORM pg_temp.backgammon_assert(rejected,'only owner may redouble');
 r:=private.bg_reduce(t||jsonb_build_object('turnIndex',t->'owner'),'{"type":"double"}');
 PERFORM pg_temp.backgammon_assert(private.bg_reduce(r,'{"type":"drop"}')->>'units'='2','drop at prior value');
 t:=private.bg_reduce(r,'{"type":"take"}');
 PERFORM pg_temp.backgammon_assert(t->>'cube'='4' AND private.bg_result(t,1,'backgammon')->>'units'='12','4x cap and maximum payout');
 rejected:=false;
 BEGIN PERFORM private.bg_reduce(t||jsonb_build_object('turnIndex',t->'owner'),'{"type":"double"}');EXCEPTION WHEN OTHERS THEN rejected:=SQLERRM='backgammon:illegal_cube';END;
 PERFORM pg_temp.backgammon_assert(rejected,'over cap');
 b:=e;b[25]:=1;FOR i IN 19..24 LOOP b[i]:=-2;END LOOP;
 t:=private.bg_reduce(t||jsonb_build_object('turnIndex',0,'board',b),'{"type":"roll"}');
 PERFORM pg_temp.backgammon_assert(t->>'phase'='roll' AND t->>'turnIndex'='1' AND t#>>'{history,-1,passed}'='true','blocked roll ends turn');
END $rules$;
