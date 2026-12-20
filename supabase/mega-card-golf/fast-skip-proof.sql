-- Only new fixture UUIDs. For preflight insert the candidate DDL after SET LOCAL.
BEGIN;
SET LOCAL jit=off;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='50s';
CREATE TEMP TABLE sealed_actors AS SELECT gen_random_uuid() a,gen_random_uuid() b,gen_random_uuid() outsider;
INSERT INTO auth.users(id) SELECT a FROM sealed_actors UNION ALL SELECT b FROM sealed_actors UNION ALL SELECT outsider FROM sealed_actors;
UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id IN(SELECT a FROM sealed_actors UNION ALL SELECT b FROM sealed_actors UNION ALL SELECT outsider FROM sealed_actors);
INSERT INTO public.profiles(id,username,is_active) SELECT a,'sealed proof A',true FROM sealed_actors UNION ALL SELECT b,'sealed proof B',true FROM sealed_actors UNION ALL SELECT outsider,'sealed proof outsider',true FROM sealed_actors ON CONFLICT(id) DO UPDATE SET is_active=true;
CREATE FUNCTION pg_temp.sealed_assert(ok boolean,label text) RETURNS void LANGUAGE plpgsql AS $$BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'sealed_proof:%',label;END IF;END$$;
CREATE FUNCTION pg_temp.sealed_fixture(game text,real_i boolean,accept_i boolean DEFAULT true) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE a uuid;b uuid;m uuid;hash text;
BEGIN
 SELECT x.a,x.b INTO a,b FROM sealed_actors x;PERFORM set_config('request.jwt.claim.sub',a::text,true);
 m:=public.delayed_create(gen_random_uuid(),b,real_i,jsonb_build_array(jsonb_build_object('game',game,'stake',3,'config',jsonb_set(private.mega_competition_config(),'{course,holes}','3'))));
 IF accept_i THEN
  SELECT offer_hash INTO hash FROM private.delayed_matches WHERE id=m;PERFORM set_config('request.jwt.claim.sub',b::text,true);PERFORM public.delayed_respond(m,gen_random_uuid(),hash,'accept');
 END IF;
 PERFORM set_config('request.jwt.claim.sub','',true);RETURN m;
END $$;
CREATE FUNCTION pg_temp.sealed_finance(m uuid,real_i boolean) RETURNS void LANGUAGE plpgsql AS $$
DECLARE a uuid;b uuid;n bigint;receipt private.delayed_settlements;
BEGIN
 SELECT x.a,x.b INTO a,b FROM sealed_actors x;SET CONSTRAINTS ALL IMMEDIATE;
 SELECT * INTO STRICT receipt FROM private.delayed_settlements WHERE match_id=m;n:=receipt.organizer_delta;
 PERFORM pg_temp.sealed_assert(receipt.opponent_delta=-n,'balanced settlement');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=2 AND bool_and(chips=CASE WHEN user_id=a THEN n ELSE -n END) FROM public.players WHERE game_id=m),'actual canonical chips');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=2 AND bool_and(chips=CASE WHEN user_id=a THEN n ELSE -n END) FROM public.session_player_snapshots WHERE game_id=m),'atomic final snapshots');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=CASE WHEN real_i THEN 2 ELSE 0 END AND coalesce(bool_and(amount=CASE WHEN profile_id=a THEN n ELSE -n END),true) FROM public.player_transactions WHERE source_game_id=m AND transaction_type='SessionResult'),'actual account postings');
 PERFORM pg_temp.sealed_assert((SELECT count(*)=CASE WHEN n=0 THEN 0 ELSE 1 END AND coalesce(bool_and(unmatched_deltas='{}' AND (transfers->0->>'amount')::bigint=abs(n)),true) FROM public.gameplay_transfer_batches WHERE game_id=m),'canonical balanced transfer');
 PERFORM pg_temp.sealed_assert(private.delayed_finalize(m)=to_jsonb(receipt),'terminal settlement replay');
 SET CONSTRAINTS ALL DEFERRED;
END $$;

DO $$
DECLARE a uuid;b uuid;x uuid;m uuid;c uuid;e uuid;r jsonb;h jsonb;rev bigint;
 who uuid;board jsonb;cards jsonb;decks jsonb;score_i int;at_i bigint;s jsonb;fp jsonb;req uuid;reply jsonb;
 cfg jsonb;prev jsonb;cash boolean;tie boolean;first_event uuid;
