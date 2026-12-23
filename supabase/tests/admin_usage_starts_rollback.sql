begin;
-- Run inside BEGIN / ROLLBACK. New game IDs only. Never edit saved games.
do $proof$
declare
  a uuid; b uuid; test_user uuid; bot uuid;
  m uuid:=gen_random_uuid(); c1 uuid:=gen_random_uuid(); c2 uuid:=gen_random_uuid();
  c3 uuid:=gen_random_uuid(); c4 uuid:=gen_random_uuid(); pending uuid:=gen_random_uuid();
  unplayed uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
  r uuid:=gen_random_uuid(); solo uuid; hill uuid:=gen_random_uuid(); bg uuid:=gen_random_uuid();
  summary jsonb; day_one jsonb; day_two jsonb;
begin
  select id into strict a from private.usage_humans where public.is_admin(id) limit 1;
  select id into strict b from private.usage_humans where not public.is_admin(id) limit 1;
  select user_id into strict test_user from private.mega_test_accounts limit 1;
  select p.user_id into strict bot from public.players p where p.is_bot limit 1;
  if exists(select from private.usage_starts s left join private.usage_humans h on h.id=s.user_id
     where h.id is null or s.game_id='delayed-head-to-head') then raise exception 'bad identity'; end if;
  if exists(select from private.usage_starts s where mode='Async' and not exists(
    select from private.delayed_children c join private.delayed_matches x on x.id=c.match_id
    where c.id=s.instance_id and s.user_id in (x.organizer,x.opponent) and x.accepted_at is not null
    and (s.started_at is null or s.started_at>=x.accepted_at))) then raise exception 'bad child'; end if;
  if exists(select from private.usage_starts s where mode='Live' and not exists(
    select from public.rounds rd where rd.dealer_game_id=s.instance_id)) then raise exception 'no round'; end if;
  if exists(select from private.usage_starts s where mode='Arcade' and not exists(
    select from private.arcade_runs ar where ar.id=s.instance_id and ar.user_id=s.user_id and ar.created_at=s.started_at)
    and not exists(select from private.hill_arcade_runs x where x.id=s.instance_id and x.owner_id=s.user_id and x.created_at=s.started_at))
    then raise exception 'bad run'; end if;

  perform set_config('request.jwt.claims','{"role":"service_role"}',true);
  insert into private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,accepted_at)
    values(m,a,b,false,'active','{}','proof',clock_timestamp()),
          (pending,a,b,false,'invited','{}','other',null);
  insert into private.delayed_children(id,match_id,ordinal,game_type,stake,config) values
    (c1,m,1,'run21',1,'{}'),(c2,m,2,'run21',1,'{}'),(c3,m,3,'chess',1,'{}'),
    (c4,m,4,'ptown-words',1,'{}'),(bg,m,5,'backgammon',1,'{}'),(unplayed,pending,1,'run21',1,'{}');
  if exists(select from private.usage_starts where instance_id in (c1,c2,c3,c4,unplayed)) then
    raise exception 'invite or acceptance counted'; end if;
  insert into private.delayed_commands(actor,request_id,child_id,fingerprint,revision) values
    (a,gen_random_uuid(),c1,'{"intent":{"type":"start"}}',1),
    (a,gen_random_uuid(),c1,'{"intent":{"type":"place"}}',2),
    (b,gen_random_uuid(),c1,'{"intent":{"type":"place"}}',3),
    (a,gen_random_uuid(),c2,'{"intent":{"type":"start"}}',1),
    (test_user,gen_random_uuid(),c2,'{"intent":{"type":"start"}}',2),
    (a,gen_random_uuid(),unplayed,'{"intent":{"type":"start"}}',1);
  if (select count(*) from private.usage_starts where mode='Async' and instance_id in(c1,c2,unplayed))<>3
    or exists(select from private.usage_starts where instance_id=unplayed or user_id=test_user) then
    raise exception 'multi-child, interruption or dedupe'; end if;
  insert into private.chess_requests values
    ('async',c3,gen_random_uuid(),a,'{"intent":{"type":"open"}}'),
    ('live',c3,gen_random_uuid(),b,'{"intent":{"type":"move"}}');
  insert into private.delayed_word_commands values
    (a,gen_random_uuid(),c4,'{"action":"begin_turn"}','{}'),
    (a,gen_random_uuid(),c4,'{"action":"place"}','{"error":"rejected"}');
  if exists(select from private.usage_starts where instance_id in(c3,c4)) then raise exception 'view or rejection counted'; end if;
  insert into private.chess_requests values('async',c3,gen_random_uuid(),a,'{"intent":{"type":"move"}}');
  insert into private.delayed_word_commands values(b,gen_random_uuid(),c4,'{"action":"pass"}','{}');
  if (select count(*) from private.usage_starts where mode='Async' and instance_id in(c3,c4))<>2 then
    raise exception 'specialized commands'; end if;

  insert into private.backgammon_requests values('async',bg,gen_random_uuid(),b,1,'{"type":"roll"}');
  if not exists(select from private.usage_starts where instance_id=bg and user_id=b and mode='Async')
    then raise exception 'backgammon'; end if;
  select id into strict solo from private.usage_humans h where not exists(
    select from private.hill_arcade_runs x where x.owner_id=h.id and x.state->>'phase'='play') limit 1;
  insert into private.hill_arcade_runs(id,owner_id,state)
    values(hill,solo,jsonb_build_object('id',hill,'users',jsonb_build_array(solo),'mode','arcade','phase','play',
      'h',jsonb_build_object('hash','0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530'),
      'cards','[{"attempt":null,"shots":[]}]'::jsonb));
  update private.hill_arcade_runs set revision=1,state=jsonb_set(state,'{cards,0,attempt}','{"seq":1}') where id=hill;
  if not exists(select from private.usage_starts where instance_id=hill and game_id='frolf' and mode='Arcade')
    then raise exception 'Frolf first attempt'; end if;

  insert into private.arcade_runs(id,user_id,game,ruleset,config,status)
    select r,a,game,ruleset,config,'abandoned' from private.arcade_runs where game='run21' limit 1;
  insert into private.arcade_command_receipts values
    (a,gen_random_uuid(),r,'start:run21',0),(a,gen_random_uuid(),r,'["id",1,1,"abandon",null]',1);
  if exists(select from private.usage_starts where instance_id=r) then raise exception 'untouched run'; end if;
  insert into private.arcade_command_receipts values
    (a,gen_random_uuid(),r,'["id",2,1,"place",null]',2),(a,gen_random_uuid(),r,'["id",3,1,"pass",null]',3);
  if (select count(*) from private.usage_starts where mode='Arcade' and instance_id=r)<>1 then
    raise exception 'interrupted Arcade run'; end if;

  insert into public.games(id,name,game_type,status,buy_in,pot,ante_amount,current_round,total_hands,real_money)
    values(g,'Usage rollback proof','horses','in_progress',100,0,3,1,1,false);
  insert into public.dealer_games(id,session_id,dealer_user_id,game_type,config) values(d,g,a,'horses','{}');
  update public.games set current_game_uuid=d where id=g;
  insert into public.players(user_id,game_id,position,chips,status,is_bot,sitting_out,waiting) values
    (a,g,1,100,'active',false,false,false),(b,g,2,100,'active',false,true,false),
    (bot,g,3,100,'active',true,false,false);
  if exists(select from private.usage_starts where instance_id=d) then raise exception 'setup counted'; end if;
  insert into public.rounds(game_id,dealer_game_id,hand_number,round_number,pot,status,cards_dealt)
    values(g,d,1,1,0,'betting',0),(g,d,2,2,0,'betting',0);
  if (select count(*) from private.usage_starts where mode='Live' and instance_id=d)<>1
    or not exists(select from private.usage_starts where instance_id=d and user_id=a) then
    raise exception 'live active seats, bot, sit-out, repeated round'; end if;
  -- The same game crosses midnight during a US daylight-saving transition.
  update private.usage_starts set started_at=case when user_id=a then '2099-03-08 05:59:00+00'::timestamptz
    else '2099-03-08 06:01:00+00'::timestamptz end where instance_id in (c1,c2,d,r);
  perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',a)::text,true);
  set local role authenticated;
  summary:=public.admin_usage_starts('2099-03-07','2099-03-08','America/Chicago',0);
  day_one:=summary#>'{daily,1}'; day_two:=summary#>'{daily,0}';
  if day_one is distinct from '{"day":"2099-03-07","players":1,"async":1,"arcade":1,"live":1,"games":4}'::jsonb
     or day_two is distinct from '{"day":"2099-03-08","players":1,"async":1,"arcade":0,"live":0,"games":0}'::jsonb
     or summary->>'total'<>'5' or summary#>>'{history,0,mode}'<>'Async'
     or exists(select from jsonb_array_elements(summary->'history') item
               where item-array['player','game','mode','started_at']<>'{}'::jsonb) then
    raise exception 'totals, ordering or disclosure: % %',day_one,day_two; end if;
  if public.admin_usage_starts('2099-03-08','2099-03-08','America/Chicago')#>>'{daily,0,games}' <> '0'
    or jsonb_array_length(public.admin_usage_starts(null,'2099-03-08','UTC')->'history')<>50
    then raise exception 'date filter, pagination or double count'; end if;
  reset role;
  if has_function_privilege('anon','public.admin_usage_starts(date,date,text,int)','EXECUTE')
    or has_table_privilege('authenticated','private.usage_starts','SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('anon','private.usage_starts','SELECT') then raise exception 'privileges'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',b)::text,true);
  set local role authenticated;
  begin
    perform public.admin_usage_starts(null,current_date,'UTC');
    raise exception 'non-admin read';
  exception when insufficient_privilege then null; end;
  reset role;
  perform set_config('request.jwt.claims','{"role":"anon"}',true);
  set local role anon;
  begin
    perform public.admin_usage_starts(null,current_date,'UTC');
    raise exception 'anonymous read';
  exception when insufficient_privilege then null; end;
  reset role;
end $proof$;
select 'PASS' as usage_proof;
rollback;
