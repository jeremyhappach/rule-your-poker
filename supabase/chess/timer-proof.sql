DO $timers$
DECLARE users uuid[]:=ARRAY[gen_random_uuid(),gen_random_uuid()];parent uuid;child uuid;h text;s jsonb;r jsonb;rev bigint;cfg jsonb;v jsonb;i int;enabled_i boolean;failed boolean;
BEGIN
 FOR i IN 1..2 LOOP
  INSERT INTO auth.users(id) VALUES(users[i]);UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=users[i];
  UPDATE public.profiles SET is_active=true,username='Chess timer proof '||users[i] WHERE id=users[i];INSERT INTO private.chess_preview_users VALUES(users[i]);
 END LOOP;
 FOREACH enabled_i IN ARRAY ARRAY[false,true] LOOP
  UPDATE public.game_defaults SET chess_timer_enabled=enabled_i,chess_turn_seconds=120 WHERE game_type='chess';
  parent:=(pg_temp.chess_rpc(users[1],format('SELECT to_jsonb(public.delayed_create(%L,%L,true,''[{"game":"chess","stake":7}]''::jsonb))',gen_random_uuid(),users[2]))#>>'{}')::uuid;
  SELECT offer_hash INTO h FROM private.delayed_matches WHERE id=parent;
  SELECT config INTO cfg FROM private.delayed_children WHERE match_id=parent;
  UPDATE public.game_defaults SET chess_timer_enabled=NOT enabled_i,chess_turn_seconds=600 WHERE game_type='chess';
  PERFORM pg_temp.chess_rpc(users[2],format('SELECT public.delayed_respond(%L,%L,%L,''accept'')',parent,gen_random_uuid(),h));
  SELECT id,state,revision INTO child,s,rev FROM private.delayed_children WHERE match_id=parent;
  PERFORM pg_temp.chess_assert(s->'rules'=cfg AND cfg->>'version'='ptown-chess/2' AND (cfg->>'timerEnabled')::boolean=enabled_i AND cfg->>'turnMs'='120000','offer freezes on/off and seconds before acceptance');
  PERFORM pg_temp.chess_assert((SELECT expires_at=available_at+interval '72 hours' AND last_call_at=available_at+interval '48 hours' FROM private.delayed_children WHERE id=child),'unopened 72 hour expiry preserved');
  s:=s||jsonb_build_object('opened',true,'clockDuration',CASE WHEN enabled_i THEN 120000 ELSE 0 END,'deadline',CASE WHEN enabled_i THEN floor(extract(epoch FROM clock_timestamp())*1000)::bigint+120000 END);
  v:=public.chess_commit('async',child,(s#>>'{players,0,userId}')::uuid,rev,s,gen_random_uuid(),'{"intent":{"type":"open"}}');
  PERFORM pg_temp.chess_assert(v->>'outcome'='committed','open accepts frozen timer');
  SELECT state,revision INTO s,rev FROM private.delayed_children WHERE id=child;
  IF NOT enabled_i THEN
   PERFORM pg_temp.chess_assert((SELECT gameplay_due_at IS NULL AND expires_at IS NULL AND last_call_at IS NULL FROM private.delayed_children WHERE id=child),'off removes opened deadlines');
   PERFORM set_config('request.jwt.claim.sub',users[1]::text,true);
   v:=public.delayed_home(parent);
   -- Either player can be randomly selected as starter.
   PERFORM set_config('request.jwt.claim.sub',s#>>'{players,0,userId}',true);
   v:=public.delayed_home(parent);
   PERFORM pg_temp.chess_assert(v#>>'{lineup,0,playable}'='true' AND v#>>'{lineup,0,untimed}'='true','off remains playable in lobby');
   PERFORM private.chess_sync('async',child);
   PERFORM pg_temp.chess_assert(NOT private.delayed_expire(child,(SELECT segment FROM private.delayed_children WHERE id=child),NULL),'zero-client recovery cannot expire opened off turn');
   PERFORM pg_temp.chess_assert(private.chess_timeout_state(s)=s,'timeout reducer refuses opened off');
   failed:=false;BEGIN PERFORM public.chess_commit('async',child,(s#>>'{players,0,userId}')::uuid,rev,s,gen_random_uuid(),'{"intent":{"type":"bank","slot":0}}');EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'chess:untimed' THEN RAISE;END IF;failed:=true;END;
   PERFORM pg_temp.chess_assert(failed,'off refuses bank');
   failed:=false;BEGIN PERFORM private.delayed_record_outcome(child,rev,'timeout_forfeit',users[2],'{}');EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'chess:untimed' THEN RAISE;END IF;failed:=true;END;
   PERFORM pg_temp.chess_assert(failed,'off rejects timeout outcome');
   -- Next turn restores the availability window but never a play deadline.
   s:=s||jsonb_build_object('turn',(s->>'turn')::int+1,'turnIndex',1,'opened',false,'deadline',floor(extract(epoch FROM clock_timestamp())*1000)::bigint+129600000);
   v:=public.chess_commit('async',child,(s#>>'{players,0,userId}')::uuid,rev,s,gen_random_uuid(),'{"intent":{"type":"move"}}');
   PERFORM pg_temp.chess_assert(v->>'outcome'='committed' AND (SELECT expires_at=available_at+interval '72 hours' AND gameplay_due_at IS NULL FROM private.delayed_children WHERE id=child),'off successor retains availability');
   -- Unopened expiry still settles once.
   UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '73 hours' WHERE id=child;
   PERFORM private.chess_sync('async',child);PERFORM private.chess_sync('async',child);
   PERFORM pg_temp.chess_assert((SELECT terminal FROM private.delayed_children WHERE id=child),'unopened off timeout still settles');
  ELSE
   PERFORM pg_temp.chess_assert((SELECT gameplay_due_at IS NOT NULL FROM private.delayed_children WHERE id=child),'enabled clock remains scheduled');
  END IF;
 END LOOP;
 PERFORM pg_temp.chess_assert(private.chess_valid_rules(private.chess_rules()),'legacy rules preserved');
 PERFORM pg_temp.chess_assert(NOT private.chess_valid_rules(private.chess_rules()||'{"version":"ptown-chess/2","timerEnabled":true,"turnMs":1000}'),'invalid duration rejected');
 failed:=false;BEGIN UPDATE public.game_defaults SET chess_turn_seconds=0 WHERE game_type='chess';EXCEPTION WHEN check_violation THEN failed:=true;END;
 PERFORM pg_temp.chess_assert(failed,'database default range');
 UPDATE public.game_defaults SET chess_timer_enabled=false,chess_turn_seconds=300 WHERE game_type='chess';
END $timers$;
