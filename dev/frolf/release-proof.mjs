// Run the existing Lower Bradley gate with actual stroke writes, plus
// a reservation expiry and a lost Async reply. All rows roll back.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const generate=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8'}).replaceAll('\r','')
const migration=process.argv.includes('--candidate')?readFileSync('supabase/migrations/20261231174459_frolf_atomic_release.sql','utf8'):''
let sql=generate('dev/frolf/lower-proof.mjs').replaceAll('bag/2','bag/4')
const recovery=generate('dev/hill-country/shot-integrity-proof.mjs','--disc')
function patch(anchor,body){
  assert.equal(sql.split(anchor).length,2,anchor)
  sql=sql.replace(anchor,()=>body)
}
patch('begin;\n\nupdate private.links_admission set lower_bradley_855=false',`begin;
set local statement_timeout='40s';
${migration}
update private.links_admission set shaped_flight=true,touch_shots=true where singleton;
do $versions$
declare v text; cfg jsonb;
begin
 foreach v in array array['bag/1','bag/2','bag/3','bag/4','bag/5'] loop
  cfg:=jsonb_build_object('discFlight',v,'difficulty','easy');
  if private.frolf_profile(cfg,true)<>cfg then raise exception 'changed frozen profile';end if;
 end loop;
end $versions$;
update private.links_admission set lower_bradley_855=false`)
patch('   update private.hill_matches set state=s where id=d;',`
   s:=jsonb_set(s,'{cards,1}',(s#>'{cards,1}')||'{"rules":"ptown-frolf/1","ball":{"p":[0,1]}}');
   update private.hill_matches set state=s where id=d;`)
patch('   rev:=rec.revision;',`
   s:=jsonb_set(s,'{cards,1}',(s#>'{cards,1}')||jsonb_build_object('rules','ptown-frolf/1','lastAttempt',gen_random_uuid(),'ball',jsonb_build_object('p',s#>'{h,pin}')));
   s:=jsonb_set(s,'{cards,1,shots,1}',(s#>'{cards,1,shots,1}')||jsonb_build_object('disc','anchor','before','[0,1]'::jsonb,'after',s#>'{h,pin}',
     'trace','[[445,0,1,1,0]]'::jsonb,'ms',900,'at',(s#>>'{cards,1,ready}')::bigint-900));
   s:=jsonb_set(s,'{receipts}',coalesce(s->'receipts','{}')||jsonb_build_object(s#>>'{cards,1,lastAttempt}','proof'));
   rev:=rec.revision;`)
sql=sql.replaceAll("hill_country_match(b,'finish'","hill_country_match(b,'stroke'")
patch("  outrow:=public.arcade_hill_country(u,'commit',rid,v,rev,next_state,missed);",`
  if ordinal=1 then
    outrow:=public.arcade_hill_country(u,'commit',rid,v,rev,next_state,s);
    update private.hill_arcade_runs set due_ms=0,revision=revision+1 where id=rid;
    outrow:=public.arcade_hill_country(u,'read',rid,v,null,null,null);
    perform pg_temp.links_assert(outrow->'state'=s,'unconfirmed attempt released');
    rev:=(outrow->>'revision')::bigint;
  end if;
  c:=c||jsonb_build_object('ball',jsonb_build_object('p',s#>'{h,pin}'),'lastAttempt',gen_random_uuid());
  c:=jsonb_set(c,'{shots,0}',(c#>'{shots,0}')||jsonb_build_object('before',s#>'{cards,0,ball,p}',
    'disc','panther','after',s#>'{h,pin}','at',ms-900,'trace','[[740,0,0,1,-18]]'::jsonb));
  s:=jsonb_set(s,'{receipts}',(s->'receipts')||jsonb_build_object(c->>'lastAttempt','proof'));`)
sql=sql.replaceAll("hill_country(u,'commit',rid,v,rev+1,s,null)","hill_country(u,'stroke',rid,v,rev,s,null)")
patch(' response:=public.delayed_sealed_commit(child,person,rev,s,', " s:=jsonb_set(s,'{board}','null');\n response:=public.delayed_sealed_commit(child,person,rev,s,")
const helper=recovery.slice(recovery.indexOf('create function pg_temp.release_attempt'),recovery.indexOf('do $proof$'))
assert(helper.includes('late begin receipt'))
patch('do $proof$',helper.replace('  reset role;',`
  begin
    req:=gen_random_uuid(); rev:=rev+2;
    fp:=jsonb_build_object('child',child,'revision',rev,'segment',r->'segment','intent',jsonb_build_object('type','stroke','key',req));
    card:=card||jsonb_build_object('lastAttempt',req,'score',1,'ready',ms+900,'shots',jsonb_build_array(jsonb_build_object(
       'seq',1,'before',card#>'{ball,p}','after',card#>'{ball,p}','disc','panther','at',ms,'ms',900,'trace','[[740,0,0,1,-18]]'::jsonb,'score',1,'penalty',0)));
    s:=jsonb_set(s,'{board}',original||jsonb_build_object('card',card,'score',1));
    begin
      perform public.delayed_sealed_commit(child,person,rev,jsonb_set(s,'{board,card,ball}','null'),'action',ms,false,req,fp);
      raise exception 'inconsistent lie accepted';
    exception when others then if sqlerrm<>'frolf:invalid_stroke' then raise;end if;end;
    result:=public.delayed_sealed_commit(child,person,rev,s,'action',ms,false,req,fp);
    perform pg_temp.links_ok(result->>'outcome'='committed' and result#>'{record,state,board,card}'=card,'atomic release');
    perform pg_temp.links_ok(public.delayed_sealed_commit(child,person,rev,s,'action',ms,false,req,fp)->>'outcome'='duplicate','duplicate release');
    raise exception sqlstate 'PT001';
  exception when sqlstate 'PT001' then null;end;
  reset role;`)+'do $proof$')
const child='  select id into strict d from private.delayed_children where match_id=m and ordinal=1;'
patch(child,child+'\n  if scenario=1 then perform pg_temp.release_attempt(d,a);end if;')
patch(" if x[1]<>'helix' then raise exception 'default restore';end if;",`
 if x[1]<>'helix' then raise exception 'default restore';end if;
 insert into public.frolf_tilts values(a,'anchor',-8,9),(a,'panther',-18,0);
 insert into public.frolf_tilts values(a,'anchor',3,-1) on conflict(user_id,disc) do update set angle=excluded.angle;
 if (select count(*) from public.frolf_tilts where user_id=a and angle in (3,-18))<>2 then raise exception 'tilt lost';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select from public.frolf_tilts where user_id=a) then raise exception 'tilt leak';end if;
 begin
  insert into public.frolf_tilts values(a,'roc',5,0);
  raise exception 'cross-owner tilt';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);`)
assert(sql.includes('late replay after fresh consent')&&sql.includes('rollback;'))
console.log(sql)
