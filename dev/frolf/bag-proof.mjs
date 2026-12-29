// Generate a single rollback transaction using the two existing financial proofs.
import {linksProof} from '../hill-country/real-money-proof.mjs'
import {readFileSync} from 'node:fs'
const sql=path=>readFileSync(new URL('../../supabase/'+path+'.sql',import.meta.url),'utf8').replaceAll('\r','')
const proof=name=>sql('hill-country/'+name+'-rollback').split('\nrollback;')[0].replace(/^begin;/,'')
const golf=source=>source.replace('terrain_flight=true','terrain_flight=true,wind_elevation=true,ball_spin=true,putting_break=true,approach_wedge=true').replaceAll('terrain/2','terrain/6')
const disc=proof('frolf').replaceAll("'ante_amount',stake,'tee'","'ante_amount',stake,'difficulty','hard','tee'")
 .replaceAll('"side":"back","putt":"fixed/2"','"side":"back","difficulty":"hard","discFlight":"bag/1","putt":"fixed/2"')
 .replace('"side":"back","version":"ptown-frolf/1"','"side":"back","difficulty":"hard","version":"ptown-frolf/1"')
 .replace("s:=jsonb_build_object('id',rid,'mode','arcade'","s:=jsonb_build_object('id',rid,'difficulty','easy','mode','arcade'")
 .replace("outrow#>>'{state,h,round,putt}'","outrow#>>'{state,h,round,difficulty}'='easy' and outrow#>>'{state,h,round,discFlight}'='bag/1' and outrow#>>'{state,h,round,putt}'")
console.log(`begin;
${process.argv.includes('--candidate')?sql('migrations/20261229230507_links_approach_frolf_bags'):''}
savepoint links_preflight;
update private.links_admission set links_real=false where singleton;
${golf(proof('mount-hawley')).replace("private.links_saved_flight(r->'config')","jsonb_build_object('flight',r#>'{config,flight}')")}
rollback to links_preflight;
${golf(linksProof())}
rollback to links_preflight;
${disc}
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); who uuid; x text[];
begin
 foreach who in array array[a,b] loop
  insert into auth.users(id) values(who);
  insert into public.account_access(user_id,enabled,ever_enabled) values(who,true,true) on conflict(user_id) do update set enabled=true,ever_enabled=true;
  insert into public.profiles(id,username,is_active) values(who,'Bag proof '||who,true) on conflict(id) do update set is_active=true;
 end loop;
 if has_table_privilege('anon','public.frolf_bags','select') then raise exception 'anonymous read';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 insert into public.frolf_bags values(a,array['gazelle','xclone','roc','putter']);
 insert into public.frolf_bags values(a,array['helix','cheetah','panther','putter'])
  on conflict (user_id) do update set discs=excluded.discs;
 select discs into strict x from public.frolf_bags where user_id=a;
 if x[1]<>'helix' then raise exception 'default restore';end if;
 begin
  update public.frolf_bags set discs[1]='cheetah' where user_id=a;
  raise exception 'duplicate driver';
 exception when check_violation then null;end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select from public.frolf_bags where user_id=a) then raise exception 'cross-account read';end if;
 begin
  insert into public.frolf_bags values(a,x) on conflict(user_id) do update set discs=x;
  raise exception 'cross-account write';
 exception when insufficient_privilege then null;end;
 reset role;
end $$;
rollback;
select 'Links, Frolf and private defaults passed' as proof;`)
