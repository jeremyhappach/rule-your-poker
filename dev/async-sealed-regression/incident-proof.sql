-- Read-only incident verification; no historical ACK, score, or financial writes.
DO $$
DECLARE h jsonb;r jsonb;c private.delayed_children;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','d7dc1928-3727-4351-b0ff-0e80c81c2953',true);
 h:=public.delayed_home('f30b1e16-f654-49dc-bd20-56069606be46');
 r:=public.delayed_reviews('c32c00f9-ed5f-4095-8481-ef73979fd725');
 IF h#>>'{lineup,0,scores,ad62c2da-2956-4e82-857f-bc0eeef5e858}'<>'83428' OR h#>>'{lineup,0,reviewCount}'<>'0' OR h->>'reviewsComplete'<>'true' THEN RAISE EXCEPTION 'incident:disclosure_or_queue';END IF;
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(r->'events') e WHERE e->>'id'='1285468a-a43e-4556-a543-d09fea0416e6' AND e->>'seen'='true' AND e->'board'<>'null') THEN RAISE EXCEPTION 'incident:round_two_missing';END IF;
 SELECT * INTO c FROM private.delayed_children WHERE id='c32c00f9-ed5f-4095-8481-ef73979fd725';
 IF jsonb_array_length(c.state->'attempts')<>4 OR c.revision<>190 OR private.delayed_sealed_bonus_open(c,'ad62c2da-2956-4e82-857f-bc0eeef5e858') THEN RAISE EXCEPTION 'incident:historical_state_changed';END IF;
 IF (SELECT count(*) FROM private.delayed_settlements WHERE match_id=c.match_id)<>1 OR (SELECT count(*) FROM public.player_transactions WHERE source_game_id=c.match_id AND transaction_type='SessionResult')<>2 THEN RAISE EXCEPTION 'incident:financial_state_changed';END IF;
END $$;
SELECT 'PASS: saved round 2 remains replayable; current ACKs, revision 190 and original settlement preserved' incident_proof;
