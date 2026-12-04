-- Candidate and fixtures execute inside one transaction which always rolls back.
CREATE TEMP TABLE drop357_history AS SELECT id,md5(to_jsonb(m)::text) fingerprint FROM private.delayed_matches m;
CREATE TEMP TABLE drop357_arcade_history AS SELECT id,md5(to_jsonb(r)::text) fingerprint FROM private.arcade_runs r WHERE game='357-drop';
UPDATE private.delayed_drop357_release SET enabled=true,real_qualified=true;
UPDATE private.delayed_sealed_release SET enabled=true;

CREATE FUNCTION pg_temp.drop_command(child uuid,who uuid,intent jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE r jsonb;reply jsonb;request uuid:=gen_random_uuid();
BEGIN
 r:=public.delayed_sealed_load(child,who);
 reply:=public.delayed_sealed_board_step(child,who,request,(r->>'revision')::bigint,(r->>'segment')::bigint,intent);
 PERFORM pg_temp.sealed_assert(NOT(reply?'error'),'command accepted '||intent::text);
 PERFORM pg_temp.sealed_assert(public.delayed_sealed_board_step(child,who,request,(r->>'revision')::bigint,(r->>'segment')::bigint,intent)#>'{record,state}'=reply#>'{record,state}','duplicate command state');
 RETURN jsonb_build_object('request',request,'revision',r->'revision','segment',r->'segment','intent',intent);
END $$;

CREATE FUNCTION pg_temp.drop_round(child uuid,who uuid,play boolean) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE r jsonb;s jsonb;b jsonb;at_i bigint;request uuid;fp jsonb;reply jsonb;command jsonb;
 pair_i int[];keep_i int[];top_i int[];cursor_i int;lane_i int;slot_i int;due_i bigint;completed_round int;
BEGIN
 UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '4 seconds' WHERE id=child;
 r:=public.delayed_sealed_load(child,who);s:=r->'state';completed_round:=(s->>'round')::int;at_i:=floor(extract(epoch FROM (r->>'available_at')::timestamptz)*1000)+1;
 b:=public.delayed_drop357_core(child,who,'deal',(s->>'round')::int,(s->'totals'->>who::text)::bigint,NULL,NULL,NULL,at_i);
 request:=gen_random_uuid();fp:=jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','start'));
 reply:=public.delayed_sealed_commit(child,who,(r->>'revision')::bigint,s||jsonb_build_object('board',b,'segmentStartedAt',at_i),'action',at_i,false,request,fp);
 PERFORM pg_temp.sealed_assert(reply->>'outcome'='committed','shared deal committed');
 PERFORM pg_temp.sealed_assert(public.delayed_sealed_commit(child,who,(r->>'revision')::bigint,s,'action',at_i,false,request,fp)->>'outcome'='duplicate','start receipt replay');
 PERFORM public.delayed_sealed_board_step(child,who);
 IF play THEN
  -- The fixture planner sees the private shuffled deck; every move still uses
  -- the actual action RPC and scoring owner. Browser projections never see it.
  SELECT array_agg(idx ORDER BY idx) INTO pair_i FROM (SELECT min(idx) idx FROM generate_series(0,14) idx GROUP BY ((b->'deck'->>idx)::int%13) HAVING count(*)>=2 LIMIT 1) q;
  SELECT array_agg(idx ORDER BY idx) INTO pair_i FROM (SELECT idx FROM generate_series(0,14) idx WHERE (b->'deck'->>idx)::int%13=(b->'deck'->>pair_i[1])::int%13 ORDER BY idx LIMIT 2) q;
  SELECT array_agg(idx ORDER BY idx) INTO top_i FROM (SELECT unnest(pair_i) idx UNION ALL SELECT min(idx) FROM generate_series(0,14) idx WHERE NOT idx=ANY(pair_i)) q;
  SELECT array_agg(idx ORDER BY idx) INTO keep_i FROM (SELECT unnest(top_i) idx UNION ALL (SELECT idx FROM generate_series(0,14) idx WHERE NOT idx=ANY(top_i) ORDER BY idx LIMIT 9)) q;
  FOR n IN 1..20 LOOP
   r:=public.delayed_sealed_load(child,who);b:=r#>'{state,board}';EXIT WHEN b='null'::jsonb;
   IF b->'laneResults'->0<>'null'::jsonb AND b->'carryChoices'->0='null'::jsonb THEN
    command:=pg_temp.drop_command(child,who,'{"type":"carry","items":[0,0]}');
   ELSIF b->'laneResults'->1<>'null'::jsonb AND b->'carryChoices'->1='null'::jsonb THEN
    command:=pg_temp.drop_command(child,who,'{"type":"carry","items":[1,0,1]}');
   ELSE
    cursor_i:=(b->>'cursor')::int-1;
    IF NOT cursor_i=ANY(keep_i) THEN command:=pg_temp.drop_command(child,who,'{"type":"pass","items":[]}');
    ELSE
     IF cursor_i=ANY(top_i) THEN lane_i:=0;
     ELSIF EXISTS(SELECT FROM jsonb_array_elements(b->'newCards'->1) v WHERE v='null'::jsonb) THEN lane_i:=1;ELSE lane_i:=2;END IF;
     SELECT min(ord)::int-1 INTO slot_i FROM jsonb_array_elements(b->'lanes'->lane_i) WITH ORDINALITY e(v,ord) WHERE v='null'::jsonb AND ord>lane_i;
     command:=pg_temp.drop_command(child,who,jsonb_build_object('type','place','items',jsonb_build_array(lane_i,slot_i)));
    END IF;
   END IF;
  END LOOP;
  PERFORM pg_temp.sealed_assert((SELECT EXISTS(SELECT FROM jsonb_array_elements(state->'attempts') a WHERE a->>'actor'=who::text AND (a->>'round')::int=completed_round) FROM private.delayed_children WHERE id=child),'completed filled round');
 ELSE
  -- Only this fresh fixture's clock is moved past its play deadline. Recover
  -- through the same locked worker transition and immutable attempt owner.
  UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',who::text,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=child;
  reply:=public.delayed_sealed_board_step(child,who);
 END IF;
 RETURN command;
END $$;

DO $$
DECLARE a uuid;b uuid;outsider uuid;m uuid;child uuid;who uuid;other uuid;r jsonb;h jsonb;before_s jsonb;cmd jsonb;real_i boolean;first_i int;play_i boolean;epoch_i bigint;bad boolean;
BEGIN
 SELECT x.a,x.b,x.outsider INTO a,b,outsider FROM sealed_actors x;
 FOREACH real_i IN ARRAY ARRAY[false,true] LOOP
 FOR first_i IN 1..2 LOOP
 FOREACH play_i IN ARRAY ARRAY[false,true] LOOP
  m:=pg_temp.sealed_fixture('357-drop',real_i);SELECT id INTO child FROM private.delayed_children WHERE match_id=m;
  PERFORM pg_temp.sealed_assert((SELECT private.delayed_sealed_can_play(c,a) AND private.delayed_sealed_can_play(c,b) FROM private.delayed_children c WHERE id=child),'both start R1');
  bad:=false;BEGIN PERFORM public.delayed_sealed_board_step(child,outsider);EXCEPTION WHEN insufficient_privilege THEN bad:=true;END;
  PERFORM pg_temp.sealed_assert(bad,'outsider rejected');
  FOR round_i IN 1..3 LOOP
   who:=CASE WHEN first_i=1 THEN a ELSE b END;other:=CASE WHEN first_i=1 THEN b ELSE a END;
   cmd:=pg_temp.drop_round(child,who,play_i AND who=a);
   PERFORM pg_temp.sealed_assert((SELECT NOT private.delayed_sealed_can_play(c,who) AND private.delayed_sealed_can_play(c,other) FROM private.delayed_children c WHERE id=child),'one round lead blocked');
   PERFORM set_config('request.jwt.claim.sub',other::text,true);h:=public.delayed_home(m);r:=public.delayed_reviews(child);
   PERFORM pg_temp.sealed_assert(NOT EXISTS(SELECT FROM jsonb_array_elements(r->'events') e WHERE (e->>'round')::int=round_i),'same round concealed');
   PERFORM set_config('request.jwt.claim.sub','',true);
   PERFORM pg_temp.drop_round(child,other,play_i AND other=a);
   IF round_i<3 THEN PERFORM pg_temp.sealed_assert((SELECT (state->>'round')::int=round_i+1 FROM private.delayed_children WHERE id=child),'paired continuation');END IF;
  END LOOP;
  PERFORM pg_temp.sealed_assert((SELECT terminal FROM private.delayed_children WHERE id=child),'terminal after three');
  PERFORM pg_temp.sealed_assert((SELECT CASE WHEN play_i THEN winner=a AND organizer_delta=3 ELSE winner IS NULL AND organizer_delta=0 END FROM private.delayed_outcomes WHERE child_id=child),'authoritative winner or tie');
  PERFORM pg_temp.sealed_finance(m,real_i);
  before_s:=(SELECT state FROM private.delayed_children WHERE id=child);
  IF cmd IS NOT NULL THEN
   PERFORM public.delayed_sealed_board_step(child,who,(cmd->>'request')::uuid,(cmd->>'revision')::bigint,(cmd->>'segment')::bigint,cmd->'intent');
   PERFORM pg_temp.sealed_assert((SELECT state=before_s FROM private.delayed_children WHERE id=child),'late replay preserves terminal');
  END IF;
  SELECT epoch INTO epoch_i FROM private.push_episodes WHERE match_id=m AND user_id=a;
  PERFORM private.push_sync(m);PERFORM private.push_sync(m);
  PERFORM pg_temp.sealed_assert((SELECT epoch=epoch_i FROM private.push_episodes WHERE match_id=m AND user_id=a),'push deduplication');
  PERFORM pg_temp.sealed_assert((SELECT count(*)=1 FROM private.async_match_attention(a,m) WHERE invitation OR cardinality(turn_keys)>0 OR cardinality(result_keys)>0),'one attention per match');
 END LOOP;END LOOP;END LOOP;
 PERFORM pg_temp.sealed_assert(NOT has_function_privilege('authenticated','public.delayed_drop357_core(uuid,uuid,text,integer,bigint,jsonb,text,integer[],bigint)','execute'),'private rule authority');
 PERFORM pg_temp.sealed_assert(NOT EXISTS(SELECT FROM drop357_history old JOIN private.delayed_matches current_match USING(id) WHERE old.fingerprint<>md5(to_jsonb(current_match)::text)),'existing matches unchanged');
 PERFORM pg_temp.sealed_assert(NOT EXISTS(SELECT FROM drop357_arcade_history old JOIN private.arcade_runs current_run USING(id) WHERE old.fingerprint<>md5(to_jsonb(current_run)::text)),'Arcade unchanged');
END $$;
SELECT 'PASS: both finish orders, three rounds, winners/ties, concealment, continuation, replay, canonical finances, attention and push dedupe' result;
