// Reuse both financial fixtures, including their failure injection, tied
// results, continuation, replay and zero-client checks. Always roll back.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {MOUNT,PEORIA,COYOTE,OLMOS} from '../../../src/lib/hillCountry/rounds.mjs'

const read=file=>readFileSync(file,'utf8').replaceAll('\r','')
const play=read('supabase/hill-country/mount-hawley-rollback.sql')
const atomic=execFileSync(process.execPath,['dev/hill-country/shot-integrity-proof.mjs','--atomic','--spin'],{encoding:'utf8'})
function adapt(original){
 const start=original.indexOf('savepoint links_live;')
 const end=original.indexOf('rollback;',start)
 assert(start>=0&&end>start)
 return original.slice(start,end)
  .replaceAll(MOUNT,OLMOS)
  .replaceAll("'tee',n%2","'tee',0")
  .replaceAll('"tee":1,"pin":0','"tee":0,"pin":0')
  .replaceAll("'teeIndex',1,","'teeIndex',0,")
  .replaceAll('private.mh18_opening(1,','private.olmos_opening(0,')
  .replaceAll("'terrain/2'","'terrain/4'")
  .replaceAll("private.links_saved_flight(r->'config')","jsonb_build_object('flight',r#>'{config,flight}')")
  .replace("rec.state#>>'{h,number}'='10'", "rec.state#>>'{h,number}'='10' and rec.state#>>'{h,hash}'='"+OLMOS+"' and rec.state#>>'{h,tee,name}'='Blue'")
}
console.log("begin; set local lock_timeout='1500ms'; set local statement_timeout='45s';")
if(process.argv.includes('--candidate'))console.log(read('supabase/migrations/20261229013107_links_olmos_basin.sql'))
console.log(`
do $routes$
declare cfg jsonb; h jsonb; side text; rounds int; i int; n int; bad int; other text;
begin
 if has_function_privilege('authenticated','private.olmos_template(integer,integer)','execute')
  or has_function_privilege('anon','private.olmos_opening(integer,jsonb,integer)','execute') then
  raise exception 'Opening grants'; end if;
 foreach side in array array['front','back'] loop
  foreach rounds in array array[3,6,9,18] loop
   cfg:=jsonb_build_object('course','${OLMOS}','tee',0,'side',side,'rounds',rounds,'pin',0);
   if not private.links_real_course(cfg) then raise exception 'Course refused';end if;
   cfg:=private.links_round(cfg,false);
   for i in 1..rounds loop
    n:=1+((i-1+case when side='back' then 9 else 0 end)%18);
    h:=private.course_opening('${OLMOS}',0,cfg,i)->'hole';
    if h->>'hash' is distinct from '${OLMOS}' or (h->>'number')::int is distinct from n
      or h#>>'{tee,name}' is distinct from 'Blue' or h->>'teeIndex' is distinct from '0'
      or h#>'{round,flight}' is distinct from cfg->'flight' then
      raise exception 'Opening mismatch at %',n;end if;
   end loop;
  end loop;
 end loop;
 for bad in 1..4 loop
  begin
   perform private.links_round(jsonb_build_object('course','${OLMOS}','tee',bad,'side','back','rounds',18,'pin',0),false);
   raise exception 'Invalid Blue marker accepted';
  exception when others then if sqlerrm<>'links:course' then raise;end if;end;
 end loop;
 foreach other in array array['${MOUNT}','${PEORIA}','${COYOTE}'] loop
  cfg:=private.links_round(jsonb_build_object('course',other,'tee',case when other='${COYOTE}' then 4 else 3 end,'side','front','rounds',3,'pin',0),false);
  if private.course_opening(other,(cfg->>'tee')::int,cfg,1)#>>'{hole,hash}' is distinct from other then
   raise exception 'Prior course changed';end if;
 end loop;
end $routes$;
update private.links_admission set wind_elevation=true,terrain_flight=true,ball_spin=true,links_real=false where singleton;
`)
console.log(adapt(play))
console.log('update private.links_admission set links_real=true where singleton;')
console.log(adapt(atomic))
console.log("rollback; select 'PASS' as olmos_both_modes,to_regprocedure('private.olmos_opening(integer,jsonb,integer)') is not null as installed,count(*) as leaked_users from public.profiles where username like 'Links proof %';")
