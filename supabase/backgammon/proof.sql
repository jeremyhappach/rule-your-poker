-- Run inside a rollback transaction, with the candidate installed in that transaction.
-- Synthetic terminal positions exercise real financial owners, as in the Golf proof.
CREATE FUNCTION pg_temp.backgammon_assert(ok boolean, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'backgammon proof: %',label;END IF;END $$;
CREATE FUNCTION pg_temp.backgammon_rpc(actor uuid,command text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE answer jsonb;BEGIN
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 SET LOCAL ROLE authenticated;EXECUTE command INTO answer;RESET ROLE;RETURN answer;
END $$;
UPDATE private.backgammon_release SET enabled=true,admission_enabled=true,async_enabled=true,real_qualified=true;
UPDATE private.game_recovery_dispatch_state SET last_completed_at=clock_timestamp();
UPDATE private.delayed_words_health SET last_tick=clock_timestamp(),enabled=true;
DO $proof$
DECLARE users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()]; ids uuid[];g uuid;d uuid;v jsonb;s jsonb;
 offer timestamptz;mode_i integer;draw_i integer;i integer;expected jsonb;failed boolean;before_revision bigint;
 parent uuid;child uuid;offer_hash_i text;request_i uuid;fp jsonb:='{"proof":"terminal"}';terminal_s jsonb; b int[]; sibling uuid; other_rev bigint; winner uuid; loser uuid; actor uuid; request_sql text;
BEGIN
 FOR i IN 1..2 LOOP
  INSERT INTO auth.users(id) VALUES(users[i]);
  UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=users[i];
  UPDATE public.profiles SET is_active=true,username='Backgammon rollback proof '||users[i] WHERE id=users[i];

 END LOOP;
 FOR mode_i IN 0..1 LOOP FOR draw_i IN 0..1 LOOP
  g:=gen_random_uuid();ids:=ARRAY[gen_random_uuid(),gen_random_uuid()];offer:=clock_timestamp()+interval '10 minutes';
  INSERT INTO public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end,current_host)
   VALUES(g,'game_selection',mode_i=1,2,offer,0,false,false,users[1]);
  INSERT INTO public.players(id,game_id,user_id,position,chips,is_bot) SELECT ids[j],g,users[j],3-j,100,false FROM generate_series(1,2)j;
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_configure(%L,%L,2,''backgammon'',''{"ante_amount":0}''::jsonb,%L)',g,ids[1],offer));
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon:config' THEN RAISE;END IF;failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'invalid stake rejected');
  v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_configure(%L,%L,2,''backgammon'',''{"ante_amount":5}''::jsonb,%L)',g,ids[1],offer));d:=(v#>>'{dealer_game,id}')::uuid;
  PERFORM pg_temp.backgammon_rpc(users[2],format('SELECT to_jsonb(public.submit_ante_decision(%L,%L,%L,''ante_up''))',g,d,ids[2]));
  SELECT state,revision INTO s,before_revision FROM private.backgammon_matches WHERE dealer_game_id=d;

  PERFORM pg_temp.backgammon_assert(s->>'phase'='rolled' AND s#>>'{opening,0}'<>s#>>'{opening,1}' AND jsonb_array_length(s->'plays')>0,'opening');
  winner:=(s#>>'{players,0,id}')::uuid;loser:=(s#>>'{players,1,id}')::uuid;actor:=(s#>>'{players,0,userId}')::uuid;
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(gen_random_uuid(),format('SELECT public.backgammon_turn(''live'',%L)',d));
  EXCEPTION WHEN insufficient_privilege THEN failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'nonmember denied');
  b:=array_fill(0,ARRAY[26]);b[1]:=1;b[23]:=-15;
  terminal_s:=s||jsonb_build_object('board',b,'turnIndex',0,'phase','rolled','cube',2,'dice',ARRAY[2,1]);
  UPDATE private.backgammon_matches SET state=terminal_s WHERE dealer_game_id=d;
  request_sql:=format('SELECT public.backgammon_turn(''live'',%L,%L,%L,''{"type":"play","steps":[[1,0,2]]}'')',d,before_revision,gen_random_uuid());
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc((s#>>'{players,1,userId}')::uuid,request_sql);
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon:stale_or_unauthorized' THEN RAISE;END IF;failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'opponent denied');
  IF draw_i=0 THEN
   CREATE OR REPLACE FUNCTION pg_temp.backgammon_fail_snapshot() RETURNS trigger LANGUAGE plpgsql AS $f$
   BEGIN
    IF NOT EXISTS(SELECT FROM public.players WHERE game_id=NEW.game_id AND chips<>100) THEN RAISE EXCEPTION 'injection_before_chips';END IF;
    RAISE EXCEPTION 'backgammon_injected_after_chips';
   END $f$;
   CREATE TRIGGER backgammon_proof_failure BEFORE INSERT ON public.session_player_snapshots FOR EACH ROW EXECUTE FUNCTION pg_temp.backgammon_fail_snapshot();
   failed:=false;
   BEGIN PERFORM pg_temp.backgammon_rpc(actor,request_sql);EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon_injected_after_chips' THEN RAISE;END IF;failed:=true;END;
   DROP TRIGGER backgammon_proof_failure ON public.session_player_snapshots;
   PERFORM pg_temp.backgammon_assert(failed AND (SELECT bool_and(chips=100) FROM public.players WHERE game_id=g),'failure restores canonical chips');
   PERFORM pg_temp.backgammon_assert(NOT EXISTS(SELECT FROM public.game_results WHERE dealer_game_id=d) AND NOT EXISTS(SELECT FROM public.gameplay_transfer_batches WHERE dealer_game_id=d) AND NOT EXISTS(SELECT FROM public.session_player_snapshots WHERE dealer_game_id=d) AND (SELECT settlement IS NULL FROM private.backgammon_matches WHERE dealer_game_id=d),'failure restores results, transfers and snapshots');
  END IF;
  UPDATE public.games SET pending_session_end=draw_i=1 WHERE id=g;
  PERFORM pg_temp.backgammon_rpc(actor,request_sql);PERFORM pg_temp.backgammon_rpc(actor,request_sql);
  SET CONSTRAINTS ALL IMMEDIATE;SET CONSTRAINTS ALL DEFERRED;
  expected:=jsonb_build_object(winner,20,loser,-20);
  PERFORM pg_temp.backgammon_assert((SELECT bool_and(chips=100+(expected->>id::text)::int) AND sum(chips)=200 FROM public.players WHERE game_id=g),'actual balanced chips');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=1 AND bool_and(player_chip_changes=expected) FROM public.game_results WHERE dealer_game_id=d),'one immutable result');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=2 AND bool_and(chips=100+(expected->>player_id::text)::int) FROM public.session_player_snapshots WHERE dealer_game_id=d),'post-settlement snapshots');
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=1 AND coalesce(bool_and(unmatched_deltas='{}'),true) FROM public.gameplay_transfer_batches WHERE dealer_game_id=d),'balanced canonical receipt or zero transfer draw');
  UPDATE private.backgammon_matches SET state=jsonb_set(state,'{terminal,deadline}','0') WHERE dealer_game_id=d;
  PERFORM private.bg_recover();PERFORM private.backgammon_finish_postgame(d);
  PERFORM pg_temp.backgammon_assert((SELECT finished FROM private.backgammon_matches WHERE dealer_game_id=d),'duplicate continuation');
  PERFORM pg_temp.backgammon_assert((SELECT CASE WHEN draw_i=1 THEN status='session_ended' ELSE status='game_selection' AND current_game_uuid IS NULL END FROM public.games WHERE id=g),'terminal closure and ordinary successor boundary');

  v:=pg_temp.backgammon_rpc(actor,request_sql);
  PERFORM pg_temp.backgammon_assert((v->>'replayed')::boolean AND v->'settlement'=expected,'late terminal replay');
  parent:=(pg_temp.backgammon_rpc(users[1],format('SELECT to_jsonb(public.delayed_create(%L,%L,%L,''[{"game":"backgammon","stake":5},{"game":"run21","stake":%s}]''::jsonb))',gen_random_uuid(),users[2],mode_i=1,CASE WHEN draw_i=1 THEN 5 ELSE 7 END))#>>'{}')::uuid;
  SELECT offer_hash INTO offer_hash_i FROM private.delayed_matches WHERE id=parent;
  PERFORM pg_temp.backgammon_rpc(users[2],format('SELECT public.delayed_respond(%L,%L,%L,''accept'')',parent,gen_random_uuid(),offer_hash_i));
  v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.delayed_home(%L)',parent));
  PERFORM pg_temp.backgammon_assert((v->>'exposure')::int=22-draw_i*2 AND (v->>'unsettled')::int=22-draw_i*2,'mixed maximum exposure');
  SELECT id,state,revision INTO STRICT child,s,before_revision FROM private.delayed_children WHERE match_id=parent AND game_type='backgammon';
  SELECT id,revision INTO STRICT sibling,other_rev FROM private.delayed_children WHERE match_id=parent AND game_type='run21';
  PERFORM pg_temp.backgammon_assert((SELECT last_call_at-available_at=interval '48 hours' AND expires_at-available_at=interval '72 hours' FROM private.delayed_children WHERE id=child),'standard deadline');
  UPDATE private.delayed_children SET actor=users[1],state=state||'{"turnIndex":0,"phase":"roll"}' WHERE id=child;
  failed:=false;
  BEGIN PERFORM pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_turn(''async'',%L,%L,%L,''{"type":"double"}'')',child,before_revision,gen_random_uuid()));
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'backgammon:illegal_action' THEN RAISE;END IF;failed:=true;END;
  PERFORM pg_temp.backgammon_assert(failed,'no Async doubling');
  IF draw_i=1 THEN
   UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '73 hours' WHERE id=child;
   PERFORM private.bg_recover();PERFORM private.bg_recover();
   v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.backgammon_turn(''async'',%L)',child));
   PERFORM pg_temp.backgammon_assert(v->>'reason'='timeout' AND v->'settlement'=jsonb_build_object(users[1],-5,users[2],5),'timeout at one stake');
  ELSE
   b[23]:=0;b[6]:=-15;
   UPDATE private.delayed_children SET state=state||jsonb_build_object('board',b,'phase','rolled','dice',ARRAY[2,1]) WHERE id=child;
   request_sql:=format('SELECT public.backgammon_turn(''async'',%L,%L,%L,''{"type":"play","steps":[[1,0,2]]}'')',child,before_revision,gen_random_uuid());
   PERFORM pg_temp.backgammon_rpc(users[1],request_sql);
   v:=pg_temp.backgammon_rpc(users[1],request_sql);
   PERFORM pg_temp.backgammon_assert((v->>'replayed')::boolean AND v->'settlement'=jsonb_build_object(users[1],15,users[2],-15),'3x replay');
  END IF;
  PERFORM pg_temp.backgammon_assert(NOT EXISTS(SELECT FROM public.player_transactions WHERE source_game_id=parent),'provisional only');
  v:=pg_temp.backgammon_rpc(users[1],format('SELECT public.delayed_reviews(%L)',child));
  PERFORM pg_temp.backgammon_assert((v#>>'{events,0,receipt,organizerDelta}')::int=CASE WHEN draw_i=1 THEN -5 ELSE 15 END,'canonical review preserves signed outcome');
  PERFORM private.delayed_record_outcome(sibling,other_rev,'normal',users[2-draw_i],'{}');
  PERFORM private.delayed_record_outcome(sibling,other_rev,'normal',users[2-draw_i],'{}');
  SET CONSTRAINTS ALL IMMEDIATE;SET CONSTRAINTS ALL DEFERRED;
  PERFORM pg_temp.backgammon_assert((SELECT count(*)=2 AND sum(organizer_delta)=8*(1-draw_i) AND sum(organizer_delta+opponent_delta)=0 FROM private.delayed_outcomes WHERE match_id=parent),'one balanced result per game');
  IF mode_i=1 THEN PERFORM pg_temp.backgammon_assert((SELECT coalesce(sum(amount),0)=0 AND coalesce(sum(abs(amount)),0)=16*(1-draw_i) FROM public.player_transactions WHERE source_game_id=parent AND transaction_type='SessionResult'),'net mixed ledger');END IF;
 END LOOP;END LOOP;
END $proof$;
SELECT 'PASS: both money modes, live gammon, mixed Async win, timeout, tie, replay, canonical settlement, rollback, recovery' result;
