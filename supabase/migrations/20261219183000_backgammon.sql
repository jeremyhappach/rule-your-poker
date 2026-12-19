-- Backgammon / 1. Install with both admission paths closed. No existing match is rewritten.
SET LOCAL lock_timeout='4s';
CREATE TABLE private.backgammon_release(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false, admission_enabled boolean NOT NULL DEFAULT false,
 async_enabled boolean NOT NULL DEFAULT false, real_qualified boolean NOT NULL DEFAULT false
);
INSERT INTO private.backgammon_release DEFAULT VALUES;
CREATE TABLE private.backgammon_matches(
 dealer_game_id uuid PRIMARY KEY REFERENCES public.dealer_games(id),
 game_id uuid NOT NULL REFERENCES public.games(id), round_id uuid NOT NULL REFERENCES public.rounds(id),
 state jsonb NOT NULL, stake integer NOT NULL CHECK(stake BETWEEN 1 AND 9999),
 revision bigint NOT NULL DEFAULT 1, settlement jsonb, finished boolean NOT NULL DEFAULT false
);
CREATE INDEX backgammon_finish_due ON private.backgammon_matches(((state#>>'{terminal,deadline}')::bigint))
 WHERE NOT finished AND settlement IS NOT NULL;
CREATE TABLE private.backgammon_requests(
 mode text NOT NULL CHECK(mode IN('live','async')), match_id uuid NOT NULL, request_id uuid NOT NULL,
 actor uuid NOT NULL, revision bigint NOT NULL, intent jsonb NOT NULL,
 PRIMARY KEY(mode,match_id,request_id)
);
ALTER TABLE private.backgammon_release ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.backgammon_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.backgammon_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.backgammon_matches,private.backgammon_release,private.backgammon_requests FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.backgammon_rules() RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT '{"version":"backgammon/1","checkers":15,"liveCubeCap":4,"single":1,"gammon":2,"backgammon":3}'::jsonb
$$;
CREATE FUNCTION private.backgammon_actor_allowed(actor uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT FROM public.profiles WHERE id=actor AND is_active) AND private.account_enabled(actor)
$$;
CREATE FUNCTION public.backgammon_capabilities(p_session_id uuid DEFAULT NULL)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('version',1,'session_id',p_session_id,'user_id',auth.uid(),
  'enabled',private.backgammon_actor_allowed(auth.uid()) AND r.enabled AND r.admission_enabled
  AND (p_session_id IS NULL OR EXISTS(SELECT FROM public.games WHERE id=p_session_id AND (NOT real_money OR r.real_qualified))))
 FROM private.backgammon_release r WHERE r.singleton
$$;

-- In mover coordinates 1..24 are signed stacks. 25 and 26 count our and their bar.
-- A board is persisted in seat-zero coordinates. Rotation is an involution.
CREATE FUNCTION private.bg_flip(b int[]) RETURNS int[] LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT array_agg(-b[i] ORDER BY i DESC)||ARRAY[b[26],b[25]] FROM generate_series(1,24) i
$$;
CREATE FUNCTION private.bg_die() RETURNS int LANGUAGE plpgsql VOLATILE SET search_path='' AS $$
DECLARE n int;
BEGIN
 LOOP
  n:=get_byte(extensions.gen_random_bytes(1),0);
  IF n<252 THEN RETURN n%6+1;END IF;
 END LOOP;
END $$;

-- Each path is an ordered list of [from,to,die]. Zero means off.
-- A die with no legal use at this node may become playable after a different die.
CREATE FUNCTION private.bg_paths(b int[], dice int[], path jsonb DEFAULT '[]')
 RETURNS TABLE(steps jsonb,after_board int[]) LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 hi int:=24; lo int:=1; d int; src int; dest int; n int[]; rest int[]; moved boolean:=false;
BEGIN
 IF b[25]>0 THEN lo:=25;hi:=25;
 ELSE WHILE hi>0 AND b[hi]<=0 LOOP hi:=hi-1; END LOOP;
 END IF;
 IF hi>0 THEN
  FOR k IN 1..cardinality(dice) LOOP
   IF k>1 AND dice[k]=dice[1] THEN CONTINUE;END IF;
   d:=dice[k];rest:=dice[1:k-1]||dice[k+1:cardinality(dice)];
   FOR src IN lo..hi LOOP
    IF b[src]<=0 THEN CONTINUE;END IF;
    dest:=src-d;
    IF dest<=0 THEN
     IF hi>6 OR (dest<0 AND src<>hi) THEN CONTINUE;END IF;
     dest:=0;
    ELSIF b[dest]<-1 THEN CONTINUE;
    END IF;
    n:=b;n[src]:=n[src]-1;
    IF dest>0 THEN
     IF n[dest]=-1 THEN n[26]:=n[26]+1;n[dest]:=0;END IF;
     n[dest]:=n[dest]+1;
    END IF;
    moved:=true;
    RETURN QUERY SELECT * FROM private.bg_paths(n,rest,path||jsonb_build_array(ARRAY[src,dest,d]));
   END LOOP;
  END LOOP;
 END IF;
 IF NOT moved THEN steps:=path;after_board:=b;RETURN NEXT;END IF;
END $$;

CREATE FUNCTION private.bg_plays(b int[],dice int[]) RETURNS TABLE(steps jsonb,after_board int[])
 LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH paths AS (
  SELECT p.*,dense_rank() over(ORDER BY jsonb_array_length(p.steps) DESC,
   CASE WHEN jsonb_array_length(p.steps)=1 THEN (p.steps#>>'{0,2}')::int END DESC) AS priority
  FROM private.bg_paths(b,CASE WHEN dice[1]=dice[2] THEN dice||dice ELSE dice END) p
 )
 SELECT steps,after_board FROM paths WHERE priority=1 AND steps<>'[]'::jsonb
$$;
CREATE FUNCTION private.bg_win(b int[]) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE remaining int:=b[26]; trapped boolean:=b[26]>0;
BEGIN
 IF b[25]>0 THEN RETURN NULL;END IF;
 FOR i IN 1..24 LOOP
  IF b[i]>0 THEN RETURN NULL; END IF;
  remaining:=remaining-b[i]; trapped:=trapped OR (i<=6 AND b[i]<0);
 END LOOP;
 RETURN CASE WHEN remaining<15 THEN 'single' WHEN trapped THEN 'backgammon' ELSE 'gammon' END;
END $$;

CREATE FUNCTION private.bg_result(s jsonb,w int,reason text) RETURNS jsonb
 LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE winner text:=s#>>ARRAY['players',w::text,'id'];loser text:=s#>>ARRAY['players',(1-w)::text,'id'];
 units int:=(s->>'cube')::int*CASE WHEN reason='drop' THEN 1 ELSE (s->'rules'->>reason)::int END;
BEGIN
 IF units IS NULL OR units NOT BETWEEN 1 AND 12 THEN RAISE EXCEPTION 'backgammon:outcome';END IF;
 RETURN s||jsonb_build_object('phase','complete','reason',reason,'units',units,'winnerIds',jsonb_build_array(winner),
  'scores',jsonb_build_object(winner,units,loser,0),'plays','[]'::jsonb);
END $$;

CREATE FUNCTION private.bg_seed(seed jsonb,mode_i text) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE a int;b int;who int;board int[]:=ARRAY[-2,0,0,0,0,5,0,3,0,0,0,-5,5,0,0,0,-3,0,-5,0,0,0,0,2,0,0];
BEGIN
 IF jsonb_array_length(seed->'players') IS DISTINCT FROM 2 OR EXISTS(SELECT FROM jsonb_array_elements(seed->'players') p WHERE (p->>'isBot')::boolean OR p->>'userId' IS NULL)
 OR seed#>>'{players,0,userId}'=seed#>>'{players,1,userId}' OR seed->'rules' IS DISTINCT FROM private.backgammon_rules()
 THEN RAISE EXCEPTION 'backgammon:admission';END IF;
 LOOP a:=private.bg_die();b:=private.bg_die();EXIT WHEN a<>b;END LOOP;
 who:=CASE WHEN a>b THEN 0 ELSE 1 END;
 RETURN seed||jsonb_build_object('mode',mode_i,'board',board,'phase','rolled','opening',ARRAY[a,b],
  'turn',1,'turnIndex',who,'dice',ARRAY[a,b],'cube',1,'owner',NULL,'history','[]'::jsonb,
  'plays',(SELECT jsonb_agg(steps) FROM private.bg_plays(board,ARRAY[a,b])));
END $$;

-- The decision maker differs from the roller only while an offer is pending.
CREATE FUNCTION private.bg_actor(s jsonb) RETURNS int LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN s->>'phase'='offer' THEN 1-(s->>'turnIndex')::int ELSE (s->>'turnIndex')::int END
$$;

CREATE FUNCTION private.bg_reduce(s jsonb,intent jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 phase text:=s->>'phase'; action text:=intent->>'type'; who int:=(s->>'turnIndex')::int;
 cube int:=(s->>'cube')::int; b int[]; n int[]; dice int[]; plays jsonb; result text;
 event jsonb:=jsonb_build_object('turn',s->'turn','player',private.bg_actor(s),'type',action);
BEGIN
 IF s#>>'{rules,version}' IS DISTINCT FROM 'backgammon/1' OR action IS NULL OR
  intent IS DISTINCT FROM (CASE WHEN action='play' THEN jsonb_build_object('type',action,'steps',intent->'steps') ELSE jsonb_build_object('type',action) END)
 THEN RAISE EXCEPTION 'backgammon:invalid_intent';END IF;
 SELECT array_agg(x::int ORDER BY i) INTO b FROM jsonb_array_elements_text(s->'board') WITH ORDINALITY el(x,i);
 IF who=1 THEN b:=private.bg_flip(b);END IF;
 IF action IN ('double','take','drop') AND s->>'mode'='live' THEN
  IF action='double' AND phase='roll' AND cube<(s#>>'{rules,liveCubeCap}')::int AND coalesce((s->>'owner')::int,who)=who THEN
   s:=s||'{"phase":"offer"}'::jsonb;
  ELSIF action='take' AND phase='offer' THEN
   s:=s||jsonb_build_object('cube',2*cube,'owner',1-who,'phase','roll');
  ELSIF action='drop' AND phase='offer' THEN
   s:=private.bg_result(s,who,'drop');
  ELSE RAISE EXCEPTION 'backgammon:illegal_cube';END IF;
 ELSIF action='roll' AND phase='roll' THEN
  dice:=ARRAY[private.bg_die(),private.bg_die()];
  SELECT coalesce(jsonb_agg(steps),'[]') INTO plays FROM private.bg_plays(b,dice);
  event:=event||jsonb_build_object('dice',dice,'passed',plays='[]'::jsonb);
  IF plays='[]'::jsonb THEN
   s:=s||jsonb_build_object('turnIndex',1-who,'turn',(s->>'turn')::int+1);
  ELSE s:=s||jsonb_build_object('phase','rolled','dice',dice,'plays',plays);
  END IF;
 ELSIF action='play' AND phase='rolled' THEN
  SELECT array_agg(x::int ORDER BY i) INTO dice FROM jsonb_array_elements_text(s->'dice') WITH ORDINALITY el(x,i);
  SELECT after_board INTO n FROM private.bg_plays(b,dice) WHERE steps=intent->'steps';
  IF NOT FOUND THEN RAISE EXCEPTION 'backgammon:illegal_play';END IF;
  event:=event||jsonb_build_object('dice',dice,'steps',intent->'steps');
  s:=s||jsonb_build_object('board',CASE WHEN who=0 THEN n ELSE private.bg_flip(n) END,'dice','[]'::jsonb,'plays','[]'::jsonb);
  result:=private.bg_win(n);
  IF result IS NOT NULL THEN s:=private.bg_result(s,who,result);
  ELSE s:=s||jsonb_build_object('turnIndex',1-who,'turn',(s->>'turn')::int+1,'phase','roll'); END IF;
 ELSE RAISE EXCEPTION 'backgammon:illegal_action'; END IF;
 RETURN jsonb_set(s,'{history}',(s->'history')||event);
END $$;


CREATE OR REPLACE FUNCTION public.backgammon_configure(p_game_id uuid, p_dealer_player_id uuid, p_expected_dealer_position integer, p_game_type text, p_config jsonb, p_expected_config_deadline timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE g public.games; d public.players; dg public.dealer_games; r uuid:=gen_random_uuid(); actor uuid:=auth.uid();
 claim private.dealer_game_setup_commits; hash text; stake_i integer; people jsonb; s jsonb; result jsonb; setup_players jsonb;
BEGIN
 IF NOT private.backgammon_actor_allowed(actor) OR p_game_type IS DISTINCT FROM 'backgammon' THEN RAISE EXCEPTION 'backgammon:release_closed' USING ERRCODE='42501';END IF;
 SELECT * INTO STRICT g FROM public.games WHERE id=p_game_id FOR UPDATE;
 IF g.real_money IS DISTINCT FROM false AND NOT EXISTS(SELECT 1 FROM private.backgammon_release WHERE singleton AND real_qualified) THEN RAISE EXCEPTION 'backgammon:real_money_closed' USING ERRCODE='42501';END IF;
 SELECT * INTO STRICT d FROM public.players WHERE id=p_dealer_player_id AND game_id=g.id;
 IF d.user_id IS DISTINCT FROM actor OR d.is_bot THEN RAISE EXCEPTION 'backgammon:dealer_required' USING ERRCODE='42501';END IF;

 IF coalesce(p_config->>'ante_amount','') !~ '^[1-9][0-9]{0,3}$' OR p_expected_config_deadline IS NULL THEN RAISE EXCEPTION 'backgammon:config';END IF;stake_i:=(p_config->>'ante_amount')::integer;
 hash:=md5(jsonb_build_array(p_game_id,p_dealer_player_id,p_expected_dealer_position,p_config,p_expected_config_deadline)::text);
 SELECT * INTO claim FROM private.dealer_game_setup_commits WHERE game_id=g.id AND expected_config_deadline=p_expected_config_deadline AND expected_dealer_position=p_expected_dealer_position;
 IF FOUND THEN
  IF claim.request_hash<>hash THEN RAISE EXCEPTION 'backgammon:setup_replay_conflict';END IF;
  IF g.current_game_uuid IS DISTINCT FROM claim.dealer_game_id THEN RAISE EXCEPTION 'backgammon:setup_retired';END IF;
  RETURN claim.result||'{"outcome":"already_configured","deduped":true}'::jsonb;
 END IF;
 -- Admission controls creation only; existing setup retries and match authority remain live.
 IF NOT EXISTS(SELECT 1 FROM private.backgammon_release WHERE singleton AND enabled AND admission_enabled) THEN RAISE EXCEPTION 'backgammon:admission_closed' USING ERRCODE='42501';END IF;
 IF d.user_id<>actor OR d.is_bot OR d.sitting_out OR d.status<>'active' OR d.position<>p_expected_dealer_position
 OR g.dealer_position IS DISTINCT FROM p_expected_dealer_position OR g.status NOT IN ('game_selection','configuring')
 OR g.config_deadline IS DISTINCT FROM p_expected_config_deadline OR clock_timestamp()>g.config_deadline OR g.is_paused OR g.pending_session_end THEN RAISE EXCEPTION 'backgammon:setup_identity';END IF;
 PERFORM 1 FROM public.players WHERE game_id=g.id ORDER BY id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.players WHERE game_id=g.id AND status<>'left' AND NOT is_bot AND NOT private.backgammon_actor_allowed(user_id)) THEN RAISE EXCEPTION 'backgammon:tester_required' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.players WHERE game_id=g.id AND status='active' AND NOT sitting_out AND NOT waiting AND position IS NOT NULL AND NOT is_bot) THEN RAISE EXCEPTION 'backgammon:human_required';END IF;
 SELECT jsonb_agg(jsonb_build_object('id',p.id,'userId',p.user_id,'name',coalesce(pr.username,'Player'),'seat',p.position,'isBot',p.is_bot)
 ORDER BY CASE WHEN p.position<g.dealer_position THEN 0 ELSE 1 END,p.position DESC,p.id) INTO people
 FROM public.players p LEFT JOIN public.profiles pr ON pr.id=p.user_id WHERE p.game_id=g.id AND p.status='active' AND NOT p.sitting_out AND NOT p.waiting AND p.position IS NOT NULL;
 IF coalesce(jsonb_array_length(people),0) <>2 THEN RAISE EXCEPTION 'backgammon:player_count';END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(people) p WHERE (p->>'isBot')::boolean) THEN RAISE EXCEPTION 'backgammon:two_humans_required';END IF;
 IF coalesce(g.pot,0)<>0 THEN RAISE EXCEPTION 'backgammon:unfinished_pot';END IF;
 -- Established setup-authority handoff flags, scoped to this validated RPC.
 PERFORM set_config('app.cribbage_authoritative_write','on',true);
 PERFORM set_config('app.gin_rummy_authoritative_write','on',true);
 PERFORM set_config('app.three_five_seven_authoritative_write','on',true);
 PERFORM set_config('app.yahtzee_authoritative_write','on',true);
 IF g.game_type='farkle' THEN PERFORM private.farkle_claim_v1(g.id,g.current_game_uuid,NULL,'configure');END IF;
 INSERT INTO public.dealer_games(session_id,dealer_user_id,game_type,config) VALUES(g.id,actor,'backgammon',jsonb_build_object('ante_amount',stake_i,'rules',private.backgammon_rules())) RETURNING * INTO dg;
 UPDATE public.players SET ante_decision=CASE WHEN id=p_dealer_player_id THEN 'ante_up' ELSE NULL END,current_decision=NULL,decision_locked=false,auto_fold=false WHERE game_id=g.id AND id IN(SELECT (p->>'id')::uuid FROM jsonb_array_elements(people) p);
 UPDATE public.games SET game_type='backgammon',current_game_uuid=dg.id,config_complete=true,config_deadline=NULL,ante_decision_deadline=clock_timestamp()+make_interval(secs=>greatest(1,coalesce(g.ante_decision_timer_seconds,30))),status='ante_decision',ante_amount=stake_i,current_round=NULL,total_hands=0,replay_contract_version=NULL,all_decisions_in=false,all_decisions_in_round_id=NULL WHERE id=g.id RETURNING * INTO g;
 SELECT jsonb_agg(to_jsonb(p) ORDER BY position) INTO setup_players FROM public.players p WHERE game_id=g.id;
 result:=jsonb_build_object('outcome','configured','deduped',false,'setup_identity',jsonb_build_object('game_id',g.id,'dealer_position',p_expected_dealer_position,'expected_config_deadline',p_expected_config_deadline),'game',to_jsonb(g),'dealer_game',to_jsonb(dg),'players',setup_players);
 INSERT INTO private.dealer_game_setup_commits(game_id,expected_config_deadline,expected_dealer_position,request_hash,dealer_game_id,result) VALUES(g.id,p_expected_config_deadline,p_expected_dealer_position,hash,dg.id,result);
 RETURN result;
END $function$
;
CREATE OR REPLACE FUNCTION private.backgammon_settle(p_dealer_game_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m private.backgammon_matches; g public.games; winners uuid[]; win_count integer; total integer; deltas jsonb; transfers jsonb:='[]';
 result_id uuid; player jsonb; winner uuid; loser uuid; amount integer; changes jsonb:='{}'; allocated integer; presentation_at bigint; settlement_at bigint;
BEGIN
 SELECT * INTO STRICT m FROM private.backgammon_matches WHERE dealer_game_id=p_dealer_game_id FOR UPDATE;
 IF m.settlement IS NOT NULL THEN RETURN; END IF;
 SELECT * INTO STRICT g FROM public.games WHERE id=m.game_id FOR UPDATE;
 IF g.game_type IS DISTINCT FROM 'backgammon' OR g.current_game_uuid IS DISTINCT FROM m.dealer_game_id OR g.status<>'in_progress' OR g.is_paused
  OR m.state->>'phase'<>'complete' OR (SELECT count(*) FROM jsonb_object_keys(m.state->'scores'))<>jsonb_array_length(m.state->'players') THEN RAISE EXCEPTION 'backgammon:not_terminal'; END IF;
 SELECT array_agg(value::uuid ORDER BY value) INTO winners FROM jsonb_array_elements_text(m.state->'winnerIds');
 IF coalesce(cardinality(winners),0)=0 THEN RAISE EXCEPTION 'backgammon:missing_winners';END IF;
 IF cardinality(winners)<>1 OR NOT (m.state->'scores' ? winners[1]::text) OR
  (m.state->>'units')::int NOT BETWEEN 1 AND 12 THEN RAISE EXCEPTION 'backgammon:invalid_result';END IF;
 win_count:=1;total:=m.stake*(m.state->>'units')::int;
 deltas:=private.split_whole_chips_clockwise(m.game_id,winners,total,g.dealer_position);
 FOR player IN SELECT value FROM jsonb_array_elements(m.state->'players') LOOP
  loser:=(player->>'id')::uuid;
  IF NOT loser=ANY(winners) THEN changes:=changes||jsonb_build_object(loser::text,-total); END IF;
 END LOOP;
 changes:=changes||deltas;
 -- Existing signed session chip accounting and transfer journal; no alternate ledger.
 -- Allocate each loser's stake across winners according to the canonical split.
 FOR player IN SELECT value FROM jsonb_array_elements(m.state->'players') LOOP
  loser:=(player->>'id')::uuid;IF loser=ANY(winners) THEN CONTINUE; END IF;allocated:=total;
  FOREACH winner IN ARRAY winners LOOP
   amount:=least(allocated,(deltas->>winner::text)::integer);
   IF amount>0 THEN transfers:=transfers||jsonb_build_array(jsonb_build_object('from',jsonb_build_object('kind','player','playerId',loser),'to',jsonb_build_object('kind','player','playerId',winner),'amount',amount));
    deltas:=jsonb_set(deltas,ARRAY[winner::text],to_jsonb((deltas->>winner::text)::integer-amount));allocated:=allocated-amount;END IF;
  END LOOP;
  IF allocated<>0 THEN RAISE EXCEPTION 'backgammon:unbalanced_settlement'; END IF;
 END LOOP;
 INSERT INTO public.game_results(game_id,dealer_game_id,hand_number,settlement_key,game_type,winner_player_id,winner_username,winning_hand_description,pot_won,player_chip_changes,is_chopped)
 VALUES(m.game_id,m.dealer_game_id,1,'backgammon_terminal','backgammon',CASE WHEN win_count=1 THEN winners[1] END,
  CASE WHEN win_count>1 THEN 'Tie' ELSE (SELECT p->>'name' FROM jsonb_array_elements(m.state->'players') p WHERE p->>'id'=winners[1]::text) END,
  'Backgammon · '||(m.state->>'reason')||' · cube '||(m.state->>'cube'),total,changes,win_count>1) RETURNING id INTO result_id;
 IF jsonb_array_length(transfers)>0 THEN PERFORM public.settle_gameplay_chip_transfers(m.game_id,transfers,'win'); END IF;
 -- The canonical journal uses a deferred constraint. Flush it before returning
 -- this revision so the first terminal snapshot includes its exact batch.
 SET CONSTRAINTS public.gameplay_transfer_pending_finalize IMMEDIATE;
 SET CONSTRAINTS public.gameplay_transfer_pending_finalize DEFERRED;
 IF NOT EXISTS(SELECT FROM public.gameplay_transfer_batches WHERE dealer_game_id=m.dealer_game_id
   AND game_id=m.game_id AND unmatched_deltas='{}') THEN RAISE EXCEPTION 'backgammon:journal_missing';END IF;
 UPDATE public.rounds SET status='completed',decision_deadline=NULL,current_turn_position=NULL WHERE id=m.round_id;
 INSERT INTO public.session_player_snapshots(game_id,dealer_game_id,player_id,user_id,username,chips,is_bot,hand_number)
 SELECT p.game_id,m.dealer_game_id,p.id,p.user_id,coalesce(pr.username,'Player'),p.chips,p.is_bot,1 FROM public.players p LEFT JOIN public.profiles pr ON pr.id=p.user_id WHERE p.game_id=m.game_id
 ;
 presentation_at:=floor(extract(epoch FROM clock_timestamp())*1000)::bigint;
 settlement_at:=presentation_at;
 UPDATE private.backgammon_matches SET settlement=changes,revision=revision+1,
  state=state||jsonb_build_object('terminal',jsonb_build_object('resultId',result_id,'winnerIds',to_jsonb(winners),
   'startedAt',settlement_at,'deadline',settlement_at+3000)) WHERE dealer_game_id=m.dealer_game_id;
 UPDATE public.games SET status=CASE WHEN pending_session_end THEN 'session_ended' ELSE 'game_over' END,
  session_ended_at=CASE WHEN pending_session_end THEN clock_timestamp() ELSE session_ended_at END,pending_session_end=false,
  game_over_at=clock_timestamp(),last_round_result='Backgammon complete',awaiting_next_round=false WHERE id=m.game_id;
END $function$
;
CREATE OR REPLACE FUNCTION private.backgammon_finish_postgame(p_dealer_game_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE m private.backgammon_matches; g public.games; positions integer[]; next_seat integer; target text; winner uuid; make_take boolean;
BEGIN
 SELECT * INTO STRICT m FROM private.backgammon_matches WHERE dealer_game_id=p_dealer_game_id;
 PERFORM 1 FROM public.rounds WHERE id=m.round_id FOR UPDATE;
 SELECT * INTO STRICT g FROM public.games WHERE id=m.game_id FOR UPDATE;
 SELECT * INTO STRICT m FROM private.backgammon_matches WHERE dealer_game_id=p_dealer_game_id FOR UPDATE;
 IF m.settlement IS NULL THEN RAISE EXCEPTION 'backgammon:close_denied' USING ERRCODE='42501';END IF;
 IF m.finished THEN RETURN;END IF;
 IF coalesce((m.state#>>'{terminal,deadline}')::bigint,0)>floor(extract(epoch FROM clock_timestamp())*1000) THEN RETURN;END IF;
 IF g.current_game_uuid IS DISTINCT FROM m.dealer_game_id OR g.game_type IS DISTINCT FROM 'backgammon' OR g.status NOT IN ('game_over','session_ended') THEN RAISE EXCEPTION 'backgammon:close_identity';END IF;
 IF g.status<>'session_ended' THEN
  PERFORM 1 FROM public.players WHERE game_id=m.game_id ORDER BY id FOR UPDATE;
  UPDATE public.players SET status=CASE WHEN stand_up_next_hand THEN 'left' ELSE status END,
   sitting_out=CASE WHEN stand_up_next_hand OR sit_out_next_hand THEN true WHEN waiting THEN false ELSE sitting_out END,
   waiting=false,stand_up_next_hand=false,sit_out_next_hand=false,auto_fold=false,auto_play_stop_round_id=NULL,
   current_decision=NULL,decision_locked=false,pre_fold=false,pre_stay=false,ante_decision=NULL,auto_ante=false,auto_ante_runback=false WHERE game_id=m.game_id;
  IF g.pending_session_end THEN target:='session_ended';
  ELSIF (SELECT count(*) FROM public.players WHERE game_id=m.game_id AND status NOT IN ('left','observer') AND NOT sitting_out AND position IS NOT NULL)<2 THEN
   PERFORM private.resolve_postgame_participation(m.game_id,clock_timestamp());SELECT status INTO target FROM public.games WHERE id=m.game_id;
  ELSE
   SELECT array_agg(position ORDER BY position DESC) INTO positions FROM public.players WHERE game_id=m.game_id AND status NOT IN ('left','observer') AND NOT sitting_out AND position IS NOT NULL AND NOT is_bot;
   SELECT coalesce((value->>'enabled')::boolean,false) INTO make_take FROM public.system_settings WHERE key='make_it_take_it';
   IF coalesce(make_take,false) THEN
    SELECT winner_player_id INTO winner FROM public.game_results WHERE dealer_game_id=m.dealer_game_id AND settlement_key='backgammon_terminal';
    SELECT position INTO next_seat FROM public.players WHERE id=winner AND game_id=m.game_id AND NOT is_bot AND NOT sitting_out AND status NOT IN ('left','observer') AND position IS NOT NULL;
    IF next_seat IS NULL THEN IF cardinality(positions)=1 THEN next_seat:=positions[1];ELSE target:='dealer_selection';END IF;END IF;
   END IF;
   IF target IS NULL THEN
    IF next_seat IS NULL THEN SELECT max(p) INTO next_seat FROM unnest(positions) p WHERE p<g.dealer_position;next_seat:=coalesce(next_seat,positions[1]);END IF;
    target:=CASE WHEN next_seat IS NULL THEN 'dealer_selection' ELSE 'game_selection' END;
   END IF;
  END IF;
  UPDATE public.games SET status=target,game_type=CASE WHEN target='session_ended' THEN game_type END,
   current_game_uuid=NULL,config_complete=false,current_round=NULL,total_hands=0,all_decisions_in=false,all_decisions_in_round_id=NULL,
   last_round_result=NULL,awaiting_next_round=false,next_round_number=NULL,game_over_at=NULL,pot=0,
   ante_decision_deadline=NULL,buck_position=NULL,is_first_hand=false,dealer_selection_state=NULL,
   dealer_position=coalesce(next_seat,dealer_position),config_deadline=CASE WHEN target='game_selection' THEN clock_timestamp()+make_interval(secs=>greatest(1,game_setup_timer_seconds)) END,
   pending_session_end=CASE WHEN target='session_ended' THEN false ELSE pending_session_end END,
   session_ended_at=CASE WHEN target='session_ended' THEN coalesce(session_ended_at,clock_timestamp()) ELSE session_ended_at END WHERE id=m.game_id;
 END IF;
 UPDATE private.backgammon_matches SET finished=true,revision=revision+1 WHERE dealer_game_id=m.dealer_game_id;
END $function$
;

-- Realtime publishes cursors only. Private rows never join the publication.
CREATE TABLE public.backgammon_revisions(
 dealer_game_id uuid PRIMARY KEY REFERENCES private.backgammon_matches(dealer_game_id),
 game_id uuid NOT NULL, revision bigint NOT NULL
);
ALTER TABLE public.backgammon_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.backgammon_revisions FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.backgammon_revisions TO authenticated;
CREATE POLICY backgammon_members ON public.backgammon_revisions FOR SELECT TO authenticated
 USING(EXISTS(SELECT FROM public.players p WHERE p.game_id=backgammon_revisions.game_id AND p.user_id=(SELECT auth.uid()) AND p.status<>'left'));
ALTER PUBLICATION supabase_realtime ADD TABLE public.backgammon_revisions;
CREATE FUNCTION private.bg_publish() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.backgammon_revisions VALUES(NEW.dealer_game_id,NEW.game_id,NEW.revision)
 ON CONFLICT(dealer_game_id) DO UPDATE SET revision=excluded.revision;
 RETURN NEW;
END $$;
CREATE TRIGGER bg_publish AFTER INSERT OR UPDATE ON private.backgammon_matches FOR EACH ROW EXECUTE FUNCTION private.bg_publish();
CREATE FUNCTION private.bg_pause() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.game_type='backgammon' AND NEW.is_paused IS DISTINCT FROM OLD.is_paused THEN
  UPDATE private.backgammon_matches SET revision=revision+1 WHERE dealer_game_id=NEW.current_game_uuid AND settlement IS NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bg_pause AFTER UPDATE OF is_paused ON public.games FOR EACH ROW EXECUTE FUNCTION private.bg_pause();

CREATE FUNCTION private.bg_recover() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item record;
BEGIN
 FOR item IN SELECT dealer_game_id FROM private.backgammon_matches WHERE NOT finished AND settlement IS NOT NULL
  AND (state#>>'{terminal,deadline}')::bigint<=extract(epoch FROM clock_timestamp())*1000 LIMIT 20 LOOP
  BEGIN
   PERFORM private.backgammon_finish_postgame(item.dealer_game_id);
  EXCEPTION WHEN lock_not_available OR deadlock_detected THEN NULL;
  END;
 END LOOP;
 FOR item IN SELECT c.id,c.segment,c.expires_at FROM private.delayed_children c JOIN private.delayed_matches m ON m.id=c.match_id
  WHERE c.game_type='backgammon' AND NOT c.terminal AND m.status='active' AND c.expires_at<=clock_timestamp()
   AND NOT private.delayed_held(c.match_id) ORDER BY c.expires_at LIMIT 20 LOOP
  BEGIN
   PERFORM private.delayed_expire(item.id,item.segment,item.expires_at);
  EXCEPTION WHEN lock_not_available OR deadlock_detected THEN NULL;
  END;
 END LOOP;
END $$;

-- One API for a membership-checked snapshot or a compare-and-swap command.
-- Seat IDs in live mode are player UUIDs. Async uses the two profile UUIDs.
CREATE FUNCTION public.backgammon_turn(p_mode text,p_id uuid,p_revision bigint DEFAULT NULL,
 p_request uuid DEFAULT NULL,p_intent jsonb DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 uid uuid:=auth.uid(); viewer uuid; g public.games; m private.backgammon_matches;
 parent private.delayed_matches; c private.delayed_children; receipt private.backgammon_requests;
 s jsonb; old_turn int; rev bigint; paused boolean; done boolean:=false; matched boolean:=false;
 live boolean:=p_mode='live'; stake_i int; net jsonb; balances jsonb; batch jsonb;
 winner uuid; deadline timestamptz; now_i timestamptz; actor uuid; o private.delayed_outcomes;
BEGIN
 IF uid IS NULL OR NOT private.backgammon_actor_allowed(uid) THEN RAISE EXCEPTION 'backgammon:member_required' USING ERRCODE='42501';END IF;
 IF p_mode IS NULL OR p_mode NOT IN ('live','async') OR p_id IS NULL OR
   (p_request IS NULL) IS DISTINCT FROM (p_intent IS NULL) OR (p_request IS NULL) IS DISTINCT FROM (p_revision IS NULL)
   OR pg_column_size(p_intent)>2048 THEN RAISE EXCEPTION 'backgammon:invalid_request';END IF;
 IF live THEN
  SELECT * INTO STRICT m FROM private.backgammon_matches WHERE dealer_game_id=p_id;
  IF NOT EXISTS(SELECT FROM public.players WHERE game_id=m.game_id AND user_id=uid AND status<>'left') THEN
   RAISE EXCEPTION 'backgammon:member_required' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM public.rounds WHERE id=m.round_id FOR UPDATE;
  SELECT * INTO STRICT g FROM public.games WHERE id=m.game_id FOR UPDATE;
  SELECT * INTO STRICT m FROM private.backgammon_matches WHERE dealer_game_id=p_id FOR UPDATE;
  IF m.settlement IS NOT NULL AND NOT m.finished AND (m.state#>>'{terminal,deadline}')::bigint<=extract(epoch FROM clock_timestamp())*1000 THEN
   PERFORM private.backgammon_finish_postgame(p_id);
   SELECT * INTO STRICT m FROM private.backgammon_matches WHERE dealer_game_id=p_id;
  END IF;
  s:=m.state;rev:=m.revision;stake_i:=m.stake;paused:=g.is_paused AND m.settlement IS NULL;
  SELECT (p->>'id')::uuid INTO viewer FROM jsonb_array_elements(s->'players') p WHERE p->>'userId'=uid::text;
 ELSE
  PERFORM private.delayed_words_check_health();
  PERFORM pg_advisory_xact_lock_shared(731907241);
  SELECT * INTO STRICT parent FROM private.delayed_matches WHERE id=(SELECT match_id FROM private.delayed_children WHERE id=p_id AND game_type='backgammon')
   AND uid IN(organizer,opponent) AND status IN('active','settled') FOR UPDATE;
  SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_id FOR UPDATE;
  paused:=private.delayed_held(parent.id);
  IF NOT c.terminal AND NOT paused AND c.expires_at<=clock_timestamp() THEN
   PERFORM private.delayed_expire(c.id,c.segment,c.expires_at);
   SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_id;
  END IF;
  viewer:=uid;s:=c.state;rev:=c.revision;stake_i:=c.stake;
 END IF;
 actor:=(s#>>ARRAY['players',private.bg_actor(s)::text,'id'])::uuid;
 IF p_request IS NOT NULL THEN
  SELECT * INTO receipt FROM private.backgammon_requests WHERE mode=p_mode AND match_id=p_id AND request_id=p_request;
  IF FOUND THEN
   IF (receipt.actor,receipt.revision,receipt.intent) IS DISTINCT FROM (uid,p_revision,p_intent) THEN RAISE EXCEPTION 'backgammon:request_conflict';END IF;
   matched:=true;
  ELSE
   now_i:=clock_timestamp();
   IF paused OR actor IS DISTINCT FROM viewer OR viewer IS NULL OR rev<>p_revision
    OR s->>'phase'='complete' OR s->>'mode' IS DISTINCT FROM p_mode
    OR (live AND (m.settlement IS NOT NULL OR g.status<>'in_progress' OR g.current_game_uuid IS DISTINCT FROM p_id OR g.game_type IS DISTINCT FROM 'backgammon'
       OR NOT EXISTS(SELECT FROM public.players WHERE id=viewer AND user_id=uid AND game_id=g.id AND status='active' AND NOT is_bot)))
    OR (NOT live AND (c.terminal OR parent.status<>'active' OR c.actor IS DISTINCT FROM uid OR c.expires_at IS NULL OR now_i>=c.expires_at))
   THEN RAISE EXCEPTION 'backgammon:stale_or_unauthorized';END IF;
   old_turn:=(s->>'turn')::int;
   s:=private.bg_reduce(s,p_intent);
   INSERT INTO private.backgammon_requests VALUES(p_mode,p_id,p_request,uid,p_revision,p_intent);
   IF live THEN
    UPDATE private.backgammon_matches SET state=s,revision=revision+1 WHERE dealer_game_id=p_id;
    IF s->>'phase'='complete' THEN PERFORM private.backgammon_settle(p_id);END IF;
    SELECT * INTO STRICT m FROM private.backgammon_matches WHERE dealer_game_id=p_id;
   ELSE
    IF old_turn<>(s->>'turn')::int THEN
     -- delayed_turn_window supplies the platform's Last Call and expiry.
     UPDATE private.delayed_children SET state=s,revision=revision+1,actor=(s#>>ARRAY['players',s->>'turnIndex','id'])::uuid,
      segment=segment+1,available_at=now_i,started_at=NULL,gameplay_due_at=NULL WHERE id=c.id RETURNING * INTO c;
    ELSE
     UPDATE private.delayed_children SET state=s,revision=revision+1,started_at=coalesce(started_at,now_i) WHERE id=c.id RETURNING * INTO c;
    END IF;
    IF s->>'phase'='complete' THEN
     winner:=(s#>>'{winnerIds,0}')::uuid;
     PERFORM private.delayed_record_outcome(c.id,c.revision,'normal',winner,
      jsonb_build_object('game','backgammon','reason',s->'reason','units',s->'units'));
     SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_id;
    ELSE
     UPDATE private.delayed_matches SET revision=revision+1 WHERE id=parent.id;
     PERFORM private.delayed_notify(parent.id);
    END IF;
   END IF;
  END IF;
 END IF;
 IF live THEN
  rev:=m.revision;s:=m.state;done:=m.finished;net:=m.settlement;
  IF net IS NOT NULL THEN
   SELECT jsonb_object_agg(player_id::text,chips) INTO balances FROM public.session_player_snapshots WHERE dealer_game_id=p_id AND hand_number=1;
   SELECT to_jsonb(b) INTO batch FROM public.gameplay_transfer_batches b WHERE b.dealer_game_id=p_id ORDER BY cursor DESC LIMIT 1;
  ELSE SELECT jsonb_object_agg(id::text,chips) INTO balances FROM public.players WHERE game_id=m.game_id;END IF;
 ELSE
  rev:=c.revision;s:=c.state;deadline:=c.expires_at;done:=c.terminal;
  IF done THEN
   SELECT * INTO STRICT o FROM private.delayed_current_outcomes WHERE child_id=c.id;
   net:=jsonb_build_object(parent.organizer,o.organizer_delta,parent.opponent,o.opponent_delta);
   IF o.reason='timeout_forfeit' THEN
    s:=s||jsonb_build_object('phase','complete','reason','timeout','units',1,'winnerIds',jsonb_build_array(o.winner));
   END IF;
  END IF;
 END IF;
 actor:=(s#>>ARRAY['players',private.bg_actor(s)::text,'id'])::uuid;
 IF viewer IS DISTINCT FROM actor OR s->>'phase'<>'rolled' THEN s:=s-'plays';END IF;
 RETURN (s-'stage'-'stages'-'score')||jsonb_build_object('id',p_id,'revision',rev,'viewerId',viewer,'actor',actor,
  'canAct',coalesce(actor=viewer AND NOT paused AND NOT done AND net IS NULL,false),'stake',stake_i,'paused',paused,
  'serverAt',floor(extract(epoch FROM clock_timestamp())*1000),'expiresAt',floor(extract(epoch FROM deadline)*1000),
  'finished',done,'settlement',net,'balances',balances,'batch',batch,'replayed',matched);
END $$;


-- Make narrow edits only against the inspected deployed versions. Abort on drift.
DO $register$
DECLARE src text;
BEGIN
 SELECT replace(pg_get_functiondef('private.advance_ante_phase_exact(uuid, uuid, timestamp with time zone, timestamp with time zone)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'d62a401c3937e2a77f30cf90de1e480d' THEN RAISE EXCEPTION 'backgammon:definition_changed:advance_ante_phase_exact';END IF;
 IF position($old$IN ('chess','ptown-words'$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:advance_ante_phase_exact';END IF;
 src:=replace(src,$old$IN ('chess','ptown-words'$old$,$new$IN ('backgammon','chess','ptown-words'$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('private.megatouch_frozen_stake()'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'3ddd6fd49f5ba1a3b82152c3557b90d4' THEN RAISE EXCEPTION 'backgammon:definition_changed:megatouch_frozen_stake';END IF;
 IF position($old$IN('chess','ptown-words'$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:megatouch_frozen_stake';END IF;
 src:=replace(src,$old$IN('chess','ptown-words'$old$,$new$IN('backgammon','chess','ptown-words'$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('private.megatouch_begin(uuid, uuid)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'c60ad49837ef451b2d74bdb81c561344' THEN RAISE EXCEPTION 'backgammon:definition_changed:megatouch_begin';END IF;
 IF position($old$NOT IN('chess','ptown-words'$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:megatouch_begin';END IF;
 src:=replace(src,$old$NOT IN('chess','ptown-words'$old$,$new$NOT IN('backgammon','chess','ptown-words'$new$);
 IF position($old$IN('chess','run21'$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:megatouch_begin';END IF;
 src:=replace(src,$old$IN('chess','run21'$old$,$new$IN('backgammon','chess','run21'$new$);
 IF position($old$IF g.game_type='chess' THEN$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:megatouch_begin';END IF;
 src:=replace(src,$old$IF g.game_type='chess' THEN$old$,$new$IF g.game_type='backgammon' THEN
   IF NOT EXISTS(SELECT FROM private.backgammon_release WHERE singleton AND enabled AND admission_enabled AND (NOT g.real_money OR real_qualified))
     OR EXISTS(SELECT FROM jsonb_array_elements(people)p WHERE NOT private.backgammon_actor_allowed((p->>'userId')::uuid))
   THEN RAISE EXCEPTION 'backgammon:admission_closed';END IF;
   s:=private.bg_seed(s,'live');
   INSERT INTO private.backgammon_matches(dealer_game_id,game_id,round_id,state,stake) VALUES(p_dealer,p_game,r,s,stake_i);
  ELSIF g.game_type='chess' THEN$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('public.delayed_create(uuid, uuid, boolean, jsonb)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'1a0a4ce28cf06554a637ea3112d5fef7' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_create';END IF;
 IF position($old$NOT IN('five-alive','chess'$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_create';END IF;
 src:=replace(src,$old$NOT IN('five-alive','chess'$old$,$new$NOT IN('backgammon','five-alive','chess'$new$);
 IF position($old$WHEN 'chess' THEN$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_create';END IF;
 src:=replace(src,$old$WHEN 'chess' THEN$old$,$new$WHEN 'backgammon' THEN
   IF NOT EXISTS(SELECT FROM private.backgammon_release WHERE singleton AND enabled AND async_enabled AND (NOT p_real_money OR real_qualified))
   THEN RAISE EXCEPTION 'backgammon:async_closed';END IF;
   cfg:=private.backgammon_rules();
  WHEN 'chess' THEN$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('public.delayed_respond(uuid, uuid, text, text)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'0b8dcd2ef13830112aed31abd82763d3' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_respond';END IF;
 IF position($old$NOT IN('five-alive','chess'$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_respond';END IF;
 src:=replace(src,$old$NOT IN('five-alive','chess'$old$,$new$NOT IN('backgammon','five-alive','chess'$new$);
 IF position($old$UPDATE private.delayed_children SET state=dealt$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_respond';END IF;
 src:=replace(src,$old$UPDATE private.delayed_children SET state=dealt$old$,$new$IF c.game_type='backgammon' THEN
    IF NOT EXISTS(SELECT FROM private.backgammon_release WHERE singleton AND enabled AND async_enabled AND (NOT m.real_money OR real_qualified))
    THEN RAISE EXCEPTION 'backgammon:async_closed';END IF;
    dealt:=private.bg_seed(jsonb_build_object('identity',jsonb_build_object('sessionId',m.id,'dealerGameId',c.id,'roundId',c.id),
     'rules',c.config,'players',(SELECT jsonb_agg(jsonb_build_object('id',p.id,'userId',p.id,'name',p.username,'seat',CASE WHEN p.id=m.organizer THEN 1 ELSE 2 END,'isBot',false) ORDER BY p.id<>m.organizer)
       FROM public.profiles p WHERE p.id IN(m.organizer,m.opponent))),'async');
    first_actor:=(dealt->'players'->(dealt->>'turnIndex')::int->>'id')::uuid;
   END IF;
   UPDATE private.delayed_children SET state=dealt$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('private.delayed_record_outcome(uuid, bigint, text, uuid, jsonb)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'25dd78892d40be7ea4b0c61f624cd0af' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_record_outcome';END IF;
 IF position($old$IF EXISTS(SELECT FROM private.delayed_effective_child_corrections$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_record_outcome';END IF;
 src:=replace(src,$old$IF EXISTS(SELECT FROM private.delayed_effective_child_corrections$old$,$new$IF c.game_type='backgammon' THEN
  IF reason_i='normal' THEN
   IF c.state->>'mode' IS DISTINCT FROM 'async' OR c.state->>'phase' IS DISTINCT FROM 'complete'
    OR c.state->>'cube' IS DISTINCT FROM '1' OR c.state#>>'{winnerIds,0}' IS DISTINCT FROM winner_i::text
    OR coalesce(c.state->>'reason','') NOT IN ('single','gammon','backgammon')
    OR c.state->'units' IS DISTINCT FROM c.config->(c.state->>'reason')
   THEN RAISE EXCEPTION 'backgammon:invalid_outcome';END IF;
   delta_i:=delta_i*(c.state->>'units')::int;
  ELSIF reason_i='timeout_forfeit' THEN
   IF c.expires_at IS NULL OR c.expires_at>clock_timestamp() OR winner_i=c.actor THEN RAISE EXCEPTION 'backgammon:not_due';END IF;
  ELSIF reason_i<>'void' THEN RAISE EXCEPTION 'backgammon:invalid_draw';END IF;
 END IF;
 IF EXISTS(SELECT FROM private.delayed_effective_child_corrections$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('public.delayed_home_before_reviews(uuid)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'16d60dec793bf28e63ea9d133b330d23' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_home_before_reviews';END IF;
 IF position($old$sum(stake)$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_home_before_reviews';END IF;
 src:=replace(src,$old$sum(stake)$old$,$new$sum(CASE WHEN game_type='backgammon' THEN stake*3 ELSE stake END)$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('public.delayed_home(uuid)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'a571757fb55fa13410e22d6002bcb0b5' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_home';END IF;
 IF position($old$IF c.game_type='chess' THEN scores:=NULL;$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_home';END IF;
 src:=replace(src,$old$IF c.game_type='chess' THEN scores:=NULL;$old$,$new$IF c.game_type IN ('backgammon','chess') THEN scores:=NULL;$new$);
 IF position($old$sum(stake)$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_home';END IF;
 src:=replace(src,$old$sum(stake)$old$,$new$sum(CASE WHEN game_type='backgammon' THEN stake*3 ELSE stake END)$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('private.delayed_child_scores(private.delayed_children)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'aa446cacd3cafee67b5722c44490ab09' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_child_scores';END IF;
 IF position($old$IN('ptown-words','chess')$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_child_scores';END IF;
 src:=replace(src,$old$IN('ptown-words','chess')$old$,$new$IN('backgammon','ptown-words','chess')$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('public.delayed_match_record(uuid, uuid)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'917a4baae61d2bada090fd91575985fb' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_match_record';END IF;
 IF position($old$IN('chess','ptown-words')$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_match_record';END IF;
 src:=replace(src,$old$IN('chess','ptown-words')$old$,$new$IN('backgammon','chess','ptown-words')$new$);
 IF position($old$WHEN c.game_type='chess' THEN (SELECT$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_match_record';END IF;
 src:=replace(src,$old$WHEN c.game_type='chess' THEN (SELECT$old$,$new$WHEN c.game_type='backgammon' THEN c.state-'plays' WHEN c.game_type='chess' THEN (SELECT$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('public.delayed_recovery_claim(uuid)'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'071629f217a36b074378e75a5c7aa784' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_recovery_claim';END IF;
 IF position($old$NOT IN('ptown-words','chess')$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_recovery_claim';END IF;
 src:=replace(src,$old$NOT IN('ptown-words','chess')$old$,$new$NOT IN('backgammon','ptown-words','chess')$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('private.delayed_words_recover()'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'ee0e1eb395a23039b07b670e528dc4d3' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_words_recover';END IF;
 IF position($old$PERFORM private.delayed_words_check_health();$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_words_recover';END IF;
 src:=replace(src,$old$PERFORM private.delayed_words_check_health();$old$,$new$PERFORM private.delayed_words_check_health();
 PERFORM private.bg_recover();$new$);
 IF position($old$NOT IN('ptown-words','chess')$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_words_recover';END IF;
 src:=replace(src,$old$NOT IN('ptown-words','chess')$old$,$new$NOT IN('backgammon','ptown-words','chess')$new$);
 EXECUTE src;
 SELECT replace(pg_get_functiondef('public.delayed_capabilities()'::regprocedure),chr(13),'') INTO STRICT src;
 IF md5(src)<>'f6d7ded64d69c1e6500296c5f805bc4c' THEN RAISE EXCEPTION 'backgammon:definition_changed:delayed_capabilities';END IF;
 IF position($old$SELECT CASE WHEN private.chess_actor_allowed$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_capabilities';END IF;
 src:=replace(src,$old$SELECT CASE WHEN private.chess_actor_allowed$old$,$new$SELECT CASE WHEN private.backgammon_actor_allowed(auth.uid()) AND private.delayed_multi_enabled()
 AND EXISTS(SELECT FROM private.backgammon_release WHERE singleton AND enabled AND async_enabled)
 THEN jsonb_set(base,'{games}',(base->'games')||jsonb_build_array(jsonb_build_object('id','backgammon',
 'stake',coalesce((SELECT ante_amount FROM public.game_defaults WHERE game_type='backgammon'),5),
 'realQualified',(SELECT real_qualified FROM private.backgammon_release WHERE singleton),'rules',private.backgammon_rules())))
 ELSE base END FROM (SELECT CASE WHEN private.chess_actor_allowed$new$);
 IF position($old$original)t $function$$old$ IN src)=0 THEN RAISE EXCEPTION 'backgammon:missing_anchor:delayed_capabilities';END IF;
 src:=replace(src,$old$original)t $function$$old$,$new$original)t) bg(base) $function$$new$);
 EXECUTE src;
END $register$;
ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check;
ALTER TABLE private.delayed_children ADD CONSTRAINT delayed_children_game_type_check CHECK(game_type IN
 ('backgammon','chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','five-alive','357-drop'));
INSERT INTO public.game_defaults(game_type,ante_amount,presentation_mode) VALUES('backgammon',5,'fullscreen');
REVOKE ALL ON FUNCTION public.backgammon_configure(uuid,uuid,integer,text,jsonb,timestamptz),
 public.backgammon_turn(text,uuid,bigint,uuid,jsonb),public.backgammon_capabilities(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.backgammon_configure(uuid,uuid,integer,text,jsonb,timestamptz),
 public.backgammon_turn(text,uuid,bigint,uuid,jsonb),public.backgammon_capabilities(uuid) TO authenticated;
DO $permissions$
DECLARE f regprocedure;
BEGIN
 FOR f IN SELECT oid::regprocedure FROM pg_proc WHERE pronamespace='private'::regnamespace
  AND (proname LIKE 'backgammon!_%' ESCAPE '!' OR proname IN ('bg_flip','bg_die','bg_paths','bg_plays','bg_win','bg_result','bg_seed','bg_actor','bg_reduce','bg_publish','bg_pause','bg_recover'))
 LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f); END LOOP;
END $permissions$;
