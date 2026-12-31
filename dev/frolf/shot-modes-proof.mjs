// Emit one rollback-only proof. --candidate includes the pending migration.
// --profile-only isolates admission when a local database lacks multiplayer.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {BRADLEY} from '../../src/lib/frolf/identity.mjs'
import {lower,lower910} from '../../src/lib/frolf/rounds.mjs'

const candidate=process.argv.includes('--candidate')
const migration=candidate?readFileSync('supabase/migrations/20261231201147_frolf_bradley_910.sql','utf8'):''
const activation=readFileSync('supabase/hill-country/activate-frolf-shot-modes.sql','utf8')
const admission=`
${migration}
update private.links_admission set touch_shots=true,shaped_flight=true,four_throws=false,
 classic_bradley=true,lower_bradley_855=true where singleton;
do $check$
begin
 if ${candidate} and (select frolf_shot_modes or lower_bradley_910 from private.links_admission where singleton)
 then raise exception 'migration activated gameplay';end if;
 if private.frolf_profile('{"difficulty":"easy"}',false)->>'discFlight' is distinct from 'bag/4'
 then raise exception 'wrong fallback';end if;
end $check$;
${activation}
do $check$
declare v text; cfg jsonb;
begin
 if private.frolf_profile('{"difficulty":"hard"}',false) is distinct from '{"difficulty":"hard","discFlight":"bag/6"}'::jsonb
    or private.frolf_profile('{}',true) is distinct from '{}'::jsonb
    or has_function_privilege('authenticated','private.frolf_profile(jsonb,boolean)','execute')
    or has_function_privilege('anon','private.frolf_profile(jsonb,boolean)','execute')
    or not has_function_privilege('service_role','private.frolf_profile(jsonb,boolean)','execute')
 then raise exception 'shot mode admission or grants';end if;
 foreach v in array array['bag/1','bag/2','bag/3','bag/4','bag/5','bag/6'] loop
   cfg:=jsonb_build_object('discFlight',v,'difficulty','medium');
   if private.frolf_profile(cfg,true) is distinct from cfg then raise exception 'changed frozen profile';end if;
   begin
     perform private.frolf_profile(cfg,false);
     raise exception 'player selected rules';
   exception when others then if sqlerrm<>'frolf:profile' then raise;end if;end;
 end loop;
 begin
   perform private.frolf_profile('{"difficulty":"medium","discFlight":"unknown"}',true);
   raise exception 'unknown profile accepted';
 exception when others then if sqlerrm<>'frolf:profile' then raise;end if;end;
end $check$;
select 'PASS Frolf mode admission, frozen profiles and privileges';`
if(process.argv.includes('--profile-only'))console.log('begin;\n'+admission+'\nrollback;')
else{
  const previous=execFileSync(process.execPath,['dev/frolf/release-proof.mjs'],{encoding:'utf8'}).replaceAll('\r','')
  const start=previous.indexOf('do $versions$')
  const end=previous.indexOf('update private.links_admission set lower_bradley_855=false, four_throws=false where singleton;')
  assert(start>0&&end>start&&previous.includes('late replay after fresh consent')&&previous.includes('rollback;'))
  const split=previous.indexOf('end $lower$;')+'end $lower$;'.length
  assert(split>end)
  const survey=`
do $survey$
declare
 cfg jsonb:='{"version":"ptown-frolf/1","course":"${BRADLEY}","tee":0,"pin":0,"rounds":18,"side":"front","difficulty":"medium"}';
 old_cfg jsonb; chosen jsonb; h jsonb; n int;
 old_pins jsonb:='${JSON.stringify(lower.holes.map(h=>h.feet/3))}';
 pins jsonb:='${JSON.stringify(lower910.holes.map(h=>h.feet/3))}';
begin
 old_cfg:=private.links_round(cfg,false);
 update private.links_admission set lower_bradley_910=true where singleton;
 chosen:=private.links_round(cfg,false);
 if old_cfg->>'woods' is distinct from 'park/lower-855'
    or chosen is distinct from old_cfg||'{"woods":"park/lower-910"}'::jsonb
    or chosen->>'discFlight' is distinct from 'bag/6'
    or private.links_round(old_cfg,true) is distinct from old_cfg
    or private.links_round(chosen,true) is distinct from chosen
 then raise exception '910 admission';end if;
 for n in 1..18 loop
   h:=private.course_opening(cfg->>'course',0,chosen,n)->'hole';
   if h->>'courseId' is distinct from 'bradley-lower' or h->>'version' is distinct from '910'
      or h#>>'{round,woods}' is distinct from 'park/lower-910' or (h->>'number')::int is distinct from n
      or h->'pin' is distinct from jsonb_build_array(0,pins->(n-1))
      or private.course_opening(cfg->>'course',0,old_cfg,n)#>'{hole,pin}' is distinct from jsonb_build_array(0,old_pins->(n-1))
   then raise exception '910 opening %',n;end if;
 end loop;
 update private.links_admission set lower_bradley_910=false where singleton;
 if private.links_round(chosen,true) is distinct from chosen or private.links_round(cfg,false) is distinct from old_cfg
 then raise exception '910 rollback';end if;
end $survey$;
${activation}`
  // Keep this transaction's timeout through the nested legacy fixture.
  // Avoid JIT compilation of the one-off lobby queries.
  console.log(previous.slice(0,start)+admission+'\n'+previous.slice(end,split)
    .replace("set local statement_timeout='25s';","set local jit=off;")
    .replace(', four_throws=false',', lower_bradley_910=false')+survey+'\n'+previous.slice(split)
    .replaceAll('bag/4','bag/6').replaceAll('park/lower-855','park/lower-910')
    .replace('Lower Bradley 855, legacy','Lower Bradley 910, shot modes, legacy'))
}
