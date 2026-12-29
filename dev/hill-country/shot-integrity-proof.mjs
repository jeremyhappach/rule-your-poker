// Emits a rollback-only extension of the installed financial proofs. Use
// --disc for Bradley. All ids, attempts and timing adjustments are synthetic.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {linksProof} from './real-money-proof.mjs'

const disc=process.argv.includes('--disc')
const base=disc?readFileSync('supabase/hill-country/frolf-rollback.sql','utf8').replaceAll('\r',''):linksProof()
// Bradley's proof freezes its own feature matrix inside this rollback.
let sql=base.slice(base.indexOf(disc?'do $profiles$':'savepoint links_live;'),base.indexOf('rollback to savepoint links_async;'))
function patch(anchor,extra){
  assert.equal(sql.split(anchor).length,2,anchor)
  sql=sql.replace(anchor,()=>extra+'\n'+anchor)
}

patch('  if n=3 then',`
  -- The stored Live recovery releases the attempt, then resumes the same
  -- turn deadline. Catch-up must neither award a stroke nor settle early.
  if n=1 then
    before_state:=rec.state;
    s:=jsonb_set(before_state,'{cards,0,attempt}',jsonb_build_object('key',gen_random_uuid(),
      'due',floor(extract(epoch from clock_timestamp())*1000)+5400,'inputDue',floor(extract(epoch from clock_timestamp())*1000)+1800));
    plan:=jsonb_build_array(jsonb_build_object('at',s#>'{cards,0,attempt,due}','state',before_state))||rec.recovery;
    perform public.hill_country_match(a,'begin',d,null,rec.revision,s,plan);
    update private.hill_matches set due_ms=0,recovery=jsonb_set(recovery,'{0,at}','0') where id=d;
    perform private.hill_recover(d);
    perform private.hill_recover(d);
    select * into strict rec from private.hill_matches where id=d;
    perform pg_temp.links_assert(rec.state=before_state and rec.due_ms=(before_state->>'turnDue')::bigint
      and not exists(select from private.hill_receipts where match_id=d),'release without changing live turn');
  end if;`)

patch("  outrow:=public.arcade_hill_country(u,'commit',rid,v,rev,next_state,missed);",`
  if ordinal=1 then
    -- The active start and fallback are committed in the same RPC.
    outrow:=public.arcade_hill_country(u,'commit',rid,v,rev,next_state,s);
    update private.hill_arcade_runs set due_ms=0,revision=revision+1 where id=rid;
    outrow:=public.arcade_hill_country(u,'read',rid,v,null,null,null);
    perform pg_temp.links_assert(outrow->'state'=s and (outrow->>'revision')::bigint=rev+3
      and not exists(select from private.hill_arcade_scores where run_id=rid),'solo uncharged expiry');
    rev:=rev+3;
  end if;
  missed:=s;`)

