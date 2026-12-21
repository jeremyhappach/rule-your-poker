-- New dealer games use the seated users and signed table balances. Historical
-- invitations keep their own private session, fixed terms and recovery plan.
create table if not exists private.links_admission(singleton boolean primary key check(singleton),enabled boolean not null);
alter table private.links_admission enable row level security;
revoke all on private.links_admission from public,anon,authenticated,service_role;
insert into private.links_admission values(true,false) on conflict(singleton) do nothing;

alter table private.hill_matches
 add column if not exists table_seats jsonb,
 add column if not exists close_ms bigint,
 add column if not exists finished boolean not null default false,
 add column if not exists paused_ms bigint;
alter table private.hill_matches drop constraint if exists hill_matches_session_id_key,
 drop constraint if exists hill_matches_stake_check;
alter table private.hill_matches add constraint hill_matches_stake_check check(
 case when table_seats is null then stake=5
 else mode='live' and id=dealer_id and accepted_ms is not null and stake between 1 and 9999 and jsonb_array_length(table_seats)=2 end);
create unique index if not exists hill_invite_session on private.hill_matches(session_id) where table_seats is null;
create index if not exists links_session on private.hill_matches(session_id) where table_seats is not null;
drop index if exists private.hill_single_offer;
create unique index hill_single_offer on private.hill_matches(least(inviter,opponent),greatest(inviter,opponent),mode)
 where table_seats is null and state->>'phase' in ('invitation','play');
create index if not exists links_close_due on private.hill_matches(close_ms) where not finished and close_ms is not null;

create or replace function private.hill_shared(sid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from private.hill_matches where session_id=sid and mode='live' and table_seats is null)
$$;
CREATE OR REPLACE FUNCTION private.links_financial_visible(sid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select not exists(select from private.hill_matches where session_id=sid and table_seats is null)
 and not exists(select from private.delayed_children where match_id=sid and game_type='hill-country')
$function$
;

create or replace function public.links_configure(p_game_id uuid,p_dealer_player_id uuid,p_expected_dealer_position integer,
 p_game_type text,p_config jsonb,p_expected_config_deadline timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
DECLARE g public.games; d public.players; dg public.dealer_games; actor uuid:=auth.uid();
 claim private.dealer_game_setup_commits; hash text; stake_i integer; people jsonb; result jsonb; setup_players jsonb;
BEGIN
 IF p_game_type IS DISTINCT FROM 'hill-country' THEN RAISE EXCEPTION 'links:game'; END IF;
 PERFORM private.require_account_enabled(actor);
 SELECT * INTO STRICT g FROM public.games WHERE id=p_game_id FOR UPDATE;
 SELECT * INTO STRICT d FROM public.players WHERE id=p_dealer_player_id AND game_id=g.id;
 IF d.user_id IS DISTINCT FROM actor OR d.is_bot THEN RAISE EXCEPTION 'links:dealer_required' USING ERRCODE='42501';END IF;

 IF coalesce(p_config->>'ante_amount','') !~ '^[1-9][0-9]{0,3}$' OR p_expected_config_deadline IS NULL THEN RAISE EXCEPTION 'links:config';END IF;stake_i:=(p_config->>'ante_amount')::integer;
 IF (p_config-ARRAY['ante_amount','tee','pin'])<>'{}'::jsonb
  OR coalesce(p_config->>'tee','0') !~ '^[01]$' OR coalesce(p_config->>'pin','0') !~ '^[01]$' THEN RAISE EXCEPTION 'links:configuration';END IF;
 IF g.real_money IS DISTINCT FROM false THEN RAISE EXCEPTION 'links:play_money_only'; END IF;
 hash:=md5(jsonb_build_array(p_game_id,p_dealer_player_id,p_expected_dealer_position,p_game_type,p_config,p_expected_config_deadline)::text);
 SELECT * INTO claim FROM private.dealer_game_setup_commits WHERE game_id=g.id AND expected_config_deadline=p_expected_config_deadline AND expected_dealer_position=p_expected_dealer_position;
 IF FOUND THEN
  IF claim.request_hash<>hash THEN RAISE EXCEPTION 'links:setup_replay_conflict';END IF;
  IF g.current_game_uuid IS DISTINCT FROM claim.dealer_game_id THEN RAISE EXCEPTION 'links:setup_retired';END IF;
  RETURN claim.result||'{"outcome":"already_configured","deduped":true}'::jsonb;
 END IF;
 -- Admission controls creation only; existing setup retries and match authority remain live.
 IF NOT EXISTS(SELECT FROM private.links_admission WHERE singleton AND enabled) THEN RAISE EXCEPTION 'links:closed';END IF;
 IF d.user_id<>actor OR d.is_bot OR d.waiting OR d.sitting_out OR d.status<>'active' OR d.position IS DISTINCT FROM p_expected_dealer_position OR p_expected_dealer_position IS NULL
 OR g.dealer_position IS DISTINCT FROM p_expected_dealer_position OR g.status NOT IN ('game_selection','configuring')
 OR g.config_deadline IS DISTINCT FROM p_expected_config_deadline OR clock_timestamp()>g.config_deadline OR g.is_paused OR g.pending_session_end THEN RAISE EXCEPTION 'links:setup_identity';END IF;
 PERFORM 1 FROM public.players WHERE game_id=g.id ORDER BY id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.players WHERE game_id=g.id AND status='active' AND NOT sitting_out AND NOT waiting AND position IS NOT NULL AND NOT is_bot) THEN RAISE EXCEPTION 'links:human_required';END IF;
 SELECT jsonb_agg(jsonb_build_object('id',p.id,'userId',p.user_id,'name',coalesce(pr.username,'Player'),'seat',p.position,'isBot',p.is_bot)
 ORDER BY CASE WHEN p.position<g.dealer_position THEN 0 ELSE 1 END,p.position DESC,p.id) INTO people
 FROM public.players p LEFT JOIN public.profiles pr ON pr.id=p.user_id WHERE p.game_id=g.id AND p.status='active' AND NOT p.sitting_out AND NOT p.waiting AND p.position IS NOT NULL;
 IF coalesce(jsonb_array_length(people),0) <>2 THEN RAISE EXCEPTION 'links:player_count';END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(people) p WHERE (p->>'isBot')::boolean) THEN RAISE EXCEPTION 'links:humans_required';END IF;
 PERFORM private.require_account_enabled((p->>'userId')::uuid) FROM jsonb_array_elements(people) p;
 IF coalesce(g.pot,0)<>0 THEN RAISE EXCEPTION 'links:unfinished_pot';END IF;
 -- Established setup-authority handoff flags, scoped to this validated RPC.
 PERFORM set_config('app.cribbage_authoritative_write','on',true);
 PERFORM set_config('app.gin_rummy_authoritative_write','on',true);
 PERFORM set_config('app.three_five_seven_authoritative_write','on',true);
 PERFORM set_config('app.yahtzee_authoritative_write','on',true);
 IF g.game_type='farkle' THEN PERFORM private.farkle_claim_v1(g.id,g.current_game_uuid,NULL,'configure');END IF;
 INSERT INTO public.dealer_games(session_id,dealer_user_id,game_type,config) VALUES(g.id,actor,p_game_type,jsonb_build_object('ante_amount',stake_i,'rules',private.links_rules(coalesce((p_config->>'tee')::int,0),coalesce((p_config->>'pin')::int,0)))) RETURNING * INTO dg;

 UPDATE public.players SET ante_decision=CASE WHEN id=p_dealer_player_id THEN 'ante_up' ELSE NULL END,current_decision=NULL,decision_locked=false,auto_fold=false WHERE game_id=g.id AND id IN(SELECT (p->>'id')::uuid FROM jsonb_array_elements(people) p);
 UPDATE public.games SET game_type=p_game_type,current_game_uuid=dg.id,config_complete=true,config_deadline=NULL,ante_decision_deadline=clock_timestamp()+make_interval(secs=>greatest(1,coalesce(g.ante_decision_timer_seconds,30))),status='ante_decision',ante_amount=stake_i,current_round=NULL,total_hands=0,replay_contract_version=NULL,all_decisions_in=false,all_decisions_in_round_id=NULL WHERE id=g.id RETURNING * INTO g;
 SELECT jsonb_agg(to_jsonb(p) ORDER BY position) INTO setup_players FROM public.players p WHERE game_id=g.id;
 result:=jsonb_build_object('outcome','configured','deduped',false,'setup_identity',jsonb_build_object('game_id',g.id,'dealer_position',p_expected_dealer_position,'expected_config_deadline',p_expected_config_deadline),'game',to_jsonb(g),'dealer_game',to_jsonb(dg),'players',setup_players);
 INSERT INTO private.dealer_game_setup_commits(game_id,expected_config_deadline,expected_dealer_position,request_hash,dealer_game_id,result) VALUES(g.id,p_expected_config_deadline,p_expected_dealer_position,hash,dg.id,result);
 RETURN result;
