-- Keep the shared course transport and settlement. Only Async Bradley can
-- vary its stake. New terms stay closed until the compatible client is live.
set local lock_timeout='1500ms';
alter table private.links_admission add column if not exists frolf_async boolean not null default false;

create or replace function private.frolf_async_round(cfg jsonb)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(cfg @> '{"version":"ptown-frolf/1","course":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530"}',false)
$$;
revoke all on function private.frolf_async_round(jsonb) from public,anon,authenticated;
grant execute on function private.frolf_async_round(jsonb) to service_role;

-- The original delayed_children_stake_check still requires 1..9999.
alter table private.delayed_children drop constraint links_fixed_stake,
 add constraint links_fixed_stake check(game_type<>'hill-country' or stake=5 or private.frolf_async_round(config));

-- The two admission checks share the same release switch. Accepted matches
-- must remain playable when an operator closes new offers.
create or replace function private.async_course_offer(cfg jsonb, amount int, cash boolean)
returns boolean language sql stable set search_path='' as $$
 select case when private.frolf_async_round(cfg) then
   amount between 1 and 9999 and ((not cash and amount=5) or
     exists(select from private.links_admission where singleton and frolf_async))
 else amount=5 and (not cash or (private.links_real_course(cfg) and
     exists(select from private.links_admission where singleton and links_real))) end
$$;
revoke all on function private.async_course_offer(jsonb,int,boolean) from public,anon,authenticated,service_role;

create or replace function pg_temp.frolf_async_patch(target regprocedure,anchor text,replacement text)
returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(target),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if cardinality(string_to_array(src,anchor))<>2 then raise exception 'Frolf Async definition mismatch on %',target;end if;
 execute replace(src,anchor,replacement);
end $$;

select pg_temp.frolf_async_patch('public.delayed_capabilities()',
 $a$'id','hill-country','stake',5,'fixedStake',true,'realQualified',$a$,
 $b$'id','hill-country','stake',5,'fixedStake',true,'frolfAsync',
 exists(select from private.links_admission where singleton and frolf_async),'realQualified',$b$);
select pg_temp.frolf_async_patch('public.delayed_create(uuid,uuid,boolean,jsonb)',
 $a$IF (p_real_money AND (NOT private.links_real_course(item->'config')
     OR NOT EXISTS(SELECT FROM private.links_admission WHERE singleton AND links_real)))
    OR (item->>'stake')::int<>5$a$,
 $b$IF private.async_course_offer(item->'config',(item->>'stake')::int,p_real_money) IS NOT TRUE$b$);
select pg_temp.frolf_async_patch('public.delayed_respond(uuid,uuid,text,text)',
 $a$IF (m.real_money AND (NOT private.links_real_course(c.config)
      OR NOT EXISTS(SELECT FROM private.links_admission WHERE singleton AND links_real)))
     OR c.stake<>5$a$,
 $b$IF private.async_course_offer(c.config,c.stake,m.real_money) IS NOT TRUE$b$);
select pg_temp.frolf_async_patch('public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)',
 $a$IF (m.real_money AND NOT private.links_real_course(c.config)) OR c.stake<>5 OR round_i NOT BETWEEN$a$,
 $b$IF (NOT private.frolf_async_round(c.config) AND ((m.real_money AND NOT private.links_real_course(c.config)) OR c.stake<>5))
     OR round_i NOT BETWEEN$b$);

-- Reuse the exact same viewer receipts, paired cards and timeout redaction
-- for active review, completed scores and historic replays.
do $patch$
declare target regprocedure;
begin
 foreach target in array array[
   'private.delayed_take_two_review_allowed(private.delayed_review_events,uuid)'::regprocedure,
   'public.delayed_home(uuid)'::regprocedure,
   'public.delayed_match_record(uuid,uuid)'::regprocedure
 ] loop
   perform pg_temp.frolf_async_patch(target,
     $a$c.game_type='hill-country' AND c.config->>'version'='ptown-golf/1'$a$,
     $b$c.game_type='hill-country' AND (c.config->>'version'='ptown-golf/1' OR private.frolf_async_round(c.config))$b$);
 end loop;
end $patch$;
