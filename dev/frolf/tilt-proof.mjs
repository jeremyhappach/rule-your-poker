// Exercise both existing settlement proofs under the new admission versions.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
const original=execFileSync(process.execPath,['dev/frolf/bag-proof.mjs'],{encoding:'utf8'})
const candidate=process.argv.includes('--candidate')
  ? readFileSync('supabase/migrations/20261230033058_links_touch_frolf_tilt.sql','utf8') : ''
console.log(original.replaceAll('terrain/6','terrain/7').replaceAll('bag/1','bag/2')
  .replace('savepoint links_preflight;',()=>`${candidate}
update private.links_admission set touch_shots=true where singleton;
do $$
declare oldcfg jsonb:='{"difficulty":"medium","discFlight":"bag/1"}';
 oldshot jsonb:=jsonb_build_object('flight',jsonb_build_object('version','terrain/6','seed',gen_random_uuid()));
begin
 if private.frolf_profile(oldcfg,true) is distinct from oldcfg or private.links_saved_flight(oldshot) is distinct from oldshot
 then raise exception 'saved rules changed'; end if;
 begin
  perform private.frolf_profile(oldcfg,false);
  raise exception 'accepted client version';
 exception when raise_exception then if sqlerrm<>'frolf:profile' then raise;end if;end;
end $$;
savepoint links_preflight;`)
  .replace("if x[1]<>'helix'",`update public.frolf_bags set discs[4]='anchor' where user_id=a;
 update public.frolf_bags set discs[4]='glide' where user_id=a;
 begin
  update public.frolf_bags set discs[4]='roc' where user_id=a;
  raise exception 'approach as putter';
 exception when check_violation then null;end;
 if x[1]<>'helix'`))
