-- Generated positions and events are inserted by dev/stick/proof.mjs.
update private.links_admission set stick_enabled=true where singleton;
create function pg_temp.assert_stick(v boolean,case_name text) returns void language plpgsql as $$
begin if v is distinct from true then raise exception 'Stick proof failed: %',case_name;end if;end $$;
create function pg_temp.stick_actor(who uuid) returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'role','authenticated')::text,true);
end $$;
create function pg_temp.stick_call(who uuid,kind text,d uuid,op text,rev bigint,req uuid,cmd jsonb) returns jsonb language plpgsql as $$
declare reply jsonb;
begin
 perform set_config('request.jwt.claim.role','service_role',true);
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 set local role service_role;
 reply:=public.stick_step(who,kind,d,op,rev,req,cmd->'input',cmd->'play');
 reset role;
 return reply;
end $$;
create function pg_temp.stick_failure() returns trigger language plpgsql as $$
begin
 if current_setting('stick.failure',true)='yes' and exists(select from public.players where game_id=new.game_id and chips=-9)
 then raise exception 'stick:after_chips';end if;
 return new;
end $$;
create trigger stick_failure before insert on public.session_player_snapshots for each row execute function pg_temp.stick_failure();
do $test$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();bad uuid:=gen_random_uuid();who uuid;
 kind text; variant text; vectors jsonb; cmd jsonb; gid uuid; x uuid;y uuid;d uuid; offer jsonb; v jsonb; other jsonb;
 deadline timestamptz; rev bigint; req uuid; op text; failed boolean; first_id uuid; second_id uuid; expected uuid;
 m private.hill_matches; expire boolean; old_id uuid; prev_req uuid; prev_rev bigint; prev_cmd jsonb; prev_user uuid;
 lane text; paid boolean;
