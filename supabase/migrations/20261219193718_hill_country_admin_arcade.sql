-- Admin-only solo play. No session, participant, chip, wallet or settlement references.
create table private.hill_arcade_runs(
 id uuid primary key,
 owner_id uuid not null references auth.users(id),
 revision bigint not null default 0,
 state jsonb not null,
 due_ms bigint,
 on_timeout jsonb,
 created_at timestamptz not null default clock_timestamp(),
 check (state->>'mode'='arcade' and state->>'id'=id::text
   and state->'users'=jsonb_build_array(owner_id) and jsonb_array_length(state->'cards')=1
   and state->>'phase' in ('play','complete')),
 check ((due_ms is null)=(on_timeout is null))
);
create unique index one_hill_arcade_run on private.hill_arcade_runs(owner_id)
 where state->>'phase'='play';
create index hill_arcade_due on private.hill_arcade_runs(due_ms) where due_ms is not null;
create table private.hill_arcade_scores(
 run_id uuid primary key references private.hill_arcade_runs(id),
 course_hash text not null,
 strokes integer not null check(strokes between 1 and 8),
 finished_at timestamptz not null default clock_timestamp()
);
alter table private.hill_arcade_runs enable row level security;
alter table private.hill_arcade_scores enable row level security;
revoke all on private.hill_arcade_runs,private.hill_arcade_scores from public,anon,authenticated,service_role;

