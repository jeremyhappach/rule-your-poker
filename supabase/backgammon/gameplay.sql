-- Authenticated admission, reconnect, alternating turns, cube and payout.
-- Uses only RPCs after admission. No test position, forced dice or client scores.
DO $game$
DECLARE
 users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()]; seats uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()];
 session_i uuid:=gen_random_uuid(); deadline_i timestamptz:=clock_timestamp()+interval '5 minutes';
 game_i uuid; parent uuid; child uuid; hash text; v jsonb; other jsonb; response jsonb; previous jsonb;
 cmd text; actor uuid; request_id uuid; i integer; raw jsonb; rejected boolean;
BEGIN
 FOR i IN 1..2 LOOP
  INSERT INTO auth.users(id) VALUES(users[i]);
  UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=users[i];
  UPDATE public.profiles SET is_active=true,username='Backgammon playthrough '||users[i] WHERE id=users[i];
 END LOOP;
 v:=pg_temp.backgammon_rpc(users[1],'SELECT public.delayed_capabilities()');
 PERFORM pg_temp.backgammon_assert((SELECT count(*)=1 FROM jsonb_array_elements(v->'games') e WHERE e->>'id'='backgammon' AND e#>>'{rules,version}'='backgammon/1'),'discovery');
 INSERT INTO public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end,current_host)
 VALUES(session_i,'game_selection',false,2,deadline_i,0,false,false,users[1]);
 INSERT INTO public.players(id,game_id,user_id,position,chips,is_bot)
 SELECT seats[j],session_i,users[j],3-j,100,false FROM generate_series(1,2)j;
 v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_configure(%L,%L,2,''backgammon'',''{"ante_amount":5}'',%L)',session_i,seats[1],deadline_i));
 game_i:=(v#>>'{dealer_game,id}')::uuid;
 PERFORM pg_temp.backgammon_rpc(users[2],format('SELECT to_jsonb(public.submit_ante_decision(%L,%L,%L,''ante_up''))',session_i,game_i,seats[2]));
 FOR i IN 1..6 LOOP
  SELECT (state->'players'->private.bg_actor(state)->>'userId')::uuid INTO actor FROM private.backgammon_matches WHERE dealer_game_id=game_i;
  v:=pg_temp.backgammon_rpc(actor,format('SELECT public.backgammon_turn(''live'',%L)',game_i));
  PERFORM pg_temp.backgammon_assert((v->>'canAct')::boolean,'live actor can play');
  other:=pg_temp.backgammon_rpc(users[CASE WHEN actor=users[1] THEN 2 ELSE 1 END],format('SELECT public.backgammon_turn(''live'',%L)',game_i));
  PERFORM pg_temp.backgammon_assert(NOT(other->>'canAct')::boolean AND NOT other?'plays','nonacting seat is read only');
  raw:=CASE WHEN i IN(1,5) THEN jsonb_build_object('type','play','steps',v#>'{plays,0}')
    WHEN i=2 THEN '{"type":"double"}'::jsonb WHEN i=3 THEN '{"type":"take"}'::jsonb
    WHEN i=4 THEN '{"type":"roll"}'::jsonb ELSE '{"type":"double"}'::jsonb END;
  request_id:=gen_random_uuid();
  cmd:=format('SELECT public.backgammon_turn(''live'',%L,%L,%L,%L)',game_i,v->>'revision',request_id,raw);
  IF i=1 THEN
   UPDATE public.games SET is_paused=true WHERE id=session_i;
   rejected:=false;
   BEGIN PERFORM pg_temp.backgammon_rpc(actor,cmd);EXCEPTION WHEN OTHERS THEN rejected:=SQLERRM='backgammon:stale_or_unauthorized';END;
   PERFORM pg_temp.backgammon_assert(rejected,'pause');
   UPDATE public.games SET is_paused=false WHERE id=session_i;
   v:=pg_temp.backgammon_rpc(actor,format('SELECT public.backgammon_turn(''live'',%L)',game_i));
   cmd:=format('SELECT public.backgammon_turn(''live'',%L,%L,%L,%L)',game_i,v->>'revision',request_id,raw);
  END IF;
  response:=pg_temp.backgammon_rpc(actor,cmd);
  PERFORM pg_temp.backgammon_assert((pg_temp.backgammon_rpc(actor,cmd)->>'replayed')::boolean,'live intent replay');
  rejected:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(actor,format('SELECT public.backgammon_turn(''live'',%L,%L,%L,''{"type":"drop"}'')',game_i,v->>'revision',request_id));
  EXCEPTION WHEN OTHERS THEN rejected:=SQLERRM='backgammon:request_conflict';END;
  PERFORM pg_temp.backgammon_assert(rejected,'request cannot change meaning');
 END LOOP;
 SELECT (state->'players'->private.bg_actor(state)->>'userId')::uuid INTO actor FROM private.backgammon_matches WHERE dealer_game_id=game_i;
 v:=pg_temp.backgammon_rpc(actor,format('SELECT public.backgammon_turn(''live'',%L,%L,%L,''{"type":"drop"}'')',game_i,response->>'revision',gen_random_uuid()));
 PERFORM pg_temp.backgammon_assert(v->>'reason'='drop' AND (v->'settlement'->>(v->>'viewerId'))::int=-10 AND
   (v#>>'{batch,transfers,0,amount}')::int=10,'redouble dropped at old value');

 parent:=(pg_temp.backgammon_rpc(users[1],format('SELECT to_jsonb(public.delayed_create(%L,%L,false,''[{"game":"backgammon","stake":5}]''))',gen_random_uuid(),users[2]))#>>'{}')::uuid;
 SELECT offer_hash INTO hash FROM private.delayed_matches WHERE id=parent;
 PERFORM pg_temp.backgammon_rpc(users[2],format('SELECT public.delayed_respond(%L,%L,%L,''accept'')',parent,gen_random_uuid(),hash));
 SELECT id INTO child FROM private.delayed_children WHERE match_id=parent;
 FOR i IN 1..1500 LOOP
  SELECT c.actor INTO actor FROM private.delayed_children c WHERE id=child;
  v:=pg_temp.backgammon_rpc(actor,format('SELECT public.backgammon_turn(''async'',%L)',child));
  PERFORM pg_temp.backgammon_assert((v->>'canAct')::boolean AND v->>'cube'='1','current Async actor');
  IF previous IS NOT NULL THEN
   PERFORM pg_temp.backgammon_assert(v->'board'=previous->'board' AND v->'dice'=previous->'dice' AND v->'revision'=previous->'revision','reconnect restores exact position and roll');
  END IF;
  raw:=CASE WHEN v->>'phase'='roll' THEN '{"type":"roll"}'::jsonb
     ELSE jsonb_build_object('type','play','steps',v#>'{plays,0}') END;
  cmd:=format('SELECT public.backgammon_turn(''async'',%L,%L,%L,%L)',child,v->>'revision',gen_random_uuid(),raw);
  previous:=pg_temp.backgammon_rpc(actor,cmd);
  IF previous->>'phase'='complete' THEN EXIT;END IF;
  IF previous->'turn'=v->'turn' THEN
   PERFORM pg_temp.backgammon_assert(previous->'expiresAt'=v->'expiresAt' AND previous->'actor'=v->'actor','roll never extends the deadline');
  ELSE
   PERFORM pg_temp.backgammon_assert(previous->'actor'<>v->'actor' AND (previous->>'expiresAt')::bigint-(previous->>'serverAt')::bigint BETWEEN 259190000 AND 259200000,'new 72 hour window on handoff');
  END IF;
 END LOOP;
 PERFORM pg_temp.backgammon_assert(previous->>'phase'='complete' AND previous->>'reason' IN('single','gammon','backgammon')
   AND (previous->'settlement'->>actor::text)::int=(previous->>'units')::int*5 AND
   (SELECT status='settled' FROM private.delayed_matches WHERE id=parent),'played to settlement');
END $game$;