begin
 perform pg_temp.assert_stick(not has_function_privilege('authenticated','public.stick_step(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)','execute')
   and not has_table_privilege('anon','private.stick_commands','select'),'service only');
 foreach who in array array[a,b,bad] loop
  insert into auth.users(id) values(who);
  insert into public.account_access(user_id,enabled,ever_enabled) values(who,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true;
  insert into public.profiles(id,username,is_active) values(who,'Stick proof '||who,true) on conflict(id) do update set is_active=true;
 end loop;
 v:=pg_temp.stick_call(a,'practice',null,'state',null,null,null);
 perform pg_temp.assert_stick(v#>>'{state,rules,version}'='shootin-stick/2' and v->'practiceRules'=private.stick_rules()
   and not private.stick_known_rules(null) and not private.stick_known_rules('{"version":"shootin-stick/2"}'),'seven foot admission');
 d:=(v#>>'{state,id}')::uuid;req:=gen_random_uuid();
 cmd:=$practice$PRACTICE_CASE$practice$::jsonb;
 update private.stick_practice set state=state||jsonb_build_object('board',cmd#>'{play,before}') where id=d;
 v:=pg_temp.stick_call(a,'practice',d,'play',0,req,cmd);
 perform pg_temp.assert_stick(v->>'revision'='1' and v#>'{state,board}'=cmd#>'{play,board}'
   and not exists(select from public.players where user_id in (a,b))
   and not exists(select from public.player_transactions where profile_id in(a,b))
   and not exists(select from private.hill_matches where inviter in(a,b))
   and not exists(select from private.delayed_matches where organizer in(a,b)),'practice isolation');
 failed:=false;
 begin perform pg_temp.stick_call(b,'practice',d,'state',null,null,null);
 exception when no_data_found then failed:=true;end;
 perform pg_temp.assert_stick(failed,'practice ownership');
 -- Only the synthetic practice row is moved back to test a saved legacy rack.
 update private.stick_practice set state=jsonb_set(state,'{rules,version}','"shootin-stick/1"') where id=d;
 v:=pg_temp.stick_call(a,'practice',null,'state',null,null,null);
 perform pg_temp.assert_stick(v#>>'{state,rules,version}'='shootin-stick/1' and v#>>'{state,id}'=d::text,'legacy resume');
 cmd:=jsonb_set($next$NEXT_RACK$next$::jsonb,'{play,nextRules}',private.stick_rules());
 failed:=false;
 begin perform pg_temp.stick_call(a,'practice',d,'play',1,gen_random_uuid(),jsonb_set(cmd,'{input,action}','"reset"'));
 exception when others then if sqlerrm<>'stick:identity' then raise;end if;failed:=true;end;
 perform pg_temp.assert_stick(failed,'no implicit resize');
 req:=gen_random_uuid();
 v:=pg_temp.stick_call(a,'practice',d,'play',1,req,cmd);
 other:=pg_temp.stick_call(a,'practice',d,'play',1,req,cmd);
 perform pg_temp.assert_stick(v->'state'=other->'state' and v#>>'{state,rules,version}'='shootin-stick/2'
   and v->>'revision'='2' and v#>'{state,board}'=cmd#>'{play,board}','explicit rerack once');
 foreach lane in array array['live','async','async-play'] loop
  paid:=lane<>'async-play';
  kind:=case when paid then lane else 'async' end;
  old_id:=null;
  for vectors in select value from jsonb_array_elements($cases$STICK_CASES$cases$::jsonb->kind) loop
   variant:=vectors->>'kind';expire:=variant='expiry';
   if variant='abandoned' and kind='live' then continue;end if;
   perform pg_temp.stick_actor(a);
   if kind='live' then
    gid:=gen_random_uuid();x:=gen_random_uuid();y:=gen_random_uuid();deadline:=clock_timestamp()+interval '10 minutes';
    insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end)
     values(gid,'game_selection',true,4,deadline,0,false,false);
    insert into public.players(id,game_id,user_id,position,chips,is_bot) values(x,gid,a,4,0,false),(y,gid,b,2,0,false);
    perform pg_temp.assert_stick((public.stick_capabilities(gid)->>'enabled')::boolean,'Live capability');
    offer:=jsonb_build_object('ante_amount',9);
    failed:=false;
    begin perform public.links_configure(gid,x,4,'shootin-stick',offer||'{"ante_amount":0}',deadline);
    exception when others then if sqlerrm<>'links:config' then raise;end if;failed:=true;end;
    perform pg_temp.assert_stick(failed,'invalid stake');
    d:=(public.links_configure(gid,x,4,'shootin-stick',offer,deadline)#>>'{dealer_game,id}')::uuid;
    perform pg_temp.assert_stick((public.links_configure(gid,x,4,'shootin-stick',offer,deadline)->>'deduped')::boolean and
      not exists(select from private.hill_matches where id=d),'requires consent');
    perform pg_temp.stick_actor(b);
    perform public.submit_ante_decision(gid,d,y,'ante_up');
    first_id:=a;second_id:=b;
   else
    perform pg_temp.assert_stick(public.delayed_capabilities()->'games' @> '[{"id":"shootin-stick","stake":5,"realQualified":true,"realOnly":false}]','async capability');
    offer:=jsonb_build_array(jsonb_build_object('game','shootin-stick','stake',9,'config',private.stick_rules()));
    failed:=false;
    begin perform public.delayed_create(gen_random_uuid(),b,paid,jsonb_set(offer,'{0,stake}','0'));
    exception when others then if sqlerrm<>'delayed:invalid_child' then raise;end if;failed:=true;end;
    perform pg_temp.assert_stick(failed,'invalid Async stake');
    req:=gen_random_uuid();gid:=public.delayed_create(req,b,paid,offer);
    perform pg_temp.assert_stick(gid=public.delayed_create(req,b,paid,offer),'invitation retry');
    failed:=false;
    begin perform public.delayed_create(req,b,not paid,offer);
    exception when others then if sqlerrm<>'delayed:request_conflict' then raise;end if;failed:=true;end;
    perform pg_temp.assert_stick(failed,'no retry across modes');
    perform pg_temp.stick_actor(b);
    perform public.delayed_respond(gid,gen_random_uuid(),(select offer_hash from private.delayed_matches where id=gid),'accept');
    select id,actor into strict d,first_id from private.delayed_children where match_id=gid and expires_at=available_at+interval '72 hours';
    second_id:=case first_id when a then b else a end;
    perform pg_temp.stick_actor(first_id);
    perform pg_temp.assert_stick(public.delayed_home(gid)#>>'{lineup,0,game}'='shootin-stick' and public.delayed_home(gid)#>>'{lineup,0,playable}'='true','playable');
   end if;
   if old_id is not null then
    perform pg_temp.stick_call(prev_user,kind,old_id,case when prev_cmd?'submit' then 'submit' else 'play' end,prev_rev,prev_req,prev_cmd);
    perform pg_temp.assert_stick(not exists(select from public.game_results where game_id=gid),'late replay isolated');
   end if;
   v:=pg_temp.stick_call(first_id,kind,d,'state',null,null,null);
   perform pg_temp.assert_stick(v#>>'{state,rules,version}'='shootin-stick/2','version '||lane);
   failed:=false;
   begin perform pg_temp.stick_call(bad,kind,d,'state',null,null,null);
   exception when no_data_found then failed:=true;end;
   perform pg_temp.assert_stick(failed,'nonparticipant');
   failed:=false;
   begin perform pg_temp.stick_call(second_id,kind,d,'play',(v->>'revision')::bigint,gen_random_uuid(),null);
   exception when others then if sqlerrm<>'stick:stale' then raise;end if;failed:=true;end;
   perform pg_temp.assert_stick(failed,'wrong actor');
   expected:=first_id;
   if expire then
    expected:=second_id;
    if kind='live' then
     update public.games set pending_session_end=true where id=gid;
     update private.hill_matches set due_ms=0 where id=d;
     perform private.hill_recover(d);perform private.hill_recover(d);
    else
     update private.delayed_children set available_at=clock_timestamp()-interval '73 hours' where id=d;
     perform private.hill_recover(d);perform private.hill_recover(d);
    end if;
   else
    -- Only these newly admitted rollback fixtures start at the final 8.
    if kind='live' then
     update private.hill_matches set state=state||jsonb_build_object('board',vectors->'before') where id=d;
    else
     update private.delayed_children set state=state||jsonb_build_object('board',vectors->'before') where id=d;
    end if;
    if variant='loss' then expected:=second_id;end if;
    for cmd in select value from jsonb_array_elements(vectors->'cmds') loop
     who:=first_id;op:=case when cmd?'submit' then 'submit' else 'play' end;
     req:=gen_random_uuid();rev:=(v->>'revision')::bigint;
     if kind='live' or op='submit' then
      perform set_config('stick.failure','yes',true);failed:=false;
      begin perform pg_temp.stick_call(who,kind,d,op,rev,req,cmd);
      exception when others then if sqlerrm<>'stick:after_chips' then raise;end if;failed:=true;end;
      perform set_config('stick.failure','no',true);
      perform pg_temp.assert_stick(failed and not exists(select from public.players where game_id=gid and chips<>0)
       and not exists(select from public.game_results where game_id=gid) and not exists(select from public.gameplay_transfer_batches where game_id=gid)
       and not exists(select from private.stick_commands where request_id=req) and not exists(select from private.hill_receipts where match_id=d)
       and not exists(select from public.player_transactions where source_game_id=gid)
       and not exists(select from public.session_player_snapshots where game_id=gid),'atomic rollback');
     end if;
     v:=pg_temp.stick_call(who,kind,d,op,rev,req,cmd);
     other:=pg_temp.stick_call(who,kind,d,op,rev,req,cmd);
     perform pg_temp.assert_stick(other->'revision'=v->'revision' and v->'state'=other->'state','duplicate');
    end loop;
    if variant='abandoned' then
     perform pg_temp.assert_stick(not exists(select from public.game_results where game_id=gid),'pending visit private');
     update private.delayed_children set available_at=clock_timestamp()-interval '73 hours' where id=d;
     perform private.hill_recover(d);perform private.hill_recover(d);
    else
     old_id:=d;prev_req:=req;prev_cmd:=cmd;prev_rev:=rev;prev_user:=who;
    end if;
   end if;
   set constraints all immediate;set constraints all deferred;
   perform pg_temp.assert_stick((select count(*)=2 and sum(chips)=0 and bool_and(chips=case user_id when expected then 9 else -9 end) from public.players where game_id=gid)
    and (select count(*)=2 and bool_and(chips=case user_id when expected then 9 else -9 end) from public.session_player_snapshots where game_id=gid)
    and (select count(*)=1 from public.game_results where game_id=gid)
    and (select count(*)=1 and bool_and(unmatched_deltas='{}' and transfers#>>'{0,amount}'='9'
      and transfers#>>'{0,to,playerId}'=(select id::text from public.players where game_id=gid and user_id=expected)
      and transfers#>>'{0,from,playerId}'=(select id::text from public.players where game_id=gid and user_id<>expected))
      from public.gameplay_transfer_batches where game_id=gid),'canonical payout '||kind||variant);
   if kind='live' then
    update private.hill_matches set close_ms=0 where id=d;
    perform private.hill_recover(d);perform private.links_finish(d);
    perform pg_temp.assert_stick((select status=case when expire then 'session_ended' else 'game_selection' end from public.games where id=gid),'continuation');
   else
    perform pg_temp.assert_stick((select status='settled' and real_money=paid from private.delayed_matches where id=gid)
      and (select terminal from private.delayed_children where id=d)
      and (select real_money=paid from public.games where id=gid),'terminal mode '||lane);
    perform pg_temp.assert_stick(case when paid then
     (select count(*)=2 and sum(amount)=0 and bool_and(amount=case profile_id when expected then 9 else -9 end)
      from public.player_transactions where source_game_id=gid and transaction_type='SessionResult')
     else not exists(select from public.player_transactions where source_game_id=gid) end,'net account posting '||lane);
   end if;
  end loop;
 end loop;
 -- A mixed paid lineup and two play-money racks both net to zero.
 update private.links_admission set darts_real=true where singleton;
 foreach paid in array array[true,false] loop
 set constraints all deferred;
 perform pg_temp.stick_actor(a);
 offer:=jsonb_build_array(jsonb_build_object('game','shootin-stick','stake',9,'config',private.stick_rules()),
   jsonb_build_object('game','darts','stake',9,'config',private.darts_rules('301')));
 if not paid then
  failed:=false;
  begin perform public.delayed_create(gen_random_uuid(),b,false,offer);
  exception when others then if sqlerrm<>'darts:closed' then raise;end if;failed:=true;end;
  perform pg_temp.assert_stick(failed,'Bullseye remains real only');
  offer:=jsonb_build_array(offer->0,offer->0);
 end if;
 gid:=public.delayed_create(gen_random_uuid(),b,paid,offer);
 perform pg_temp.stick_actor(b);
 perform public.delayed_respond(gid,gen_random_uuid(),(select offer_hash from private.delayed_matches where id=gid),'accept');
 select id,actor,revision into strict d,first_id,rev from private.delayed_children where match_id=gid and ordinal=1;
 select id,actor into strict old_id,second_id from private.delayed_children where match_id=gid and ordinal=2;
 vectors:=($mixed$MIXED_CASES$mixed$::jsonb)->(case when first_id=second_id then 0 else 1 end);
 update private.delayed_children set state=state||jsonb_build_object('board',vectors->'before') where id=d;
 v:=pg_temp.stick_call(first_id,'async',d,'play',rev,gen_random_uuid(),vectors#>'{cmds,0}');
 v:=pg_temp.stick_call(first_id,'async',d,'submit',(v->>'revision')::bigint,gen_random_uuid(),'{}');
 perform pg_temp.assert_stick(not exists(select from public.game_results where game_id=gid)
   and not exists(select from public.player_transactions where source_game_id=gid),'mixed parent still open');
 update private.delayed_children set available_at=clock_timestamp()-interval '73 hours' where id=old_id;
 perform private.hill_recover(old_id);perform private.hill_recover(old_id);
 set constraints all immediate;
 perform pg_temp.assert_stick((select count(*)=2 and bool_and(chips=0) from public.players where game_id=gid)
   and (select count(*)=1 from public.game_results where game_id=gid and winner_player_id is null)
   and (select count(*)=2 and bool_and(chips=0) from public.session_player_snapshots where game_id=gid)
   and not exists(select from public.gameplay_transfer_batches where game_id=gid)
   and (select status='settled' and real_money=paid from private.delayed_matches where id=gid)
   and case when paid then (select count(*)=2 and bool_and(amount=0) from public.player_transactions where source_game_id=gid)
     else not exists(select from public.player_transactions where source_game_id=gid) end,'net tie');
 end loop;
end $test$;
