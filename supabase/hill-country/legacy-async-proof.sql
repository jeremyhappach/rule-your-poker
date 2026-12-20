-- Run on a disposable pre-cutover database with psql -v ON_ERROR_STOP=1.
begin;
create temp table old_links(m uuid,d uuid,phase text,a uuid,b uuid,paid uuid);
do $$
declare a uuid;b uuid; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
 h private.hill_matches;hole jsonb:=jsonb_build_object('rules','ptown-golf/1','hash','80b069cac4283e9f1892f5f0200210af57f13efc6655f30829659f8027583b30','tees','[{"name":"Gold"}]'::jsonb,'tee','{"name":"Gold"}'::jsonb,'pins','[[0,386]]'::jsonb,'pin','[0,386]'::jsonb);
 phase text;run uuid;s jsonb;
begin
 foreach phase in array array['invitation','play','complete'] loop
  a:=gen_random_uuid();b:=gen_random_uuid();run:=gen_random_uuid();
  insert into auth.users(id) values(a),(b);
  update public.account_access set enabled=true,ever_enabled=true where user_id in(a,b);
  update public.profiles set username='Legacy '||id,is_active=true where id in(a,b);
  s:=jsonb_build_object('id',run,'mode','async','phase',phase,'h',hole,'users',case when phase='invitation' then jsonb_build_array(a) else jsonb_build_array(a,b) end,'expires',ms+172800000,
  'cards',case when phase='invitation' then '[]'::jsonb when phase='play' then '[{"score":1,"done":true,"shots":[{"seq":1,"penalty":0,"score":1,"holed":true}]},{"score":1,"done":false,"shots":[{"seq":1,"penalty":0,"score":1}]}]'::jsonb
  else '[{"score":1,"done":true,"review":"opened","offset":236,"shots":[{"seq":1,"penalty":0,"score":1,"holed":true,"ms":900}]},{"score":2,"done":true,"review":"viewed","shots":[{"seq":1,"penalty":0,"score":1,"ms":900},{"seq":2,"penalty":0,"score":2,"holed":true,"ms":900}]}]'::jsonb end,
  'result','{"reason":"normal","winner":0}'::jsonb);
  insert into private.hill_matches(id,inviter,opponent,mode,state,recovery,accepted_ms,created_ms) values(run,a,b,'async',s,'[]',case when phase<>'invitation' then ms end,ms-1000) returning * into h;
  if phase='complete' then perform private.hill_settle(h);end if;
  insert into old_links select h.session_id,h.dealer_id,phase,a,b,(select result_id from private.delayed_settlements where match_id=h.session_id);
 end loop;
end $$;
\ir ../migrations/20261220210932_links_canonical_async.sql
do $$
declare fixture record;home jsonb; e uuid;
begin
 for fixture in select * from old_links loop
  perform set_config('request.jwt.claim.sub',fixture.a::text,true);
  home:=public.delayed_home(fixture.m);
  if home#>>'{lineup,0,id}' is distinct from fixture.d::text or public.delayed_lobby()::text not like '%'||fixture.m::text||'%' then raise exception 'legacy access %',fixture.phase;end if;
  if fixture.phase='complete' then
   if home#>>'{lineup,0,viewed}' is distinct from 'false' then raise exception 'legacy result seal';end if;
   select id into strict e from private.delayed_review_events where child_id=fixture.d and actor=fixture.b;
   if (public.delayed_review_begin(e)->>'elapsed')::int<>236 then raise exception 'offset';end if;
   perform set_config('request.jwt.claim.sub',fixture.b::text,true);
   if public.delayed_match_record(fixture.m,fixture.d)#>>'{detail,attempts,1,round}' is distinct from '1'
      or (select result_id from private.delayed_settlements where match_id=fixture.m) is distinct from fixture.paid then raise exception 'legacy history';end if;
  elsif fixture.phase='play' then
   if home#>>'{lineup,0,playable}' is distinct from 'false' or public.delayed_sealed_load(fixture.d,fixture.b)#>>'{state,board,card,score}' is distinct from '1' then raise exception 'legacy resume';end if;
  else
   perform set_config('request.jwt.claim.sub',fixture.b::text,true);
   if public.delayed_respond(fixture.m,gen_random_uuid(),home->>'offerHash','accept')->>'status' is distinct from 'active' then raise exception 'legacy invitation';end if;
  end if;
 end loop;
end $$;
rollback;
