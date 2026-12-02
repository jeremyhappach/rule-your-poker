DO $proof$
DECLARE admin_i uuid:=gen_random_uuid(); child_i uuid:=gen_random_uuid(); other_i uuid:=gen_random_uuid();
 before_profile jsonb; before_roles jsonb; r jsonb; river jsonb; before_account jsonb; n bigint; t record; forbidden_run uuid:=gen_random_uuid();
BEGIN
 INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
 (admin_i,'kid-proof-admin-'||admin_i||'@example.invalid','{}'),
 (child_i,'kid-proof-child-'||child_i||'@example.invalid','{"kid":true}'),
 (other_i,'kid-proof-other-'||other_i||'@example.invalid','{}');
 IF EXISTS(SELECT FROM public.account_access WHERE user_id IN(admin_i,child_i,other_i) AND kid) THEN RAISE EXCEPTION 'signup overrode false default'; END IF;
 UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id IN(admin_i,child_i,other_i);
 UPDATE public.profiles SET is_active=true WHERE id IN(admin_i,child_i,other_i);
 INSERT INTO public.user_roles(user_id,role) VALUES(admin_i,'admin'),(child_i,'admin');
 SELECT to_jsonb(p) INTO before_profile FROM public.profiles p WHERE id=child_i;
 SELECT to_jsonb(a)-ARRAY['kid','revision','updated_at'] INTO before_account FROM public.account_access a WHERE user_id=child_i;
 SELECT coalesce(jsonb_agg(to_jsonb(ur)),'[]') INTO before_roles FROM public.user_roles ur WHERE user_id=child_i;
 PERFORM set_config('request.jwt.claim.sub',other_i::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other_i,'role','authenticated','kid',false)::text,true);
 SET LOCAL ROLE authenticated;
 BEGIN PERFORM public.admin_set_kid(child_i,true);RAISE EXCEPTION 'nonadmin changed kid';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN UPDATE public.account_access SET kid=true WHERE user_id=other_i;RAISE EXCEPTION 'raw kid write allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 RESET ROLE;
 INSERT INTO private.arcade_runs(id,user_id,game,ruleset,config,due_at) SELECT forbidden_run,child_i,'run21',id,config,NULL FROM private.arcade_rulesets WHERE game='run21' ORDER BY enabled DESC,id DESC LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',admin_i::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',admin_i,'role','authenticated')::text,true);
 SET LOCAL ROLE authenticated;
 PERFORM public.admin_set_kid(child_i,true);
 IF (public.admin_set_kid(child_i,true)->>'changed')::boolean THEN RAISE EXCEPTION 'duplicate changed revision'; END IF;
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(public.admin_account_directory()) a WHERE a->>'id'=child_i::text AND a->>'kid'='true') THEN RAISE EXCEPTION 'admin directory missing kid'; END IF;
 RESET ROLE;
 IF (SELECT to_jsonb(p) FROM public.profiles p WHERE id=child_i)<>before_profile
 OR (SELECT to_jsonb(a)-ARRAY['kid','revision','updated_at'] FROM public.account_access a WHERE user_id=child_i)<>before_account
 OR (SELECT coalesce(jsonb_agg(to_jsonb(ur)),'[]') FROM public.user_roles ur WHERE user_id=child_i)<>before_roles THEN RAISE EXCEPTION 'account data changed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',child_i::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',child_i,'role','authenticated','kid',false)::text,true);
 PERFORM set_config('request.path','/rpc/account_access_snapshot',true);PERFORM public.account_request_guard();
 IF public.account_access_snapshot()->>'kid'<>'true' OR public.account_access_snapshot()->>'email'<>'' THEN RAISE EXCEPTION 'fresh safe snapshot'; END IF;
 FOR t IN SELECT unnest(ARRAY['games','profiles','user_roles','transactions','rpc/admin_account_directory','rpc/set_gameplay_sound_preference','rpc/create_session','rpc/arcade_start','rpc/graphql']) path LOOP
  PERFORM set_config('request.path','/'||t.path,true);
  BEGIN PERFORM public.account_request_guard();RAISE EXCEPTION 'kid request allowed: %',t.path;EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 END LOOP;
 SET LOCAL ROLE authenticated;
 FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace ns ON ns.oid=c.relnamespace WHERE ns.nspname='public' AND c.relkind='r' AND has_table_privilege('authenticated',c.oid,'SELECT') AND c.relname NOT IN('account_access','arcade_revisions') LOOP
  EXECUTE format('SELECT count(*) FROM public.%I',t.relname) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'kid table data leak: %',t.relname; END IF;
 END LOOP;
 BEGIN PERFORM public.admin_set_kid(child_i,false);RAISE EXCEPTION 'kid changed own flag';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.admin_account_directory();RAISE EXCEPTION 'kid read accounts';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.admin_set_user_role(other_i,true);RAISE EXCEPTION 'kid used preserved admin role';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 RESET ROLE;
 BEGIN PERFORM private.require_account_enabled(child_i);RAISE EXCEPTION 'full access allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.arcade_start(child_i,gen_random_uuid(),'run21');RAISE EXCEPTION 'disallowed game started';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.arcade_load(child_i,forbidden_run);RAISE EXCEPTION 'disallowed stored run loaded';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.arcade_leaderboard(child_i,'run21','all');RAISE EXCEPTION 'disallowed board read';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.account_email_dispatch_start(child_i,child_i,false);RAISE EXCEPTION 'kid email action allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN UPDATE auth.users SET raw_user_meta_data='{"username":"changed"}' WHERE id=child_i;RAISE EXCEPTION 'kid Auth metadata write';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN UPDATE auth.users SET encrypted_password='changed' WHERE id=child_i;RAISE EXCEPTION 'kid password write';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN UPDATE auth.users SET email='changed@example.invalid' WHERE id=child_i;RAISE EXCEPTION 'kid email write';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN INSERT INTO auth.mfa_factors(id,user_id,factor_type,status) VALUES(gen_random_uuid(),child_i,'totp','unverified');RAISE EXCEPTION 'kid MFA enrollment';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 UPDATE auth.users SET last_sign_in_at=clock_timestamp() WHERE id=child_i;
 -- Real allowlisted start/load/leaderboard RPCs, with every financial trigger active.
 UPDATE private.arcade_recovery_state SET failure=NULL,last_completed_at=clock_timestamp();
 r:=public.arcade_charlie_start(child_i,gen_random_uuid(),'{"version":"charlies-challenge/1","hero":"blue","difficulty":"simple","rules":{"label":"Simple","range":10,"multiply":false,"chaseMs":8000,"obstacles":2,"warningMs":1800,"openMs":1800,"defenseMs":1900,"hits":3},"values":{"energy":100,"lives":3,"obstacleDamage":10,"enemyDamage":20,"pizza":10,"entranceMs":2400,"defeatMs":2200,"retryMs":2500,"bossPoints":1000,"firstAnswerPoints":250,"lifePoints":100}}'::jsonb);
 IF public.arcade_load(child_i,(r->>'id')::uuid)->>'user_id'<>child_i::text THEN RAISE EXCEPTION 'kid Charlie load';END IF;
 PERFORM public.arcade_charlie_commit(child_i,(r->>'id')::uuid,0,'{"id":"11111111-1111-4111-8111-111111111111","owner":"11111111-1111-4111-8111-111111111111","ruleset":"charlies-challenge/1","config":{"version":"charlies-challenge/1","hero":"blue","difficulty":"simple","rules":{"label":"Simple","range":10,"multiply":false,"chaseMs":8000,"obstacles":2,"warningMs":1800,"openMs":1800,"defenseMs":1900,"hits":3},"values":{"energy":100,"lives":3,"obstacleDamage":10,"enemyDamage":20,"pizza":10,"entranceMs":2400,"defeatMs":2200,"retryMs":2500,"bossPoints":1000,"firstAnswerPoints":250,"lifePoints":100}},"status":"active","phase":"chase","phaseAt":1796249052365,"deadline":1796249054165,"updatedAt":1796249052365,"stage":0,"bosses":0,"energy":100,"lives":3,"score":250,"firstAnswers":1,"mistakes":0,"question":{"id":1,"text":"0 + 10","answer":10,"choices":[12,11,10,9]},"questionSerial":1,"opponent":"boss","hp":0,"maxHp":0,"cue":"windup","cycle":0,"attackedCycle":-1,"posture":null,"postureUntil":0,"obstacle":0,"event":"chase","eventId":2,"retryPhase":"entrance"}'::jsonb||jsonb_build_object('id',r->>'id','owner',child_i),gen_random_uuid(),'kid-answer');
 PERFORM public.arcade_charlie_board(child_i,'simple','all');
 river:=public.arcade_river_start(child_i,gen_random_uuid(),'the-boat');
 IF public.arcade_load(child_i,(river->>'id')::uuid)->>'user_id'<>child_i::text THEN RAISE EXCEPTION 'kid River load';END IF;
 PERFORM public.arcade_river_commit(child_i,(river->>'id')::uuid,0,'{"id":"11111111-1111-4111-8111-111111111111","owner":"11111111-1111-4111-8111-111111111111","ruleset":"river-city-run/1","config":{"id":"the-boat","version":"river-city-run/1"},"status":"active","startedAt":1796249052364,"updatedAt":1796249052364,"road":{"skidUntil":-1,"skidStart":-1,"skidEvents":[],"phase":"running","t":0,"distance":0,"hitCount":0,"markers":2,"wrenches":0,"routeChoices":{},"liftEntry":"pending","liftExit":"pending","liftOn":false,"liftJump":-10,"repairReserve":false,"money":0,"collectLabel":"","collectUntil":-1,"finalScore":null,"recoveryUntil":-1,"hitEvents":[],"collected":[],"resultKind":null,"resultTime":0,"lane":0,"x":0,"moveFrom":0,"moveStart":-10,"jumpStart":-10,"duckStart":-10,"feedbackUntil":-1,"actionUntil":-1,"actionLabel":"","outcomes":["pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending","pending"],"inputs":[],"airborne":false,"groundHeight":0,"jumpBase":0,"platformEntry":"pending","platformExit":"pending","entryJumpStart":-10,"exitJumpStart":-10,"platformLanded":false,"pickupCollected":false},"casino":null,"score":0,"deadline":1796249055364,"decisionAt":null,"waitingSince":null}'::jsonb||jsonb_build_object('id',river->>'id','owner',child_i),gen_random_uuid(),'kid-river-start');
 PERFORM public.arcade_river_board(child_i,'the-boat','all');
 BEGIN PERFORM public.arcade_load(child_i,gen_random_uuid());RAISE EXCEPTION 'foreign run';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 SET LOCAL ROLE authenticated;
 SELECT count(*) INTO n FROM public.arcade_revisions WHERE user_id=child_i;
 IF n<>2 THEN RAISE EXCEPTION 'allowed realtime revisions missing: %',n;END IF;
 RESET ROLE;
 PERFORM set_config('request.jwt.claim.sub',admin_i::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',admin_i,'role','authenticated')::text,true);
 PERFORM public.admin_set_kid(child_i,false);
 PERFORM set_config('request.jwt.claim.sub',child_i::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',child_i,'role','authenticated','kid',true)::text,true);
 PERFORM set_config('request.path','/games',true);PERFORM public.account_request_guard();
 IF public.account_access_snapshot()->>'kid'<>'false' THEN RAISE EXCEPTION 'old JWT overrides disable';END IF;
 IF (SELECT to_jsonb(p) FROM public.profiles p WHERE id=child_i)<>before_profile THEN RAISE EXCEPTION 'profile preservation';END IF;
 RAISE NOTICE 'PASS: false defaults, admin toggle/replay, preserved account data, fresh old-JWT decisions, all public RLS, RPC/financial/account denials, Auth update/MFA denial, login housekeeping, allowlisted starts/reads/realtime, and adult access restoration';
END $proof$;
