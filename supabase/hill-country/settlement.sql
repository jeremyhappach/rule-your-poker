-- Candidate only. This private binding is populated by the trusted admission owner, never the browser.
-- Use only with the closed playtest schema inside a disposable qualification transaction.
DO $$ BEGIN
 IF current_database() !~ '^hill_country_[0-9]+$' THEN RAISE EXCEPTION 'golf:qualification_database_only'; END IF;
END $$;
CREATE TABLE hill.binding (
  match_id uuid PRIMARY KEY REFERENCES hill.matches,
  game_id uuid NOT NULL, dealer_id uuid UNIQUE, round_id uuid UNIQUE, child_id uuid UNIQUE,
  stake int NOT NULL CHECK (stake BETWEEN 1 AND 9999),
  first_user uuid NOT NULL, second_user uuid NOT NULL, real_money boolean NOT NULL,
  CHECK(first_user<>second_user),
  CHECK((child_id IS NOT NULL AND dealer_id IS NULL AND round_id IS NULL) OR
        (child_id IS NULL AND dealer_id IS NOT NULL AND round_id IS NOT NULL))
);
REVOKE ALL ON ALL TABLES IN SCHEMA hill FROM PUBLIC, anon, authenticated;
CREATE FUNCTION hill.settle() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 b hill.binding; g public.games; d private.delayed_children; parent private.delayed_matches;
 a jsonb:=new.cards->0; z jsonb:=new.cards->1; w int; reason text;
 first_id uuid; second_id uuid; winner uuid; loser uuid; changes jsonb;
