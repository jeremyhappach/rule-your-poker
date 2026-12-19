// Emit a transaction-only installed-authority test. No credentials or account ids leave Postgres.
import {randomUUID as uuid} from 'node:crypto'
import {create,apply,due,recover} from '../../server/hillCountry/game.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
import assert from 'node:assert/strict'

function sequence(timeout){
  const id=uuid(),user=uuid(),s=create(id,user,'arcade',hill,0,0,0)
  const states=[structuredClone(s)]
  while(s.phase==='play'){
    const at=s.cards[0].ready??0,key=uuid()
    apply(s,user,{id,op:'begin',seq:s.cards[0].shots.length,key,club:0,aim:90},at)
    const fallback=structuredClone(s)
    recover(fallback,due(s))
    states.push(structuredClone(s),fallback)
    if(timeout)break
    apply(s,user,{id,op:'finish',key:uuid(),attempt:key,powerTap:1130,accuracyTap:2256},at+2256)
    states.push(structuredClone(s))
  }
  if(!timeout)assert.equal(s.cards[0].score,8)
  return JSON.stringify(states)
}
export const proof=`
do $proof$
declare
 actor uuid; other_admin uuid; member uuid:=gen_random_uuid(); run uuid;
 sets jsonb:= $fixture$[${sequence(false)},${sequence(true)}]$fixture$::jsonb;
 states jsonb; initial jsonb; entry jsonb; fallback jsonb; res jsonb; revision int;
 ver text:='${hill.hash}'; finish boolean; acl text; changes bigint; expiry bigint;
 sig text:='public.arcade_hill_country(uuid,text,uuid,text,bigint,jsonb,jsonb)';
begin
 select sum(n_tup_ins+n_tup_upd+n_tup_del) into changes from pg_stat_xact_user_tables
  where relname not in ('hill_arcade_runs','hill_arcade_scores');
 select u.user_id into strict actor from public.user_roles u join public.account_access a using(user_id)
   where u.role='admin' and a.enabled and not exists(
     select 1 from private.hill_arcade_runs g where g.owner_id=u.user_id and g.state->>'phase'='play') limit 1;
 select u.user_id into strict other_admin from public.user_roles u join public.account_access a using(user_id)
   where u.role='admin' and a.enabled and u.user_id<>actor limit 1;
 foreach acl in array array['anon','authenticated','service_role'] loop
  if has_function_privilege(acl,sig,'execute')<>(acl='service_role')
    or has_table_privilege(acl,'private.hill_arcade_runs','select,insert,update,delete')
    or has_table_privilege(acl,'private.hill_arcade_scores','select,insert,update,delete')
  then raise exception 'privilege mismatch';end if;
 end loop;
 if not exists (select from cron.job where jobname='ptown-hill-country-admin-recovery' and active)
 then raise exception 'missing recovery';end if;
 begin
  perform public.arcade_hill_country(member,'access',null,ver,null,null,null);
  raise exception 'member admitted';
 exception when raise_exception then if sqlerrm<>'golf:forbidden' then raise;end if;end;
 for states in select value from jsonb_array_elements(sets) loop
  initial:=jsonb_set(states->0,'{users}',jsonb_build_array(actor));
  run:=(initial->>'id')::uuid;
  finish:=jsonb_array_length(states)>3;
  res:=public.arcade_hill_country(actor,'create',run,ver,null,initial,null);
  if res->'state' is distinct from initial then raise exception 'create failed';end if;
  begin
   perform public.arcade_hill_country(other_admin,'read',run,ver,null,null,null);
   raise exception 'cross-account read';
  exception when no_data_found then null;end;
  revision:=0;
  for i in 0..((jsonb_array_length(states)-2)/3) loop
   expiry:=floor(extract(epoch from clock_timestamp())*1000)::bigint+case when finish then 3000 else 350 end;
   entry:=jsonb_set(jsonb_set(states->(1+i*3),'{users}',jsonb_build_array(actor)),'{cards,0,attempt,due}',to_jsonb(expiry));
   fallback:=jsonb_set(states->(2+i*3),'{users}',jsonb_build_array(actor));
   res:=public.arcade_hill_country(actor,'commit',run,ver,revision,entry,fallback);
   begin
    perform public.arcade_hill_country(actor,'commit',run,ver,revision,entry,fallback);
    raise exception 'stale revision accepted';
   exception when raise_exception then if sqlerrm<>'golf:stale' then raise;end if;end;
   if finish then
    entry:=jsonb_set(states->(3+i*3),'{users}',jsonb_build_array(actor));
    res:=public.arcade_hill_country(actor,'commit',run,ver,revision+1,entry,null);
   else
    perform pg_sleep(0.4);
    perform private.hill_arcade_expire(actor);
    entry:=fallback;
   end if;
   revision:=revision+2;
   res:=public.arcade_hill_country(actor,'read',run,ver,null,null,null);
   if res->'state' is distinct from entry or (res->>'revision')::int<>revision then raise exception 'receipt mismatch';end if;
  end loop;
  if finish then
   if (select count(*) from private.hill_arcade_scores where run_id=run and strokes=8)<>1
   then raise exception 'result mismatch';end if;
   begin
    update private.hill_arcade_runs g set revision=g.revision+1 where g.id=run;
    raise exception 'changed final score';
   exception when raise_exception then if sqlerrm<>'golf:immutable' then raise;end if;end;
  elsif exists(select from private.hill_arcade_scores where run_id=run)
    or res#>>'{state,cards,0,score}' is distinct from '1' then raise exception 'timeout mismatch';
  end if;
 end loop;
 if (select sum(n_tup_ins+n_tup_upd+n_tup_del) from pg_stat_xact_user_tables
     where relname not in ('hill_arcade_runs','hill_arcade_scores')) is distinct from changes
 then raise exception 'writes outside golf';end if;
 -- Force a subtransaction rollback even when a caller forgets its outer rollback.
 raise sqlstate 'PG001' using message='rollback fixtures';
exception when sqlstate 'PG001' then
 if exists(select from private.hill_arcade_runs where id in ((sets#>>'{0,0,id}')::uuid,(sets#>>'{1,0,id}')::uuid))
 then raise exception 'fixture retained';end if;
end $proof$;
`
