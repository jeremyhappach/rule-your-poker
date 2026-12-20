-- Keep the service-only contract and the canonical account lock (including Kids Corner).
-- Replace only the admission predicates of the qualified one-hole authorities.
do $links$
declare
 fn regprocedure;
 body text;
 expected text;
 installed text;
begin
 for fn, expected, installed in select * from (values
  ('public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)'::regprocedure,'1600dc6d537ca26c61abf7771682c634','2ea4377d2149f1cf72aedb323d773103'),
  ('public.hill_country_match(uuid,text,uuid,uuid,bigint,jsonb,jsonb,uuid)'::regprocedure,'bb05a5ee3be1607f24203d989de8e948','235839f390833ffa17c1d1d4fff84b9f'),
  ('private.hill_advance(private.hill_matches,uuid,text,jsonb,jsonb)'::regprocedure,'d3b9059a9dde810ec4af1b90894a9dc0','fb3faf8466eaa2eac334fb63341ade91')
 ) as targets(signature,digest,target_digest) loop
  select replace(prosrc,chr(13),'') into strict body from pg_proc where oid=fn;
  if md5(body)=installed then continue;end if;
  if md5(body)<>expected then raise exception 'Unexpected Golf definition %',fn;end if;
  body:=replace(pg_get_functiondef(fn),chr(13),'');
  body:=replace(body,'p_actor is null or public.is_admin(p_actor) is not true','p_actor is null');
  body:=replace(body,'return ''{"enabled":true}''::jsonb;',
    'return jsonb_build_object(''enabled'',true,''practice'',public.is_admin(p_actor));');
  body:=replace(body,'private.hill_admin(','private.require_account_enabled(');
  body:=replace(body,'from public.user_roles r join public.profiles pr','from public.account_access r join public.profiles pr');
  body:=replace(body,'r.role=''admin'' and r.user_id<>p_actor and private.account_enabled(r.user_id) and not private.account_is_kid(r.user_id)',
    'r.enabled and not r.kid and r.user_id<>p_actor');
  execute body;
  if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=fn)<>installed then
   raise exception 'Unexpected Golf admission %',fn;
  end if;
 end loop;
end $links$;

alter policy hill_signal_self on public.hill_match_signal
 using (user_id=(select auth.uid()) and (select private.account_enabled(auth.uid()))
        and not (select private.account_is_kid(auth.uid())));
