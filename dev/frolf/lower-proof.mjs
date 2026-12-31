// Reuse the full Live, Arcade and Async settlement/replay fixtures. Both
// gate transitions, the synthetic players and every ledger write roll back.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {BRADLEY,LOWER_855} from '../../src/lib/frolf/identity.mjs'
import {lower} from '../../src/lib/frolf/rounds.mjs'

const migration=process.argv.includes('--candidate')?readFileSync('supabase/migrations/20261231010848_frolf_lower_bradley_855.sql','utf8'):''
const original=execFileSync(process.execPath,['dev/frolf/tilt-proof.mjs'],{encoding:'utf8'})
const start=original.lastIndexOf('rollback to links_preflight;')
const body=original.slice(start+'rollback to links_preflight;'.length)
const split=body.indexOf('end $classic$;')+'end $classic$;'.length
if(start<0||split<20||!body.includes('late replay after fresh consent')||!body.includes('rollback;'))
  throw Error('Missing Frolf rollback coverage')
const settlement=body.slice(split).replaceAll('park/1998-2',LOWER_855).replaceAll('bradley-1998','bradley-lower')
console.log(`begin;
${migration}
update private.links_admission set lower_bradley_855=false, four_throws=false where singleton;
${body.slice(0,split)}
do $lower$
declare
 cfg jsonb:='{"version":"ptown-frolf/1","course":"${BRADLEY}","tee":0,"pin":0,"rounds":18,"side":"front"}';
 old_cfg jsonb; chosen jsonb; h jsonb; n integer;
 pins jsonb:='${JSON.stringify(lower.holes.map(h=>h.feet/3))}';
begin
 old_cfg:=private.links_round(cfg,false);
 update private.links_admission set lower_bradley_855=true where singleton;
 chosen:=private.links_round(cfg,false);
 if old_cfg->>'woods' is distinct from 'park/1998-2'
    or chosen is distinct from old_cfg||'{"woods":"${LOWER_855}"}'::jsonb
    or private.links_round(old_cfg,true) is distinct from old_cfg
    or private.links_round(chosen,true) is distinct from chosen
    or private.frolf_new_woods('other') is distinct from '{}'::jsonb
 then raise exception 'Lower Bradley admission';end if;
 for n in 1..18 loop
   h:=private.course_opening(cfg->>'course',0,chosen,n)->'hole';
   if h->>'courseId' is distinct from 'bradley-lower' or h->>'version' is distinct from '855'
      or h#>>'{round,woods}' is distinct from '${LOWER_855}' or (h->>'number')::int is distinct from n
      or h->'pin' is distinct from jsonb_build_array(0,pins->(n-1))
      or private.course_opening(cfg->>'course',0,old_cfg,n)#>>'{hole,version}' is distinct from '1998'
   then raise exception 'Lower Bradley opening %',n;end if;
 end loop;
 update private.links_admission set lower_bradley_855=false where singleton;
 if private.links_round(chosen,true) is distinct from chosen or private.links_round(cfg,false) is distinct from old_cfg
 then raise exception 'Lower Bradley rollback';end if;
 update private.links_admission set lower_bradley_855=true where singleton;
end $lower$;
${settlement.replace('Links, Frolf and private defaults passed','Lower Bradley 855, legacy, Live, Arcade and Async passed')}`)
