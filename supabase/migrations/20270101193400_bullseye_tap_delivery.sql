-- The frame must be inside the original sweep. Delivery and scoring have
-- separate, bounded budgets. Neither changes the origin or the pass speed.
set local lock_timeout='1500ms';
create or replace function private.darts_overdue(s jsonb,ms bigint,cutoff bigint)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(private.darts_elapsed(s,ms,cutoff)>=
   coalesce(s#>>'{meter,closeMs}',s#>>'{meter,duration}')::bigint,false)
$$;

-- Only the service can supply a throw to the locked scoring read. Reserve
-- the exact input once, on the existing meter. An identical retry cannot
-- renew the reservation. All normal reads and the worker use closeMs too.
create or replace function private.darts_delivery(s jsonb,cfg jsonb,req uuid,v jsonb,
 ms bigint,cutoff bigint,preparing boolean) returns jsonb
language plpgsql immutable set search_path='' as $$
declare pending jsonb:=jsonb_build_object('request',req,'input',v);
begin
 if jsonb_typeof(v->'horizontalMs') is distinct from 'number' then raise exception 'darts:invalid_throw';end if;
 perform private.darts_meter(s,cfg,'throw',v,ms,cutoff);
 if s#>'{meter,pending}' is not null then
   if s#>'{meter,pending}' is distinct from pending then raise exception 'darts:conflict';end if;
   return s;
 end if;
 -- Existing servers and exact receipt retries may still use a single write.
 if not preparing then return s;end if;
 if req is null then raise exception 'darts:identity';end if;
 return jsonb_set(s,'{meter}',(s->'meter')||jsonb_build_object(
   'pending',pending,'closeMs',private.darts_elapsed(s,ms,cutoff)+3000));
end $$;
revoke all on function private.darts_delivery(jsonb,jsonb,uuid,jsonb,bigint,bigint,boolean)
 from public,anon,authenticated,service_role;

-- Retain the installed authorization, receipt, pause, settlement and legacy
-- paths. Fail closed on any unrecognized function body.
create or replace function pg_temp.delivery_patch(f regprocedure,old_part text,new_part text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(f),chr(13),'');
begin
 if strpos(src,new_part)>0 then return;end if;
 if array_length(string_to_array(src,old_part),1) is distinct from 2 then
   raise exception 'Unexpected Bullseye definition %: %',f,old_part;
 end if;
 execute replace(src,old_part,new_part);
end $$;

do $patch$
declare
 meter_fn regprocedure:='private.darts_meter(jsonb,jsonb,text,jsonb,bigint,bigint)';
 multi regprocedure:='private.darts_locked(uuid,text,uuid,text,bigint,uuid,jsonb,jsonb)';
 solo regprocedure:='public.arcade_throw_step(uuid,text,text,uuid,uuid,bigint,jsonb,jsonb)';
begin
 perform pg_temp.delivery_patch(meter_fn,$a$'duration',length_ms,'sight'$a$,
   $b$'duration',length_ms,'closeMs',length_ms+750,'sight'$b$);
 perform pg_temp.delivery_patch(meter_fn,$a$(v->>'verticalMs')::bigint>elapsed$a$,
   $b$(v->>'verticalMs')::bigint>elapsed or (v->>'verticalMs')::bigint>=(s#>>'{meter,duration}')::int$b$);
 perform pg_temp.delivery_patch(meter_fn,$a$(v->>'horizontalMs')::bigint>elapsed$a$,
   $b$(v->>'horizontalMs')::bigint>elapsed or (v->>'horizontalMs')::bigint>=(s#>>'{meter,duration}')::int$b$);

 -- An ordinary state read has no input. The pre-score read includes the
 -- actor's request, revision and input, all checked under the same row lock.
 perform pg_temp.delivery_patch(multi,$a$if p_op<>'state' then$a$,
 $b$if p_op='state' and p_input is not null and p_request is not null
    and not held and not ended and ms<cutoff and side=turn_i and p_revision=rev
    and s#>>'{rules,version}'='darts/3' and s->>'phase'='play' and s->>'review'='false' then
   if exists(select from private.darts_commands where match_id=p_id and actor=p_actor and request_id=p_request)
     then raise exception 'darts:conflict';end if;
   if s#>'{meter,pending}' is null then
     s:=private.darts_delivery(s,s->'rules',p_request,p_input,ms,cutoff,true);
     if p_mode='live' then
       update private.hill_matches set state=s where id=p_id;
     else
       update private.delayed_children set state=s where id=p_id;
     end if;
   else
     perform private.darts_delivery(s,s->'rules',p_request,p_input,ms,cutoff,true);
   end if;
 end if;
 if p_op<>'state' then$b$);
 perform pg_temp.delivery_patch(multi,$a$perform private.darts_meter(s,s->'rules',p_op,p_input,ms,cutoff);$a$,
   $b$perform private.darts_delivery(s,s->'rules',p_request,p_input,ms,cutoff,false);$b$);
 perform pg_temp.delivery_patch(multi,$a$p_revision:=rev;p_request:=gen_random_uuid();$a$,
   $b$p_input:=null;p_revision:=rev;p_request:=gen_random_uuid();$b$);

 perform pg_temp.delivery_patch(solo,$a$if p_op='state' then return to_jsonb(r)||case$a$,
 $b$if p_op='state' and p_input is not null and p_request is not null and p_revision=r.revision
       and r.ruleset='darts/3' and r.status='active' then
      if exists(select from private.arcade_command_receipts where user_id=p_actor and request_id=p_request)
        then raise exception 'arcade:request_conflict';end if;
      if r.state#>'{meter,pending}' is null then
        update private.arcade_runs set state=private.darts_delivery(r.state,r.config,p_request,p_input,ms,null,true)
          where id=p_run returning * into r;
      else
        perform private.darts_delivery(r.state,r.config,p_request,p_input,ms,null,true);
      end if;
    end if;
    if p_op='state' then return to_jsonb(r)||case$b$);
 perform pg_temp.delivery_patch(solo,$a$perform private.darts_meter(r.state,r.config,p_op,p_input,ms,null);$a$,
   $b$perform private.darts_delivery(r.state,r.config,p_request,p_input,ms,null,false);$b$);
end $patch$;
