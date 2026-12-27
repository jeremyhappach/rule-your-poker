-- Hold a single playable clock. Keep available_at, Last Call, expiry, the peer's
-- part and all prior results intact. Recovery already understands these deadlines.
create table if not exists private.delayed_turn_pauses (
  child_id uuid not null references private.delayed_children(id) on delete cascade,
  actor uuid not null,
  segment bigint not null,
  revision bigint not null,
  paused_ms bigint not null,
  remaining_ms bigint not null check (remaining_ms > 0),
  primary key (child_id,actor)
);
alter table private.delayed_turn_pauses enable row level security;
revoke all on private.delayed_turn_pauses from public,anon,authenticated,service_role;

create or replace function private.turn_pause(c private.delayed_children, who uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('revision',p.revision,'segment',p.segment,
    'expiresAt',c.expires_at,'round',coalesce(c.state->'round',c.state->'turn'))
 from private.delayed_turn_pauses p
 where p.child_id=c.id and p.actor=who and c.expires_at>statement_timestamp()
 and (not c.terminal or private.delayed_sealed_bonus_open(c,who))
 and p.revision=case when private.delayed_sealed(c)
    then (c.state#>>array['parts',who::text,'lastRevision'])::bigint else c.revision end
$$;

-- A timeout, admin correction, turn change or completed bonus retires the
-- pause in the same transaction. Peer-only revisions cannot retire it.
create or replace function private.retire_turn_pause() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from private.delayed_turn_pauses p where p.child_id=new.id
 and private.turn_pause(new,p.actor) is null;
 return new;
end $$;
drop trigger if exists delayed_retire_turn_pause on private.delayed_children;
create trigger delayed_retire_turn_pause after update of state,revision,terminal on private.delayed_children
 for each row execute function private.retire_turn_pause();

create or replace function private.async_play_clock(g text,b jsonb,at_ms bigint)
returns bigint language sql immutable set search_path='' as $$
 select case
 when g='run21' and (b->>'startedAt')::bigint<=at_ms and b->>'result' is null then (b->>'deadline')::bigint
 when g='tri-towers' and b->>'phase'='ready' then (b->>'deadline')::bigint
 when g in ('quintzee','357-drop','tri-towers','boxdrop','take-two') and b->>'phase'='playing'
   and b->>'result' is null then (b->>'deadline')::bigint
 when g='mega-card-golf' and b->>'phase' in ('opening','playing') and b->>'status'='active' then (b->>'deadline')::bigint
 when g='chucky-showdown' and b->>'phase' in ('fold_stay','choose') then (b->>'due')::bigint
 when g='crib-lab' and b->>'phase' in ('discard','stock','cut','swap') and b->>'phaseUntil' is null
   and b->>'transition' is null then (b->>'deadline')::bigint
 when g='chess' and b->>'opened'='true' and private.chess_play_timer_enabled(b) then (b->>'deadline')::bigint
 when g='ptown-words' and b->>'phase'='playing' then (b->>'deadline')::bigint end
$$;

-- Move only live clock anchors. Never shift attempts, receipts, history or the
-- start of the Async availability window. delta is zero when parking the clock.
create or replace function private.async_adjust_clock(g text,b jsonb,deadline_ms bigint,delta bigint)
returns jsonb language plpgsql immutable set search_path='' as $$
declare k text;
begin
 if g in ('chucky-showdown','crib-lab') then
   if delta>0 then b:=private.originals_shift(b,delta); end if;
   b:=jsonb_set(b,'{nextDue}',to_jsonb(deadline_ms));
 end if;
 if g='chucky-showdown' then return jsonb_set(b,'{due}',to_jsonb(deadline_ms)); end if;
 if delta>0 and g in ('run21','357-drop','quintzee','take-two','tri-towers','boxdrop') then
   foreach k in array array['startedAt','meterAt'] loop
     if jsonb_typeof(b->k)='number' then b:=jsonb_set(b,array[k],to_jsonb((b->>k)::bigint+delta));end if;
   end loop;
   if g='quintzee' and jsonb_typeof(b->'celebration')='object' then
     foreach k in array array['startedAt','countAt','endsAt'] loop
       if b#>>array['celebration',k] is not null then
         b:=jsonb_set(b,array['celebration',k],to_jsonb((b#>>array['celebration',k])::bigint+delta));
       end if;
     end loop;
   end if;
 end if;
 return jsonb_set(b,'{deadline}',to_jsonb(deadline_ms));
end $$;

-- Fast 357 normally checkpoints only scored lanes. A pause may happen between
-- lanes. Validate only the unsaved suffix using the same reducer and locked
-- journal, retaining the normal finish and checkpoint protocol.
create or replace function private.pause_drop_prefix(c private.delayed_children,who uuid,detail jsonb,ms bigint)
returns jsonb language plpgsql set search_path='' as $$
declare f drop357_fast.rounds; r jsonb; step jsonb; move jsonb; moves jsonb:=detail->'moves'; n int;
begin
 select * into strict f from drop357_fast.rounds where child=c.id and actor=who
   and id=(detail->>'id')::uuid and receipt is null for update;
 r:=private.delayed_sealed_record(c,who);
 n:=coalesce(jsonb_array_length(f.actions),0);
 if f.segment<>(r->>'segment')::bigint or coalesce(f.saved_board,f.initial) is distinct from r#>'{state,board}'
   or jsonb_typeof(moves) is distinct from 'array' or jsonb_array_length(moves)<n then
   raise exception 'delayed:stale_action';
 end if;
 if jsonb_array_length(moves)>0 then
   perform drop357_fast.prior_reply(f,moves,false);
   r:=jsonb_set(r,'{server_at}',to_jsonb(ms));
   for move in select value from drop357_fast.validated_moves(moves) with ordinality as m(value,idx) where idx>n loop
     step:=private.delayed_sealed_board_transition(r,move);
     if (step->>'advanced')::boolean then raise exception 'delayed:round_complete';end if;
     r:=jsonb_set(r,'{state}',step->'state');
   end loop;
   if jsonb_array_length(moves)>n then
     perform drop357_fast.save_checkpoint(f.id,moves,r#>'{state,board}');
   end if;
 end if;
 return r#>'{state,board}';
end $$;

create or replace function public.delayed_turn_pause(p_child uuid,p_request uuid,p_revision bigint,
 p_pause boolean,p_detail jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 who uuid:=auth.uid(); m private.delayed_matches; c private.delayed_children;
 saved private.delayed_turn_pauses; prior private.delayed_commands;
 fp jsonb:=jsonb_build_object('pause',p_pause,'revision',p_revision,'detail',p_detail);
 is_pair boolean; board_game boolean; part jsonb; b jsonb; s jsonb; seg bigint; rev bigint;
 draft jsonb; path text[]; ms bigint; expiry bigint; due bigint; delta bigint:=0; next_due bigint;
begin
 perform private.delayed_actor(who);
 if p_child is null or p_request is null or p_revision is null or p_revision<0 or p_pause is null
   or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>8192
 then raise exception 'delayed:invalid_request'; end if;
 perform pg_advisory_xact_lock_shared(731907241);
 perform pg_advisory_xact_lock(hashtextextended(who::text||p_request::text,319));
 select * into m from private.delayed_matches where id=(select match_id from private.delayed_children where id=p_child) for update;
 if not found or who not in (m.organizer,m.opponent) or exists(select from private.delayed_removals where match_id=m.id)
 then raise exception 'delayed:not_authorized' using errcode='42501'; end if;
 select * into strict c from private.delayed_children where id=p_child for update;
 select * into prior from private.delayed_commands where actor=who and request_id=p_request;
 if found then
   if prior.child_id<>c.id or prior.fingerprint is distinct from fp then raise exception 'delayed:request_conflict';end if;
   return jsonb_build_object('duplicate',true,'revision',prior.revision);
 end if;
 ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 expiry:=floor(extract(epoch from c.expires_at)*1000)::bigint;
 is_pair:=private.delayed_sealed(c);
 board_game:=c.game_type in ('ptown-words','chess');
 if expiry is null or ms>=expiry or private.delayed_held(m.id)
   or not (m.status='active' or m.status='settled' and private.delayed_sealed_bonus_open(c,who))
   or (c.terminal and not private.delayed_sealed_bonus_open(c,who))
   or (is_pair and not private.delayed_sealed_can_play(c,who))
   or (not is_pair and c.actor is distinct from who)
 then raise exception 'delayed:unavailable';end if;
 s:=c.state;
 part:=case when is_pair then s#>array['parts',who::text] else s end;
 path:=case when is_pair then array['parts',who::text,'board'] else array['board'] end;
 b:=case when board_game then s else s#>path end;
 seg:=case when is_pair then (part->>'segment')::bigint else c.segment end;
 rev:=case when is_pair then (part->>'lastRevision')::bigint else c.revision end;
 select * into saved from private.delayed_turn_pauses where child_id=c.id and actor=who;
 if p_revision>c.revision or rev is null or seg is null or p_revision<rev
   or (p_pause and saved.actor is not null)
   or (not p_pause and (saved.revision is distinct from rev or saved.segment is distinct from seg or p_revision<>rev))
 then raise exception 'delayed:stale_action';end if;
 if p_pause then
   due:=private.async_play_clock(c.game_type,b,ms);
   if due is null or due<=ms or (board_game and c.gameplay_due_at is null)
     or (c.game_type='ptown-words' and c.config->>'version' not in ('ptown-words/2','ptown-words/4'))
     or (c.game_type='chess' and not m.real_money)
   then raise exception 'delayed:no_active_timer';end if;
   if c.game_type='357-drop' and p_detail ? 'moves' then
     if p_detail-array['id','moves']<>'{}' then raise exception 'delayed:invalid_request';end if;
     b:=private.pause_drop_prefix(c,who,p_detail,ms);
   elsif c.game_type='quintzee' and p_detail ? 'held' then
     if p_detail-'held'<>'{}' or jsonb_typeof(p_detail->'held')<>'array' or jsonb_array_length(p_detail->'held')>5
        or exists(select from jsonb_array_elements(p_detail->'held') x
          where jsonb_typeof(x)<>'number' or x::text !~ '^[0-4]$' or x::text::int>=jsonb_array_length(b->'dice'))
        or (select count(distinct x) from jsonb_array_elements(p_detail->'held') x)<>jsonb_array_length(p_detail->'held')
     then raise exception 'delayed:invalid_items';end if;
     b:=jsonb_set(b,'{held}',p_detail->'held');
   elsif c.game_type='ptown-words' and p_detail ? 'placements' then
     -- This draft never enters the rules state. Only the same player can
     -- retrieve it on Resume. The board validates tile IDs and occupied cells.
     if p_detail-'placements'<>'{}' or jsonb_typeof(p_detail->'placements')<>'array'
       or jsonb_array_length(p_detail->'placements')>7 or exists(
         select from jsonb_array_elements(p_detail->'placements') x
         where jsonb_typeof(x)<>'object' or x-array['tileId','square','letter']<>'{}'
           or not (x ?& array['tileId','square','letter']) or x->>'letter' !~ '^[A-Z]$'
           or jsonb_typeof(x->'tileId')<>'number' or jsonb_typeof(x->'square')<>'number')
     then raise exception 'delayed:invalid_items';end if;
   elsif c.game_type='take-two' and p_detail ? 'selected' then
     if p_detail-'selected'<>'{}' or (p_detail->>'selected' is not null and
         (jsonb_typeof(p_detail->'selected')<>'number' or (p_detail->>'selected')::int not between -1 and jsonb_array_length(b->'slots')-1))
     then raise exception 'delayed:invalid_items';end if;
   elsif p_detail<>'{}'::jsonb then raise exception 'delayed:invalid_request';end if;
   insert into private.delayed_turn_pauses values(c.id,who,seg,c.revision+1,ms,due-ms);
   -- Availability wins for ordinary games, even at fractional milliseconds.
   -- Entered Quintzee, Words and Chess have their own normal timeout reducer.
   next_due:=case when board_game or c.game_type='quintzee' then expiry
     else ceil(extract(epoch from c.expires_at)*1000)::bigint end;
 else
   if c.game_type in ('ptown-words','take-two') then
     select fingerprint->'detail' into draft from private.delayed_commands
       where actor=who and child_id=c.id and revision=saved.revision and fingerprint->>'pause'='true';
   end if;
   delta:=ms-saved.paused_ms;
   if delta<0 then raise exception 'delayed:clock'; end if;
   next_due:=ms+saved.remaining_ms;
   if board_game or c.game_type='quintzee' then next_due:=least(expiry,next_due);end if;
   delete from private.delayed_turn_pauses where child_id=c.id and actor=who;
 end if;
 b:=private.async_adjust_clock(c.game_type,b,next_due,delta);
 s:=case when board_game then b else jsonb_set(s,path,b) end;
 if is_pair then
   s:=jsonb_set(s,array['parts',who::text,'lastRevision'],to_jsonb(c.revision+1));
   if c.game_type='tri-towers' then
     update private.tri_fast_rounds set last_revision=c.revision+1
       where child_id=c.id and actor=who and segment=seg;
   elsif c.game_type='357-drop' and not p_pause then
     update drop357_fast.rounds set
       initial=private.async_adjust_clock(c.game_type,initial,next_due,delta),
       saved_board=case when saved_board is not null then b end
       where child=c.id and actor=who and segment=seg and receipt is null;
   end if;
   select min(case when c.game_type in ('crib-lab','chucky-showdown')
     then (value#>>'{board,nextDue}')::bigint else (value#>>'{board,deadline}')::bigint end)
     into next_due from jsonb_each(s->'parts');
 end if;
 update private.delayed_children set state=s,revision=revision+1,gameplay_due_at=to_timestamp(next_due/1000.0)
   where id=c.id returning * into c;
 insert into private.delayed_commands(actor,request_id,child_id,fingerprint,revision) values(who,p_request,c.id,fp,c.revision);
 update private.delayed_matches set revision=revision+1 where id=m.id;
 return jsonb_build_object('revision',c.revision,'duplicate',false,'draft',draft,'segment',seg);
end $$;
revoke all on function private.turn_pause(private.delayed_children,uuid), private.retire_turn_pause(),
 private.async_play_clock(text,jsonb,bigint),private.async_adjust_clock(text,jsonb,bigint,bigint),
 private.pause_drop_prefix(private.delayed_children,uuid,jsonb,bigint),
 public.delayed_turn_pause(uuid,uuid,bigint,boolean,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.delayed_turn_pause(uuid,uuid,bigint,boolean,jsonb) to authenticated;

-- Preserve installed version-specific rules and projections. Abort if an
-- expected owner changed. Never mark the whole match or the opponent held.
do $migration$
declare change record; proc regprocedure; src text;
begin
 for change in select * from (values
 ('public.delayed_home(uuid)',
  $a$lineup:=lineup||jsonb_build_array(item||$a$,
  $b$lineup:=lineup||jsonb_build_array(item||jsonb_strip_nulls(jsonb_build_object('turnPause',private.turn_pause(c,who)))||$b$),
 ('private.delayed_sealed_record(private.delayed_children,uuid)',
  $a$RETURN r||jsonb_build_object('sealed',true,$a$,
  $b$IF private.turn_pause(c,who) IS NOT NULL THEN
    r:=r||jsonb_build_object('held',true,'turn_paused',true);
    part:=part||jsonb_build_object('board',null,'deck',null);
  END IF;
  RETURN r||jsonb_build_object('sealed',true,$b$),
 ('private.delayed_child_record(private.delayed_children)',
  $a$FROM private.delayed_matches m WHERE m.id=c.match_id$a$,
  $b$||case when not private.delayed_sealed(c) and private.turn_pause(c,c.actor) is not null
       then jsonb_build_object('turn_paused',true,'held',true,'state',c.state-array['board','deck'])
       else '{}'::jsonb end
 FROM private.delayed_matches m WHERE m.id=c.match_id$b$),
 ('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
  $a$PERFORM private.delayed_actor(p_actor);$a$,
  $b$PERFORM private.delayed_actor(p_actor);
  IF private.turn_pause(c,p_actor) IS NOT NULL THEN RAISE EXCEPTION 'delayed:turn_paused';END IF;$b$),
 ('public.delayed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
  $a$IF m.status<>'active' OR private.delayed_held(m.id) THEN$a$,
  $b$IF p_event='action' AND private.turn_pause(c,p_actor) IS NOT NULL THEN RAISE EXCEPTION 'delayed:turn_paused';END IF;
 IF m.status<>'active' OR private.delayed_held(m.id) THEN$b$),
 ('public.delayed_words_action(uuid,uuid,bigint,text,jsonb)',
  $a$SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child FOR UPDATE;$a$,
  $b$SELECT * INTO STRICT c FROM private.delayed_children WHERE id=p_child FOR UPDATE;
 IF private.turn_pause(c,who) IS NOT NULL THEN RAISE EXCEPTION 'delayed:turn_paused';END IF;$b$),
 ('private.delayed_words_view(uuid,uuid)',
  $a$held:=private.delayed_held(m.id);$a$,
  $b$IF private.turn_pause(c,viewer) IS NOT NULL THEN RAISE EXCEPTION 'delayed:turn_paused';END IF;
 held:=private.delayed_held(m.id);$b$),
 ('private.chess_record(text,uuid,uuid)',
  $a$answer:=jsonb_build_object('state',c.state,'revision',c.revision,'paused',private.delayed_held(parent.id)$a$,
  $b$IF private.turn_pause(c,actor_i) IS NOT NULL THEN RAISE EXCEPTION 'delayed:turn_paused';END IF;
  answer:=jsonb_build_object('state',c.state,'revision',c.revision,'paused',private.delayed_held(parent.id)$b$),
 -- Preserve the immutable starting deal and accepted actions. Rehydrate the
 -- encrypted Fast replay against the current clock instead of its old deadline.
 ('public.delayed_tri_fast_open(uuid,uuid)',
  $a$RETURN to_jsonb(f);$a$,
  $b$RETURN jsonb_set(to_jsonb(f),'{initial_board,deadline}',b->'deadline');$b$)
 ) as patches(target,anchor,replacement)
 loop
   proc:=change.target::regprocedure;
   src:=pg_get_functiondef(proc);
   if strpos(src,change.replacement)>0 then continue;end if;
   if array_length(string_to_array(src,change.anchor),1)<>2 then
     raise exception 'turn_pause:unexpected_definition %',proc;
   end if;
   execute replace(src,change.anchor,change.replacement);
 end loop;
end $migration$;
notify pgrst,'reload schema';