BEGIN
 IF new.mode='arcade' THEN RETURN new; END IF;
 SELECT * INTO STRICT b FROM hill.binding WHERE match_id=new.id FOR UPDATE;
 IF NOT EXISTS (SELECT FROM hill.matches WHERE id=new.id AND state->'users'=jsonb_build_array(b.first_user,b.second_user)
   AND state->>'mode'=new.mode AND state#>>'{h,hash}'=new.course AND state->>'phase'='play')
   OR jsonb_array_length(new.cards)<>2 THEN RAISE EXCEPTION 'golf:identity';END IF;
 IF (a->>'done')::boolean AND (z->>'done')::boolean THEN
   IF (a->>'score')::int NOT BETWEEN 1 AND 8 OR (z->>'score')::int NOT BETWEEN 1 AND 8 THEN RAISE EXCEPTION 'golf:card'; END IF;
   w:=CASE WHEN (a->>'score')::int<(z->>'score')::int THEN 0 WHEN (a->>'score')::int>(z->>'score')::int THEN 1 END;
   reason:=CASE WHEN w IS NULL THEN 'draw' ELSE 'normal' END;
 ELSIF new.mode='async' AND EXISTS (SELECT FROM hill.matches WHERE id=new.id
   AND (state->>'expires')::bigint<=extract(epoch FROM clock_timestamp())*1000) THEN
   w:=CASE WHEN (a->>'done')::boolean THEN 0 WHEN (z->>'done')::boolean THEN 1 END;
   reason:=CASE WHEN w IS NULL THEN 'draw' ELSE 'timeout_forfeit' END;
 ELSE RAISE EXCEPTION 'golf:unfinished';END IF;
 IF new.result IS DISTINCT FROM jsonb_build_object('reason',reason,'winner',w) THEN RAISE EXCEPTION 'golf:outcome'; END IF;
 IF new.mode='async' THEN
   SELECT * INTO STRICT parent FROM private.delayed_matches WHERE id=b.game_id FOR UPDATE;
   SELECT * INTO STRICT d FROM private.delayed_children WHERE id=b.child_id AND match_id=parent.id FOR UPDATE;
   IF d.game_type<>'hill-country' OR d.stake<>b.stake OR parent.organizer<>b.first_user
      OR parent.opponent<>b.second_user OR parent.real_money<>b.real_money OR d.config->>'course' IS DISTINCT FROM new.course
   THEN RAISE EXCEPTION 'golf:child';END IF;
   PERFORM private.delayed_record_outcome(d.id,d.revision,reason,CASE w WHEN 0 THEN b.first_user WHEN 1 THEN b.second_user END,
     jsonb_build_object('course',new.course,'match',new.id));
   RETURN new;
 END IF;
 SELECT * INTO STRICT g FROM public.games WHERE id=b.game_id FOR UPDATE;
 IF g.current_game_uuid IS DISTINCT FROM b.dealer_id OR g.game_type IS DISTINCT FROM 'hill-country'
   OR g.real_money IS DISTINCT FROM b.real_money OR g.is_paused OR g.status<>'in_progress'
   OR g.ante_amount IS DISTINCT FROM b.stake OR NOT EXISTS (
     SELECT FROM public.dealer_games WHERE id=b.dealer_id AND session_id=b.game_id AND game_type='hill-country'
       AND config->>'course'=new.course AND (config->>'ante_amount')::int=b.stake)
 THEN RAISE EXCEPTION 'golf:live';END IF;
 SELECT id INTO STRICT first_id FROM public.players WHERE game_id=g.id AND user_id=b.first_user AND NOT is_bot;
 SELECT id INTO STRICT second_id FROM public.players WHERE game_id=g.id AND user_id=b.second_user AND NOT is_bot;
 winner:=CASE w WHEN 0 THEN first_id WHEN 1 THEN second_id END;
 loser:=CASE w WHEN 0 THEN second_id WHEN 1 THEN first_id END;
 changes:=CASE WHEN w IS NULL THEN jsonb_build_object(first_id,0,second_id,0)
   ELSE jsonb_build_object(winner,b.stake,loser,-b.stake) END;
 INSERT INTO public.game_results(game_id,dealer_game_id,hand_number,settlement_key,game_type,winner_player_id,
   winner_username,winning_hand_description,pot_won,player_chip_changes,is_chopped)
 VALUES(g.id,b.dealer_id,1,'hill_country_terminal','hill-country',winner,
   coalesce((SELECT username FROM public.profiles WHERE id=CASE w WHEN 0 THEN b.first_user WHEN 1 THEN b.second_user END),'Tie'),
   'Golf · '||(a->>'score')||' / '||(z->>'score'),CASE WHEN w IS NULL THEN 0 ELSE b.stake END,changes,w IS NULL);
 IF w IS NOT NULL THEN
   PERFORM public.settle_gameplay_chip_transfers(g.id,jsonb_build_array(jsonb_build_object(
     'from',jsonb_build_object('kind','player','playerId',loser),
     'to',jsonb_build_object('kind','player','playerId',winner),'amount',b.stake)),'win');
 END IF;
 UPDATE public.rounds SET status='completed',decision_deadline=NULL,current_turn_position=NULL
   WHERE id=b.round_id AND game_id=g.id AND dealer_game_id=b.dealer_id AND status<>'completed';
 IF NOT FOUND THEN RAISE EXCEPTION 'golf:round';END IF;
 INSERT INTO public.session_player_snapshots(game_id,dealer_game_id,player_id,user_id,username,chips,is_bot,hand_number)
 SELECT g.id,b.dealer_id,p.id,p.user_id,pr.username,p.chips,p.is_bot,1
 FROM public.players p JOIN public.profiles pr ON pr.id=p.user_id WHERE p.game_id=g.id AND p.id IN(first_id,second_id);
 UPDATE public.games SET status=CASE WHEN pending_session_end THEN 'session_ended' ELSE 'game_over' END,
    session_ended_at=CASE WHEN pending_session_end THEN clock_timestamp() ELSE session_ended_at END,
    pending_session_end=false,game_over_at=clock_timestamp(),last_round_result='Golf complete',awaiting_next_round=false WHERE id=g.id;
 RETURN new;
END $$;
REVOKE ALL ON FUNCTION hill.settle() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER hill_terminal BEFORE INSERT ON hill.results FOR EACH ROW EXECUTE FUNCTION hill.settle();