END
$$;
revoke all on function public.links_configure(uuid,uuid,integer,text,jsonb,timestamptz) from public,anon;
grant execute on function public.links_configure(uuid,uuid,integer,text,jsonb,timestamptz) to authenticated;

-- Move absolute deadlines together, including the unplayed part of the saved
-- no-input timeline. Already presented shots retain their original timestamps.
create or replace function private.links_shift(s jsonb,delta bigint,after_ms bigint) returns jsonb
language plpgsql immutable set search_path='' as $$
declare path text[]; i int; j int; k text;
begin
 foreach k in array array['turnDue','notBefore'] loop
  if (s->>k)::bigint>=after_ms then s:=jsonb_set(s,array[k],to_jsonb((s->>k)::bigint+delta)); end if;
 end loop;
 for i in 0..1 loop
  path:=array['cards',i::text,'ready'];
  if (s#>>path)::bigint>=after_ms then s:=jsonb_set(s,path,to_jsonb((s#>>path)::bigint+delta)); end if;
  foreach k in array array['at','due'] loop
   path:=array['cards',i::text,'attempt',k];
   if s#>>path is not null then s:=jsonb_set(s,path,to_jsonb((s#>>path)::bigint+delta));end if;
  end loop;
  for j in 0..jsonb_array_length(s->'cards'->i->'shots')-1 loop
   path:=array['cards',i::text,'shots',j::text,'at'];
   if (s#>>path)::bigint>=after_ms then s:=jsonb_set(s,path,to_jsonb((s#>>path)::bigint+delta));end if;
  end loop;
 end loop;
 return s;
end $$;

-- Generated by dev/hill-country/opening.mjs. This versioned admission snapshot
-- comes from the same reducer as every other mode, including offline pickups.
create or replace function private.links_opening() returns jsonb language sql immutable set search_path='' as $$
 select $opening${"hole":{"number":1,"revision":3,"par":4,"handicap":7,"putting":"power","tees":[{"name":"Gold","at":[0,0],"yards":386},{"name":"White","at":[-3,22],"yards":364}],"pins":[[0,386],[5,390]],"relief":[[12,125],[13,160],[14,190],[13,210]],"bounds":[[-41,-19],[-61,110],[-72,245],[-53,363],[-37,420],[43,420],[67,305],[84,163],[55,50],[39,-19]],"fairway":[[-6,33],[-9.06,36.51],[-12.71,41.45],[-16.3,47.58],[-19.66,54.38],[-22.73,61.29],[-25,68],[-26.08,76.81],[-26.23,87.21],[-25.71,98.47],[-24.86,109.84],[-24.12,120.6],[-24,130],[-24.72,137.35],[-25.37,144.69],[-26.01,152.04],[-27.03,159.36],[-28.5,166.65],[-30,174],[-32.01,184.27],[-34.5,196.3],[-37,209.21],[-39.14,222.08],[-40.59,233.98],[-41,244],[-39.77,251.02],[-36.91,257.64],[-33.36,264.12],[-30,270.67],[-27.14,277.32],[-25,284],[-24.08,291.19],[-23.72,298.94],[-23.68,306.91],[-23.74,314.8],[-23.63,322.27],[-23,329],[-21.29,335.15],[-19.01,341.47],[-16.68,347.76],[-14.37,353.62],[-11.8,358.51],[-9,362],[-6.18,364.37],[-3.02,366.02],[0.29,366.93],[3.52,367.02],[6.49,366.13],[9,364],[10.99,359.72],[13.05,353.66],[15.25,346.45],[17.14,338.57],[18.34,330.54],[19,323],[19.06,313.89],[18.64,303.45],[18.05,292.31],[17.51,281.1],[17.12,270.45],[17,261],[17.09,253.32],[17.77,245.66],[18.69,238.02],[19.35,230.37],[19.67,222.68],[20,215],[20.15,206.76],[20.42,197.86],[20.76,188.72],[21.05,179.75],[21.15,171.37],[21,164],[20.82,158.4],[20.67,152.7],[20.25,147],[19.51,141.43],[18.94,136.07],[19,131],[19.47,126.31],[20.46,121.67],[21.62,117.05],[22.59,112.4],[23.11,107.72],[23,103],[22.71,96.75],[21.98,89.56],[20.58,81.97],[18.83,74.4],[17.27,67.26],[16,61],[14.6,55.69],[13,50.14],[11.16,44.76],[9.11,39.89],[6.99,35.87],[5,33],[3.22,31.26],[1.4,30.41],[-0.44,30.44],[-2.3,30.93],[-4.16,31.66]],"green":[[-16,378],[-15.37,376.88],[-14.66,375.76],[-13.94,374.62],[-13.22,373.48],[-12.48,372.4],[-11.69,371.44],[-10.84,370.64],[-10,370],[-9.19,369.52],[-8.34,369.16],[-7.47,368.88],[-6.59,368.66],[-5.7,368.47],[-4.8,368.29],[-3.9,368.14],[-3,368],[-1.82,367.92],[-0.47,367.77],[0.99,367.56],[2.5,367.37],[4.01,367.29],[5.47,367.38],[6.82,367.63],[8,368],[9.02,368.55],[10.02,369.24],[11,370.05],[11.94,370.94],[12.83,371.9],[13.64,372.91],[14.37,373.95],[15,375],[15.58,376.08],[16.19,377.23],[16.8,378.44],[17.3,379.72],[17.65,381.04],[17.86,382.39],[17.97,383.72],[18,385],[17.84,386.31],[17.55,387.73],[17.16,389.21],[16.66,390.7],[16.08,392.17],[15.43,393.57],[14.72,394.86],[14,396],[13.34,397.1],[12.66,398.2],[11.91,399.24],[11.05,400.17],[10.1,400.99],[9.09,401.74],[8.06,402.41],[7,403],[5.76,403.47],[4.34,403.89],[2.81,404.21],[1.19,404.43],[-0.45,404.51],[-2.06,404.46],[-3.59,404.29],[-5,404],[-6.38,403.66],[-7.78,403.14],[-9.15,402.44],[-10.47,401.58],[-11.73,400.66],[-12.93,399.75],[-14.04,398.87],[-15,398],[-15.86,397.08],[-16.64,396.07],[-17.33,394.99],[-17.89,393.85],[-18.34,392.66],[-18.66,391.44],[-18.88,390.21],[-19,389],[-19.02,387.72],[-18.83,386.35],[-18.45,384.93],[-17.98,383.47],[-17.49,382.01],[-17.02,380.57],[-16.53,379.22]],"water":[[[24,165],[24.59,162.43],[25.22,159.77],[25.63,157.04],[25.78,154.28],[25.9,151.6],[26.3,149.11],[27.07,146.91],[28,145],[28.9,143.52],[29.82,142.04],[30.73,140.56],[31.62,139.1],[32.51,137.72],[33.48,136.51],[34.61,135.56],[36,135],[37.87,135.02],[40.21,135.02],[42.91,134.94],[45.8,135],[48.68,135.52],[51.39,136.65],[53.84,138.23],[56,140],[57.77,142.18],[59.61,144.8],[61.51,147.75],[63.4,150.94],[65.21,154.32],[66.81,157.83],[68.09,161.42],[69,165],[69.68,168.7],[70.5,172.76],[71.29,177.06],[71.73,181.48],[71.64,185.91],[71.14,190.23],[70.53,194.3],[70,198],[69,201.5],[67.75,205.12],[66.3,208.74],[64.66,212.26],[62.86,215.54],[60.93,218.49],[58.93,220.99],[57,223],[55.39,224.85],[53.79,226.61],[52.09,227.97],[50.24,228.76],[48.29,229.04],[46.38,229.09],[44.62,229.1],[43,229],[41.15,228.37],[39.15,227.33],[37.1,225.91],[35.12,224.14],[33.29,222.06],[31.65,219.76],[30.22,217.36],[29,215],[27.53,212.79],[26.19,210.34],[25.23,207.63],[24.62,204.7],[24.08,201.7],[23.4,198.73],[22.62,195.85],[22,193],[21.56,189.8],[21.37,186.3],[21.45,182.61],[21.8,178.84],[22.34,175.1],[22.97,171.48],[23.56,168.08]]],"sand":[[[22,263],[23.25,262.46],[24.89,262.6],[26.87,263.09],[29.08,263.76],[31.28,264.68],[33.27,265.94],[34.86,267.47],[36,269],[36.68,270.43],[37.18,272.1],[37.56,273.96],[37.87,275.94],[38.11,277.98],[38.26,280.04],[38.24,282.06],[38,284],[37.23,286.25],[36.31,288.93],[35.39,291.91],[34.4,294.98],[33.18,297.87],[31.72,300.39],[30.23,302.45],[29,304],[27.93,304.74],[26.83,305.37],[25.71,305.9],[24.63,306.3],[23.59,306.5],[22.62,306.39],[21.75,305.91],[21,305],[20.43,303.68],[19.66,301.91],[18.85,299.78],[18.25,297.35],[18,294.72],[18.02,292.02],[18.06,289.4],[18,287],[18.16,284.17],[18.3,280.82],[18.47,277.2],[18.74,273.52],[19.19,270.03],[19.87,266.97],[20.82,264.55]],[[12,355],[13.12,354.87],[14.56,354.88],[16.23,354.82],[18.04,354.67],[19.86,354.65],[21.53,355.01],[22.93,355.84],[24,357],[24.66,358.38],[25.18,360.22],[25.64,362.37],[26.07,364.68],[26.48,367.02],[26.81,369.27],[27.01,371.3],[27,373],[26.52,374.3],[25.93,375.76],[25.37,377.36],[24.76,378.92],[23.94,380.23],[22.91,381.17],[21.84,381.73],[21,382],[20.52,381.8],[20.01,381.27],[19.44,380.5],[18.79,379.57],[18.1,378.51],[17.38,377.37],[16.68,376.18],[16,375],[15.14,373.7],[13.88,372.35],[12.4,370.93],[11.01,369.36],[9.92,367.63],[9.11,365.87],[8.49,364.28],[8,363],[7.94,361.87],[8.01,360.63],[8.22,359.37],[8.59,358.13],[9.15,357.02],[9.93,356.1],[10.89,355.41]],[[-29,350],[-28.3,348.79],[-27.32,347.59],[-26.28,346.31],[-25.29,344.96],[-24.28,343.78],[-23.19,343.01],[-22.03,342.77],[-21,343],[-20.39,343.65],[-19.78,344.79],[-19.13,346.29],[-18.44,348],[-17.71,349.82],[-17.01,351.65],[-16.41,353.41],[-16,355],[-15.97,356.63],[-15.83,358.48],[-15.51,360.45],[-15.21,362.43],[-15.19,364.27],[-15.58,365.88],[-16.26,367.16],[-17,368],[-17.9,368.27],[-19.18,368.32],[-20.74,368.22],[-22.44,367.97],[-24.16,367.56],[-25.75,366.94],[-27.07,366.09],[-28,365],[-28.57,363.67],[-29.23,361.94],[-29.85,359.94],[-30.18,357.78],[-30.1,355.56],[-29.72,353.43],[-29.3,351.53]]],"rough":[[[1,21],[3,28],[9,25],[5,17]]],"shotModel":"contact/1","terrain":{"mounds":[[-16,109,35,44,1.65],[16,165,31,36,-1.05],[-10,256,30,29,1.1],[17,295,39,24,-1.25],[-12,334,21,29,1.3]],"green":[0,386,380,0.24,22]},"elevation":[[-20,3],[100,1],[180,0],[201,1],[232,1],[275,4],[365,2],[420,2]],"slope":[0.25,0.55],"trees":[[-36,123,4,15],[37,101,4,14],[-40,292,4,14],[31,327,5,18],[-31,375,3,14]],"landmarks":[{"name":"Limestone bluff","at":[-49,213]}],"course":"Hill Country","courseId":"hill-country","hash":"80b069cac4283e9f1892f5f0200210af57f13efc6655f30829659f8027583b30","theme":"limestone","version":4,"rules":"ptown-golf/1","accuracy":"return/2","tee":{"name":"Gold","at":[0,0],"yards":386},"pin":[0,386],"meterMs":1200,"wind":[4.24264,4.24264]},"initial":{"mode":"live","phase":"play","cards":[{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null},{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null}],"created":0,"expires":null,"receipts":{},"turn":0,"turnDue":35000,"events":[]},"plan":[{"at":35000,"state":{"mode":"live","phase":"play","cards":[{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":35900},{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":70900,"events":[{"i":0,"seq":1}],"notBefore":35900}},{"at":70900,"state":{"mode":"live","phase":"play","cards":[{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":35900},{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":70900,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":71800}],"created":0,"expires":null,"receipts":{},"turn":0,"turnDue":106800,"events":[{"i":0,"seq":1},{"i":1,"seq":1}],"notBefore":71800}},{"at":106800,"state":{"mode":"live","phase":"play","cards":[{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"pickup":true,"score":8,"at":106800,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":107700},{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":70900,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":71800}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":142700,"events":[{"i":0,"seq":1},{"i":1,"seq":1},{"i":0,"seq":2}],"notBefore":107700}},{"at":142700,"state":{"mode":"live","phase":"complete","cards":[{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":35000,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"pickup":true,"score":8,"at":106800,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":107700},{"ball":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"score":1,"at":70900,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[0,0],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,0,0,0]],"pickup":true,"score":8,"at":142700,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":143600}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":null,"events":[{"i":0,"seq":1},{"i":1,"seq":1},{"i":0,"seq":2},{"i":1,"seq":2}],"notBefore":107700,"result":{"reason":"draw","winner":null}}}]}$opening$::jsonb
$$;

create or replace function private.links_begin(gid uuid,did uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.games; dg public.dealer_games; seats jsonb; r uuid:=gen_random_uuid(); ms bigint;
 tpl jsonb:=private.links_opening(); tee int; pin int; frozen jsonb; s jsonb; plan jsonb;
begin
 select * into strict g from public.games where id=gid for update;
 select * into strict dg from public.dealer_games where id=did and session_id=gid;
 tee:=(dg.config#>>'{rules,tee}')::int;pin:=(dg.config#>>'{rules,pin}')::int;
 if tee not in (0,1) or pin not in (0,1) or tee is null or pin is null then raise exception 'links:course';end if;
 if tee=1 then tpl:=tpl||$white${"initial":{"mode":"live","phase":"play","cards":[{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null},{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null}],"created":0,"expires":null,"receipts":{},"turn":0,"turnDue":35000,"events":[]},"plan":[{"at":35000,"state":{"mode":"live","phase":"play","cards":[{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"score":1,"at":35000,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":35900},{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":0,"shots":[],"miss":0,"review":"sealed","offset":0,"done":false,"attempt":null}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":70900,"events":[{"i":0,"seq":1}],"notBefore":35900}},{"at":70900,"state":{"mode":"live","phase":"play","cards":[{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"score":1,"at":35000,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":35900},{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"score":1,"at":70900,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":71800}],"created":0,"expires":null,"receipts":{},"turn":0,"turnDue":106800,"events":[{"i":0,"seq":1},{"i":1,"seq":1}],"notBefore":71800}},{"at":106800,"state":{"mode":"live","phase":"play","cards":[{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"score":1,"at":35000,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"pickup":true,"score":8,"at":106800,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":107700},{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":1,"shots":[{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"score":1,"at":70900,"seq":1}],"miss":1,"review":"sealed","offset":0,"done":false,"attempt":null,"ready":71800}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":142700,"events":[{"i":0,"seq":1},{"i":1,"seq":1},{"i":0,"seq":2}],"notBefore":107700}},{"at":142700,"state":{"mode":"live","phase":"complete","cards":[{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"score":1,"at":35000,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"pickup":true,"score":8,"at":106800,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":107700},{"ball":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"score":8,"shots":[{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"score":1,"at":70900,"seq":1},{"whiff":true,"penalty":0,"before":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"after":{"p":[-3,22],"ground":"tee","id":"tee","range":[100,100]},"ms":900,"trace":[[0,-3,22,0]],"pickup":true,"score":8,"at":142700,"seq":2}],"miss":2,"review":"sealed","offset":0,"done":true,"attempt":null,"ready":143600}],"created":0,"expires":null,"receipts":{},"turn":1,"turnDue":null,"events":[{"i":0,"seq":1},{"i":1,"seq":1},{"i":0,"seq":2},{"i":1,"seq":2}],"notBefore":107700,"result":{"reason":"draw","winner":null}}}]}$white$::jsonb;end if;
 tpl:=jsonb_set(jsonb_set(tpl,'{hole,tee}',tpl#>'{hole,tees}'->tee),'{hole,pin}',tpl#>'{hole,pins}'->pin);
 if g.current_game_uuid is distinct from did or g.status<>'ante_decision' or g.is_paused or g.real_money is distinct from false
  or g.game_type is distinct from 'hill-country' or dg.game_type is distinct from g.game_type or g.pot<>0
  or dg.config->'rules' is distinct from private.links_rules(tee,pin) or dg.config#>>'{rules,course}' is distinct from tpl#>>'{hole,hash}'
  or g.ante_amount is distinct from (dg.config->>'ante_amount')::int then raise exception 'links:identity';end if;
 perform 1 from public.players where game_id=gid order by id for update;
 select jsonb_agg(jsonb_build_object('id',p.id,'userId',p.user_id,'seat',p.position,'name',pr.username,'chips',p.chips)
  order by (p.user_id=dg.dealer_user_id) desc,p.id) into seats
 from public.players p join public.profiles pr on pr.id=p.user_id where p.game_id=gid and p.status='active' and not p.is_bot
  and not p.waiting and not p.sitting_out and p.position is not null and p.ante_decision='ante_up';
 if jsonb_array_length(seats) is distinct from 2 or seats#>>'{0,userId}' is distinct from dg.dealer_user_id::text
  or (select count(*) from public.players where game_id=gid and status='active' and not sitting_out and not waiting and position is not null)<>2
  or exists(select from jsonb_array_elements(seats) seat where not exists(
   select from private.dealer_game_setup_commits c,jsonb_array_elements(c.result->'players') p
    where c.game_id=gid and c.dealer_game_id=did and p->>'id'=seat->>'id' and p->>'user_id'=seat->>'userId'
     and p->>'status'='active' and not (p->>'waiting')::boolean and not (p->>'sitting_out')::boolean and p->>'position'=seat->>'seat'))
 then raise exception 'links:consent';end if;
 perform private.require_account_enabled((p->>'userId')::uuid) from jsonb_array_elements(seats) p;
 update public.games set status='in_progress',ante_decision_deadline=null,current_round=1,total_hands=1 where id=gid;
 insert into public.rounds(id,game_id,dealer_game_id,hand_number,round_number,cards_dealt,status,pot)
 values(r,gid,did,1,1,0,'betting',0);
 ms:=floor(extract(epoch from clock_timestamp())*1000);
 frozen:=jsonb_build_object('id',did,'h',tpl->'hole','created',ms,'accepted',ms,'users',jsonb_build_array(seats#>'{0,userId}',seats#>'{1,userId}'));
 s:=private.links_shift(tpl->'initial',ms,0)||frozen;
 select jsonb_agg(jsonb_build_object('at',(v->>'at')::bigint+ms,'state',private.links_shift(v->'state',ms,0)||frozen) order by i)
 into plan from jsonb_array_elements(tpl->'plan') with ordinality t(v,i);
 insert into private.hill_matches(id,session_id,dealer_id,round_id,inviter,opponent,mode,stake,state,recovery,due_ms,accepted_ms,created_ms,table_seats)
 values(did,gid,did,r,dg.dealer_user_id,(seats#>>'{1,userId}')::uuid,'live',g.ante_amount,s,plan,(plan#>>'{0,at}')::bigint,ms,ms,seats);
 return jsonb_build_object('dealerGameId',did,'roundId',r);
end $$;

-- The match row is locked by hill_advance. Derive both stroke counts from
-- the append-only logs, then settle once against the original player UUIDs.
create or replace function private.links_settle(m private.hill_matches) returns void language plpgsql set search_path='' as $$
declare g public.games; cards jsonb:=m.state->'cards'; a int; b int; reason_i text; winner_i uuid;
 first_id uuid:=(m.table_seats#>>'{0,id}')::uuid; second_id uuid:=(m.table_seats#>>'{1,id}')::uuid;
 winner_id uuid; loser_id uuid; deltas jsonb; last_ms bigint;
begin
 if m.table_seats is null or m.state->>'phase' is distinct from 'complete' or jsonb_array_length(cards)<>2 then raise exception 'links:terminal';end if;
 if exists(select from private.hill_receipts where match_id=m.id) then return;end if;
 select * into strict g from public.games where id=m.session_id for update;
 if g.current_game_uuid is distinct from m.id or g.real_money is distinct from false or g.is_paused or g.status<>'in_progress'
  or g.game_type is distinct from 'hill-country' or g.ante_amount is distinct from m.stake or g.pot<>0
  or not exists(select from public.dealer_games where id=m.id and session_id=g.id and game_type='hill-country'
   and config#>>'{rules,course}'=m.state#>>'{h,hash}' and (config->>'ante_amount')::int=m.stake)
 then raise exception 'links:binding';end if;
 perform 1 from public.players where game_id=g.id order by id for update;
 if (select count(*) from public.players p join jsonb_array_elements(m.table_seats) seat on p.id=(seat->>'id')::uuid
  where p.game_id=g.id and p.user_id=(seat->>'userId')::uuid and not p.is_bot and p.chips=(seat->>'chips')::int)<>2
 then raise exception 'links:seats';end if;
 a:=private.hill_score(cards->0,true); b:=private.hill_score(cards->1,true);
 if a is null or b is null then raise exception 'links:incomplete';end if;
 winner_i:=case when a<b then m.inviter when a>b then m.opponent end;
 reason_i:=case when a=b then 'draw' else 'normal' end;
 if m.state->'result' is distinct from jsonb_build_object('reason',reason_i,'winner',case when a<b then 0 when a>b then 1 end)
 then raise exception 'links:outcome';end if;
 insert into private.hill_receipts(match_id,terminal_revision,winner,reason,cards) values(m.id,m.revision,winner_i,reason_i,cards);
  winner_id:=case winner_i when m.inviter then first_id when m.opponent then second_id end;
  loser_id:=case winner_i when m.inviter then second_id when m.opponent then first_id end;
  deltas:=case when winner_i is null then jsonb_build_object(first_id,0,second_id,0)
    else jsonb_build_object(winner_id,m.stake,loser_id,-m.stake) end;
  insert into public.game_results(game_id,dealer_game_id,hand_number,settlement_key,game_type,winner_player_id,
    winner_username,winning_hand_description,pot_won,player_chip_changes,is_chopped)
   values(g.id,m.dealer_id,1,'hill_country_terminal','hill-country',winner_id,
     coalesce((select username from public.profiles where id=winner_i),'Tie'),'Golf · '||a||' / '||b,
     case when winner_i is null then 0 else m.stake end,deltas,winner_i is null);
  if winner_i is not null then
   perform public.settle_gameplay_chip_transfers(g.id,jsonb_build_array(jsonb_build_object(
     'from',jsonb_build_object('kind','player','playerId',loser_id),
     'to',jsonb_build_object('kind','player','playerId',winner_id),'amount',m.stake)),'win');
  end if;
  update public.rounds set status='completed',decision_deadline=null,current_turn_position=null
   where id=m.round_id and game_id=g.id and dealer_game_id=m.dealer_id and status='betting';
  if not found then raise exception 'golf:round';end if;
  insert into public.session_player_snapshots(game_id,dealer_game_id,player_id,user_id,username,chips,is_bot,hand_number)
   select g.id,m.dealer_id,p.id,p.user_id,pr.username,p.chips,false,1 from public.players p
   join public.profiles pr on pr.id=p.user_id where p.game_id=g.id;
 last_ms:=greatest(floor(extract(epoch from clock_timestamp())*1000),(cards#>>'{0,ready}')::bigint,(cards#>>'{1,ready}')::bigint);
 update private.hill_matches set close_ms=last_ms+3000 where id=m.id;
 update public.games set status=case when pending_session_end then 'session_ended' else 'game_over' end,
  session_ended_at=case when pending_session_end then clock_timestamp() else session_ended_at end,pending_session_end=false,
  game_over_at=clock_timestamp(),last_round_result='Golf complete',awaiting_next_round=false where id=g.id;
end $$;

-- Follow the Originals postgame handoff, including sit-outs and Make It Take It.
create or replace function private.links_finish(did uuid) returns void language plpgsql set search_path='' as $$
declare m private.hill_matches; g public.games; positions integer[]; next_seat integer; target text; winner uuid; make_take boolean;
begin
 select * into strict m from private.hill_matches where id=did and table_seats is not null;
 if m.finished or m.close_ms is null then return;end if;
 perform 1 from public.rounds where id=m.round_id for update;
 select * into strict g from public.games where id=m.session_id for update;
 select * into strict m from private.hill_matches where id=did for update;
 if m.finished or g.is_paused or m.close_ms>floor(extract(epoch from clock_timestamp())*1000) then return;end if;
 if g.current_game_uuid is distinct from did or g.game_type is distinct from 'hill-country' or g.status not in ('game_over','session_ended')
 or not exists(select from private.hill_receipts where match_id=did) then raise exception 'links:close_identity';end if;
 IF g.status<>'session_ended' THEN
  PERFORM 1 FROM public.players WHERE game_id=m.session_id ORDER BY id FOR UPDATE;
  UPDATE public.players SET status=CASE WHEN stand_up_next_hand THEN 'left' ELSE status END,
   sitting_out=CASE WHEN stand_up_next_hand OR sit_out_next_hand THEN true WHEN waiting THEN false ELSE sitting_out END,
   waiting=false,stand_up_next_hand=false,sit_out_next_hand=false,auto_fold=false,auto_play_stop_round_id=NULL,
   current_decision=NULL,decision_locked=false,pre_fold=false,pre_stay=false,ante_decision=NULL,auto_ante=false,auto_ante_runback=false WHERE game_id=m.session_id;
  IF g.pending_session_end THEN target:='session_ended';
  ELSIF (SELECT count(*) FROM public.players WHERE game_id=m.session_id AND status NOT IN ('left','observer') AND NOT sitting_out AND position IS NOT NULL)<2 THEN
   PERFORM private.resolve_postgame_participation(m.session_id,clock_timestamp());SELECT status INTO target FROM public.games WHERE id=m.session_id;
  ELSE
   SELECT array_agg(position ORDER BY position DESC) INTO positions FROM public.players WHERE game_id=m.session_id AND status NOT IN ('left','observer') AND NOT sitting_out AND position IS NOT NULL AND NOT is_bot;
   SELECT coalesce((value->>'enabled')::boolean,false) INTO make_take FROM public.system_settings WHERE key='make_it_take_it';
   IF coalesce(make_take,false) THEN
    SELECT winner_player_id INTO winner FROM public.game_results WHERE dealer_game_id=m.id AND settlement_key='hill_country_terminal';
    SELECT position INTO next_seat FROM public.players WHERE id=winner AND game_id=m.session_id AND NOT is_bot AND NOT sitting_out AND status NOT IN ('left','observer') AND position IS NOT NULL;
    IF next_seat IS NULL THEN IF cardinality(positions)=1 THEN next_seat:=positions[1];ELSE target:='dealer_selection';END IF;END IF;
   END IF;
   IF target IS NULL THEN
    IF next_seat IS NULL THEN SELECT max(p) INTO next_seat FROM unnest(positions) p WHERE p<g.dealer_position;next_seat:=coalesce(next_seat,positions[1]);END IF;
    target:=CASE WHEN next_seat IS NULL THEN 'dealer_selection' ELSE 'game_selection' END;
   END IF;
  END IF;
  UPDATE public.games SET status=target,game_type=CASE WHEN target='session_ended' THEN game_type END,
   current_game_uuid=NULL,config_complete=false,current_round=NULL,total_hands=0,all_decisions_in=false,all_decisions_in_round_id=NULL,
   last_round_result=NULL,awaiting_next_round=false,next_round_number=NULL,game_over_at=NULL,pot=0,
   ante_decision_deadline=NULL,buck_position=NULL,is_first_hand=false,dealer_selection_state=NULL,
   dealer_position=coalesce(next_seat,dealer_position),config_deadline=CASE WHEN target='game_selection' THEN clock_timestamp()+make_interval(secs=>greatest(1,game_setup_timer_seconds)) END,
   pending_session_end=CASE WHEN target='session_ended' THEN false ELSE pending_session_end END,
   session_ended_at=CASE WHEN target='session_ended' THEN coalesce(session_ended_at,clock_timestamp()) ELSE session_ended_at END WHERE id=m.session_id;
 END IF;
 update private.hill_matches set finished=true,revision=revision+1 where id=did;
 insert into public.hill_match_signal(user_id) select unnest(array[m.inviter,m.opponent]) order by 1
 on conflict(user_id) do update set nonce=gen_random_uuid();
end $$;

create or replace function private.links_financial(m private.hill_matches) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',m.id,'identity',jsonb_build_object('sessionId',m.session_id,'roundId',m.round_id,'dealerGameId',m.id),
  'players',case when m.close_ms is null then m.table_seats else (select jsonb_agg(seat||jsonb_build_object('chips',snap.chips) order by i)
   from jsonb_array_elements(m.table_seats) with ordinality t(seat,i) join public.session_player_snapshots snap
   on snap.dealer_game_id=m.id and snap.hand_number=1 and snap.player_id=(seat->>'id')::uuid) end,
  'stake',m.stake,'hostUserId',g.current_host,'pauseVersion',g.pause_version,'finished',m.finished,'deadline',m.close_ms,
  'settlement',r.player_chip_changes,'winner',r.winner_player_id,
  'financial',jsonb_build_object('resultId',r.id,'batch',(select to_jsonb(b) from public.gameplay_transfer_batches b where b.dealer_game_id=m.id order by cursor desc limit 1)))
 from public.games g left join public.game_results r on r.dealer_game_id=m.id and r.settlement_key='hill_country_terminal' where g.id=m.session_id
$$;

create or replace function private.links_pause() returns trigger language plpgsql security definer set search_path='' as $$
declare m private.hill_matches; ms bigint:=floor(extract(epoch from clock_timestamp())*1000); delta bigint;
begin
 select * into m from private.hill_matches where id=new.current_game_uuid and session_id=new.id and table_seats is not null and not finished for update;
 if not found then return new;end if;
 if new.is_paused then
  if m.state#>>'{cards,0,attempt}' is not null or m.state#>>'{cards,1,attempt}' is not null then raise exception 'links:swing_in_progress';end if;
  if m.due_ms<=ms then raise exception 'links:turn_expired';end if;
  update private.hill_matches set paused_ms=ms,revision=revision+1 where id=m.id;
 elsif m.paused_ms is not null then
  delta:=ms-m.paused_ms;
  update private.hill_matches set paused_ms=null,revision=revision+1,due_ms=due_ms+delta,close_ms=close_ms+delta,
   state=private.links_shift(state,delta,m.paused_ms),
   recovery=coalesce((select jsonb_agg(jsonb_build_object('at',(v->>'at')::bigint+delta,
    'state',private.links_shift(v->'state',delta,m.paused_ms)) order by i)
    from jsonb_array_elements(m.recovery) with ordinality t(v,i)),'[]'::jsonb) where id=m.id;
 end if;
 insert into public.hill_match_signal(user_id) select unnest(array[m.inviter,m.opponent]) order by 1
 on conflict(user_id) do update set nonce=gen_random_uuid();
 return new;
end $$;
create or replace trigger links_pause after update of is_paused on public.games for each row
 when(new.game_type='hill-country' and new.is_paused is distinct from old.is_paused) execute function private.links_pause();

create or replace function private.links_roster_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from private.hill_matches where session_id=old.game_id and table_seats is not null and close_ms is null
   and table_seats @> jsonb_build_array(jsonb_build_object('id',old.id))) then
  if tg_op='DELETE' then return old;end if;return new;
 end if;
 if tg_op='DELETE' or new.user_id is distinct from old.user_id or new.game_id is distinct from old.game_id or new.is_bot is distinct from old.is_bot
 then raise exception 'links:committed_seat';end if;
 if new.position is distinct from old.position or new.status in ('left','observer') then
  new.position:=old.position;new.status:=old.status;new.stand_up_next_hand:=true;
 end if;
 if new.sitting_out and not old.sitting_out then new.sitting_out:=false;new.sit_out_next_hand:=true;end if;
 return new;
end $$;
create or replace trigger links_roster_guard before update of user_id,game_id,position,is_bot,status,sitting_out or delete
 on public.players for each row execute function private.links_roster_guard();

-- Keep one recovery worker, service-only shot RPC and revision lock. Fail closed
-- if the installed dispatch points have changed.
do $patch$
declare item record; src text;
begin
 for item in select * from (values
 ('private.advance_ante_phase_exact(uuid,uuid,timestamptz,timestamptz)', $a$WHEN v_game.game_type IN('crib-lab','chucky-showdown') THEN$a$,
 $b$WHEN v_game.game_type='hill-country' THEN
      SELECT private.links_begin(p_game_id,p_expected_dealer_game_id) INTO v_start;
    WHEN v_game.game_type IN('crib-lab','chucky-showdown') THEN$b$),
 ('private.megatouch_frozen_stake()', $a$'crib-lab','chucky-showdown')$a$, $b$'hill-country','crib-lab','chucky-showdown')$b$),
 ('private.hill_advance(private.hill_matches,uuid,text,jsonb,jsonb)',$a$if phase='play' and after_phase='complete' then perform private.hill_settle(m);end if;$a$,
 $b$if phase='play' and after_phase='complete' then
  if m.table_seats is null then perform private.hill_settle(m);
  else
   perform private.links_settle(m);
   select * into strict m from private.hill_matches where id=m.id;
  end if;
 end if;$b$),
 ('private.hill_recover(uuid)',$a$where mode='live' and due_ms<=$a$,
 $b$where mode='live' and paused_ms is null and due_ms<=$b$),
 ('private.hill_recover(uuid)',$a$  begin
   while m.due_ms$a$,
 $b$  begin
   if m.table_seats is not null then
    perform 1 from public.games where id=m.session_id for update skip locked;
    if not found then continue; end if;
   end if;
   while m.due_ms$b$),
 ('private.hill_recover(uuid)',$a$ end loop;
end $a$,
 $b$ end loop;
 for m in select * from private.hill_matches where not finished and paused_ms is null and close_ms<=floor(extract(epoch from clock_timestamp())*1000)
   and (target is null or id=target) order by close_ms limit 32 loop
  begin
   perform private.links_finish(m.id);
  exception when others then
   if target is not null then raise;end if;
   raise warning 'Links continuation failed for % (%)',m.id,sqlstate;
  end;
 end loop;
end $b$),
 ('public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)',$a$where mode='live' and p_actor in (inviter,opponent)$a$,
 $b$where mode='live' and table_seats is null and p_actor in (inviter,opponent)$b$),
 ('public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)',$a$if p_action='create' then$a$,
 $b$if p_action='create' and exists(select from private.links_admission where enabled) then raise exception 'links:use_dealer';end if;
 if p_action='create' then$b$),
 ('public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)',$a$select * into strict m from private.hill_matches where id=p_id and mode='live'$a$,
 $b$perform 1 from public.games g join private.hill_matches hm on hm.session_id=g.id
  where hm.id=p_id and hm.table_seats is not null and p_actor in (hm.inviter,hm.opponent) for update of g;
 select * into strict m from private.hill_matches where id=p_id and mode='live'$b$),
 ('public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)',$a$if p_action not in ('create','read') then$a$,
 $b$if m.table_seats is not null and p_action in ('begin','finish') and m.revision is distinct from p_revision then return '{"retry":true}'::jsonb;end if;
 if m.table_seats is not null and p_action<>'read' and (m.paused_ms is not null or p_action not in ('begin','finish')
  or not exists(select from public.games where id=m.session_id and current_game_uuid=m.id and game_type='hill-country'
   and not is_paused and not real_money and ante_amount=m.stake and status='in_progress')) then raise exception 'links:inactive';end if;
 if p_action not in ('create','read') then$b$),
 ('public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)',$a$'incoming',p_actor=m.opponent,'now'$a$,
 $b$'table',case when m.table_seats is not null then private.links_financial(m) end,'paused',m.paused_ms is not null,
   'incoming',p_actor=m.opponent,'now'$b$)
 ) as changes(signature,needle,replacement) loop
  src:=replace(pg_get_functiondef(item.signature::regprocedure),chr(13),'');
  if strpos(src,item.replacement)>0 then continue;end if;
  if cardinality(string_to_array(src,item.needle))<>2 then raise exception 'links:definition drift % %',item.signature,item.needle;end if;
  execute replace(src,item.needle,item.replacement);
 end loop;
end $patch$;
revoke all on function private.links_opening(),private.links_shift(jsonb,bigint,bigint),private.links_begin(uuid,uuid),
 private.links_settle(private.hill_matches),private.links_finish(uuid),private.links_financial(private.hill_matches),
 private.links_pause(),private.links_roster_guard() from public,anon,authenticated,service_role;

create or replace function public.links_capabilities(p_session_id uuid) returns jsonb
 language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',1,'user_id',auth.uid(),'session_id',p_session_id,'enabled',
  exists(select from private.links_admission where enabled) and private.account_enabled(auth.uid()) and not private.account_is_kid(auth.uid())
  and exists(select from public.players where game_id=p_session_id and user_id=auth.uid() and status='active' and not is_bot))
$$;
revoke all on function public.links_capabilities(uuid) from public,anon;
grant execute on function public.links_capabilities(uuid) to authenticated;

insert into public.game_defaults(game_type,ante_amount,presentation_mode) values('hill-country',5,'fullscreen')
on conflict(game_type) do update set presentation_mode=excluded.presentation_mode where game_defaults.presentation_mode is distinct from excluded.presentation_mode;
