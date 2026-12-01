-- Seed only synthetic authoritative round boundaries, then exercise the real
-- locked commit, review and canonical settlement owners inside rollback.
DO $$
DECLARE a uuid;b uuid;winner uuid;loser uuid;m uuid;child uuid;c private.delayed_children;s jsonb;r jsonb;result jsonb;
 real_i boolean;winner_i int;mode_i text;choice text;at_i bigint;request uuid;fp jsonb;e record;frozen jsonb;
BEGIN
 SELECT x.a,x.b INTO a,b FROM sealed_actors x;
 FOREACH real_i IN ARRAY ARRAY[false,true] LOOP FOR winner_i IN 1..2 LOOP
 FOREACH mode_i IN ARRAY ARRAY['sole','both','neither'] LOOP
 FOREACH choice IN ARRAY ARRAY['play','skip'] LOOP
  IF mode_i<>'sole' AND choice='skip' THEN CONTINUE;END IF;
  winner:=CASE WHEN winner_i=1 THEN a ELSE b END;loser:=CASE WHEN winner_i=1 THEN b ELSE a END;
  m:=pg_temp.sealed_fixture('tri-towers',real_i);SELECT * INTO c FROM private.delayed_children WHERE match_id=m;child:=c.id;
  UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '12 hours' WHERE id=child;
  at_i:=floor(extract(epoch FROM clock_timestamp()-interval '11 hours')*1000);
  s:=c.state||jsonb_build_object('round',2,'totals',jsonb_build_object(winner::text,CASE WHEN mode_i='neither' THEN 2000 ELSE 80000 END,loser::text,CASE WHEN mode_i='both' THEN 40000 WHEN mode_i='neither' THEN 500 ELSE 39950 END),
   'attempts',jsonb_build_array(jsonb_build_object('actor',winner,'round',1,'score',CASE WHEN mode_i='neither' THEN 1000 ELSE 40000 END,'at',at_i,'board','{}'::jsonb),
    jsonb_build_object('actor',loser,'round',1,'score',CASE WHEN mode_i='both' THEN 40000 WHEN mode_i='neither' THEN 500 ELSE 39950 END,'at',at_i,'board','{}'::jsonb),
    jsonb_build_object('actor',winner,'round',2,'score',CASE WHEN mode_i='neither' THEN 1000 ELSE 40000 END,'at',at_i,'board','{}'::jsonb)));
  s:=jsonb_set(s,ARRAY['parts',winner::text,'submitted'],'true');UPDATE private.delayed_children SET state=s WHERE id=child;
  PERFORM set_config('request.jwt.claim.sub',loser::text,true);
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)#>>'{lineup,0,regularComplete}'='false','N-1,N waits for final submission');
  PERFORM pg_temp.sealed_assert(NOT EXISTS(SELECT FROM jsonb_array_elements(public.delayed_reviews(child)->'events') shown_event WHERE (shown_event->>'round')::int=2),'same round stays sealed');
  PERFORM pg_temp.sealed_assert((SELECT NOT private.delayed_sealed_can_play(leader_child,winner) FROM private.delayed_children leader_child WHERE id=child),'leader cannot get two ahead');
  r:=public.delayed_sealed_load(child,loser);s:=jsonb_set(r->'state','{attempts}',s->'attempts'||jsonb_build_array(jsonb_build_object('actor',loser,'round',2,'score',CASE WHEN mode_i='both' THEN 40000 WHEN mode_i='neither' THEN 500 ELSE 39950 END,'at',at_i,'board','{}'::jsonb)));
  request:=gen_random_uuid();fp:=jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','take_score'));
  result:=public.delayed_sealed_commit(child,loser,(r->>'revision')::bigint,s,'action',at_i,true,request,fp);
  PERFORM pg_temp.sealed_assert(public.delayed_sealed_commit(child,loser,(r->>'revision')::bigint,s,'action',at_i,true,request,fp)->>'outcome'='duplicate','final submission duplicate');
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)#>>'{lineup,0,regularComplete}'='true','N,N exposes final review phase');
  PERFORM pg_temp.sealed_assert(NOT EXISTS(SELECT FROM private.delayed_review_seen seen JOIN private.delayed_current_review_events event_row ON event_row.id=seen.event_id WHERE event_row.child_id=child),'submission never acknowledges results');
  SELECT * INTO c FROM private.delayed_children WHERE id=child;
  IF mode_i='both' THEN
   PERFORM pg_temp.sealed_assert(NOT c.terminal AND c.state->'optionalBonus' IS NULL AND private.delayed_sealed_can_play(c,a) AND private.delayed_sealed_can_play(c,b),'both qualify: automatic competitive bonus without choice');
   PERFORM pg_temp.sealed_empty(child,a);PERFORM pg_temp.sealed_empty(child,b);PERFORM pg_temp.sealed_finance(m,real_i);CONTINUE;
  END IF;
  PERFORM pg_temp.sealed_finance(m,real_i);
  PERFORM pg_temp.sealed_assert(c.terminal AND (SELECT organizer_delta=CASE WHEN winner=a THEN 3 ELSE -3 END FROM private.delayed_settlements WHERE match_id=m),'regular-round winner is settled exactly');
  IF mode_i='neither' THEN PERFORM pg_temp.sealed_assert(c.state->'optionalBonus' IS NULL,'neither qualify: no bonus');CONTINUE;END IF;
  PERFORM pg_temp.sealed_assert(c.state#>>'{competitiveResult,winner}'=winner::text AND private.delayed_sealed_bonus_open(c,winner) AND NOT private.delayed_sealed_bonus_open(c,loser),'sole qualifier locked despite possible negative bonus');
  frozen:=c.state->'competitiveResult';
  PERFORM pg_temp.sealed_assert(private.optional_bonus_async_actor('tri-towers',c.config-'version',c.state) IS NULL AND private.optional_bonus_async_actor('tri-towers',c.config||'{"version":"unknown"}'::jsonb,c.state) IS NULL,'unknown and missing rules fail closed');
  FOR e IN SELECT id FROM private.delayed_current_review_events WHERE child_id=child AND (actor=winner OR kind='child') ORDER BY CASE WHEN kind='child' THEN 1 ELSE 0 END,round LOOP PERFORM public.delayed_review_ack(e.id);END LOOP;
  PERFORM public.delayed_finale_ack(m);
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)->>'reviewsComplete'='true' AND public.delayed_home(m)#>>'{lineup,0,bonusAvailable}'='false','loser finishes before winner bonus choice');
  r:=public.delayed_sealed_load(child,winner);request:=gen_random_uuid();fp:=jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','bonus_'||choice));
  result:=public.delayed_sealed_commit(child,winner,(r->>'revision')::bigint,r->'state','action',at_i,false,request,fp);
  IF choice='play' THEN
   r:=public.delayed_sealed_load(child,winner);s:=jsonb_set(r->'state','{attempts}',r#>'{state,attempts}'||jsonb_build_array(jsonb_build_object('actor',winner,'round',3,'score',-2300,'at',at_i,'board','{}'::jsonb)));
   request:=gen_random_uuid();fp:=jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','take_score'));
   result:=public.delayed_sealed_commit(child,winner,(r->>'revision')::bigint,s,'action',at_i,true,request,fp);
   PERFORM pg_temp.sealed_assert(result#>>ARRAY['record','state','totals',winner::text]='77700','personal bonus points retained');
  END IF;
  PERFORM pg_temp.sealed_assert((SELECT state->'competitiveResult'=frozen FROM private.delayed_children WHERE id=child),'bonus preserves frozen competitive scores and winner');
  PERFORM pg_temp.sealed_assert(NOT EXISTS(SELECT FROM private.delayed_current_review_events WHERE child_id=child AND round=3),'personal bonus never becomes opponent review debt');
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)->>'reviewsComplete'='true','late bonus never reopens loser results');
  PERFORM pg_temp.sealed_finance(m,real_i);
 END LOOP;END LOOP;END LOOP;END LOOP;
END $$;
SELECT 'PASS: regular-round embargo/limit, sole winner near threshold, both/neither qualifiers, Play/Skip, loser ending, negative personal bonus, exact canonical payout, duplicate and no implicit ACK' round_flow_proof;
