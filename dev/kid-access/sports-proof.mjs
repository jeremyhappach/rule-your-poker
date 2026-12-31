// node dev/kid-access/sports-proof.mjs candidate | installed
// Replay the real solo proof suites under a restricted account in one rollback.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {arcadeProof} from '../arcade-throws/proof.mjs'
import {hill} from '../../server/hillCountry/import.mjs'
import {BRADLEY,TIMBER} from '../../src/lib/frolf/identity.mjs'

const mode=process.argv[2]
assert.ok(['candidate','installed'].includes(mode))
const read=file=>readFileSync(file,'utf8').replaceAll('\r','')
const migration=readdirSync('supabase/migrations').find(name=>name.endsWith('_kids_solo_sports.sql'))
const sql=mode==='candidate'?read(migration?'supabase/migrations/'+migration:'test-results/kids_solo_sports.sql'):''
function section(source,start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i)
 assert.ok(i>=0&&j>i)
 return source.slice(i,j+end.length)
}
const links=read('supabase/hill-country/mount-hawley-rollback.sql')
 .replaceAll("='terrain/2'","=private.links_new_flight()#>>'{flight,version}'")
const helpers=section(links,'create or replace function pg_temp.links_login','label;end if;end $$;')
const solo=source=>section(source,'do $solo$','end $solo$;')
const restrict=(actor,admin)=>`
 insert into public.user_roles(user_id,role) values (${admin},'admin'),(${actor},'admin');
 perform pg_temp.links_login(${admin});
 perform public.admin_set_kid(${actor},true);
 perform pg_temp.links_assert(private.account_is_kid(${actor}),'Kid account');
 begin perform private.require_account_enabled(${actor});raise exception 'Full access';
 exception when insufficient_privilege then null;end;
 begin perform private.require_kid_arcade(${actor},'run21');raise exception 'Other game';
 exception when insufficient_privilege then null;end;
 perform private.require_kid_arcade(${actor},'charlies-challenge');
 perform private.require_kid_arcade(${actor},'river-city-run');
`
const create=" outrow:=public.arcade_hill_country(u,'create',rid,v,null,s,null);"
function restricted(source,other){
 assert.ok(source.includes(create))
 return source.replace(create,`${restrict('u','stranger')}
 perform pg_temp.links_assert(public.arcade_hill_country(u,'access',null,v,null,null,null)
   ='{"enabled":true,"practice":false}'::jsonb,'Kid admin cannot practice');
 begin perform public.hill_country_match(u,'lobby');raise exception 'Live access';
 exception when insufficient_privilege then null;end;
 begin perform public.arcade_hill_country(u,'access',null,'unknown',null,null,null);raise exception 'Unknown course';
 exception when insufficient_privilege then null;end;
 ${create}
 perform pg_temp.links_assert(public.arcade_hill_country(u,'lobby',null,'${other}',null,null,null)->'games'='[]','Wrong lobby');
 begin perform public.arcade_hill_country(u,'read',rid,'${other}',null,null,null);raise exception 'Cross-game read';
 exception when no_data_found then null;end;
 begin perform public.arcade_hill_country(u,'commit',rid,'${other}',0,s,null);raise exception 'Cross-game commit';
 exception when no_data_found then null;end;
 update public.account_access set enabled=false where user_id=u;
 begin perform public.arcade_hill_country(u,'read',rid,v,null,null,null);raise exception 'Suspended read';
 exception when insufficient_privilege then null;end;
 update public.account_access set enabled=true where user_id=u;
 perform pg_temp.links_assert(public.arcade_hill_country(u,'read',rid,v,null,null,null)->'state'=outrow->'state','Resume');`)
}
const disc=solo(read('supabase/hill-country/frolf-rollback.sql'))
 .replaceAll('park/1998-2','park/lower-855').replaceAll('bradley-1998','bradley-lower')
 .replace(create,` s:=s||'{"difficulty":"medium"}'::jsonb;
 ${create}
 perform pg_temp.links_assert(outrow#>'{state,h,round}' @> private.frolf_profile(s,false),'Current bag');`)
 .replace('end $solo$;',`
 perform public.arcade_hill_country(u,'abandon',who,v,0,null,null);
 rid:=gen_random_uuid();
 op:=private.course_opening('${TIMBER}',0,'{"rounds":1,"side":"front","number":1}',1);
 s:=s||jsonb_build_object('id',rid,'h',op->'hole','cards',jsonb_build_array(op#>'{initial,cards,0}'));
 perform public.arcade_hill_country(u,'create',rid,'${TIMBER}',null,s,null);
 perform pg_temp.links_assert(public.arcade_hill_country(u,'read',rid,v,null,null,null)#>>'{state,h,hash}'='${TIMBER}','Timber via Bradley');
 perform public.arcade_hill_country(u,'abandon',rid,v,0,null,null);
end $solo$;`)
const throws=section(arcadeProof,'do $proof$','end $proof$;')
const marker='  for item in select value'
assert.ok(throws.includes(marker))
const kidsThrows=throws.replace(marker,`${restrict('a','b')}
 perform set_config('request.jwt.claim.role','service_role',true);
 foreach g in array array['live','async'] loop
   begin perform public.darts_step(a,g,gen_random_uuid(),'state');raise exception 'Darts match allowed';
   exception when insufficient_privilege then if sqlerrm<>'account:kids_only' then raise;end if;end;
 end loop;
 update public.account_access set enabled=false where user_id=a;
 begin perform public.arcade_throw_step(a,'bowling','state',gen_random_uuid(),null,null,null,null);raise exception 'Suspended access';
 exception when insufficient_privilege then null;end;
 update public.account_access set enabled=true where user_id=a;
 ${marker}`)
const writes=`select coalesce(sum(n_tup_ins+n_tup_upd+n_tup_del),0) from pg_stat_xact_user_tables
 where relname in ('games','players','dealer_games','game_results','gameplay_transfer_batches',
 'session_player_snapshots','player_transactions','wallets','hill_matches','delayed_matches','delayed_children')`
console.log(`begin;
set local lock_timeout='1500ms';
set local statement_timeout='35s';
${sql}
${helpers}
create temp table before_play as ${writes};
${solo(links)}
${restricted(solo(links),BRADLEY)}
${restricted(disc,hill.hash)}
${kidsThrows}
select pg_temp.links_assert((${writes})=(select * from before_play),'No multiplayer or financial writes');
rollback;
select 'passed' as kids_sports, private.kid_game_allowed('frolf') and private.kid_game_allowed('bowling')
 and private.kid_game_allowed('darts') as installed,
 (select max(version) from supabase_migrations.schema_migrations where name='kids_solo_sports') as migration;`)
