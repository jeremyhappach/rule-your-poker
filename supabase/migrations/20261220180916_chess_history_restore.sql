-- History restore uses the current authoritative line only. Immutable request,
-- settlement and audit records are never sources of playable future moves.
ALTER TABLE private.board_undo_audits
 ADD COLUMN restore_ply integer,
 ALTER COLUMN frame_id DROP NOT NULL,
 ADD CONSTRAINT board_restore_point CHECK (
  (frame_id IS NOT NULL AND restore_ply IS NULL) OR
  (game_type='chess' AND restore_ply IS NOT NULL AND restore_ply>=0 AND frame_id IS NULL)
 );

-- A frame contains the precise capture inventory (including revived pieces)
-- and time-bank consumption immediately AFTER the move. Pre-checkpoint games
-- retain the same facts in the ordered request receipts and capture events.
CREATE FUNCTION private.chess_restore_position(s jsonb, target integer, request_id uuid, at_ms bigint, money boolean)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 id_i uuid:=(s#>>'{identity,dealerGameId}')::uuid;
 mode_i text:=s->>'mode';
 length_i integer:=jsonb_array_length(s->'moves');
 line jsonb; history jsonb; board text; side integer;
 saved jsonb; banks_i jsonb; captures jsonb:='{"w":[],"b":[]}';
 i integer:=0; event jsonb; rec record; intent jsonb; player text; color text; idx integer;
 timed boolean; duration bigint;
BEGIN
 IF target IS NULL OR target<0 OR length_i IS NULL OR target>length_i OR
    (target=length_i AND NOT coalesce(s->>'phase'='complete' AND s->>'reason' IN ('resignation','timeout'),false))
 THEN RAISE EXCEPTION 'chess:invalid_restore_point';END IF;
 SELECT coalesce(jsonb_agg(x ORDER BY n),'[]') INTO line FROM jsonb_array_elements(s->'moves') WITH ORDINALITY a(x,n) WHERE n<=target;
 SELECT jsonb_agg(x ORDER BY n) INTO history FROM jsonb_array_elements(s->'positions') WITH ORDINALITY a(x,n) WHERE n<=target+1;
 board:=CASE WHEN target=0 THEN s->>'initialFen' ELSE line#>>'{-1,fen}' END;
 side:=CASE split_part(board,' ',2) WHEN 'w' THEN 0 WHEN 'b' THEN 1 END;
 IF side IS NULL OR jsonb_array_length(history) IS DISTINCT FROM target+1 OR
    (history->>-1) IS NULL OR split_part(history->>-1,'|',1) IS DISTINCT FROM array_to_string((string_to_array(board,' '))[1:4],' ') OR
    (target>0 AND (line#>>'{-1,ply}')::int IS DISTINCT FROM target)
 THEN RAISE EXCEPTION 'chess:unverified_history';END IF;
 SELECT jsonb_object_agg(p->>'id','[]'::jsonb) INTO banks_i FROM jsonb_array_elements(s->'players') p;
 IF target>0 THEN
  SELECT after_state INTO saved FROM private.board_undo_frames
   WHERE mode=mode_i AND game_type='chess' AND match_id=id_i AND kind='move'
    AND after_state->'moves'=line AND after_state->'positions'=history
    AND after_state->>'phase'='playing' AND after_state->>'fen'=board
   ORDER BY revision DESC LIMIT 1;
  IF FOUND THEN
   banks_i:=saved->'banks';captures:=saved->'captured';
  ELSE
   -- Only a verified prefix may be used. Never guess which promotion
   -- consumed a captured piece, or charge a bank used after the target.
   FOR rec IN SELECT actor,fingerprint->'intent' action FROM private.chess_requests
    WHERE mode=mode_i AND match_id=id_i AND fingerprint#>>'{intent,type}' IN ('bank','move')
    ORDER BY (fingerprint->>'revision')::bigint LOOP
    event:=line->i;intent:=rec.action;color:=event->>'color';
    idx:=CASE color WHEN 'w' THEN 0 WHEN 'b' THEN 1 END;
    player:=s->'players'->idx->>'id';
    IF idx IS NULL OR rec.actor::text IS DISTINCT FROM
       (CASE WHEN s->'players'->idx->>'isBot'='true' THEN player ELSE s->'players'->idx->>'userId' END)
    THEN RAISE EXCEPTION 'chess:unverified_history';END IF;
    IF intent->>'type'='bank' THEN
     banks_i:=jsonb_set(banks_i,ARRAY[player],(banks_i->player)||jsonb_build_array(intent->'slot'));
     CONTINUE;
    END IF;
    i:=i+1;
    IF (event->>'ply')::int IS DISTINCT FROM i OR
       (intent->>'from',intent->>'to',intent->>'promotion') IS DISTINCT FROM (event->>'from',event->>'to',event->>'promotion')
    THEN RAISE EXCEPTION 'chess:unverified_history';END IF;
    IF intent->>'reviveId' IS NOT NULL THEN
     SELECT n-1 INTO STRICT idx FROM jsonb_array_elements(captures->color) WITH ORDINALITY a(x,n)
      WHERE x->>'id'=intent->>'reviveId' AND x->>'type'=event->>'promotion';
     captures:=jsonb_set(captures,ARRAY[color],(captures->color)-idx);
    END IF;
    IF event ? 'capture' THEN
     color:=event#>>'{capture,color}';
     captures:=jsonb_set(captures,ARRAY[color],(captures->color)||jsonb_build_array(
      jsonb_build_object('id',id_i::text||':'||i,'type',event#>>'{capture,piece}')));
    END IF;
    EXIT WHEN i=target;
   END LOOP;
   IF i<>target THEN RAISE EXCEPTION 'chess:unverified_history';END IF;
  END IF;
 END IF;
 -- Keep the admitted identity, rules and any later timing policy correction.
 -- The opponent has not yet opened an Async turn immediately after a move.
 timed:=money AND private.chess_play_timer_enabled(s);
 duration:=CASE WHEN mode_i='async' AND money THEN 259200000 WHEN timed THEN (s#>>'{rules,turnMs}')::bigint ELSE 0 END;
 s:=(s-ARRAY['reason','terminal','movePresentation','pauseRequest'])||jsonb_build_object(
   'adminUndoId',request_id,'restorePly',target,'moves',line,'positions',history,'fen',board,
   'turn',target+1,'turnIndex',side,'captured',captures,'banks',banks_i,
   'phase','playing','winnerIds','[]'::jsonb,
   'scores',(SELECT jsonb_object_agg(p->>'id',0) FROM jsonb_array_elements(s->'players') p),
   'opened',mode_i='live' OR NOT money,'clockDuration',duration,'turnStartedAt',at_ms,
   'deadline',CASE WHEN duration>0 THEN at_ms+duration END);
 RETURN CASE WHEN money THEN s ELSE private.chess_untimed_state(s) END;
END $$;
REVOKE ALL ON FUNCTION private.chess_restore_position(jsonb,integer,uuid,bigint,boolean) FROM PUBLIC,anon,authenticated,service_role;

-- The original UI and its APIs now serve Words exclusively.

CREATE OR REPLACE FUNCTION public.admin_board_undo_info(p_mode text,p_game text,p_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=private.board_undo_authorize();r jsonb;f private.board_undo_frames;reason_i text;
BEGIN
 IF p_game IS DISTINCT FROM 'ptown-words' THEN RAISE EXCEPTION 'board_undo:words_only';END IF;
 r:=private.board_undo_row(p_mode,p_game,p_id);
 SELECT * INTO f FROM private.board_undo_frames WHERE mode=p_mode AND game_type=p_game AND match_id=p_id ORDER BY revision DESC LIMIT 1;
 IF f.id IS NULL THEN reason_i:='Saved state unavailable for this older move.';
 ELSIF EXISTS(SELECT FROM private.board_undo_audits WHERE frame_id=f.id) THEN reason_i:='This move has already been undone.';
 ELSIF f.kind<>'timeout' AND f.actor=who THEN reason_i:='The last move was your own move.';
 ELSIF r#>'{state,moves}' IS DISTINCT FROM f.after_state->'moves' OR r#>'{state,turn}' IS DISTINCT FROM f.after_state->'turn'
  OR r#>'{state,phase}' IS DISTINCT FROM f.after_state->'phase' OR r#>'{state,reason}' IS DISTINCT FROM f.after_state->'reason' THEN reason_i:='The match has advanced beyond this checkpoint.';
 ELSIF p_mode='live' AND EXISTS(SELECT FROM public.dealer_games d WHERE d.session_id=f.session_id AND d.id<>f.match_id AND d.created_at>(SELECT created_at FROM public.dealer_games WHERE id=f.match_id)) THEN reason_i:='A later game has started in this session.';
 END IF;
 RETURN jsonb_build_object('available',reason_i IS NULL,'reason',reason_i,'revision',(r->>'revision')::bigint,'kind',f.kind,'sessionId',coalesce(r->>'game_id',r->>'match_id'));
END $$;
REVOKE ALL ON FUNCTION public.admin_board_undo_info(text,text,uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.admin_board_undo_info(text,text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_board_undo_matches(p_session uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM private.board_undo_authorize();
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'game',game)),'[]') FROM (
  SELECT dealer_game_id id,'ptown-words' game FROM private.ptown_words_matches WHERE game_id=p_session
 ) x);
END $$;
REVOKE ALL ON FUNCTION public.admin_board_undo_matches(uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.admin_board_undo_matches(uuid) TO authenticated;
-- Both entry points use one financial reversal, correction and re-settlement path.
CREATE FUNCTION private.apply_board_correction(p_request uuid,p_mode text,p_game text,p_id uuid,p_revision bigint,p_ply integer)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE who uuid:=private.board_undo_authorize();r jsonb;restored jsonb;s jsonb;info jsonb;
 f private.board_undo_frames;prior private.board_undo_audits;g public.games;oldg public.games;oldr public.rounds;
 c private.delayed_children;m private.delayed_matches;o private.delayed_outcomes;sett private.delayed_settlements;
 result_i public.game_results;batch_i public.gameplay_transfer_batches;entry public.player_transactions;
 inverse_i jsonb;reversals uuid[]:='{}';financial_i jsonb:='{}';account_i jsonb:='[]';reply jsonb;
 generation_i integer;at_i timestamptz:=clock_timestamp();at_ms bigint;remaining_i bigint;financial_id uuid;
 expiry_i timestamptz;started_i boolean;net_i jsonb;
BEGIN
 IF p_request IS NULL OR p_revision IS NULL THEN RAISE EXCEPTION 'board_undo:request_required';END IF;
 PERFORM pg_advisory_xact_lock(731907241);
 SELECT * INTO prior FROM private.board_undo_audits WHERE id=p_request;
 IF FOUND THEN
  IF (prior.actor,prior.mode,prior.game_type,prior.match_id,prior.expected_revision,prior.restore_ply) IS DISTINCT FROM (who,p_mode,p_game,p_id,p_revision,p_ply) THEN RAISE EXCEPTION 'board_undo:request_conflict';END IF;
  RETURN jsonb_build_object('outcome','already_undone','sessionId',prior.session_id,'revision',(prior.restored_row->>'revision')::bigint);
 END IF;
 r:=private.board_undo_row(p_mode,p_game,p_id);
 IF p_mode='async' THEN
  IF p_game='chess' THEN
   -- A concurrent terminal move can still need the shared advisory lock.
   -- Never wait behind it while holding the exclusive correction lock.
   SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=(r->>'match_id')::uuid FOR UPDATE NOWAIT;
   IF m.status NOT IN ('active','settled') THEN RAISE EXCEPTION 'board_undo:match_unavailable';END IF;
  ELSE
   SELECT * INTO STRICT m FROM private.delayed_matches WHERE id=(r->>'match_id')::uuid FOR UPDATE;
  END IF;
  SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_id FOR UPDATE;r:=to_jsonb(c);
  IF private.delayed_held(m.id) OR EXISTS(SELECT FROM private.delayed_removals WHERE match_id=m.id) THEN RAISE EXCEPTION 'board_undo:match_unavailable';END IF;
 ELSE
  PERFORM 1 FROM public.rounds WHERE id=(r->>'round_id')::uuid FOR UPDATE;
  SELECT * INTO STRICT g FROM public.games WHERE id=(r->>'game_id')::uuid FOR UPDATE;
  IF p_game='chess' THEN PERFORM 1 FROM private.chess_matches WHERE dealer_game_id=p_id FOR UPDATE;
  ELSE PERFORM 1 FROM private.ptown_words_matches WHERE dealer_game_id=p_id FOR UPDATE;END IF;
  r:=private.board_undo_row(p_mode,p_game,p_id);
 END IF;
 IF (r->>'revision')::bigint<>p_revision THEN RAISE EXCEPTION 'board_undo:match_changed';END IF;
 IF p_game='chess' THEN
  at_i:=date_trunc('milliseconds',clock_timestamp());
  at_ms:=floor(extract(epoch FROM at_i)*1000);
  f.session_id:=coalesce(m.id,g.id);
  IF (r#>>'{state,identity,dealerGameId}')::uuid IS DISTINCT FROM p_id OR
     (r#>>'{state,identity,sessionId}')::uuid IS DISTINCT FROM f.session_id OR
     r#>>'{state,mode}' IS DISTINCT FROM p_mode THEN RAISE EXCEPTION 'chess:identity';END IF;
  s:=private.chess_restore_position(r->'state',p_ply,p_request,at_ms,coalesce(m.real_money,g.real_money));
  restored:=r||jsonb_build_object('state',s,'revision',p_revision+1);
  IF p_mode='async' THEN
   restored:=restored||jsonb_build_object('terminal',false,'segment',c.segment+1,'actor',s->'players'->(s->>'turnIndex')::int->'id',
    'available_at',CASE WHEN m.real_money THEN at_i END,
    'last_call_at',CASE WHEN m.real_money THEN at_i+interval '48 hours' END,
    'expires_at',CASE WHEN m.real_money THEN at_i+interval '72 hours' END,
    'started_at',NULL,'gameplay_due_at',NULL);
  ELSE
   IF g.current_game_uuid IS NOT NULL AND g.current_game_uuid<>p_id OR EXISTS(
    SELECT FROM public.dealer_games d WHERE d.session_id=g.id AND d.id<>p_id
      AND d.created_at>=(SELECT created_at FROM public.dealer_games WHERE id=p_id))
   THEN RAISE EXCEPTION 'board_undo:later_game';END IF;
   PERFORM 1 FROM public.players WHERE game_id=g.id ORDER BY id FOR UPDATE;
   IF (SELECT count(*) FROM public.players p JOIN jsonb_array_elements(s->'players') x
     ON p.id=(x->>'id')::uuid AND p.user_id=(x->>'userId')::uuid
     WHERE p.game_id=g.id AND p.status NOT IN ('left','observer') AND p.position IS NOT NULL)<>2
   THEN RAISE EXCEPTION 'board_undo:participant_left';END IF;
   -- Chess always owns one betting round. The dealer belongs to the original
   -- dealer game even if continuation has already rotated the session dealer.
   oldg:=g;oldg.current_round:=1;oldg.total_hands:=1;oldg.last_round_result:=NULL;
   SELECT p.position INTO STRICT oldg.dealer_position FROM public.dealer_games dg
    JOIN public.players p ON p.game_id=dg.session_id AND p.user_id=dg.dealer_user_id
    WHERE dg.id=p_id AND dg.session_id=g.id AND p.position IS NOT NULL;
   SELECT * INTO STRICT oldr FROM public.rounds WHERE id=(r->>'round_id')::uuid AND dealer_game_id=p_id AND game_id=g.id;
   oldr.status:='betting';oldr.current_turn_position:=NULL;
   remaining_i:=(s->>'deadline')::bigint-at_ms;
  END IF;
 ELSE
  info:=public.admin_board_undo_info(p_mode,p_game,p_id);
  IF NOT (info->>'available')::boolean THEN RAISE EXCEPTION 'board_undo:%',info->>'reason';END IF;
  SELECT * INTO STRICT f FROM private.board_undo_frames WHERE mode=p_mode AND game_type=p_game AND match_id=p_id ORDER BY revision DESC LIMIT 1;
  at_ms:=floor(extract(epoch FROM at_i)*1000);
  s:=f.before_row->'state';
  -- Rebase remaining turn time, not an old wall-clock timestamp. A timeout
  -- restores one standard turn window; untimed games retain null deadlines.
  remaining_i:=CASE WHEN s->>'deadline' IS NULL THEN NULL WHEN f.kind='timeout' THEN
   coalesce((s->>'clockDuration')::bigint,(s#>>'{rules,turnMs}')::bigint)
   ELSE greatest(0,(s->>'deadline')::bigint-coalesce((f.before_row->>'paused_at')::bigint,floor(extract(epoch FROM f.created_at)*1000)::bigint)) END;
  s:=(s-ARRAY['terminal','movePresentation'])||jsonb_build_object('adminUndoId',p_request,'deadline',CASE WHEN remaining_i IS NOT NULL THEN at_ms+remaining_i END);
  IF s ? 'turnStartedAt' THEN s:=s||jsonb_build_object('turnStartedAt',at_ms);END IF;
  restored:=f.before_row||jsonb_build_object('state',s,'revision',p_revision+1);
  IF p_mode='async' THEN
   started_i:=f.before_row->>'started_at' IS NOT NULL;
   expiry_i:=CASE WHEN f.before_row->>'expires_at' IS NOT NULL THEN at_i+CASE WHEN f.kind='timeout' THEN interval '72 hours' ELSE greatest(interval '0 seconds',(f.before_row->>'expires_at')::timestamptz-f.created_at) END END;
   IF NOT started_i AND expiry_i IS NOT NULL OR c.config->>'version'='ptown-words/3' THEN
    s:=s||jsonb_build_object('deadline',floor(extract(epoch FROM expiry_i)*1000)::bigint);
    restored:=restored||jsonb_build_object('state',s);
   END IF;
   restored:=restored||jsonb_build_object('terminal',false,'segment',c.segment+1,'actor',s->'players'->(s->>'turnIndex')::int->'id',
    'available_at',expiry_i-interval '72 hours','last_call_at',expiry_i-interval '24 hours','expires_at',expiry_i,
    'started_at',CASE WHEN started_i THEN at_i END,
    'gameplay_due_at',CASE WHEN remaining_i IS NOT NULL AND started_i THEN to_timestamp((at_ms+remaining_i)/1000.0) END);
  END IF;
 END IF;
 IF p_mode='async' THEN
  SELECT * INTO o FROM private.delayed_current_outcomes WHERE child_id=c.id;
  SELECT * INTO sett FROM private.delayed_current_settlements WHERE match_id=m.id;
  IF sett.match_id IS NOT NULL THEN
   financial_id:=sett.game_id;
   SELECT * INTO result_i FROM public.game_results WHERE id=sett.result_id;
   SELECT * INTO batch_i FROM public.gameplay_transfer_batches WHERE game_id=sett.game_id AND dealer_game_id=sett.dealer_game_id AND reason='win' AND result_i.pot_won>0 ORDER BY cursor DESC LIMIT 1;
  END IF;
 ELSE
  IF p_game='ptown-words' THEN
   oldg:=jsonb_populate_record(NULL::public.games,f.session_before);oldr:=jsonb_populate_record(NULL::public.rounds,f.round_before);
  END IF;
  IF EXISTS(SELECT FROM public.players p WHERE p.game_id=g.id AND p.id IN(SELECT (x->>'id')::uuid FROM jsonb_array_elements(s->'players')x) AND (p.status='left' OR p.position IS NULL)) THEN RAISE EXCEPTION 'board_undo:participant_left';END IF;
  SELECT * INTO result_i FROM public.game_results WHERE dealer_game_id=p_id AND settlement_key=CASE p_game WHEN 'chess' THEN 'chess_terminal' ELSE 'ptown_words_terminal' END;
  IF result_i.id IS NOT NULL THEN
   financial_id:=g.id;
   SELECT * INTO batch_i FROM public.gameplay_transfer_batches WHERE game_id=g.id AND dealer_game_id=p_id AND reason='win' AND result_i.pot_won>0 ORDER BY cursor DESC LIMIT 1;
  END IF;
  restored:=restored||jsonb_build_object('settlement',NULL,'finished',false,'paused_at',CASE WHEN g.is_paused THEN at_ms END);
  -- Restore only this game's lifecycle; never overwrite a later dealer game.
  UPDATE public.games SET admin_board_undo_id=p_request,status='in_progress',game_type=p_game,current_game_uuid=p_id,current_round=oldg.current_round,
   total_hands=oldg.total_hands,dealer_position=oldg.dealer_position,config_complete=true,
   session_ended_at=NULL,game_over_at=NULL,last_round_result=oldg.last_round_result,
   pending_session_end=oldg.pending_session_end,awaiting_next_round=false,config_deadline=NULL,ante_decision_deadline=NULL WHERE id=g.id;
 END IF;
 IF p_game='chess' AND (
  (p_mode='live' AND (r->>'settlement' IS NOT NULL) IS DISTINCT FROM (result_i.id IS NOT NULL)) OR
  (p_mode='async' AND (c.terminal IS DISTINCT FROM (o.child_id IS NOT NULL) OR
    (m.status='settled') IS DISTINCT FROM (sett.match_id IS NOT NULL))) OR
  (financial_id IS NOT NULL AND result_i.id IS NULL)) THEN RAISE EXCEPTION 'board_undo:financial_receipt_unavailable';END IF;
 IF financial_id IS NOT NULL THEN
  IF result_i.pot_won>0 AND batch_i.id IS NULL THEN RAISE EXCEPTION 'board_undo:financial_receipt_unavailable';END IF;
  IF batch_i.id IS NOT NULL THEN
   SELECT jsonb_object_agg(id,amount) INTO net_i FROM (SELECT id,sum(amount) amount FROM (
    SELECT t#>>'{from,playerId}' id,-(t->>'amount')::int amount FROM jsonb_array_elements(batch_i.transfers)t
    UNION ALL SELECT t#>>'{to,playerId}',(t->>'amount')::int FROM jsonb_array_elements(batch_i.transfers)t
   ) x GROUP BY id HAVING sum(amount)<>0) n;
   IF EXISTS(SELECT FROM jsonb_each_text(result_i.player_chip_changes) x WHERE x.value::int<>coalesce((net_i->>x.key)::int,0))
    OR EXISTS(SELECT FROM jsonb_each_text(net_i) x WHERE x.value::int<>coalesce((result_i.player_chip_changes->>x.key)::int,0)) THEN RAISE EXCEPTION 'board_undo:financial_receipt_mismatch';END IF;
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') INTO account_i FROM public.player_transactions t
   WHERE source_game_id=financial_id AND transaction_type='SessionResult' AND NOT EXISTS(SELECT FROM public.player_transactions v WHERE v.reversal_of=t.id);
  FOR entry IN SELECT * FROM public.player_transactions WHERE id IN(SELECT (x->>'id')::uuid FROM jsonb_array_elements(account_i)x) ORDER BY profile_id FOR UPDATE LOOP
   reply:=public.admin_reverse_account_entry(gen_random_uuid(),entry.id,CASE WHEN p_game='chess' THEN 'Admin Chess History restore ' ELSE 'Admin undo of ptown-words move or timeout ' END||p_request);
   reversals:=array_append(reversals,(reply->>'id')::uuid);
  END LOOP;
  IF batch_i.id IS NOT NULL THEN
   IF batch_i.unmatched_deltas<>'{}'::jsonb THEN RAISE EXCEPTION 'board_undo:unbalanced_original';END IF;
   SELECT jsonb_agg(jsonb_build_object('from',t->'to','to',t->'from','amount',t->'amount') ORDER BY n DESC) INTO inverse_i FROM jsonb_array_elements(batch_i.transfers) WITH ORDINALITY x(t,n);
   IF jsonb_array_length(inverse_i)>0 THEN PERFORM public.settle_gameplay_chip_transfers(financial_id,inverse_i,'transfer');END IF;
  END IF;
 END IF;
 financial_i:=jsonb_build_object('result',to_jsonb(result_i),'batch',to_jsonb(batch_i),'accountEntries',account_i,'settlement',to_jsonb(sett),'outcome',to_jsonb(o));
 INSERT INTO private.board_undo_audits(id,frame_id,restore_ply,actor,mode,game_type,match_id,session_id,expected_revision,before_row,restored_row,financial_before,reversal_ids)
 VALUES(p_request,f.id,p_ply,who,p_mode,p_game,p_id,f.session_id,p_revision,r,restored,financial_i,reversals);
 IF p_mode='async' THEN
  -- Use the established correction generation so original financial receipts
  -- remain available for audit and the next completion settles afresh.
  SELECT coalesce(max(generation),0)+1 INTO generation_i FROM private.delayed_corrections WHERE match_id=m.id;
  INSERT INTO private.delayed_corrections(id,child_id,match_id,actor,reason,fingerprint,before_child,restored_child,before_parent,original_outcome,original_settlement,reversal_ids,financial_game_id,transaction_id,executor_role,created_at,generation)
  VALUES(p_request,c.id,m.id,who,CASE WHEN p_game='chess' THEN 'Admin Chess History restore' ELSE 'Admin board undo' END,jsonb_build_object('boardUndo',true,'turn',s->'turn'),r,restored,to_jsonb(m),coalesce(to_jsonb(o),'{}'),coalesce(to_jsonb(sett),'{}'),reversals,gen_random_uuid(),txid_current(),session_user,at_i,generation_i);
  c:=jsonb_populate_record(NULL::private.delayed_children,restored);
  UPDATE private.delayed_children SET state=c.state,revision=c.revision,actor=c.actor,segment=c.segment,terminal=false,
   available_at=c.available_at,last_call_at=c.last_call_at,expires_at=c.expires_at,started_at=c.started_at,gameplay_due_at=c.gameplay_due_at WHERE id=p_id;
  UPDATE private.delayed_matches SET status='active',settled_at=NULL,revision=revision+1 WHERE id=m.id;
  PERFORM private.delayed_notify(m.id);
 ELSE
  IF result_i.id IS NOT NULL THEN
   -- Retain a clearly marked, zero-net historical result; its exact original is
   -- in the immutable audit. The terminal key is free for the next completion.
   UPDATE public.game_results SET settlement_key=settlement_key||':undone:'||p_request,
    winner_player_id=NULL,winner_username='Undone by admin',winning_hand_description=CASE WHEN p_game='chess' THEN 'Chess History restore ' ELSE 'Admin undo ' END||p_request,
    pot_won=0,player_chip_changes='{}',is_chopped=true WHERE id=result_i.id;
  END IF;
  UPDATE public.rounds SET status=oldr.status,decision_deadline=CASE WHEN remaining_i IS NOT NULL THEN to_timestamp((at_ms+remaining_i)/1000.0) END,current_turn_position=oldr.current_turn_position WHERE id=oldr.id;
  IF p_game='chess' THEN UPDATE private.chess_matches SET state=s,revision=p_revision+1,settlement=NULL,finished=false,paused_at=(restored->>'paused_at')::bigint WHERE dealer_game_id=p_id;
  ELSE UPDATE private.ptown_words_matches SET state=s,revision=p_revision+1,settlement=NULL,finished=false,paused_at=(restored->>'paused_at')::bigint WHERE dealer_game_id=p_id;END IF;
  UPDATE public.session_player_snapshots ss SET chips=p.chips,created_at=at_i FROM public.players p WHERE ss.dealer_game_id=p_id AND ss.player_id=p.id;
 END IF;
 RETURN jsonb_build_object('outcome','undone','sessionId',f.session_id,'revision',p_revision+1,'reversalIds',reversals);
END $$;

REVOKE ALL ON FUNCTION private.apply_board_correction(uuid,text,text,uuid,bigint,integer) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.admin_board_undo(p_request uuid,p_mode text,p_game text,p_id uuid,p_revision bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_game IS DISTINCT FROM 'ptown-words' THEN RAISE EXCEPTION 'board_undo:words_only';END IF;
 RETURN private.apply_board_correction(p_request,p_mode,p_game,p_id,p_revision,NULL);
END $$;

CREATE FUNCTION public.admin_restore_chess(p_request uuid,p_mode text,p_id uuid,p_revision bigint,p_ply integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM private.board_undo_authorize();
 IF p_ply IS NULL OR p_mode IS NULL OR p_mode NOT IN ('live','async') OR p_id IS NULL THEN
  RAISE EXCEPTION 'chess:invalid_restore_point';
 END IF;
 RETURN private.apply_board_correction(p_request,p_mode,'chess',p_id,p_revision,p_ply);
END $$;
REVOKE ALL ON FUNCTION public.admin_restore_chess(uuid,text,uuid,bigint,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_restore_chess(uuid,text,uuid,bigint,integer) TO authenticated;

-- Read-only final positions. Membership comes from the immutable game roster,
-- so standing up or ending a session does not erase a participant's history.
CREATE OR REPLACE FUNCTION public.chess_history(p_mode text,p_match uuid DEFAULT NULL,p_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid(); answer jsonb;
BEGIN
 IF who IS NULL THEN RAISE EXCEPTION 'chess:authentication_required' USING ERRCODE='42501';END IF;
 IF p_mode NOT IN ('live','async') OR p_mode IS NULL OR (p_match IS NULL AND p_id IS NULL) THEN RAISE EXCEPTION 'chess:invalid_history_request';END IF;
 WITH saved AS (
  SELECT m.dealer_game_id id,m.game_id session_id,m.state,m.revision,
   (m.state#>>'{terminal,startedAt}')::bigint completed_at
  FROM private.chess_matches m
  WHERE p_mode='live' AND m.settlement IS NOT NULL AND m.state->>'phase'='complete'
   AND (p_match IS NULL OR m.game_id=p_match) AND (p_id IS NULL OR m.dealer_game_id=p_id)
  UNION ALL
  SELECT c.id,c.match_id,c.state,c.revision,floor(extract(epoch FROM o.completed_at)*1000)::bigint
  FROM private.delayed_children c JOIN private.delayed_current_outcomes o ON o.child_id=c.id
  WHERE p_mode='async' AND c.game_type='chess' AND c.terminal AND c.state->>'phase'='complete'
   AND (p_match IS NULL OR c.match_id=p_match) AND (p_id IS NULL OR c.id=p_id)
 ), allowed AS (
  SELECT s.*,p->>'id' viewer_id FROM saved s
  CROSS JOIN LATERAL jsonb_array_elements(s.state->'players') p
  WHERE p->>'userId'=who::text AND coalesce((p->>'isBot')::boolean,false)=false
  ORDER BY s.completed_at DESC,s.id DESC LIMIT 50
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'sessionId',session_id,'completedAt',completed_at,
  'state',state||jsonb_build_object('viewerId',viewer_id,'revision',revision)) ORDER BY completed_at DESC,id DESC),'[]'::jsonb) INTO answer FROM allowed;
 RETURN answer;
END $$;
REVOKE ALL ON FUNCTION public.chess_history(text,uuid,uuid) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.chess_history(text,uuid,uuid) TO authenticated;
COMMENT ON FUNCTION public.chess_history(text,uuid,uuid) IS 'Participant-only current completed Chess positions; does not load/sync gameplay or settle/continue sessions.';