// Complete consumes the active board before submitting the finished card.
patch(' response:=public.delayed_sealed_commit(child,person,rev,s,', " s:=jsonb_set(s,'{board}','null');")
patch('do $proof$',`
create function pg_temp.release_attempt(child uuid, person uuid) returns void language plpgsql as $$
declare r jsonb; h jsonb; card jsonb; original jsonb; pending jsonb; s jsonb; result jsonb; fp jsonb;
  req uuid:=gen_random_uuid(); ms bigint; rev bigint;
begin
  perform pg_temp.links_user(null);
  r:=public.delayed_sealed_load(child,person,null,true);
  h:=private.course_opening(r#>>'{config,course}',(r#>>'{config,tee}')::int,(r->'config')-array['version','course','tee','pin'],1);
  card:=h#>'{initial,cards,0}';
  original:=jsonb_build_object('h',h->'hole','card',card,'score',0,'deadline',null,'phase','play');
  ms:=(r->>'server_at')::bigint;
  rev:=(r->>'revision')::bigint;
  pending:=jsonb_set(original,'{card,attempt}',jsonb_build_object('key',req,'due',ms,'inputDue',ms-3600))
    ||jsonb_build_object('deadline',ms,'timeout',original);
  s:=jsonb_set(r->'state','{board}',pending);
  fp:=jsonb_build_object('child',child,'revision',rev,'segment',r->'segment','intent',jsonb_build_object('type','begin','key',req));
  perform set_config('request.jwt.claim.role','service_role',true);
  set local role service_role;
  result:=public.delayed_sealed_commit(child,person,rev,s,'action',ms,false,req,fp);
  perform pg_temp.links_ok(result->>'outcome'='committed','admitted attempt');
  s:=result#>'{record,state}';
  s:=jsonb_set(s,'{board}',public.delayed_board_core('hill-country','reduce',r->'config',0,pending,'tick',null,ms));
  result:=public.delayed_sealed_commit(child,person,rev+1,s,'tick',ms,false);
  perform pg_temp.links_ok(result->>'outcome'='committed' and result#>'{record,state,board}'=original
    and result#>'{record,state,totals}'=r#>'{state,totals}' and result#>'{record,state,attempts}'='[]','tick restores exact prior card');
  perform pg_temp.links_ok(public.delayed_sealed_commit(child,person,rev,s,'action',ms,false,req,fp)->>'outcome'='duplicate','late begin receipt');
  perform pg_temp.links_ok(public.delayed_sealed_commit(child,person,rev+1,s,'action',ms,false,gen_random_uuid(),fp)->>'outcome'='conflict','stale finish fenced');
  reset role;
  perform pg_temp.links_ok(not exists(select from private.delayed_review_events where child_id=child),'no invented review');
end $$;`)
const where='  select id into strict d from private.delayed_children where match_id=m and ordinal=1;'
assert.equal(sql.split(where).length,2)
sql=sql.replace(where,where+'\n  if scenario=1 then perform pg_temp.release_attempt(d,a);end if;')
if(process.argv.includes('--atomic')){
  assert(!disc)
  // Exercise the new single-write paths through the actual continuation,
  // settlement, rollback and duplicate assertions of the full course proof.
  patch('   update private.hill_matches set state=s where id=d;',`
   s:=jsonb_set(s,'{cards,1,ball}','{"p":[0,1]}');`)
  patch('   rev:=rec.revision;',`
   s:=jsonb_set(s,'{cards,1,shots,1}',(s#>'{cards,1,shots,1}')||
     jsonb_build_object('before','{"p":[0,1]}'::jsonb,'after',null,'trace','[[0,0,1,0]]'::jsonb,
       'ms',900,'at',(s#>>'{cards,1,ready}')::bigint-900));
   s:=jsonb_set(jsonb_set(s,'{cards,1,ball}','null'),'{cards,1,lastAttempt}',to_jsonb(gen_random_uuid()));
   s:=jsonb_set(s,'{receipts}',(s->'receipts')||jsonb_build_object(s#>>'{cards,1,lastAttempt}','proof'));`)
  sql=sql.replaceAll("hill_country_match(b,'finish'","hill_country_match(b,'stroke'")
  const begin="  outrow:=public.arcade_hill_country(u,'commit',rid,v,rev,next_state,missed);"
  assert(sql.includes(begin))
  sql=sql.replace(begin,`
  c:=c||jsonb_build_object('ball',null,'lastAttempt',gen_random_uuid());
  c:=jsonb_set(c,'{shots,0}',(c#>'{shots,0}')||jsonb_build_object('before',s#>'{cards,0,ball}',
    'after',null,'at',ms-900,'trace','[[0,1,1,0]]'::jsonb));
  s:=jsonb_set(s,'{receipts}',(s->'receipts')||jsonb_build_object(c->>'lastAttempt','proof'));`)
    .replaceAll("hill_country(u,'commit',rid,v,rev+1,s,null)","hill_country(u,'stroke',rid,v,rev,s,null)")
  patch("  reset role;\n  perform pg_temp.links_ok(not exists(select from private.delayed_review_events where child_id=child)",`
  begin
    req:=gen_random_uuid(); rev:=rev+2;
    fp:=jsonb_build_object('child',child,'revision',rev,'segment',r->'segment','intent',jsonb_build_object('type','stroke','key',req));
    card:=card||jsonb_build_object('lastAttempt',req,'score',1,'ready',ms+900,'shots',jsonb_build_array(jsonb_build_object(
       'seq',1,'before',card->'ball','after',card->'ball','whiff',true,'at',ms,'ms',900,'trace','[[0,0,0,0]]'::jsonb,'score',1,'penalty',0)));
    s:=jsonb_set(s,'{board}',original||jsonb_build_object('card',card,'score',1));
    begin
      perform public.delayed_sealed_commit(child,person,rev,jsonb_set(s,'{board,card,ball}','null'),'action',ms,false,req,fp);
      raise exception 'inconsistent ball accepted';
    exception when others then if sqlerrm<>'links:invalid_stroke' then raise;end if;end;
    result:=public.delayed_sealed_commit(child,person,rev,s,'action',ms,false,req,fp);
    perform pg_temp.links_ok(result->>'outcome'='committed' and result#>'{record,state,board,card}'=card,'atomic stroke');
    perform pg_temp.links_ok(public.delayed_sealed_commit(child,person,rev,s,'action',ms,false,req,fp)->>'outcome'='duplicate','duplicate stroke');
    raise exception sqlstate 'PT001';
  exception when sqlstate 'PT001' then null;end;`)
}
console.log("begin; set local lock_timeout='1500ms'; set local statement_timeout='30s';")
const putting=process.argv.includes('--putting')
const spin=putting||process.argv.includes('--spin')
if(spin||process.argv.includes('--wind')){
  assert(!disc&&process.argv.includes('--atomic'))
  if(process.argv.includes('--candidate'))console.log(readFileSync(putting?
    'supabase/migrations/20261229033651_links_putting_break.sql':spin?
    'supabase/migrations/20261229005715_links_spin.sql':'supabase/migrations/20261227230518_links_wind_elevation.sql','utf8'))
  console.log(`do $pin$ begin
    if exists(select from information_schema.columns where table_schema='private' and table_name='links_admission' and column_name='ball_spin')
    then update private.links_admission set ball_spin=false where singleton; end if;
    if exists(select from information_schema.columns where table_schema='private' and table_name='links_admission' and column_name='putting_break')
    then update private.links_admission set putting_break=false where singleton; end if;
  end $pin$;`)
  console.log(`
    update private.links_admission set wind_elevation=false,terrain_flight=true where singleton;
    do $weather$
    declare previous jsonb:=private.links_new_flight(); current_flight jsonb; invalid jsonb;
    begin
      update private.links_admission set wind_elevation=true where singleton;
      current_flight:=private.links_new_flight();
      if previous#>>'{flight,version}' is distinct from 'terrain/2'
        or current_flight#>>'{flight,version}' is distinct from 'terrain/3'
        or private.links_saved_flight(previous) is distinct from previous
        or private.links_saved_flight(current_flight) is distinct from current_flight
        or private.links_saved_flight('{}') is distinct from '{}'::jsonb
        or has_function_privilege('authenticated','private.links_new_flight()','execute')
        or has_function_privilege('authenticated','private.links_saved_flight(jsonb)','execute')
      then raise exception 'Links admission or recovery changed'; end if;
      foreach invalid in array array[
        jsonb_set(current_flight,'{flight,version}','"terrain/6"'),
        current_flight #- '{flight,seed}',current_flight #- '{flight,version}',
        jsonb_set(current_flight,'{flight,mph}','20')
      ] loop
        begin
          perform private.links_saved_flight(invalid);
          raise exception 'Forged flight accepted';
        exception when others then if sqlerrm<>'links:flight' then raise;end if;end;
      end loop;
    end $weather$;
  `)
  assert.equal(sql.split("'terrain/2'").length,4)
  if(spin)console.log(`
    do $spin$
    declare saved jsonb:=private.links_new_flight(); fresh jsonb;
    begin
      update private.links_admission set ball_spin=true where singleton;
      fresh:=private.links_new_flight();
      if fresh#>>'{flight,version}' is distinct from 'terrain/4'
        or saved#>>'{flight,version}' is distinct from 'terrain/3'
        or private.links_saved_flight(saved) is distinct from saved
        or private.links_saved_flight(fresh) is distinct from fresh
        or private.links_saved_flight(jsonb_set(saved,'{flight,version}','"terrain/2"'))#>>'{flight,version}' is distinct from 'terrain/2'
      then raise exception 'spin admission changed existing flights'; end if;
    end $spin$;
  `)
  if(putting)console.log(`
    do $putting$
    declare saved jsonb:=private.links_new_flight(); fresh jsonb;
    begin
      update private.links_admission set putting_break=true where singleton;
      fresh:=private.links_new_flight();
      if fresh#>>'{flight,version}' is distinct from 'terrain/5'
        or saved#>>'{flight,version}' is distinct from 'terrain/4'
        or private.links_saved_flight(saved) is distinct from saved
        or private.links_saved_flight(fresh) is distinct from fresh
      then raise exception 'putting admission changed existing flights'; end if;
    end $putting$;
  `)
  sql=sql.replaceAll("'terrain/2'",putting?"'terrain/5'":spin?"'terrain/4'":"'terrain/3'")
}
console.log(sql)
console.log("rollback; select 'PASS' as shot_integrity, count(*) as leaked_users from public.profiles where username like 'Links proof %';")
