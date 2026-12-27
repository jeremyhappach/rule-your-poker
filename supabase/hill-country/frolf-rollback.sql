begin;
set local lock_timeout='1500ms';
set local statement_timeout='25s';
-- Exercise both sides of activation without changing any existing match.
do $profiles$
declare
 cfg jsonb:='{"version":"ptown-frolf/1","course":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","tee":0,"pin":0,"rounds":3,"side":"back"}';
 old_rules jsonb; new_rules jsonb; open_rules jsonb; loft_rules jsonb;
begin
 update private.links_admission set bradley_open_fairways=false,classic_bradley=false,fixed_putts=false,open_woods=false,adjustable_loft=false where singleton;
 old_rules:=private.links_round(cfg,false);
 update private.links_admission set fixed_putts=true where singleton;
 new_rules:=private.links_round(cfg,false);
 if old_rules is distinct from cfg or new_rules is distinct from cfg||'{"putt":"fixed/2"}'::jsonb
  or private.links_round(old_rules,true) is distinct from old_rules
  or private.links_round(new_rules,true) is distinct from new_rules
  or private.course_opening(cfg->>'course',0,old_rules,2)#>'{hole,round}' ? 'putt'
  or private.course_opening(cfg->>'course',0,new_rules,2)#>>'{hole,round,putt}' is distinct from 'fixed/2'
  or private.course_opening('336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c',0,
     '{"rounds":1,"side":"front","number":1,"putt":"fixed/2"}',1)#>>'{hole,round,putt}' is distinct from 'fixed/2'
 then raise exception 'Frolf round profile';end if;
 begin
  perform private.links_round(cfg||'{"putt":"invalid"}'::jsonb,true);
  raise exception 'Invalid profile admitted';
 exception when others then if sqlerrm<>'frolf:putt' then raise;end if;end;
 update private.links_admission set open_woods=true where singleton;
 open_rules:=private.links_round(cfg,false);
 if open_rules is distinct from new_rules||'{"woods":"park/2"}'::jsonb
  or private.links_round(new_rules,true) is distinct from new_rules
  or private.links_round(old_rules,true) is distinct from old_rules
  or private.course_opening(cfg->>'course',0,new_rules,2)#>'{hole,round}' ? 'woods'
  or private.frolf_new_woods('336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c')<>'{}'::jsonb
 then raise exception 'Bradley layout or saved round changed';end if;
 update private.links_admission set open_woods=false where singleton;
 if private.links_round(open_rules,true) is distinct from open_rules
  or private.course_opening(cfg->>'course',0,open_rules,2)#>>'{hole,round,woods}' is distinct from 'park/2'
 then raise exception 'Deactivation changed saved layout';end if;
 begin
  perform private.links_round(cfg||'{"woods":"invalid"}'::jsonb,true);
  raise exception 'Invalid woods admitted';
 exception when others then if sqlerrm<>'frolf:woods' then raise;end if;end;
 update private.links_admission set open_woods=true,adjustable_loft=true where singleton;
 loft_rules:=private.links_round(cfg,false);
 if loft_rules is distinct from open_rules||'{"loft":"angle/1"}'::jsonb
  or private.links_round(open_rules,true) is distinct from open_rules
  or private.course_opening(cfg->>'course',0,open_rules,2)#>'{hole,round}' ? 'loft'
  or private.course_opening('336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c',0,
     '{"rounds":1,"side":"front","number":1,"loft":"angle/1"}',1)#>>'{hole,round,loft}' is distinct from 'angle/1'
 then raise exception 'Wrong launch model';end if;
 update private.links_admission set adjustable_loft=false where singleton;
 if private.links_round(loft_rules,true) is distinct from loft_rules
  or private.links_round(cfg,false) is distinct from open_rules
  or private.course_opening(cfg->>'course',0,loft_rules,2)#>>'{hole,round,loft}' is distinct from 'angle/1'
 then raise exception 'Deactivation changed saved loft';end if;
 begin
  perform private.links_round(cfg||'{"loft":"invalid"}'::jsonb,true);
  raise exception 'Invalid loft admitted';
 exception when others then if sqlerrm<>'frolf:loft' then raise;end if;end;
 update private.links_admission set adjustable_loft=true where singleton;
end $profiles$;

-- Simulate rollout, rollback and subsequent recovery at every ordinal.
do $classic$
declare
 cfg jsonb:='{"version":"ptown-frolf/1","course":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","tee":0,"pin":0,"rounds":18,"side":"front"}';
 chosen jsonb; revised jsonb; saved jsonb; h jsonb; n integer; expected numeric;
