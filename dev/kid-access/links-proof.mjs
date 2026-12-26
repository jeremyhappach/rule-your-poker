// node dev/kid-access/links-proof.mjs --candidate | --installed
// Exercise the existing complete Arcade proof for an adult and for a kid
// with a retained admin role and a previously saved Frolf game.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {hill} from '../../server/hillCountry/import.mjs'
import {BRADLEY,TIMBER} from '../../src/lib/frolf/identity.mjs'

const mode=process.argv[2]
assert.ok(['--candidate','--installed'].includes(mode))
const read=path=>readFileSync(path,'utf8').replaceAll('\r','')
const source=read('supabase/hill-country/mount-hawley-rollback.sql')
const helpers=source.slice(source.indexOf('create or replace function pg_temp.links_login'),source.indexOf('create or replace function pg_temp.links_failure'))
const solo=source.slice(source.indexOf('do $solo$'),source.indexOf('end $solo$;')+'end $solo$;'.length)
const entry=" outrow:=public.arcade_hill_country(u,'create',rid,v,null,s,null);"
assert.ok(helpers.includes('links_assert')&&solo.includes(entry)&&solo.includes('Late duplicate'))
const kid=solo.replace(entry,`
 declare
   golf text:='${hill.hash}'; disc text:='${BRADLEY}'; disc_id uuid:=gen_random_uuid();
   opening jsonb:=private.course_opening(disc,0,'{"rounds":3,"side":"front"}',1);
   course text; action text;
 begin
   insert into public.user_roles(user_id,role) values (stranger,'admin'),(u,'admin');
   perform pg_temp.links_login(stranger);
   perform pg_temp.links_assert(public.arcade_hill_country(u,'access',null,golf,null,null,null)->>'practice'='true','Adult admin practice');
   perform public.arcade_hill_country(u,'create',disc_id,disc,null,s||jsonb_build_object(
     'id',disc_id,'h',opening->'hole','cards',jsonb_build_array(opening#>'{initial,cards,0}')),null);
   perform public.admin_set_kid(u,true);
   perform private.require_kid_arcade(u,'charlies-challenge');
   perform private.require_kid_arcade(u,'river-city-run');
   begin perform private.require_kid_arcade(u,'run21');raise exception 'Other game allowed';
   exception when insufficient_privilege then null;end;
   perform pg_temp.links_assert(public.arcade_hill_country(u,'access',null,golf,null,null,null)
     ='{"enabled":true,"practice":false}'::jsonb,'Kids solo only');
   perform pg_temp.links_assert(public.arcade_hill_country(u,'lobby',null,golf,null,null,null)->'games'='[]'::jsonb,'No disc lobby');
   foreach course in array array[disc,'${TIMBER}','unknown',null] loop
     begin
       perform public.arcade_hill_country(u,'access',null,course,null,null,null);
       raise exception 'Non-golf request admitted';
     exception when insufficient_privilege then null;end;
   end loop;
   foreach action in array array['read','commit','abandon','create'] loop
     begin
       perform public.arcade_hill_country(u,action,disc_id,v,0,s||jsonb_build_object('id',disc_id),null);
       raise exception 'Disc card admitted via %',action;
     exception when no_data_found or insufficient_privilege then null;end;
   end loop;
   begin perform public.hill_country_match(u,'lobby');raise exception 'Multiplayer allowed';
   exception when insufficient_privilege then null;end;
   begin perform private.require_account_enabled(u);raise exception 'Full access allowed';
   exception when insufficient_privilege then null;end;
   update public.account_access set enabled=false where user_id=u;
   begin perform public.arcade_hill_country(u,'access',null,golf,null,null,null);raise exception 'Disabled player admitted';
   exception when insufficient_privilege then null;end;
   update public.account_access set enabled=true where user_id=u;
   perform public.admin_set_kid(u,false);
   perform pg_temp.links_assert(public.arcade_hill_country(u,'read',disc_id,disc,null,null,null)#>>'{state,id}'=disc_id::text,'Original round restored');
   perform public.admin_set_kid(u,true);
 end;
${entry}
 perform pg_temp.links_assert(public.arcade_hill_country(u,'read',rid,'${hill.hash}',null,null,null)->'state'=outrow->'state','Resume from golf adapter');`)
 .replaceAll("u,'commit',rid,v,", "u,'commit',rid,'"+hill.hash+"',")
 .replace('exception when no_data_found then rejected:=true;end;\n perform pg_temp.links_assert(rejected,\'Frolf', 'exception when insufficient_privilege then rejected:=true;end;\n perform pg_temp.links_assert(rejected,\'Frolf')
assert.ok(kid.includes('exception when insufficient_privilege then rejected:=true;end;'))
console.log([
 "begin; set local lock_timeout='1500ms'; set local statement_timeout='35s';",
 mode==='--candidate'?read('supabase/migrations/20261226223842_kids_links.sql'):'',
 helpers,
 "update private.links_admission set terrain_flight=true where singleton;",
 solo,kid,
 "rollback; select 'PASS' as kids_links,private.kid_game_allowed('hill-country') as installed;"
].join('\n'))
