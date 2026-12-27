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
console.log("begin; set local lock_timeout='1500ms'; set local statement_timeout='30s';")
console.log(sql)
console.log("rollback; select 'PASS' as shot_integrity, count(*) as leaked_users from public.profiles where username like 'Links proof %';")