BEGIN
 SELECT t.a,t.b,t.outsider INTO a,b,x FROM sealed_actors t;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 r:=public.arcade_mega_start(a,gen_random_uuid(),'sunny-meadows');
 PERFORM pg_temp.sealed_assert((r->>'mega_fast')::boolean AND (public.arcade_load(a,(r->>'id')::uuid)->>'mega_fast')::boolean,'arcade mode');
 FOREACH cash IN ARRAY ARRAY[false,true] LOOP
 FOREACH tie IN ARRAY ARRAY[false,true] LOOP
  m:=pg_temp.sealed_fixture('mega-card-golf',cash);
  SELECT id,config INTO STRICT c,cfg FROM private.delayed_children WHERE match_id=m AND mega_fast;
  BEGIN UPDATE private.delayed_children SET mega_fast=false WHERE id=c;RAISE EXCEPTION 'mutable mode';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'mega:mode_frozen' THEN RAISE;END IF;END;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  BEGIN PERFORM public.delayed_skip_final(m,c,gen_random_uuid());RAISE EXCEPTION 'early skip';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
  FOR hole IN 1..(cfg#>>'{course,holes}')::int LOOP
   FOREACH who IN ARRAY ARRAY[a,b] LOOP
    r:=public.delayed_sealed_load(c,who);s:=r->'state';at_i:=(r->>'server_at')::bigint;
    SELECT v->'board' INTO prev FROM jsonb_array_elements(s->'attempts') v WHERE v->>'actor'=who::text ORDER BY (v->>'round')::int DESC LIMIT 1;
    -- Known legal decks, full six-card score from the deployed scorer.
    SELECT jsonb_agg((SELECT jsonb_agg((i+CASE WHEN who=b AND NOT tie THEN 3 ELSE 0 END)%52 ORDER BY i) FROM generate_series(0,51)i)) INTO decks FROM generate_series(1,(cfg#>>'{course,holes}')::int);
    SELECT jsonb_agg(decks->0->i ORDER BY i) INTO cards FROM generate_series(0,5)i;
    score_i:=private.golf_score(cards);
    board:=jsonb_build_object('id',c||':'||who,'owner',who,'config',cfg->'course','ruleset',cfg->'version','decks',decks,'cards',cards,'hole',hole,'phase','playing','status','active','deadline',at_i+60000,'results',coalesce(prev->'results','[]'),'score',(hole-1)*score_i);
    req:=gen_random_uuid();fp:=jsonb_build_object('revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','start'));
    reply:=public.delayed_sealed_commit(c,who,(r->>'revision')::bigint,s||jsonb_build_object('board',board,'segmentStartedAt',at_i),'action',at_i,false,req,fp);
    PERFORM pg_temp.sealed_assert(reply->>'outcome'='committed','deal');
    r:=reply->'record';s:=r->'state';
    board:=board||jsonb_build_object('phase','scoring','score',hole*score_i,'results',(board->'results')||jsonb_build_object('hole',hole,'cards',cards,'total',hole*score_i,'score',score_i,'hidden','[]'::jsonb,'startedAt',at_i));
    s:=s||jsonb_build_object('board',NULL,'segmentStartedAt',NULL,'attempts',(s->'attempts')||jsonb_build_object('actor',who,'board',board,'round',hole,'score',score_i,'at',at_i));
    req:=gen_random_uuid();fp:=jsonb_build_object('revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','stand-pat'));
    reply:=public.delayed_sealed_commit(c,who,(r->>'revision')::bigint,s,'action',at_i,true,req,fp);
    PERFORM pg_temp.sealed_assert(reply->>'outcome'='committed','hole');
    PERFORM pg_temp.sealed_assert(public.delayed_sealed_commit(c,who,(r->>'revision')::bigint,s,'action',at_i,true,req,fp)->>'outcome'='duplicate','hole replay');
   END LOOP;
  END LOOP;
  PERFORM pg_temp.sealed_finance(m,cash);
  h:=public.delayed_home(m);e:=(h#>>'{lineup,0,reviewId}')::uuid;
  PERFORM pg_temp.sealed_assert(h#>>'{lineup,0,viewed}'='false' AND h#>>'{lineup,0,result}' IS NULL AND h#>>ARRAY['lineup','0','scores',b::text]='0','sealed');
  PERFORM set_config('request.jwt.claim.sub',x::text,true);
  BEGIN PERFORM public.delayed_skip_final(m,c,e);RAISE EXCEPTION 'outsider';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  BEGIN PERFORM public.delayed_skip_final(m,c,gen_random_uuid());RAISE EXCEPTION 'wrong event';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
  SELECT id INTO STRICT first_event FROM private.delayed_current_review_events WHERE child_id=c AND actor=b AND round=1 AND kind='attempt';
  PERFORM public.delayed_review_ack(first_event);
  h:=public.delayed_skip_final(m,c,e);rev:=(h->>'revision')::bigint;
  PERFORM pg_temp.sealed_assert(h#>>'{lineup,0,reviewCount}'='0' AND h#>>'{lineup,0,viewed}'='true' AND h->>'reviewsComplete'='true' AND h->>'finaleViewed'='false'
   AND (h#>>'{lineup,0,result,delta}'='0')=tie AND (h#>>ARRAY['lineup','0','scores',b::text])::int=score_i*(cfg#>>'{course,holes}')::int,'unsealed home and signed result');
  PERFORM public.delayed_review_ack(e);
  PERFORM pg_temp.sealed_assert((public.delayed_skip_final(m,c,e)->>'revision')::bigint=rev,'duplicate skip plus late normal ACK');
  PERFORM pg_temp.sealed_assert(public.delayed_sealed_commit(c,who,(r->>'revision')::bigint,s,'action',at_i,true,req,fp)->>'outcome'='duplicate','late replay');
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)#>>'{lineup,0,viewed}'='false','other viewer sealed');
  PERFORM public.delayed_skip_final(m,c,e);PERFORM public.delayed_finale_ack(m);
  PERFORM pg_temp.sealed_finance(m,cash);
 END LOOP;END LOOP;
END $$;
CREATE FUNCTION pg_temp.mega_assert(ok boolean,label text) RETURNS void LANGUAGE plpgsql AS $$BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'mega proof: %',label;END IF;END $$;
CREATE FUNCTION pg_temp.mega_login(who uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN PERFORM set_config('request.jwt.claim.sub',who::text,true);PERFORM set_config('request.jwt.claim.role','authenticated',true);END $$;
DO $$
DECLARE users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];ids uuid[];g uuid;d uuid;r uuid;offer timestamptz;v jsonb;s jsonb;config jsonb;totals jsonb;expected jsonb;n integer;k integer;i integer;money_i integer;winners uuid[];failed boolean;before_counts jsonb;
BEGIN
 FOR i IN 1..3 LOOP INSERT INTO auth.users(id) VALUES(users[i]);UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=users[i];INSERT INTO public.profiles(id,username,is_active) VALUES(users[i],'Mega proof '||users[i],true) ON CONFLICT(id) DO UPDATE SET is_active=true;END LOOP;
 PERFORM pg_temp.mega_login(users[1]);
 config:=private.mega_competition_config();config:=jsonb_set(config,'{course,holes}','9');
 FOR money_i IN 0..1 LOOP FOR n IN 2..2 LOOP FOR k IN 1..n LOOP
  g:=gen_random_uuid();ids:=ARRAY[gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];offer:=clock_timestamp()+interval '10 minutes';
  INSERT INTO public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end) VALUES(g,'game_selection',money_i=1,4,offer,0,false,false);
  INSERT INTO public.players(id,game_id,user_id,position,chips,is_bot) SELECT ids[x],g,users[x],5-x,100,false FROM generate_series(1,n)x;
  PERFORM pg_temp.mega_login(users[1]);PERFORM set_config('request.jwt.claim.role','service_role',true);UPDATE private.game_recovery_dispatch_state SET last_completed_at=clock_timestamp(),last_outcome='completed';PERFORM set_config('request.jwt.claim.role','authenticated',true);
  v:=public.mega_configure(g,ids[1],4,'mega-card-golf',jsonb_build_object('ante_amount',5,'mega',config),offer);d:=(v#>>'{dealer_game,id}')::uuid;
  PERFORM pg_temp.mega_assert((public.mega_configure(g,ids[1],4,'mega-card-golf',jsonb_build_object('ante_amount',5,'mega',config),offer)->>'deduped')::boolean,'setup duplicate');
  FOR i IN 2..n LOOP PERFORM pg_temp.mega_login(users[i]);PERFORM public.submit_ante_decision(g,d,ids[i],'ante_up');END LOOP;
  PERFORM pg_temp.mega_assert((SELECT mega_fast=(money_i=0) FROM private.mega_live_matches WHERE dealer_game_id=d),'live mode');
  SELECT state,round_id INTO STRICT s,r FROM private.mega_live_matches WHERE dealer_game_id=d;
  SELECT jsonb_object_agg(ids[x]::text,CASE WHEN x<=k THEN -4 ELSE 12 END),array_agg(ids[x]) FILTER(WHERE x<=k) INTO totals,winners FROM generate_series(1,n)x;
  -- Deliberate terminal settlement fixture; separate service tests earn all holes.
  s:=s||jsonb_build_object('phase','complete','hole',9,'scores',totals,'holes',(SELECT jsonb_agg(jsonb_build_object('hole',h,'scores',CASE WHEN h=9 THEN totals ELSE (SELECT jsonb_object_agg(ids[x]::text,0) FROM generate_series(1,n)x) END)) FROM generate_series(1,9)h));
  UPDATE private.mega_live_matches SET state=s,revision=revision+1 WHERE dealer_game_id=d;
  expected:=private.split_whole_chips_clockwise(g,winners,(n-k)*5,4);FOR i IN k+1..n LOOP expected:=expected||jsonb_build_object(ids[i]::text,-5);END LOOP;
  IF k=1 THEN
   CREATE OR REPLACE FUNCTION pg_temp.mega_fail_snapshot() RETURNS trigger LANGUAGE plpgsql AS $f$BEGIN IF NOT EXISTS(SELECT FROM public.players WHERE game_id=NEW.game_id AND chips<>100) THEN RAISE EXCEPTION 'failure_before_chips';END IF;RAISE EXCEPTION 'mega_after_chips';END $f$;
   CREATE TRIGGER mega_proof_failure BEFORE INSERT ON public.session_player_snapshots FOR EACH ROW EXECUTE FUNCTION pg_temp.mega_fail_snapshot();failed:=false;
   BEGIN PERFORM private.mega_live_settle(d);EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'mega_after_chips' THEN RAISE;END IF;failed:=true;END;
   DROP TRIGGER mega_proof_failure ON public.session_player_snapshots;
   PERFORM pg_temp.mega_assert(failed AND (SELECT bool_and(chips=100) FROM public.players WHERE game_id=g),'after-chip failure restores chips');
   PERFORM pg_temp.mega_assert(NOT EXISTS(SELECT FROM public.game_results WHERE dealer_game_id=d) AND NOT EXISTS(SELECT FROM public.gameplay_transfer_batches WHERE dealer_game_id=d) AND NOT EXISTS(SELECT FROM public.session_player_snapshots WHERE dealer_game_id=d),'after-chip failure rolls back result journal snapshots');
  END IF;
  UPDATE public.games SET pending_session_end=k=n WHERE id=g;
  PERFORM private.mega_live_settle(d);PERFORM private.mega_live_settle(d);
  SET CONSTRAINTS ALL IMMEDIATE;
  PERFORM pg_temp.mega_assert((SELECT settlement=expected FROM private.mega_live_matches WHERE dealer_game_id=d),'exact settlement');
  PERFORM pg_temp.mega_assert((SELECT bool_and(chips=100+(expected->>id::text)::integer) AND sum(chips)=n*100 FROM public.players WHERE game_id=g),'canonical balances and conservation');
  PERFORM pg_temp.mega_assert((SELECT count(*)=1 AND bool_and(player_chip_changes=expected) FROM public.game_results WHERE dealer_game_id=d),'one canonical result');
  IF k<n THEN PERFORM pg_temp.mega_assert((SELECT count(*)=1 AND bool_and(unmatched_deltas='{}') FROM public.gameplay_transfer_batches WHERE dealer_game_id=d),'one balanced canonical transfer batch');END IF;
  IF k=n THEN PERFORM pg_temp.mega_assert((SELECT status='session_ended' FROM public.games WHERE id=g),'terminal disposition');END IF;
  SET CONSTRAINTS ALL DEFERRED;
 END LOOP;END LOOP;END LOOP;
END $$;

SELECT true AS proof_passed;
ROLLBACK;