begin
 saved:=private.links_round(cfg,false);
 update private.links_admission set classic_bradley=true where singleton;
 chosen:=private.links_round(cfg,false);
 if chosen->>'woods' is distinct from 'park/1998-1' or private.links_round(saved,true)<>saved
    or private.frolf_new_woods('336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c')<>'{}'
    or private.links_round(cfg||'{"woods":"park/2"}',false)<>chosen
 then raise exception 'Bradley admission';end if;
 update private.links_admission set classic_bradley=false where singleton;
 if private.links_round(chosen,true)<>chosen or private.links_round(cfg,false)<>saved then raise exception 'Bradley resume';end if;
 for n in 1..18 loop
   expected:=('[202.344,353.067,206.578,161.638,320.539,207.387,237.418,157.781,144.776,243.074,289.429,312.518,228.428,227.576,221.886,256.448,326.739,385.125]'::jsonb->>(n-1))::numeric;
   h:=private.course_opening(cfg->>'course',0,chosen,n)->'hole';
   if h->>'courseId' is distinct from 'bradley-1998' or h->>'version' is distinct from '1998'
      or h#>>'{round,woods}' is distinct from 'park/1998-1' or (h->>'number')::int is distinct from n
      or h#>>'{pin,1}' is null or abs(3*(h#>>'{pin,1}')::numeric-expected)>.000001
      or private.course_opening(cfg->>'course',0,saved,n)#>>'{hole,version}' is distinct from '2025'
      or private.course_opening(cfg->>'course',0,cfg,n)#>>'{hole,version}' is distinct from '2025'
   then raise exception 'Bradley pin %',n;end if;
 end loop;
 update private.links_admission set classic_bradley=true where singleton;
 update private.links_admission set bradley_open_fairways=true where singleton;
 revised:=private.links_round(cfg,false);
 if revised is distinct from chosen||'{"woods":"park/1998-2"}'::jsonb
    or private.links_round(chosen,true) is distinct from chosen
    or private.links_round(saved,true) is distinct from saved
    or private.links_round(chosen,false) is distinct from revised
    or private.frolf_new_woods('336a04f44937d7071c8bc59852510186da7f46976404359a4987c11094d57f3c')<>'{}'
 then raise exception 'Bradley fairway admission';end if;
 update private.links_admission set bradley_open_fairways=false where singleton;
 if private.links_round(revised,true) is distinct from revised or private.links_round(cfg,false) is distinct from chosen
 then raise exception 'Bradley fairway rollback';end if;
 for n in 1..18 loop
   h:=private.course_opening(cfg->>'course',0,chosen,n)->'hole';
   if private.course_opening(cfg->>'course',0,revised,n)->'hole' is distinct from
      jsonb_set(h,'{round,woods}','"park/1998-2"')
   then raise exception 'Bradley fairway opening %',n;end if;
 end loop;
 update private.links_admission set bradley_open_fairways=true where singleton;
end $classic$;
savepoint links_live;
-- Run only inside BEGIN / ROLLBACK. Synthetic users, seats and terminal lie.
create or replace function pg_temp.links_login(who uuid) returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'role','authenticated')::text,true);
end $$;
create or replace function pg_temp.links_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Links proof: %',label;end if;end $$;
create or replace function pg_temp.links_failure() returns trigger language plpgsql as $$
begin
 if new.game_id::text=current_setting('links.fail',true) then
  if not exists(select from public.players where game_id=new.game_id and chips=-13) then raise exception 'before chips';end if;
  raise exception 'after chips';
 end if;
 return new;
end $$;
create trigger links_failure before insert on public.session_player_snapshots for each row execute function pg_temp.links_failure();

do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); who uuid;
 gid uuid; d uuid; x uuid; y uuid; deadline timestamptz; s jsonb; plan jsonb; v jsonb; rev bigint;
 n int; stake int; failed boolean; expected jsonb; rec private.hill_matches; before_state jsonb; successor uuid;
