-- Disposable clone only. Synthetic read fixtures bypass unrelated financial triggers.
SET LOCAL session_replication_role=replica;
SET LOCAL request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
INSERT INTO public.profiles(id,username) VALUES(auth.uid(),'Viewer'),('10000000-0000-4000-8000-000000000002','Peer');
CREATE TEMP TABLE sample AS
 SELECT i,md5('p1match'||i)::uuid id,md5('p1child'||i)::uuid child,
 '10000000-0000-4000-8000-000000000002'::uuid peer
 FROM generate_series(-4,current_setting('fixture.size')::int) i;
INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,created_at,expires_at,accepted_at,settled_at)
 SELECT id,auth.uid(),peer,false,CASE WHEN i>0 THEN 'settled' ELSE 'active' END,'{}',md5(id::text),
 now()-interval '10 days',now()+interval '1 day',now()-interval '9 days',
 CASE WHEN i>0 THEN now()-(i/43)*interval '1 minute' END FROM sample;
INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config,actor,expires_at,state,terminal)
 SELECT child,id,1,'run21',1,'{}',CASE WHEN i%2=0 THEN auth.uid() ELSE peer END,now()+interval '1 day',
 jsonb_build_object('players',jsonb_build_array(auth.uid(),peer),'attempts','[]'::jsonb,'round',1,'completed',i>0),i>0 FROM sample;
INSERT INTO private.delayed_settlements(match_id,game_id,dealer_game_id,result_id,outcome_hash,child_count,organizer_delta,opponent_delta)
 SELECT id,gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),md5(id::text),1,0,0 FROM sample WHERE i>0;
INSERT INTO private.delayed_review_events(child_id,match_id,event_key,kind,round,completed_at,receipt)
 SELECT child,id,id::text,'child',1,now(),'{}' FROM sample WHERE i>0;
INSERT INTO private.delayed_review_seen(event_id,viewer,seen_at)
 SELECT e.id,auth.uid(),now() FROM private.delayed_review_events e JOIN sample s ON s.id=e.match_id;
INSERT INTO private.delayed_finale_seen(match_id,viewer,seen_at) SELECT id,auth.uid(),now() FROM sample WHERE i>0;
SET LOCAL session_replication_role=origin;
ANALYZE private.delayed_matches;
ANALYZE private.delayed_children;
ANALYZE private.delayed_settlements;
ANALYZE private.delayed_review_events;
ANALYZE private.delayed_review_seen;
ANALYZE private.delayed_finale_seen;
