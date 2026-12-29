// Run with --candidate for a transaction-only preflight, without for postflight.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {MOUNT,PEORIA,COYOTE} from '../../../src/lib/hillCountry/rounds.mjs'

const read=file=>readFileSync(file,'utf8').replaceAll('\r','')
const migration=read('supabase/migrations/20261229003810_links_coyote_creek.sql')
const play=read('supabase/hill-country/mount-hawley-rollback.sql')
const atomic=execFileSync(process.execPath,['dev/hill-country/shot-integrity-proof.mjs','--atomic','--wind'],{encoding:'utf8'})
function adapt(original){
  const start=original.indexOf('savepoint links_live;')
  const end=original.indexOf('rollback;',start)
  assert(start>=0&&end>start)
  return original.slice(start,end)
    .replaceAll(MOUNT,COYOTE)
    .replaceAll("'tee',n%2","'tee',4")
    .replaceAll('"tee":1,"pin":0','"tee":4,"pin":0')
    .replaceAll("'teeIndex',1,","'teeIndex',4,")
    .replaceAll('private.mh18_opening(1,','private.mh18_opening(4,')
    .replaceAll('private.mh18_opening(','private.coyote_opening(')
    .replaceAll("'terrain/2'","'terrain/3'")
    .replaceAll("private.links_saved_flight(r->'config')","jsonb_build_object('flight',r#>'{config,flight}')")
    .replace("rec.state#>>'{h,number}'='10'", "rec.state#>>'{h,number}'='10' and rec.state#>>'{h,hash}'='"+COYOTE+"'")
}
console.log("begin; set local lock_timeout='1500ms'; set local statement_timeout='45s';")
if(process.argv.includes('--candidate'))console.log(migration)
console.log(`
do $routes$
declare cfg jsonb; h jsonb; side text; rounds int; t int; i int; n int;
begin
 if has_function_privilege('authenticated','private.coyote_template(integer,integer)','execute')
   or has_function_privilege('anon','private.coyote_opening(integer,jsonb,integer)','execute') then
   raise exception 'Unexpected opening grants';end if;
 foreach side in array array['front','back'] loop
  foreach rounds in array array[3,6,9,18] loop
   for t in 0..4 loop
    cfg:=jsonb_build_object('course','${COYOTE}','tee',t,'side',side,'rounds',rounds,'pin',0);
    if not private.links_real_course(cfg) then raise exception 'Course refused';end if;
    cfg:=private.links_round(cfg,false);
    for i in 1..rounds loop
     n:=1+((i-1+case when side='back' then 9 else 0 end)%18);
     h:=private.course_opening('${COYOTE}',t,cfg,i)->'hole';
     if h->>'hash' is distinct from '${COYOTE}' or (h->>'number')::int is distinct from n
       or (h->>'teeIndex')::int is distinct from t or h#>'{round,flight}' is distinct from cfg->'flight'
       or (t<4 and private.course_opening('${MOUNT}',t,cfg,i)#>>'{hole,hash}' is distinct from '${MOUNT}') then
        raise exception 'Opening mismatch at %',n;end if;
    end loop;
   end loop;
  end loop;
 end loop;
 foreach cfg in array array[
   jsonb_build_object('course','${MOUNT}','tee',4),
   jsonb_build_object('course','${PEORIA}','tee',4),
   jsonb_build_object('course','${COYOTE}','tee',5)
 ] loop
   begin
     perform private.links_round(cfg||'{"side":"front","rounds":9,"pin":0}'::jsonb,false);
     raise exception 'Accepted bad tee';
   exception when others then if sqlerrm<>'links:course' then raise;end if;end;
 end loop;
end $routes$;
update private.links_admission set wind_elevation=true,terrain_flight=true,links_real=false where singleton;
`)
console.log(adapt(play))
console.log('update private.links_admission set links_real=true where singleton;')
console.log(adapt(atomic))
console.log("rollback; select 'PASS' as coyote_both_modes,to_regprocedure('private.coyote_opening(integer,jsonb,integer)') is not null as installed,count(*) as leaked_users from public.profiles where username like 'Links proof %';")
