// Replay the Frolf section of the existing Arcade, Live and Async transaction.
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync} from 'node:fs'
const migration=readdirSync('supabase/migrations').find(f=>f.endsWith('_frolf_four_throws.sql'))
const candidate=process.argv.includes('--candidate')?readFileSync('supabase/migrations/'+migration,'utf8'):''
const original=execFileSync(process.execPath,['dev/frolf/tilt-proof.mjs'],{encoding:'utf8'})
const start=original.lastIndexOf('rollback to links_preflight;')
const body=original.slice(start+'rollback to links_preflight;'.length).replaceAll('bag/2','bag/3')
if(start<0||!body.includes('late replay after fresh consent')||!body.includes('rollback;'))throw Error('Missing rollback coverage')
console.log(`begin;
${candidate}
update private.links_admission set four_throws=false where singleton;
do $$
declare cfg jsonb; ver text;
begin
 if private.frolf_profile('{"difficulty":"easy"}',false)->>'discFlight' is distinct from 'bag/2'
 then raise exception 'premature activation';end if;
 update private.links_admission set four_throws=true where singleton;
 foreach ver in array array['bag/1','bag/2','bag/3'] loop
  cfg:=jsonb_build_object('difficulty','medium','discFlight',ver);
  if private.frolf_profile(cfg,true) is distinct from cfg then raise exception 'changed saved profile';end if;
  begin
   perform private.frolf_profile(cfg,false);
   raise exception 'client forced version';
  exception when raise_exception then if sqlerrm<>'frolf:profile' then raise;end if;end;
 end loop;
 if private.frolf_profile('{"difficulty":"easy"}',false)->>'discFlight' is distinct from 'bag/3'
 then raise exception 'missing activation';end if;
end $$;
${body.replace('Links, Frolf and private defaults passed','Frolf four throws and private defaults passed')}`)