create function private.hill_arcade_result() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.state->>'phase'<>'play' or new.revision<>old.revision+1 or
    old.owner_id<>new.owner_id or old.id<>new.id or old.state->'h' is distinct from new.state->'h'
 then raise exception 'golf:immutable';end if;
 if new.state->>'phase'='complete' then
   if new.state#>>'{cards,0,done}' is distinct from 'true' or new.due_ms is not null
      or new.state#>>'{result,reason}' is distinct from 'solo'
   then raise exception 'golf:invalid_result';end if;
   insert into private.hill_arcade_scores(run_id,course_hash,strokes)
    values(new.id,new.state#>>'{h,hash}',(new.state#>>'{cards,0,score}')::integer);
 end if;
 return new;
end $$;
create trigger hill_arcade_result before update on private.hill_arcade_runs
 for each row execute function private.hill_arcade_result();

create function private.hill_arcade_expire(p_owner uuid default null) returns void
 language sql security invoker set search_path='' as $$
 update private.hill_arcade_runs
 set state=on_timeout,revision=revision+1,on_timeout=null,due_ms=null
 where due_ms is not null and due_ms<=floor(extract(epoch from clock_timestamp())*1000)::bigint
   and (p_owner is null or owner_id=p_owner);
$$;
revoke all on function private.hill_arcade_result(),private.hill_arcade_expire(uuid)
 from public,anon,authenticated,service_role;

create function public.arcade_hill_country(p_actor uuid,p_action text,p_run uuid,p_version text,
  p_revision bigint,p_state jsonb,p_expiry jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 r private.hill_arcade_runs;
 board jsonb; games jsonb; ms bigint; expiry bigint;
begin
 if p_actor is null or public.is_admin(p_actor) is not true then raise exception 'golf:forbidden';end if;
 perform private.require_account_enabled(p_actor);
 if p_action='access' then return '{"enabled":true}'::jsonb;end if;
 perform pg_advisory_xact_lock(hashtextextended('hill-country:'||p_actor::text,0));
 perform private.hill_arcade_expire(p_actor);
 ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if p_action='create' then
   if p_state#>>'{h,hash}' is distinct from p_version or p_state#>>'{h,rules}' is distinct from 'ptown-golf/1'
    or p_state->>'phase' is distinct from 'play' or p_state#>>'{cards,0,score}' is distinct from '0'
    or p_state#>'{cards,0,attempt}' is distinct from 'null'::jsonb then raise exception 'golf:invalid';end if;
   insert into private.hill_arcade_runs(id,owner_id,state) values(p_run,p_actor,p_state)
    on conflict do nothing;
   select * into r from private.hill_arcade_runs where id=p_run and owner_id=p_actor;
   if not found then
    select * into strict r from private.hill_arcade_runs where owner_id=p_actor and state->>'phase'='play';
   end if;
 elsif p_action in ('read','commit') then
   select * into strict r from private.hill_arcade_runs where id=p_run and owner_id=p_actor for update;
   if p_action='commit' then
     if r.revision is distinct from p_revision or r.state->>'phase'<>'play'
      or (r.due_ms is not null and r.due_ms<=ms) then raise exception 'golf:stale';end if;
     expiry:=(p_state#>>'{cards,0,attempt,due}')::bigint;
     if r.due_ms is null then
       if expiry is null or expiry<=ms or expiry>ms+5400 or p_expiry is null
          or p_expiry->'h' is distinct from r.state->'h' or p_expiry#>'{cards,0,attempt}' is distinct from 'null'::jsonb
          or p_expiry#>'{cards,0,ball}' is distinct from r.state#>'{cards,0,ball}'
          or p_state#>'{cards,0,shots}' is distinct from r.state#>'{cards,0,shots}'
          or p_state#>'{cards,0,ball}' is distinct from r.state#>'{cards,0,ball}'
       then raise exception 'golf:begin';end if;
     elsif expiry is not null or p_expiry is not null or
           jsonb_array_length(p_state#>'{cards,0,shots}')<>jsonb_array_length(r.state#>'{cards,0,shots}')+1
     then raise exception 'golf:finish'; end if;
     update private.hill_arcade_runs set state=p_state,revision=revision+1,due_ms=expiry,on_timeout=p_expiry
      where id=p_run and owner_id=p_actor returning * into strict r;
   end if;
 elsif p_action='lobby' then
   select coalesce(jsonb_agg(jsonb_build_object('id',id,'phase',state->>'phase') order by created_at desc),'[]')
   into games from (select * from private.hill_arcade_runs where owner_id=p_actor
     order by (state->>'phase'='play') desc,created_at desc limit 12) mine;
 else raise exception 'golf:unsupported';end if;
 if p_action='lobby' or r.state->>'phase'='complete' then
   -- Compare only like-for-like tees and pins. Other runs never expose account or run IDs.
   with eligible as (
     select s.*,g.owner_id=p_actor as mine,g.state#>'{h,tee}' as tee,g.state#>'{h,pin}' as pin
     from private.hill_arcade_scores s join private.hill_arcade_runs g on g.id=s.run_id
     where s.course_hash=coalesce(r.state#>>'{h,hash}',p_version)
   ), ranked as (
     select *,rank() over(partition by tee,pin order by strokes) as place,
       row_number() over(partition by tee,pin order by strokes,finished_at,run_id) as pos,
       row_number() over(partition by tee,pin,mine order by strokes,finished_at,run_id) as personal
     from eligible where finished_at>=ms * interval '1 millisecond' + timestamptz 'epoch' - interval '30 days'
   ), best as (
     select tee,pin,min(strokes) filter(where mine) as best_score from eligible group by tee,pin
   )
   select coalesce(jsonb_agg(jsonb_build_object(
     'tee',b.tee->>'name','pin',b.pin,'best',b.best_score,'entries',
     (select coalesce(jsonb_agg(jsonb_build_object('score',a.strokes,'place',a.place,'mine',a.mine,
       'current',a.run_id=r.id,'top',a.pos<=10) order by a.pos),'[]')
      from ranked a where a.tee=b.tee and a.pin=b.pin and
       (a.pos<=10 or (a.mine and a.personal=1) or a.run_id=r.id))
     )),'[]') into board from best b;
 end if;
 return jsonb_build_object('now',ms,'state',r.state,'revision',r.revision,'games',games,'board',board);
end $$;
revoke all on function public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)
 from public,anon,authenticated;
grant execute on function public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb) to service_role;

-- Only a bounded, indexed set of outstanding swings is considered.
select cron.schedule('ptown-hill-country-admin-recovery','* * * * *',
  'select private.hill_arcade_expire(null::uuid)');
