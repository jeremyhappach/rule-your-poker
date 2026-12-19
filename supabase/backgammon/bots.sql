-- Append to proof.sql in a transaction that always rolls back. Never target
-- existing games. In the hosted variant real_qualified stays false throughout.
DO $bots$
DECLARE
 users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()];ids uuid[];g uuid;d uuid;deadline_i timestamptz;
 s jsonb;v jsonb;original jsonb;rev bigint;level_i text;cmd text;b int[];live_config text;
 failed boolean;bot_wins boolean;expected jsonb;winner uuid;loser uuid;paid int;state_i jsonb;
BEGIN
 PERFORM pg_temp.backgammon_assert(NOT EXISTS(SELECT FROM private.backgammon_matches WHERE state ? 'bot' AND NOT finished),'no active bot fixtures');
 PERFORM pg_temp.backgammon_assert(EXISTS(SELECT FROM cron.job WHERE jobname='backgammon-bot-recovery' AND active AND schedule='2 seconds'),'scheduled');
 FOR i IN 1..2 LOOP
  INSERT INTO auth.users(id) VALUES(users[i]);
  UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=users[i];
  UPDATE public.profiles SET is_active=true,username='Backgammon bot proof '||users[i] WHERE id=users[i];
 END LOOP;
 FOREACH level_i IN ARRAY ARRAY['easy','medium','expert'] LOOP
  UPDATE public.game_defaults SET backgammon_bot_difficulty=level_i WHERE game_type='backgammon';
  g:=gen_random_uuid();ids:=ARRAY[gen_random_uuid(),gen_random_uuid()];deadline_i:=clock_timestamp()+interval '5 minutes';
  INSERT INTO public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end,current_host)
   VALUES(g,'game_selection',false,2,deadline_i,0,false,false,users[1]);
  INSERT INTO public.players(id,game_id,user_id,position,chips,is_bot)
   SELECT ids[j],g,users[j],3-j,100,j=2 FROM generate_series(1,2)j;
  live_config:=format('SELECT public.backgammon_configure(%L,%L,2,''backgammon'',''{"ante_amount":5}'',%L)',g,ids[1],deadline_i);
  UPDATE private.backgammon_release SET bots_enabled=false;
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(users[1],live_config);
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon:bot_unavailable' THEN RAISE;END IF;failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'closed admission');
  UPDATE private.backgammon_release SET bots_enabled=true,bot_tick=NULL;
  PERFORM pg_temp.backgammon_assert(NOT private.bg_bot_ready(),'worker health required');
  PERFORM private.bg_drive_bots();
  UPDATE public.games SET real_money=true WHERE id=g;
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(users[1],live_config);
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT IN ('backgammon:real_money_closed','backgammon:bot_unavailable') THEN RAISE;END IF;failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'real-money seat forbidden');
  UPDATE public.games SET real_money=false WHERE id=g;
  v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_capabilities(%L)',g));
  PERFORM pg_temp.backgammon_assert((v->>'enabled')::boolean,'available to a human at a play table');
  v:=pg_temp.backgammon_rpc(users[1],live_config);d:=(v#>>'{dealer_game,id}')::uuid;
  UPDATE public.game_defaults SET backgammon_bot_difficulty=CASE WHEN level_i='easy' THEN 'expert' ELSE 'easy' END WHERE game_type='backgammon';
  SELECT ante_decision_deadline INTO deadline_i FROM public.games WHERE id=g;
  PERFORM private.advance_ante_phase_exact(g,d,deadline_i,clock_timestamp());
  SELECT state,revision INTO STRICT s,rev FROM private.backgammon_matches WHERE dealer_game_id=d;
  PERFORM pg_temp.backgammon_assert(s#>>'{bot,difficulty}'=level_i AND s#>>'{bot,playerId}'=ids[2]::text AND s#>>'{players,0,isBot}'='true','consent and frozen bot seat');
  failed:=false;
  BEGIN PERFORM private.bg_seed(s,'async');
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon:admission' THEN RAISE;END IF;failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'Async bot rejected');
  original:=s||'{"turnIndex":0}'::jsonb;
  UPDATE private.backgammon_matches SET state=original WHERE dealer_game_id=d;
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(users[1],format('SELECT to_jsonb(private.bg_bot_step(%L,%L))',d,rev));
  EXCEPTION WHEN insufficient_privilege THEN failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'browser worker denied');
  cmd:=format('SELECT public.backgammon_turn(''live'',%L,%L,%L,''{"type":"roll"}'')',d,rev,gen_random_uuid());
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(users[2],cmd);
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon:stale_or_unauthorized' THEN RAISE;END IF;failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'browser cannot speak for bot');
  UPDATE public.games SET is_paused=true WHERE id=g;
  PERFORM private.bg_drive_bots();
  PERFORM pg_temp.backgammon_assert((SELECT state=original FROM private.backgammon_matches WHERE dealer_game_id=d),'paused bot holds');
  UPDATE public.games SET is_paused=false WHERE id=g;
  UPDATE private.backgammon_release SET bots_enabled=false;
  PERFORM private.bg_drive_bots();
  SELECT state,revision INTO s,rev FROM private.backgammon_matches WHERE dealer_game_id=d;
  PERFORM pg_temp.backgammon_assert(s->>'turnIndex'='1' AND s#>>'{history,0,type}'='play' AND original->'plays' @> jsonb_build_array(s#>'{history,0,steps}'),'legal autonomous move after gate closed');
  PERFORM pg_temp.backgammon_assert(NOT private.bg_bot_step(d,rev) AND NOT private.bg_bot_step(d,rev-1),'human turn and stale revision held');
  v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_turn(''live'',%L)',d));
  PERFORM pg_temp.backgammon_assert(v->'board'=s->'board' AND v->>'canAct'='true','reconnect');
  -- Offer to bot from an equal position. It takes and owns the cube.
  state_i:=original||'{"phase":"roll","turnIndex":1,"dice":[],"plays":[]}'::jsonb;
  UPDATE private.backgammon_matches SET state=state_i WHERE dealer_game_id=d;
  cmd:=format('SELECT public.backgammon_turn(''live'',%L,%L,%L,''{"type":"double"}'')',d,rev,gen_random_uuid());
  PERFORM pg_temp.backgammon_rpc(users[1],cmd);
  PERFORM private.bg_drive_bots();
  SELECT state,revision INTO s,rev FROM private.backgammon_matches WHERE dealer_game_id=d;
  PERFORM pg_temp.backgammon_assert(s->>'owner'='0' AND s->>'cube'='2' AND s->>'phase'='roll','bot takes');
  -- The bot offers a legal redouble from a winning race.
  b:=array_fill(0,ARRAY[26]);b[1]:=1;b[6]:=-15;
  state_i:=s||jsonb_build_object('turnIndex',0,'board',b);
  PERFORM pg_temp.backgammon_assert(private.bg_bot_intent(state_i)->>'type'='double','redouble');
  PERFORM pg_temp.backgammon_assert(private.bg_bot_intent(state_i||'{"cube":4}'::jsonb)->>'type'='roll','cube cap');
  PERFORM pg_temp.backgammon_assert(private.bg_bot_intent(state_i||'{"owner":1}'::jsonb)->>'type'='roll','opponent owns cube');
  bot_wins:=level_i<>'medium';
  IF bot_wins THEN
   state_i:=state_i||'{"cube":4,"phase":"rolled","dice":[2,1]}'::jsonb;
  ELSE
   state_i:=state_i||jsonb_build_object('turnIndex',1,'owner',1,'phase','offer','board',private.bg_flip(b));
  END IF;
  UPDATE private.backgammon_matches SET state=state_i WHERE dealer_game_id=d;
  UPDATE public.games SET pending_session_end=NOT bot_wins WHERE id=g;
  -- Interrupt the bot's terminal action after transfer, then retry that exact revision.
  CREATE TRIGGER backgammon_bot_inject BEFORE INSERT ON public.session_player_snapshots FOR EACH ROW EXECUTE FUNCTION pg_temp.backgammon_fail_snapshot();
  failed:=false;
  BEGIN PERFORM private.bg_bot_step(d,rev);
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon_injected_after_chips' THEN RAISE;END IF;failed:=true;END;
  DROP TRIGGER backgammon_bot_inject ON public.session_player_snapshots;
  PERFORM pg_temp.backgammon_assert(failed AND (SELECT bool_and(chips=100) FROM public.players WHERE game_id=g)
   AND NOT EXISTS(SELECT FROM public.game_results WHERE dealer_game_id=d)
   AND NOT EXISTS(SELECT FROM public.gameplay_transfer_batches WHERE dealer_game_id=d)
   AND NOT EXISTS(SELECT FROM private.backgammon_requests WHERE match_id=d AND revision=rev)
   AND (SELECT settlement IS NULL AND revision=rev FROM private.backgammon_matches WHERE dealer_game_id=d),'atomic worker failure');
  PERFORM pg_temp.backgammon_assert(private.bg_bot_step(d,rev),'terminal retry');
  PERFORM pg_temp.backgammon_assert(NOT private.bg_bot_step(d,rev),'duplicate terminal');
  SET CONSTRAINTS ALL IMMEDIATE;SET CONSTRAINTS ALL DEFERRED;
  winner:=CASE WHEN bot_wins THEN ids[2] ELSE ids[1] END;loser:=CASE WHEN bot_wins THEN ids[1] ELSE ids[2] END;
  paid:=CASE WHEN bot_wins THEN 60 ELSE 10 END;expected:=jsonb_build_object(winner,paid,loser,-paid);
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=2 AND bool_and(chips=100+(expected->>id::text)::int) FROM public.players WHERE game_id=g),'chips');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=1 AND bool_and(player_chip_changes=expected) FROM public.game_results WHERE dealer_game_id=d),'one result');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=1 AND bool_and(unmatched_deltas='{}' AND jsonb_array_length(transfers)=1 AND
   transfers#>>'{0,from,playerId}'=loser::text AND transfers#>>'{0,to,playerId}'=winner::text AND (transfers#>>'{0,amount}')::int=paid)
   FROM public.gameplay_transfer_batches WHERE dealer_game_id=d),'balanced batch endpoints');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=2 AND bool_and(chips=100+(expected->>player_id::text)::int AND is_bot=(player_id=ids[2])) FROM public.session_player_snapshots WHERE dealer_game_id=d),'snapshots');
  UPDATE private.backgammon_matches SET state=jsonb_set(state,'{terminal,deadline}','0') WHERE dealer_game_id=d;
  PERFORM private.backgammon_finish_postgame(d);PERFORM private.backgammon_finish_postgame(d);
  PERFORM pg_temp.backgammon_assert(NOT private.bg_bot_step(d,rev) AND (SELECT CASE WHEN bot_wins THEN status='game_selection' AND current_game_uuid IS NULL ELSE status='session_ended' END FROM public.games WHERE id=g),'late wake and continuation');
 END LOOP;
END $bots$;
