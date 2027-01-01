-- Generated throw vectors are inserted by dev/darts/money-proof.mjs.
update private.links_admission set darts_real=true where singleton;
create function pg_temp.assert_darts(v boolean,case_name text) returns void language plpgsql as $$
begin if v is distinct from true then raise exception 'Darts proof failed: %',case_name;end if;end $$;
create function pg_temp.dart_actor(who uuid) returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'role','authenticated')::text,true);
end $$;
create function pg_temp.dart_call(who uuid,kind text,d uuid,op text,rev bigint,req uuid,cmd jsonb) returns jsonb language plpgsql as $$
declare reply jsonb;
begin
 perform set_config('request.jwt.claim.role','service_role',true);
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 set local role service_role;
 reply:=public.darts_step(who,kind,d,op,rev,req,cmd->'input',cmd->'play');
 reset role;
 return reply;
end $$;
create function pg_temp.dart_failure() returns trigger language plpgsql as $$
begin
 if current_setting('darts.failure',true)='yes' and exists(select from public.players where game_id=new.game_id and chips=-9)
 then raise exception 'darts:after_chips';end if;
 return new;
end $$;
create trigger darts_failure before insert on public.session_player_snapshots for each row execute function pg_temp.dart_failure();
do $test$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();bad uuid:=gen_random_uuid();who uuid;
 kind text; variant text; vectors jsonb; cmd jsonb; gid uuid; x uuid;y uuid;d uuid; offer jsonb; v jsonb; other jsonb;
 deadline timestamptz; rev bigint; req uuid; op text; failed boolean; first_id uuid; second_id uuid; expected uuid;
 timed boolean; elapsed int; height_cmd jsonb; lock_req uuid; prior jsonb;
 check_scores boolean; lobby jsonb; seen_scores jsonb; initial int; viewer uuid; rival uuid; cards_before jsonb;
 viewer_side int; visible_score int; event_id uuid;
 m private.hill_matches; expire boolean; old_id uuid; prev_req uuid; prev_rev bigint; prev_cmd jsonb; prev_user uuid;