begin

 perform pg_temp.links_assert(not has_function_privilege('authenticated','private.links_settle(private.hill_matches)','execute')
  and not has_function_privilege('authenticated','public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)','execute')
  and not has_table_privilege('authenticated','private.hill_matches','select'),'service only');
 foreach who in array array[a,b,outsider] loop
  insert into auth.users(id) values(who);
  insert into public.account_access(user_id,enabled,ever_enabled) values(who,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true;
  insert into public.profiles(id,username,is_active) values(who,'Links proof '||who,true) on conflict(id) do update set is_active=true;
 end loop;
 for n in 1..3 loop
  gid:=gen_random_uuid(); x:=gen_random_uuid(); y:=gen_random_uuid(); deadline:=clock_timestamp()+interval '10 minutes'; stake:=case n when 1 then 13 when 2 then 7 else 21 end;
  insert into public.games(id,status,real_money,dealer_position,config_deadline,pot,is_paused,pending_session_end)
   values(gid,'game_selection',true,4,deadline,0,false,false);
  insert into public.players(id,game_id,user_id,position,chips,is_bot) values(x,gid,a,4,case when n=2 then -8 else 0 end,false),(y,gid,b,2,case when n=2 then 8 else 0 end,false);
  perform pg_temp.links_login(a);
  failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":5}',deadline);
  exception when others then if sqlerrm<>'links:play_money_only' then raise;end if;failed:=true;end;
  perform pg_temp.links_assert(failed,'real money');
  update public.games set real_money=false where id=gid;
  failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":0}',deadline);
  exception when others then if sqlerrm<>'links:config' then raise;end if;failed:=true;end;
  perform pg_temp.links_assert(failed,'invalid stake');
  perform pg_temp.links_login(outsider);failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":5}',deadline);
  exception when insufficient_privilege then failed:=true;end;
  perform pg_temp.links_assert(failed,'outsider');
  perform pg_temp.links_login(a);
  v:=public.links_configure(gid,x,4,'hill-country',jsonb_build_object('ante_amount',stake,'tee',0,'pin',0,'course','0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530','side','back','rounds',3),deadline);
  d:=(v#>>'{dealer_game,id}')::uuid;
  perform pg_temp.links_assert((public.links_configure(gid,x,4,'hill-country',jsonb_build_object('ante_amount',stake,'tee',0,'pin',0,'course','0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530','side','back','rounds',3),deadline)->>'deduped')::boolean,'duplicate setup');
  failed:=false;
  begin perform public.links_configure(gid,x,4,'hill-country','{"ante_amount":3}',deadline);
  exception when others then if sqlerrm<>'links:setup_replay_conflict' then raise;end if;failed:=true;end;
  perform pg_temp.links_assert(failed and not exists(select from private.hill_matches where id=d),'fresh consent required');
  perform pg_temp.links_login(b);
  perform public.submit_ante_decision(gid,d,y,'ante_up');
  select * into strict rec from private.hill_matches where id=d;
  perform pg_temp.links_assert(rec.session_id=gid and rec.stake=stake and rec.state->'users'=jsonb_build_array(a,b)
    and rec.state#>'{cards,0,ball,p}'=rec.state#>'{h,tee,at}' and rec.state#>>'{h,number}'='10'
    and rec.state#>'{h,round}'='{"rounds":3,"side":"back","putt":"fixed/2","woods":"park/1998-2","loft":"angle/1"}'::jsonb and private.hill_shared(gid) and private.links_financial_visible(gid)
    and (select sum(chips)=0 from public.players where game_id=gid),'binding and no starting chips');
  failed:=false;
  begin perform public.hill_country_match(outsider,'read',d);exception when no_data_found or insufficient_privilege then failed:=true;end;
  perform pg_temp.links_assert(failed,'nonparticipant read');
  failed:=false;
  begin update public.dealer_games set config=jsonb_set(config,'{ante_amount}','99') where id=d;
  exception when others then failed:=true;end;
  perform pg_temp.links_assert(failed,'frozen stake');
  update public.games set is_paused=true where id=gid;
  perform pg_temp.links_assert((select paused_ms is not null from private.hill_matches where id=d),'pause');
  update public.games set is_paused=false where id=gid;
  select * into strict rec from private.hill_matches where id=d;
  perform pg_temp.links_assert(rec.paused_ms is null and rec.due_ms=(rec.state->>'turnDue')::bigint and rec.due_ms=(rec.recovery#>>'{0,at}')::bigint,'resume');
  if n=3 then
   -- No clients. Advance only the stored no-input clock including both pickups.
   update public.games set pending_session_end=true where id=gid;
   select jsonb_agg(jsonb_build_object('at',(p->>'at')::bigint-1800000,'state',private.links_shift(p->'state',-1800000,0)) order by i)
    into plan from jsonb_array_elements(rec.recovery) with ordinality t(p,i);
   update private.hill_matches set due_ms=(plan#>>'{0,at}')::bigint,recovery=plan,state=private.links_shift(state,-1800000,0) where id=d;
   perform private.hill_recover(d);perform private.hill_recover(d);
   expected:=jsonb_build_object(x,0,y,0);
  else
   for ordinal in 1..3 loop
   select * into strict rec from private.hill_matches where id=d;
   perform pg_temp.links_assert((rec.state#>>'{h,number}')::int=9+ordinal and rec.state#>>'{h,round,putt}'='fixed/2'
    and rec.state#>>'{h,round,woods}'='park/1998-2' and rec.state#>>'{h,round,loft}'='angle/1','back start and frozen disc rules');
   -- Terminal shot from a synthetic final lie. Score is recomputed from the
   -- appended logs. Separate service tests earn the shots using the real reducer.
   s:=rec.state||'{"turn":1,"cards":[{"score":1,"done":true,"shots":[{"seq":1,"score":1,"holed":true,"penalty":0}]},{"score":1,"done":false,"attempt":{"key":"test"},"shots":[{"seq":1,"score":1,"penalty":0}]}]}'::jsonb;
   s:=jsonb_set(s,'{cards,0,ready}',to_jsonb(floor(extract(epoch from clock_timestamp())*1000-250)::bigint));
   update private.hill_matches set state=s where id=d;
   s:=jsonb_set(s,'{cards,1}','{"score":2,"done":true,"attempt":null,"shots":[{"seq":1,"score":1,"penalty":0},{"seq":2,"score":2,"holed":true,"penalty":0}]}')||
       '{"phase":"complete","result":{"reason":"normal","winner":0}}'::jsonb;
   s:=jsonb_set(s,'{cards,1,ready}',to_jsonb(floor(extract(epoch from clock_timestamp())*1000-250)::bigint));
   rev:=rec.revision;
   failed:=false;
   begin perform public.hill_country_match(a,'finish',d,null,rev,s,'[]');
   exception when others then if sqlerrm<>'golf:turn' then raise;end if;failed:=true;end;
   perform pg_temp.links_assert(failed,'wrong turn');
   if n=1 and ordinal=3 then
    perform set_config('links.fail',gid::text,true);failed:=false;
    begin perform public.hill_country_match(b,'finish',d,null,rev,s,'[]');
    exception when others then if sqlerrm<>'after chips' then raise;end if; failed:=true;end;
    perform set_config('links.fail','',true);
    perform pg_temp.links_assert(failed and (select bool_and(chips=0) from public.players where game_id=gid)
     and not exists(select from public.game_results where dealer_game_id=d) and not exists(select from private.hill_receipts where match_id=d)
     and not exists(select from public.gameplay_transfer_batches where dealer_game_id=d) and not exists(select from public.session_player_snapshots where dealer_game_id=d)
     and (select revision=rev from private.hill_matches where id=d),'atomic rollback');
   end if;
   v:=public.hill_country_match(b,'finish',d,null,rev,s,'[]');
   if ordinal<3 then
    perform pg_temp.links_assert(not exists(select from public.game_results where dealer_game_id=d)
     and not exists(select from public.gameplay_transfer_batches where dealer_game_id=d)
     and not exists(select from private.hill_receipts where match_id=d),'no early payment');
    continue;
   end if;
   expected:=jsonb_build_object(x,stake,y,-stake);
   perform pg_temp.links_assert(v#>'{table,settlement}'=expected,'service result');
   perform pg_temp.links_assert((public.hill_country_match(b,'finish',d,null,rev,s,'[]')->>'retry')::boolean,'revision retry');
   end loop;
  end if;
  set constraints all immediate;
  select * into strict rec from private.hill_matches where id=d;
  perform private.links_settle(rec);
  perform pg_temp.links_assert((select count(*)=1 and bool_and(player_chip_changes=expected and is_chopped=(n=3)) from public.game_results where dealer_game_id=d)
   and (select count(*)=1 from private.hill_receipts where match_id=d),'one result');
  perform pg_temp.links_assert((select count(*)=2 and sum(chips)=0 and bool_and(chips=(expected->>id::text)::int+case when n<>2 then 0 when id=x then -8 else 8 end) from public.players where game_id=gid)
   and (select count(*)=2 and bool_and(snap.chips=p.chips) from public.session_player_snapshots snap join public.players p on p.id=snap.player_id where snap.dealer_game_id=d),'signed balances and snapshots');
  perform pg_temp.links_assert((select count(*)=case when n=3 then 0 else 1 end and coalesce(bool_and(unmatched_deltas='{}' and transfers#>>'{0,from,playerId}'=y::text and transfers#>>'{0,to,playerId}'=x::text and (transfers#>>'{0,amount}')::int=stake),true) from public.gameplay_transfer_batches where dealer_game_id=d),'balanced batch');
  set constraints all deferred;
  update private.hill_matches set close_ms=0 where id=d;
  perform private.hill_recover(d);perform private.links_finish(d);
  perform pg_temp.links_assert((select finished from private.hill_matches where id=d)
   and (select case when n=3 then status='session_ended' else status='game_selection' and current_game_uuid is null end from public.games where id=gid),'continuation');
  if n<>3 then
   select config_deadline, dealer_position into deadline,rev from public.games where id=gid;
   perform pg_temp.links_login(case when rev=4 then a else b end);
   successor:=(public.links_configure(gid,case when rev=4 then x else y end,rev::int,'hill-country',jsonb_build_object('ante_amount',stake,'tee',0,'pin',0,'course','0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530','side','back','rounds',3),deadline)#>>'{dealer_game,id}')::uuid;
   perform pg_temp.links_assert(successor<>d and not exists(select from private.hill_matches where id=successor),'fresh run back');
   perform private.links_settle(rec);perform private.links_finish(d);
   perform pg_temp.links_assert((select current_game_uuid=successor and status='ante_decision' from public.games where id=gid)
    and (select count(*)=1 from public.game_results where dealer_game_id=d),'late replay');
  end if;
 end loop;
end $test$;
drop trigger links_failure on public.session_player_snapshots;
set constraints all immediate;

-- Use this after the rollback-only multiplayer proofs in the same transaction.
do $solo$
declare
  u uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); rid uuid:=gen_random_uuid();
  v text:='0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530';
  op jsonb:=private.course_opening(v,0,'{"rounds":3,"side":"back"}',1);
  s jsonb; c jsonb; outrow jsonb; next_state jsonb; missed jsonb; rejected boolean; ms bigint; rev bigint; who uuid;
begin
 perform pg_temp.links_assert(not has_function_privilege('authenticated','public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)','execute')
   and not has_table_privilege('authenticated','private.hill_arcade_runs','update'),'Arcade access');
 foreach who in array array[u,stranger] loop
   insert into auth.users(id) values(who);
   insert into public.account_access(user_id,enabled,ever_enabled) values(who,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true;
   insert into public.profiles(id,username,is_active) values(who,'Links proof '||who,true) on conflict(id) do update set is_active=true;
 end loop;
 s:=jsonb_build_object('id',rid,'mode','arcade','h',op->'hole','phase','play','users',jsonb_build_array(u),
   'cards',jsonb_build_array(op#>'{initial,cards,0}'),'created',floor(extract(epoch from clock_timestamp())*1000),'expires',null,'receipts','{}'::jsonb);
 outrow:=public.arcade_hill_country(u,'create',rid,v,null,s,null);
 perform pg_temp.links_assert(outrow#>>'{state,h,courseId}'='bradley-1998' and outrow#>'{state,h,pin}'=private.course_opening(v,0,outrow#>'{state,h,round}',1)#>'{hole,pin}','Arcade receives admitted pin');
 perform pg_temp.links_assert(outrow#>>'{state,h,round,putt}'='fixed/2' and outrow#>>'{state,h,round,woods}'='park/1998-2' and outrow#>>'{state,h,round,loft}'='angle/1' and
   public.arcade_hill_country(u,'create',rid,v,null,s,null)->'state'=outrow->'state','Arcade duplicate create');
 rejected:=false;
 begin perform public.arcade_hill_country(u,'create',rid,v,null,outrow->'state',null);
 exception when others then if sqlerrm<>'frolf:putt' then raise;end if;rejected:=true;end;
 perform pg_temp.links_assert(rejected,'No client-selected putter');
 rejected:=false;
 begin perform public.arcade_hill_country(u,'create',rid,v,null,(outrow->'state') #- '{h,round,putt}',null);
 exception when others then if sqlerrm<>'frolf:woods' then raise;end if;rejected:=true;end;
 perform pg_temp.links_assert(rejected,'No client-selected woods');
 rejected:=false;
 begin perform public.arcade_hill_country(u,'create',rid,v,null,jsonb_set(s,'{h,round,loft}',outrow#>'{state,h,round,loft}'),null);
 exception when others then if sqlerrm<>'frolf:loft' then raise;end if;rejected:=true;end;
 perform pg_temp.links_assert(rejected,'No client-selected loft model');
 rejected:=false;
 begin perform public.arcade_hill_country(stranger,'read',rid,v,null,null,null);
 exception when no_data_found or insufficient_privilege then rejected:=true;end;
 perform pg_temp.links_assert(rejected,'Arcade ownership');
 for ordinal in 1..3 loop
  s:=outrow->'state';rev:=(outrow->>'revision')::bigint;
  perform pg_temp.links_assert((s#>>'{h,number}')::int=9+ordinal and s#>>'{h,round,putt}'='fixed/2' and s#>>'{h,round,woods}'='park/1998-2'
    and s#>>'{h,round,loft}'='angle/1' and not exists(select from private.hill_arcade_scores where run_id=rid),'Arcade sequence');
  ms:=(outrow->>'now')::bigint;
  next_state:=jsonb_set(s,'{cards,0,attempt}',jsonb_build_object('key',gen_random_uuid(),'due',ms+3000,'at',ms,'club',0,'aim',0));
  c:=(s#>'{cards,0}')||jsonb_build_object('score',1,'ready',ms,'done',true,'shots','[{"seq":1,"score":1,"penalty":0,"holed":true,"ms":900}]'::jsonb);
  missed:=jsonb_set(s,'{cards,0}',(s#>'{cards,0}')||'{"score":1,"shots":[{"seq":1,"score":1,"penalty":0,"whiff":true,"ms":900}]}'::jsonb);
  outrow:=public.arcade_hill_country(u,'commit',rid,v,rev,next_state,missed);
  s:=jsonb_set(s,'{cards,0}',c)||'{"phase":"complete","result":{"reason":"solo","winner":0}}'::jsonb;
  outrow:=public.arcade_hill_country(u,'commit',rid,v,rev+1,s,null);
  rejected:=false;
  begin perform public.arcade_hill_country(u,'commit',rid,v,rev+1,s,null);
  exception when others then if sqlerrm<>'golf:stale' then raise;end if;rejected:=true;end;
  perform pg_temp.links_assert(rejected,'Arcade stale commit');
 end loop;
 perform pg_temp.links_assert((select count(*)=1 and min(strokes)=3 from private.hill_arcade_scores where run_id=rid)
   and outrow#>>'{state,phase}'='complete' and jsonb_array_length(outrow#>'{state,history}')=2
   and not exists(select from public.players where user_id=u)
   and not exists(select from public.games where id=rid)
   and not exists(select from public.game_results where game_id=rid)
   and not exists(select from public.gameplay_transfer_batches where game_id=rid)
   and not exists(select from public.session_player_snapshots where game_id=rid)
   and not exists(select from public.player_transactions where source_game_id=rid),'Arcade one total and no session, chips or ledger');
 rejected:=false;
 begin perform public.arcade_hill_country(u,'abandon',rid,v,rev+2,null,null);
 exception when others then if sqlerrm<>'golf:stale' then raise;end if;rejected:=true;end;
 perform pg_temp.links_assert(rejected and exists(select from private.hill_arcade_scores where run_id=rid),'Completed score protected');
 rid:=gen_random_uuid();
 s:=jsonb_build_object('id',rid,'mode','arcade','h',op->'hole','phase','play','users',jsonb_build_array(u),
   'cards',jsonb_build_array(op#>'{initial,cards,0}'),'created',ms,'expires',null,'receipts','{}'::jsonb);
 outrow:=public.arcade_hill_country(u,'create',rid,v,null,s,null);
 perform pg_temp.links_assert(public.arcade_hill_country(u,'lobby',null,v,null,null,null)->'games'
   @>jsonb_build_array(jsonb_build_object('id',rid,'revision',0,'phase','play')),'Resume revision');
 rejected:=false;
 begin perform public.arcade_hill_country(stranger,'abandon',rid,v,0,null,null);
 exception when no_data_found then rejected:=true;end;
 perform pg_temp.links_assert(rejected,'Abandon owner');
 rejected:=false;
 begin perform public.arcade_hill_country(u,'abandon',rid,'02072c3e6f8bdd66a1167808f1b10976631b01ef8b8389291164adf601858361',0,null,null);
 exception when no_data_found then rejected:=true;end;
 perform pg_temp.links_assert(rejected,'No Golf abandon');
 s:=outrow->'state';
 ms:=(outrow->>'now')::bigint;
 next_state:=jsonb_set(s,'{cards,0,attempt}',jsonb_build_object('key',gen_random_uuid(),'due',ms+3000,'at',ms));
 missed:=jsonb_set(s,'{cards,0}',(s#>'{cards,0}')||'{"score":1,"shots":[{"seq":1,"whiff":true}]}'::jsonb);
 perform public.arcade_hill_country(u,'commit',rid,v,0,next_state,missed);
 rejected:=false;
 begin perform public.arcade_hill_country(u,'abandon',rid,v,0,null,null);
 exception when others then if sqlerrm<>'golf:stale' then raise;end if;rejected:=true;end;
 perform pg_temp.links_assert(rejected,'Stale abandon');
 outrow:=public.arcade_hill_country(u,'abandon',rid,v,1,null,null);
 perform pg_temp.links_assert(outrow->'state'=s||'{"phase":"abandoned"}'::jsonb
   and (select revision=2 and due_ms is null and on_timeout is null from private.hill_arcade_runs where id=rid)
   and not exists(select from private.hill_arcade_scores where run_id=rid)
   and not exists(select from public.game_results where game_id=rid)
   and not exists(select from public.player_transactions where source_game_id=rid)
   and not (public.arcade_hill_country(u,'lobby',null,v,null,null,null)->'games' @>jsonb_build_array(jsonb_build_object('id',rid))),
   'Abandon clears attempt, timeout and resume without score or settlement');
 rejected:=false;
 begin perform public.arcade_hill_country(u,'commit',rid,v,2,next_state,missed);
 exception when others then if sqlerrm<>'golf:stale' then raise;end if;rejected:=true;end;
 perform pg_temp.links_assert(rejected,'Abandoned round cannot reopen');
 who:=gen_random_uuid();
 perform public.arcade_hill_country(u,'create',who,v,null,jsonb_set(s,'{h}',op->'hole')||jsonb_build_object('id',who),null);
 perform pg_temp.links_assert(public.arcade_hill_country(u,'abandon',rid,v,1,null,null)->>'revision'='2'
   and public.arcade_hill_country(u,'read',who,v,null,null,null)#>>'{state,phase}'='play','Late duplicate leaves new round alone');
end $solo$;
rollback to savepoint links_live;
savepoint links_async;
-- Run inside BEGIN / ROLLBACK only, after the candidate or installed migration.
create temporary table links_test_people as select gen_random_uuid() a,gen_random_uuid() b,gen_random_uuid() stranger;
insert into auth.users(id) select unnest(array[a,b,stranger]) from links_test_people;
update public.account_access set enabled=true,ever_enabled=true where user_id in(select unnest(array[a,b,stranger]) from links_test_people);
update public.profiles set is_active=true,username='Links proof '||id where id in(select unnest(array[a,b,stranger]) from links_test_people);

create function pg_temp.links_ok(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Links failed: %',reason;end if;end $$;
create function pg_temp.links_user(person uuid) returns void language sql as $$
 select set_config('request.jwt.claim.sub',coalesce(person::text,''),true)
$$;
create function pg_temp.links_new(games jsonb,action text) returns uuid language plpgsql as $$
declare a uuid;b uuid;parent uuid;req uuid:=gen_random_uuid();hash text;res jsonb;
begin
 select p.a,p.b into a,b from links_test_people p;
 perform pg_temp.links_user(a);
 parent:=public.delayed_create(req,b,false,games);
 perform pg_temp.links_ok(public.delayed_create(req,b,false,games)=parent,'offer retry');
 perform pg_temp.links_user(b);
 perform pg_temp.links_ok(exists(select from private.async_match_attention(b,parent) where invitation)
  and exists(select from public.platform_notifications where match_id=parent and user_id=b and kind='invitation' and actionable)
  and public.delayed_lobby()::text like '%'||parent::text||'%','incoming invite, notification and badge');
 if action='cancel' then perform pg_temp.links_user(a);end if;
 select offer_hash into strict hash from private.delayed_matches where id=parent;
 req:=gen_random_uuid();
 res:=public.delayed_respond(parent,req,hash,action);
 perform pg_temp.links_ok(public.delayed_respond(parent,req,hash,action)=res,'response replay');
 if action='accept' then
  perform pg_temp.links_ok((select bool_and(private.delayed_sealed(c) and private.delayed_sealed_can_play(c,a)
   and private.delayed_sealed_can_play(c,b) and c.expires_at-c.available_at=interval '48 hours')
   from private.delayed_children c where match_id=parent and game_type='hill-country'),'simultaneous 48h');
  perform pg_temp.links_ok((select count(*)=2 from public.platform_notifications where match_id=parent and kind='turn' and actionable),'both turns');
 else
  perform pg_temp.links_ok(not exists(select from private.delayed_matches where id=parent and status in ('invited','active')),'no lingering offer');
 end if;
 return parent;
end $$;
create function pg_temp.links_submit(child uuid,person uuid,strokes int,request uuid,original jsonb default null)
returns jsonb language plpgsql as $$
declare r jsonb; s jsonb; ms bigint; card jsonb; shot_list jsonb; fp jsonb; response jsonb; rev bigint;
begin
 perform pg_temp.links_user(null);
 perform set_config('request.jwt.claim.role','service_role',true);
 set local role service_role;
 r:=public.delayed_sealed_load(child,person,request);
 perform pg_temp.links_ok(r#>>'{config,putt}'='fixed/2' and r#>>'{config,woods}'='park/1998-2' and r#>>'{config,loft}'='angle/1','Async frozen disc rules');
 s:=r->'state';ms:=(r->>'server_at')::bigint;
 select jsonb_agg(jsonb_build_object('seq',i,'score',i,'penalty',0,'holed',i=strokes,'ms',900) order by i)
  into shot_list from generate_series(1,strokes) i;
 card:=jsonb_build_object('rules','ptown-frolf/1','done',true,'shots',shot_list,'score',strokes);
 s:=jsonb_set(s,'{attempts}',(s->'attempts')||jsonb_build_array(jsonb_build_object(
  'actor',person,'round',s->'round','score',strokes,'at',ms,'board',jsonb_build_object('card',card,
  'h',jsonb_build_object('hash',r#>>'{config,course}','rules',r#>>'{config,version}',
    'number',9+(s->>'round')::int,'teeIndex',0,'round','{"rounds":3,"side":"back","putt":"fixed/2","woods":"park/1998-2","loft":"angle/1"}'::jsonb)))));
 fp:=coalesce(original,jsonb_build_object('child',child,'revision',r->'revision','segment',r->'segment','intent',jsonb_build_object('type','finish','attempt',request)));
 rev:=(fp->>'revision')::bigint;
 response:=public.delayed_sealed_commit(child,person,rev,s,'action',ms,true,request,fp);
 reset role;
 perform pg_temp.links_ok(response->>'outcome'=case when original is null then 'committed' else 'duplicate' end,'commit/duplicate');
 return fp;
end $$;

create function pg_temp.links_inject() returns trigger language plpgsql as $$
begin
 if current_setting('links.failure',true)='yes' and exists(select from public.players where game_id=new.game_id and chips<>0)
  and exists(select from public.game_results where game_id=new.game_id)
 then raise exception 'links:proof_after_chips';end if;
 return new;
end $$;
create trigger links_failure before insert on public.session_player_snapshots for each row execute function pg_temp.links_inject();

do $proof$
declare a uuid;b uuid;outsider uuid; m uuid;d uuid;next_m uuid;req uuid;fp jsonb;answer jsonb;r jsonb;
 e uuid;final_event uuid;rev bigint;rejected boolean;delta int;scenario int;
 games jsonb:='[{"game":"hill-country","stake":5,"config":{"course":"0504592c7e5982a869fd16e22611f7605e8acbb0265127a0acb4912c3e7fa530","tee":0,"pin":0,"rounds":3,"side":"back","version":"ptown-frolf/1"}}]';mixed jsonb; other uuid; viewer uuid;
begin
 select p.a,p.b,p.stranger into a,b,outsider from links_test_people p;
 perform pg_temp.links_user(a);
 -- The shared picker reports Links eligibility. Bradley stays play-chip only.
 perform pg_temp.links_ok(public.delayed_capabilities()->'games' @> jsonb_build_array(jsonb_build_object(
   'id','hill-country','stake',5,'realQualified',(select links_real from private.links_admission where singleton)))
   and not private.links_real_course(games#>'{0,config}'),'picker and Bradley eligibility');
 perform pg_temp.links_ok(not has_function_privilege('authenticated','public.delayed_sealed_commit(uuid,uuid,bigint,jsonb,text,bigint,boolean,uuid,jsonb)','execute'),'no direct commit');
 for scenario in 1..3 loop
  rejected:=false;
  begin
   perform public.delayed_create(gen_random_uuid(),b,scenario=1,case scenario when 1 then games
     when 2 then '[{"game":"hill-country","stake":6}]'::jsonb else '[{"game":"hill-country","stake":5,"config":{"pin":9}}]'::jsonb end);
  exception when others then if sqlerrm not in ('delayed:links_play_chips_only','delayed:unsupported_configuration','links:course') then raise;end if;rejected:=true;end;
  perform pg_temp.links_ok(rejected,'money, stake and config rejection');
 end loop;
 perform pg_temp.links_new(games,'cancel');
 perform pg_temp.links_new(games,'decline');
 for scenario in 1..6 loop
  mixed:=case when scenario=6 then games||'[{"game":"run21","stake":3}]'::jsonb else games end;
  m:=pg_temp.links_new(mixed,'accept');
  select id into strict d from private.delayed_children where match_id=m and ordinal=1;
  req:=gen_random_uuid();
  rejected:=false;
  begin perform public.delayed_sealed_load(d,outsider);
  exception when insufficient_privilege then rejected:=true;end;
  perform pg_temp.links_ok(rejected,'outsider');
  delta:=case scenario when 2 then -5 when 3 then 0 when 5 then 0 else 5 end;
  if scenario not in (4,5) then
   for ordinal in 1..2 loop
    perform pg_temp.links_submit(d,a,3,gen_random_uuid());
    perform pg_temp.links_user(b);
    perform pg_temp.links_ok(not exists(select from jsonb_array_elements(public.delayed_reviews(d)->'events') t where t->>'round'=ordinal::text and t->>'kind'='attempt'),'sealed hole');
    perform pg_temp.links_submit(d,b,3,gen_random_uuid());
    perform pg_temp.links_ok(not exists(select from private.delayed_settlements where match_id=m),'no early payout');
    foreach viewer in array array[a,b] loop
     perform pg_temp.links_user(viewer);
     select id into strict e from private.delayed_current_review_events where child_id=d and round=ordinal and actor<>viewer and kind='attempt';
     perform pg_temp.links_ok(public.delayed_review_begin(e)#>>'{board,h,number}'=(9+ordinal)::text,'back nine replay');
     perform public.delayed_review_checkpoint(e,320);
     perform pg_temp.links_ok(public.delayed_review_begin(e)->>'elapsed'='320','paired checkpoint');
     perform public.delayed_review_ack(e);
    end loop;
   end loop;
  end if;
  if scenario<>5 then
   fp:=pg_temp.links_submit(d,a,case when scenario=2 then 5 else 3 end,req);
   perform pg_temp.links_submit(d,a,3,req,fp);
   perform pg_temp.links_user(b);
   perform pg_temp.links_ok(not exists(select from jsonb_array_elements(public.delayed_reviews(d)->'events') t where t->>'round'=case when scenario=4 then '1' else '3' end and t->>'kind'='attempt') and public.delayed_home(m)#>>'{lineup,0,playable}'='true'
     and not exists(select from private.async_match_attention(a,m) where d::text||':1'=any(turn_keys))
     and not exists(select from private.delayed_outcomes where child_id=d),'independent submission and privacy');
  end if;
  if scenario=1 then
   rejected:=false;
   begin
    perform set_config('links.failure','yes',true);
    perform pg_temp.links_submit(d,b,4,gen_random_uuid());
   exception when others then if sqlerrm<>'links:proof_after_chips' then raise;end if;rejected:=true;end;
   perform pg_temp.links_ok(rejected and not exists(select from private.delayed_outcomes where child_id=d)
    and not exists(select from public.games where id=m) and not exists(select from public.players where game_id=m)
    and not exists(select from public.game_results where game_id=m) and not exists(select from public.gameplay_transfer_batches where game_id=m)
    and not exists(select from public.session_player_snapshots where game_id=m),'rollback after transfer');
  end if;
  if scenario in(4,5) then
   update private.delayed_children set available_at=clock_timestamp()-interval '49 hours' where id=d;
   perform pg_temp.links_user(null);
   set local role service_role;
   r:=public.delayed_sealed_load(d,b,null,true);
   answer:=public.delayed_sealed_commit(d,b,(r->>'revision')::bigint,r->'state','tick',floor(extract(epoch from (r->>'expires_at')::timestamptz)*1000)::bigint,false);
   reset role;
   perform pg_temp.links_ok(answer->>'outcome'='committed','zero browser recovery');
  else
   perform pg_temp.links_submit(d,b,case when scenario=3 then 3 else 4 end,gen_random_uuid());
  end if;
  if scenario=6 then
   perform pg_temp.links_ok(not exists(select from private.delayed_settlements where match_id=m),'no early sibling payout');
   select id,revision into strict other,rev from private.delayed_children where match_id=m and ordinal=2;
   perform private.delayed_record_outcome(other,rev,'draw',null,'{}');
  end if;
  set constraints all immediate;
  perform pg_temp.links_ok((select count(*)=2 and sum(chips)=0 and bool_and(chips=case user_id when a then delta else -delta end) from public.players where game_id=m)
    and (select count(*)=2 and bool_and(chips=case user_id when a then delta else -delta end) from public.session_player_snapshots where game_id=m)
    and (select count(*)=abs(sign(delta)) and coalesce(bool_and(unmatched_deltas='{}' and transfers#>>'{0,amount}'='5'
     and dealer_game_id=(select dealer_game_id from public.game_results where game_id=m)
     and transfers#>>'{0,from,playerId}'=(select id::text from public.players where game_id=m and chips=-5)
     and transfers#>>'{0,to,playerId}'=(select id::text from public.players where game_id=m and chips=5)),true)
     from public.gameplay_transfer_batches where game_id=m)
    and (select count(*)=1 from public.game_results where game_id=m)
    and (select count(*)=1 from private.delayed_settlements where match_id=m and organizer_delta=delta and opponent_delta=-delta)
    and exists(select from public.games where id=m and status='session_ended' and not real_money)
    and not exists(select from public.player_transactions where source_game_id=m),'canonical balances and ledger case '||scenario);
  set constraints all deferred;
  perform pg_temp.links_user(b);
  perform pg_temp.links_ok(public.delayed_home(m)->>'receipt' is null and public.delayed_home(m)#>>'{lineup,0,result}' is null
   and not private.links_financial_visible(m) and exists(select from private.async_match_attention(b,m) where cardinality(result_keys)>0),'sealed totals');
  if scenario<>5 then
   select id into strict e from private.delayed_current_review_events where child_id=d and actor=a and round=case when scenario=4 then 1 else 3 end and kind='attempt';
   perform pg_temp.links_ok(exists(select from jsonb_array_elements(public.delayed_reviews(d)->'events') item where item->>'id'=e::text and item->>'score' is null and item->>'board' is null) and public.delayed_reviews(d)::text not like '%organizerDelta%','hidden until replay');
   perform pg_temp.links_ok(not exists(select from jsonb_array_elements(public.delayed_reviews(d)->'events') item where item->>'id'=e::text and item::text like '%"shots"%') and
    jsonb_array_length(public.delayed_review_begin(e)#>'{board,shots}')>0,'explicit open required');
   perform public.delayed_review_checkpoint(e,320);
   perform pg_temp.links_ok(public.delayed_review_begin(e)->>'elapsed'='320','playback resume');
   perform public.delayed_review_ack(e);perform public.delayed_review_ack(e);
  end if;
  select id into strict final_event from private.delayed_current_review_events where child_id=d and kind='child';
  perform public.delayed_review_ack(final_event);
  perform pg_temp.links_user(a);
  perform pg_temp.links_ok(public.delayed_home(m)#>>'{lineup,0,viewed}'='false','independent review');
  perform public.delayed_skip_final(m,d,final_event);
  if scenario<>6 then
   perform public.delayed_finale_ack(m);perform public.delayed_finale_ack(m);
   perform pg_temp.links_ok(public.delayed_match_record(m,d)#>>'{home,id}'=m::text and public.delayed_archive_page(a,null,null)::text like '%'||m::text||'%','history');
  end if;
  if scenario=1 then
   next_m:=pg_temp.links_new(games,'accept');
   perform pg_temp.links_submit(d,a,3,req,fp);
   perform pg_temp.links_ok(next_m<>m and not exists(select from private.delayed_settlements where match_id=next_m)
    and (select count(*)=1 from public.game_results where game_id=m),'late replay after fresh consent');
  end if;
 end loop;
end $proof$;
drop trigger links_failure on public.session_player_snapshots;
rollback to savepoint links_async;
rollback;
select 'PASS' as live_async_arcade, to_regprocedure('private.course_opening(text,integer,jsonb,integer)') is not null as installed, (select count(*) from public.profiles where username like 'Links proof %') as proof_users;
