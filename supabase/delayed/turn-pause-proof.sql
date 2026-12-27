-- Append after the helper definitions in sealed-proof.sql, inside BEGIN/ROLLBACK.
do $test$
declare a uuid; b uuid; stranger uuid; m uuid; c private.delayed_children; id_i uuid;
        req uuid; answer jsonb; paused_rev bigint; original timestamptz; peer jsonb; v jsonb;
        game text; age_ms bigint; ms bigint; due bigint; old_board jsonb; r jsonb; actual bigint;
begin
 select x.a,x.b,x.outsider into a,b,stranger from sealed_actors x;
 perform pg_temp.sealed_assert(not has_function_privilege('anon','public.delayed_turn_pause(uuid,uuid,bigint,boolean,jsonb)','execute'),'anonymous denied');
 perform pg_temp.sealed_assert(private.async_play_clock('five-alive','{"phase":"playing","deadline":1000}',1) is null
   and private.async_play_clock('hill-country','{"phase":"playing","deadline":1000}',1) is null
   and private.async_play_clock('chess','{"opened":true,"rules":{"timerEnabled":false},"deadline":1000}',1) is null
   and private.async_play_clock('quintzee','{"phase":"ready","deadline":1000}',1) is null,'availability is not gameplay');
 perform pg_temp.sealed_assert(private.async_play_clock('tri-towers','{"phase":"ready","deadline":1000}',1)=1000,'Tri-Towers playable ready clock');
 foreach game in array array['run21','quintzee','tri-towers','boxdrop','357-drop','take-two','chucky-showdown','crib-lab','mega-card-golf'] loop
   ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
   v:=jsonb_build_object('deadline',ms+5000,'startedAt',ms-2000,'meterAt',ms-600,'status','active',
        'phase',case game when 'chucky-showdown' then 'choose' when 'crib-lab' then 'discard' else 'playing' end,
        'due',ms+5000,'nextDue',ms+5000,'since',ms-500,'score',27);
   r:=private.async_adjust_clock(game,v,ms+8000,3000);
   perform pg_temp.sealed_assert(private.async_play_clock(game,v,ms)=ms+5000 and
     private.async_play_clock(game,r,ms+3000)=ms+8000 and r->'score'=v->'score' and
     (game<>'take-two' or (r->>'meterAt')::bigint=ms+2400),'clock parity '||game);
 end loop;
 foreach game in array array['quintzee','boxdrop'] loop
   m:=pg_temp.sealed_fixture(game,false);
   select * into strict c from private.delayed_children where match_id=m;
   id_i:=c.id; original:=c.expires_at; ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
   -- Enter the real shared board and advance only the synthetic opening phase.
   v:=public.delayed_board_core(game,'deal',c.config,0,null,null,null,ms-4000);
   for phase_i in 1..3 loop
     exit when v->>'phase'='playing';
     v:=public.delayed_board_core(game,'reduce',c.config,0,v,case when v->>'phase'='ready' then 'start' else 'tick' end,
          array[]::integer[],case when v->>'phase'='ready' then ms-1 else (v->>'deadline')::bigint end);
   end loop;
   perform pg_temp.sealed_assert(v->>'phase'='playing','active fixture '||game);
   update private.delayed_children set state=jsonb_set(jsonb_set(state,array['parts',a::text,'board'],v),
      array['parts',b::text,'board'],v),gameplay_due_at=to_timestamp((v->>'deadline')::bigint/1000.0)
       where id=id_i returning * into c;
   peer:=c.state#>array['parts',b::text];old_board:=v;req:=gen_random_uuid();
   perform set_config('request.jwt.claim.sub',stranger::text,true);
   begin perform public.delayed_turn_pause(id_i,req,c.revision,true);raise exception 'outsider admitted';
   exception when insufficient_privilege then null;end;
   perform set_config('request.jwt.claim.sub',a::text,true);
   answer:=public.delayed_turn_pause(id_i,req,c.revision,true);
   paused_rev:=(answer->>'revision')::bigint;
   perform pg_temp.sealed_assert((public.delayed_turn_pause(id_i,req,c.revision,true)->>'duplicate')::boolean,'retry');
   r:=public.delayed_sealed_load(id_i,a);
   perform pg_temp.sealed_assert(r->>'held'='true' and r#>>'{state,board}' is null
      and (public.delayed_home(m)#>>'{lineup,0,turnPause,revision}')::bigint=paused_rev,'private reload');
   begin perform public.delayed_sealed_commit(id_i,a,paused_rev,r->'state','action',ms,false,gen_random_uuid(),'{}');
     raise exception 'played while paused';exception when raise_exception then if sqlerrm<>'delayed:turn_paused' then raise;end if;end;
   perform set_config('request.jwt.claim.sub',b::text,true);
   perform pg_temp.sealed_assert(public.delayed_home(m)#>'{lineup,0,turnPause}' is null and
     public.delayed_sealed_load(id_i,b)#>'{state,board}'=old_board,'peer private and playable');
   perform pg_temp.sealed_assert((select expires_at=original and state#>array['parts',b::text]=peer and
     gameplay_due_at=to_timestamp((old_board->>'deadline')::bigint/1000.0) from private.delayed_children where id=id_i),'peer owns earliest due');
   perform public.delayed_turn_pause(id_i,gen_random_uuid(),paused_rev,true);
   perform set_config('request.jwt.claim.sub',a::text,true);
   select paused_ms,remaining_ms into strict ms,due from private.delayed_turn_pauses where child_id=id_i and actor=a;
   perform pg_temp.sealed_assert(ms+due=(old_board->>'deadline')::bigint,'exact remaining time captured');
   age_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
   perform public.delayed_turn_pause(id_i,gen_random_uuid(),paused_rev,false);
   actual:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
   perform public.delayed_turn_pause(id_i,req,c.revision,true);
   select * into strict c from private.delayed_children where id=id_i;
   v:=c.state#>array['parts',a::text,'board'];
   perform pg_temp.sealed_assert(c.expires_at=original and private.turn_pause(c,a) is null and private.turn_pause(c,b) is not null
     and v-array['deadline','startedAt']=old_board-array['deadline','startedAt']
     and (v->>'deadline')::bigint between age_ms+due and actual+due,'resume preserves board, time and late replay');
   begin perform public.delayed_turn_pause(id_i,gen_random_uuid(),paused_rev,false);raise exception 'stale resume';
   exception when raise_exception then if sqlerrm<>'delayed:stale_action' then raise;end if;end;
   if game='boxdrop' then
     -- Move only the fixture's availability into the past. No client resume
     -- occurs, so the normal sealed recovery tick must consume the deadline.
     update private.delayed_children set available_at=clock_timestamp()-interval '73 hours'
       where id=id_i returning * into c;
     r:=public.delayed_sealed_load(id_i,b,null,true);
     due:=floor(extract(epoch from c.expires_at)*1000)::bigint;
     perform public.delayed_sealed_commit(id_i,b,c.revision,r->'state','tick',due,false);
     perform pg_temp.sealed_assert((select terminal from private.delayed_children where id=id_i)
       and not exists(select from private.delayed_turn_pauses where child_id=id_i),'expiry retires pause without client');
     perform pg_temp.sealed_finance(m,false);
   end if;
 end loop;
 -- 357 Fast Play. Pause in the middle of the first lane, open on another
 -- device, and verify the prefix and deadline seen by the existing journal.
 update drop357_play.setting set mode='friendly_fast' where singleton;
 m:=pg_temp.sealed_fixture('357-drop',false);
 update private.delayed_children set available_at=clock_timestamp()-interval '4 seconds'
   where match_id=m returning * into c;
 ms:=floor(extract(epoch from c.available_at)*1000)::bigint+1;
 v:=public.delayed_drop357_core(c.id,a,'deal',1,0,null,null,null,ms);
 r:=public.delayed_sealed_load(c.id,a);
 perform public.delayed_sealed_commit(c.id,a,c.revision,(r->'state')||jsonb_build_object('board',v,'segmentStartedAt',ms),
   'action',ms,false,gen_random_uuid(),jsonb_build_object('child',c.id,'revision',c.revision,'segment',r->'segment','intent',jsonb_build_object('type','start')));
 perform public.delayed_sealed_board_step(c.id,a);
 id_i:=drop357_fast.admit(c.id,a);
 select * into strict c from private.delayed_children where match_id=m;
 perform set_config('request.jwt.claim.sub',a::text,true);
 answer:=public.delayed_turn_pause(c.id,gen_random_uuid(),c.revision,true,
     jsonb_build_object('id',id_i,'moves','[{"type":"pass","items":[]}]'::jsonb));
 perform pg_temp.sealed_assert(drop357_fast.admit(c.id,a) is null,'paused Fast envelope hidden');
 perform public.delayed_turn_pause(c.id,gen_random_uuid(),(answer->>'revision')::bigint,false);
 perform pg_temp.sealed_assert(drop357_fast.admit(c.id,a)=id_i and
   (select jsonb_array_length(actions)=1 and saved_board->'deadline'=initial->'deadline'
      from drop357_fast.rounds where id=id_i),'357 prefix clock and identity');
 -- Timed real-money Chess uses its separate open and timeout authority.
 insert into private.chess_preview_users values(a),(b) on conflict do nothing;
 update public.game_defaults set chess_timer_enabled=true,chess_turn_seconds=120 where game_type='chess';
 m:=pg_temp.sealed_fixture('chess',true);
 select * into strict c from private.delayed_children where match_id=m;
 original:=c.expires_at;
 v:=c.state||jsonb_build_object('opened',true,'clockDuration',120000,'deadline',floor(extract(epoch from clock_timestamp())*1000)::bigint+120000);
 perform public.chess_commit('async',c.id,c.actor,c.revision,v,gen_random_uuid(),'{"intent":{"type":"open"}}');
 select * into strict c from private.delayed_children where match_id=m;
 perform set_config('request.jwt.claim.sub',c.actor::text,true);
 answer:=public.delayed_turn_pause(c.id,gen_random_uuid(),c.revision,true);
 begin perform public.delayed_chess_inspect(c.id);raise exception 'chess visible';
 exception when raise_exception then if sqlerrm<>'delayed:turn_paused' then raise;end if;end;
 perform private.chess_sync('async',c.id);
 perform public.delayed_turn_pause(c.id,gen_random_uuid(),(answer->>'revision')::bigint,false);
 perform pg_temp.sealed_assert((select expires_at=original and state-'deadline'=c.state-'deadline'
    from private.delayed_children where id=c.id),'chess position, banks and availability');
 -- Real Words admission, begin, pause, and expiry pass with no client.
 m:=pg_temp.sealed_fixture('ptown-words',false);
 select * into strict c from private.delayed_children where match_id=m;
 perform set_config('request.jwt.claim.sub',c.actor::text,true);
 perform public.delayed_words_action(c.id,gen_random_uuid(),c.revision,'begin_turn');
 select * into strict c from private.delayed_children where match_id=m;
 answer:=public.delayed_turn_pause(c.id,gen_random_uuid(),c.revision,true,'{"placements":[]}');
 begin perform public.delayed_words_inspect(c.id);raise exception 'words visible';
 exception when raise_exception then if sqlerrm<>'delayed:turn_paused' then raise;end if;end;
 r:=public.delayed_turn_pause(c.id,gen_random_uuid(),(answer->>'revision')::bigint,false);
 perform pg_temp.sealed_assert(r->'draft'='{"placements":[]}'::jsonb,'draft belongs to resuming actor');
 perform public.delayed_turn_pause(c.id,gen_random_uuid(),(r->>'revision')::bigint,true);
 perform pg_temp.sealed_assert((select expires_at=c.expires_at and gameplay_due_at>clock_timestamp()+interval '71 hours'
   from private.delayed_children where id=c.id),'availability wins during pause');
 update private.delayed_children set available_at=clock_timestamp()-interval '73 hours',gameplay_due_at=clock_timestamp()-interval '1 second',
   state=jsonb_set(state,'{deadline}',to_jsonb(floor(extract(epoch from clock_timestamp())*1000)::bigint-1000)) where id=c.id returning * into c;
 perform pg_temp.sealed_assert(private.delayed_expire(c.id,c.segment,c.expires_at),'expire paused Words');
 perform pg_temp.sealed_assert((select actor<>c.actor and segment>c.segment from private.delayed_children where id=c.id),'timeout passes once');
 perform pg_temp.sealed_assert(not private.delayed_expire(c.id,c.segment,c.expires_at),'stale expiry ignored');
end $test$;
select 'PASS: pause, authorization, held board masking, expiry, peer isolation, replay, resume, continuation' as pause_proof;