begin
 perform pg_temp.assert_darts(not has_function_privilege('authenticated','public.darts_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
   and not has_table_privilege('anon','private.darts_commands','select'),'service only');
 foreach who in array array[a,b,bad] loop
  insert into auth.users(id) values(who);
  insert into public.account_access(user_id,enabled,ever_enabled) values(who,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true;
  insert into public.profiles(id,username,is_active) values(who,'Darts proof '||who,true) on conflict(id) do update set is_active=true;
 end loop;
 foreach kind in array array['live','async'] loop
  old_id:=null;
  for vectors in select value from jsonb_array_elements($cases$DART_CASES$cases$::jsonb||'[{"variant":"301","timeout":true}]'::jsonb) loop
   variant:=vectors->>'variant';expire:=vectors?'timeout';
   check_scores:=kind='async' and vectors?'scoreProof';
   perform pg_temp.dart_actor(a);
   if kind='live' then
    gid:=gen_random_uuid();x:=gen_random_uuid();y:=gen_random_uuid();deadline:=clock_timestamp()+interval '10 minutes';
    insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end)
     values(gid,'game_selection',true,4,deadline,0,false,false);
    insert into public.players(id,game_id,user_id,position,chips,is_bot) values(x,gid,a,4,0,false),(y,gid,b,2,0,false);
    perform pg_temp.assert_darts((public.darts_capabilities(gid)->>'enabled')::boolean,'Live capability');
    offer:=jsonb_build_object('ante_amount',9,'variant',variant);
    failed:=false;
    begin perform public.links_configure(gid,x,4,'darts',offer||'{"ante_amount":0}',deadline);
    exception when others then if sqlerrm<>'links:config' then raise;end if;failed:=true;end;
    perform pg_temp.assert_darts(failed,'invalid stake');
    d:=(public.links_configure(gid,x,4,'darts',offer,deadline)#>>'{dealer_game,id}')::uuid;
    perform pg_temp.assert_darts((public.links_configure(gid,x,4,'darts',offer,deadline)->>'deduped')::boolean and
      not exists(select from private.hill_matches where id=d),'requires consent');
    perform pg_temp.dart_actor(b);
    perform public.submit_ante_decision(gid,d,y,'ante_up');
    first_id:=a;second_id:=b;
   else
    perform pg_temp.assert_darts(public.delayed_capabilities()->'games' @> '[{"id":"darts","realQualified":true}]','async capability');
    offer:=jsonb_build_array(jsonb_build_object('game','darts','stake',9,'config',private.darts_rules(variant)));
    failed:=false;
    begin perform public.delayed_create(gen_random_uuid(),b,false,offer);
    exception when others then if sqlerrm<>'darts:closed' then raise;end if;failed:=true;end;
    perform pg_temp.assert_darts(failed,'money mismatch');
    req:=gen_random_uuid();gid:=public.delayed_create(req,b,true,offer);
    perform pg_temp.assert_darts(gid=public.delayed_create(req,b,true,offer),'invitation retry');
    perform pg_temp.dart_actor(b);
    perform public.delayed_respond(gid,gen_random_uuid(),(select offer_hash from private.delayed_matches where id=gid),'accept');
    select id,actor into strict d,first_id from private.delayed_children where match_id=gid and expires_at=available_at+interval '72 hours';
    second_id:=case first_id when a then b else a end;
    perform pg_temp.dart_actor(first_id);
    perform pg_temp.assert_darts(public.delayed_home(gid)#>>'{lineup,0,game}'='darts' and public.delayed_home(gid)#>>'{lineup,0,playable}'='true','playable');
    if check_scores then
     initial:=case when variant='Cricket' then 0 else variant::int end;
     seen_scores:=jsonb_build_object(a,initial,b,initial);
     perform pg_temp.assert_darts(public.delayed_home(gid)#>'{lineup,0,scores}'=seen_scores,'both starting scores');
     perform pg_temp.dart_actor(bad);
     begin
      perform public.delayed_home(gid);
      raise exception 'Nonparticipant can read match scores';
     exception when insufficient_privilege then null;end;
    end if;
   end if;
   if old_id is not null then
    perform pg_temp.dart_call(prev_user,kind,old_id,'throw',prev_rev,prev_req,prev_cmd);
    perform pg_temp.assert_darts(not exists(select from public.game_results where game_id=gid),'late replay isolated');
   end if;
   v:=pg_temp.dart_call(first_id,kind,d,'state',null,null,null);
   failed:=false;
   begin perform pg_temp.dart_call(bad,kind,d,'state',null,null,null);
   exception when no_data_found then failed:=true;end;
   perform pg_temp.assert_darts(failed,'nonparticipant');
   failed:=false;
   begin perform pg_temp.dart_call(second_id,kind,d,'throw',(v->>'revision')::bigint,gen_random_uuid(),null);
   exception when others then if sqlerrm<>'darts:stale' then raise;end if;failed:=true;end;
   perform pg_temp.assert_darts(failed,'wrong actor');
   timed:=v#>>'{state,rules,version}'='darts/3';
   if timed then
    perform pg_temp.assert_darts(v#>>'{state,rules,meterSpeed}'='100','frozen speed');
    begin
     perform pg_temp.dart_call(first_id,kind,d,'height',(v->>'revision')::bigint,gen_random_uuid(),'{"input":{"x":0,"y":0,"verticalMs":0}}');
     raise exception 'unarmed height';
    exception when others then if sqlerrm<>'darts:invalid_height' then raise;end if;end;
   end if;
   expected:=first_id;
   if expire then
    expected:=second_id;
    if timed then
      v:=pg_temp.dart_call(first_id,kind,d,'arm',(v->>'revision')::bigint,gen_random_uuid(),'{"input":{"x":0,"y":0}}');
    end if;
    perform pg_temp.dart_call(first_id,kind,d,'height',(v->>'revision')::bigint,gen_random_uuid(),
      '{"input":{"x":0,"y":0,"verticalMs":0}}');
    if kind='live' then
     update public.games set pending_session_end=true where id=gid;
     update private.hill_matches set due_ms=0 where id=d;
     perform private.hill_recover(d);perform private.hill_recover(d);
    else
     update private.delayed_children set available_at=clock_timestamp()-interval '73 hours' where id=d;
     perform private.hill_recover(d);perform private.hill_recover(d);
    end if;
   else
    for cmd in select value from jsonb_array_elements(vectors->'cmds') loop
     who:=case cmd->>'side' when '0' then first_id else second_id end;
     op:=case when cmd?'review' then 'review' else 'throw' end;
     req:=gen_random_uuid();rev:=(v->>'revision')::bigint;
     cards_before:=v#>'{state,cards}';
     if op='review' then
      perform pg_temp.assert_darts(v#>>'{state,review}'='true' and
       (jsonb_array_length(v#>'{state,last}')=3 or v#>>'{state,last,-1,bust}'='true'),'replay required');
      failed:=false;
      begin perform pg_temp.dart_call(who,kind,d,'throw',rev,req,cmd);
      exception when others then if sqlerrm<>'darts:invalid_throw' then raise;end if;failed:=true;end;
      perform pg_temp.assert_darts(failed,'throw before OK');
     end if;
     -- Advance only these synthetic clocks to accommodate the two lock inputs.
     if kind='live' then update private.hill_matches set due_ms=due_ms-4000,state=state-'lastAt' where id=d;
     else update private.delayed_children set available_at=available_at-interval '4 seconds',state=state-'lastAt' where id=d;end if;
     if op='throw' then
      if timed then
       prior:=pg_temp.dart_call(who,kind,d,'state',null,null,null);
       v:=pg_temp.dart_call(who,kind,d,'arm',rev,gen_random_uuid(),jsonb_build_object('input',(cmd->'input')-'verticalMs'-'horizontalMs'));
       rev:=rev+1;
       perform pg_temp.assert_darts(v#>>'{state,meter,duration}'='2080' and v->'deadline'=prior->'deadline','arm height');
       elapsed:=case when cmd->>'timeout'='height' then (v#>>'{state,meter,closeMs}')::int
         when (cmd->>'delayed')::boolean then 2200 else (cmd#>>'{input,verticalMs}')::int end;
       perform pg_temp.age_meter(kind,d,elapsed);
       if cmd->>'timeout'='height' then
        perform private.hill_recover(d);
        v:=pg_temp.dart_call(who,kind,d,'state',null,null,null);
        perform pg_temp.assert_darts(v#>array['state','cards',cmd->>'side']=cmd#>'{play,card}' and
          v#>>'{state,open,-1,timedOut}'='true' and (v->>'revision')::bigint=rev+1,'height expired once');
        continue;
       end if;
      end if;
      height_cmd:=jsonb_build_object('input',(cmd->'input')-'horizontalMs');
      lock_req:=gen_random_uuid();
      prior:=pg_temp.dart_call(who,kind,d,'state',null,null,null);
      begin
       perform pg_temp.dart_call(who,kind,d,'throw',rev,gen_random_uuid(),cmd);
       raise exception 'throw without lock';
      exception when others then if sqlerrm<>'darts:invalid_throw' then raise;end if;end;
      begin
       perform pg_temp.dart_call(case who when first_id then second_id else first_id end,kind,d,'height',rev,gen_random_uuid(),height_cmd);
       raise exception 'opponent lock';
      exception when others then if sqlerrm<>'darts:stale' then raise;end if;end;
      v:=pg_temp.dart_call(who,kind,d,'height',rev,lock_req,height_cmd);
      other:=pg_temp.dart_call(who,kind,d,'height',rev,lock_req,height_cmd);
      perform pg_temp.assert_darts((v->>'revision')::bigint=rev+1 and v->'state'=other->'state'
       and v->'deadline'=prior->'deadline' and (v->'state')-'heightLock'-'meter'=(prior->'state')-'meter'
       and v#>'{state,heightLock}'=height_cmd->'input'
       and v->'state'=pg_temp.dart_call(who,kind,d,'state',null,null,null)->'state','lock and reconnect');
      begin
       perform pg_temp.dart_call(who,kind,d,'height',rev,lock_req,jsonb_set(height_cmd,'{input,verticalMs}','1'));
       raise exception 'conflicting retry';
      exception when others then if sqlerrm<>'darts:conflict' then raise;end if;end;
      rev:=rev+1;
      if timed then
       perform pg_temp.assert_darts(v#>>'{state,meter,duration}'='1880','arm aim');
       elapsed:=case when cmd->>'timeout'='aim' then (v#>>'{state,meter,closeMs}')::int
         when (cmd->>'delayed')::boolean then 2000 else (cmd#>>'{input,horizontalMs}')::int end;
       perform pg_temp.age_meter(kind,d,elapsed);
       if (cmd->>'delayed')::boolean then
        begin
         perform pg_temp.dart_call(who,kind,d,'state',rev,req,jsonb_set(cmd,'{input,horizontalMs}','1880'));
         raise exception 'expired frame admitted during delivery';
        exception when others then if sqlerrm<>'darts:invalid_throw' then raise;end if;end;
        other:=pg_temp.dart_call(second_id,kind,d,'state',rev,req,cmd);
        perform pg_temp.assert_darts((other->'state')#-'{meter,at}'=(v->'state')#-'{meter,at}'
          and other#>'{state,meter,pending}' is null,'opponent cannot reserve');
        prior:=pg_temp.dart_call(who,kind,d,'state',rev,req,cmd);
        perform pg_temp.assert_darts(prior#>'{state,meter,pending,input}'=cmd->'input'
          and prior#>'{state,heightLock}'=height_cmd->'input' and prior->'revision'=v->'revision'
          and prior->'deadline'=v->'deadline','exact frame reserved without advancing');
        perform pg_temp.age_meter(kind,d,1200);
        perform private.hill_recover(d);
        other:=pg_temp.dart_call(who,kind,d,'state',rev,req,cmd);
        perform pg_temp.assert_darts((other->'state')#-'{meter,at}'=(prior->'state')#-'{meter,at}'
          and other->'revision'=prior->'revision','retry and recovery cannot renew or retire pending throw');
        begin
         perform pg_temp.dart_call(who,kind,d,'state',rev,gen_random_uuid(),cmd);
         raise exception 'competing tap reserved';
        exception when others then if sqlerrm<>'darts:conflict' then raise;end if;end;
        begin
         perform pg_temp.dart_call(who,kind,d,'throw',rev,req,jsonb_set(cmd,'{input,horizontalMs}','1420'));
         raise exception 'changed aim scored';
        exception when others then if sqlerrm<>'darts:conflict' then raise;end if;end;
       end if;
       if cmd->>'timeout'='aim' then
        v:=pg_temp.dart_call(who,kind,d,op,rev,req,cmd);
        other:=pg_temp.dart_call(who,kind,d,op,rev,req,cmd);
        perform pg_temp.assert_darts(v->'state'=other->'state' and v#>array['state','cards',cmd->>'side']=cmd#>'{play,card}'
          and v#>>'{state,last,-1,timedOut}'='true' and v#>>'{state,review}'='true','late aim and duplicate on third dart');
        continue;
       end if;
      end if;
      begin
       perform pg_temp.dart_call(who,kind,d,'height',rev,gen_random_uuid(),jsonb_set(height_cmd,'{input,verticalMs}','1'));
       raise exception 'relock';
      exception when others then if sqlerrm<>'darts:invalid_height' then raise;end if;end;
      begin
       perform pg_temp.dart_call(who,kind,d,'throw',rev,gen_random_uuid(),jsonb_set(cmd,'{input,verticalMs}','1'));
       raise exception 'replacement height';
      exception when others then if sqlerrm<>'darts:invalid_throw' then raise;end if;end;
     end if;
     if cmd#>>'{play,shot,finish}'='true' then
      perform set_config('darts.failure','yes',true);failed:=false;
      begin perform pg_temp.dart_call(who,kind,d,op,rev,req,cmd);
      exception when others then if sqlerrm<>'darts:after_chips' then raise;end if;failed:=true;end;
      perform set_config('darts.failure','no',true);
      perform pg_temp.assert_darts(failed and not exists(select from public.players where game_id=gid and chips<>0)
       and not exists(select from public.game_results where game_id=gid) and not exists(select from public.gameplay_transfer_batches where game_id=gid)
       and not exists(select from private.darts_commands where request_id=req) and not exists(select from private.hill_receipts where match_id=d)
       and not exists(select from public.player_transactions where source_game_id=gid)
       and not exists(select from public.session_player_snapshots where game_id=gid),'atomic rollback');
     end if;
     v:=pg_temp.dart_call(who,kind,d,op,rev,req,cmd);
     if (cmd->>'delayed')::boolean then
      perform pg_temp.assert_darts(v#>>'{state,last,-1,hit,label}'='20' and v#>>'{state,last,-1,marks}'='1'
       and v#>>'{state,last,-1,dart}'='3' and v#>>'{state,last,-1,visit}'='2'
       and v#>>'{state,review}'='true' and v#>'{state,meter}' is null,'delayed third dart scores once');
     end if;
     if op='throw' then
      other:=pg_temp.dart_call(who,kind,d,'height',rev-1,lock_req,height_cmd);
      perform pg_temp.assert_darts(v#>'{state,heightLock}' is null and other->'state'=v->'state','lock consumed once');
     end if;
     other:=pg_temp.dart_call(who,kind,d,op,rev,req,cmd);
     perform pg_temp.assert_darts(other->'revision'=v->'revision' and v->'state'=other->'state','duplicate');
     if check_scores then
      if op='review' then
       perform pg_temp.assert_darts(cards_before=v#>'{state,cards}','OK preserves both cards');
       rival:=case when who=a then b else a end;
       seen_scores:=seen_scores||jsonb_build_object(rival,v#>'{state,last,-1,score}');
      else
       perform pg_temp.assert_darts(v#>array['state','cards',cmd->>'side']=cmd#>'{play,card}','committed marks and points');
      end if;
      foreach viewer in array array[first_id,second_id] loop
       viewer_side:=case when viewer=first_id then 0 else 1 end;
       rival:=case when viewer=a then b else a end;
       other:=pg_temp.dart_call(viewer,kind,d,'state',null,null,null);
       perform pg_temp.assert_darts(other#>'{state,cards}'=v#>'{state,cards}' and (other->>'side')::int=viewer_side,'reopen as either player');
       perform pg_temp.dart_actor(viewer);
       lobby:=public.delayed_home(gid)#>'{lineup,0}';
       perform pg_temp.assert_darts((lobby#>>array['scores',viewer::text])::int=
        coalesce((v#>>array['state','cards',viewer_side::text,'score'])::int,initial),'own committed score');
       visible_score:=(seen_scores->>rival::text)::int;
       if (lobby->>'terminal')::boolean then
        perform pg_temp.assert_darts(lobby->'result'='null' and lobby#>array['scores',rival::text]='null','final masked');
       else
        if v#>>'{state,review}'='true' and (v#>>'{state,turn}')::int=viewer_side then
         perform pg_temp.assert_darts(lobby#>>array['pendingResults',rival::text]='1','unreviewed visit pending');
         if v#>>'{state,last,-1,visit}'='1' then visible_score:=null;end if;
        end if;
        perform pg_temp.assert_darts((lobby#>>array['scores',rival::text])::int is not distinct from visible_score,
         'last visible opponent score '||variant||' revision '||rev);
       end if;
      end loop;
      if v#>>'{state,visit}'='3' and variant='Cricket' and v#>'{state,open}'='[]' then
       perform pg_temp.assert_darts(v#>'{state,cards,0,marks}'='[3,1,0,0,0,0,0]' and v#>>'{state,cards,0,score}'='20'
        and v#>>'{state,cards,1,score}'='0','S20 T20 S19 survives reply');
      end if;
     end if;
    end loop;
    old_id:=d;prev_req:=req;prev_cmd:=cmd;prev_rev:=rev;prev_user:=who;
   end if;
   set constraints all immediate;set constraints all deferred;
   perform pg_temp.assert_darts((select count(*)=2 and sum(chips)=0 and bool_and(chips=case user_id when expected then 9 else -9 end) from public.players where game_id=gid)
    and (select count(*)=2 and bool_and(chips=case user_id when expected then 9 else -9 end) from public.session_player_snapshots where game_id=gid)
    and (select count(*)=1 from public.game_results where game_id=gid)
    and (select count(*)=1 and bool_and(unmatched_deltas='{}' and transfers#>>'{0,amount}'='9'
      and transfers#>>'{0,to,playerId}'=(select id::text from public.players where game_id=gid and user_id=expected)
      and transfers#>>'{0,from,playerId}'=(select id::text from public.players where game_id=gid and user_id<>expected))
      from public.gameplay_transfer_batches where game_id=gid),'canonical payout '||kind||variant);
   if kind='live' then
    update private.hill_matches set close_ms=0 where id=d;
    perform private.hill_recover(d);perform private.links_finish(d);
    perform pg_temp.assert_darts((select status=case when expire then 'session_ended' else 'game_selection' end from public.games where id=gid),'continuation');
   else
    perform pg_temp.assert_darts((select count(*)=2 and sum(amount)=0 and bool_and(amount=case profile_id when expected then 9 else -9 end)
     from public.player_transactions where source_game_id=gid and transaction_type='SessionResult'),'net account posting');
    if check_scores then
     select e.id into strict event_id from private.delayed_current_review_events e where e.child_id=d and e.kind='child';
     foreach viewer in array array[first_id,second_id] loop
      perform pg_temp.dart_actor(viewer);
      perform public.delayed_review_ack(event_id);
      perform public.delayed_review_ack(event_id);
      lobby:=public.delayed_home(gid)#>'{lineup,0}';
      perform pg_temp.assert_darts(lobby->'scores'=jsonb_build_object(first_id,v#>'{state,cards,0,score}',second_id,v#>'{state,cards,1,score}')
        and lobby->'scores'=public.delayed_match_record(gid,d)#>'{home,lineup,0,scores}','final scores and record');
     end loop;
    end if;
   end if;
  end loop;
 end loop;
end $test$;
