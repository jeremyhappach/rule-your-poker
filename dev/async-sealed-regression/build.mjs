import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base=JSON.parse(readFileSync('dev/async-sealed-regression/preimages.json','utf8'));
base['private.delayed_terms_guard']=readFileSync('dev/async-sealed-regression/terms-preimage.sql','utf8').replace(/\r\n/g,'\n');
base['private.delayed_words_recover']=JSON.parse(readFileSync('dev/async-sealed-regression/dispatch-preimage.json','utf8')).dispatch;
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing anchor: '+a);return s.replace(a,b);};
const statements=[readFileSync('supabase/delayed/sealed-rounds.sql','utf8'),`
CREATE OR REPLACE FUNCTION private.delayed_ordered_reviews(c private.delayed_children) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT private.delayed_sealed(c) OR c.game_type='five-alive' AND EXISTS(SELECT FROM private.delayed_matches m WHERE m.id=c.match_id AND m.policy_version='delayed/sealed/1')
$$;
CREATE OR REPLACE FUNCTION private.delayed_pending_round_reviews(c private.delayed_children,who uuid) RETURNS integer LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT count(*)::integer FROM private.delayed_current_review_events e WHERE e.child_id=c.id AND e.kind='attempt' AND e.actor<>who
 AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who)
 AND NOT EXISTS(SELECT FROM private.delayed_review_seen s WHERE s.event_id=e.id AND s.viewer=who)
$$;
REVOKE ALL ON FUNCTION private.delayed_ordered_reviews(private.delayed_children),private.delayed_pending_round_reviews(private.delayed_children,uuid) FROM PUBLIC,anon,authenticated,service_role;`];
const changed=new Set(['public.delayed_sealed_load','public.delayed_sealed_commit','private.delayed_sealed_record','private.delayed_sealed_eligible']);
const add=(key,fn)=>{changed.add(key);statements.push(fn(base[key]));};
add('private.delayed_terms_guard',s=>replace(s,'(OLD.terminal AND NEW IS DISTINCT FROM OLD AND NOT EXISTS',`(OLD.terminal AND NEW IS DISTINCT FROM OLD AND NOT (
 private.delayed_sealed(OLD) AND private.delayed_sealed_bonus_open(OLD,(OLD.state#>>'{competitiveResult,winner}')::uuid)
 AND NEW.state->'competitiveResult' IS NOT DISTINCT FROM OLD.state->'competitiveResult'
 AND (to_jsonb(NEW)-ARRAY['state','revision','gameplay_due_at','started_at','available_at','expires_at','last_call_at','segment']) IS NOT DISTINCT FROM (to_jsonb(OLD)-ARRAY['state','revision','gameplay_due_at','started_at','available_at','expires_at','last_call_at','segment'])
 ) AND NOT EXISTS`));
add('private.delayed_capture_reviews',s=>replace(s,"FOR a IN SELECT value FROM jsonb_array_elements(coalesce(NEW.state->'attempts','[]')) LOOP","FOR a IN SELECT value FROM jsonb_array_elements(coalesce(NEW.state->'attempts','[]')) WHERE NOT coalesce((value->>'nonCompetitive')::boolean,false) LOOP"));
add('public.delayed_home',s=>{
 s=replace(s,"player.id=who::text OR (a->>'round')::int<(c.state->>'round')::int",`player.id=who::text OR NOT coalesce((a->>'nonCompetitive')::boolean,false) AND (a->>'round')::int<(c.state->>'round')::int AND EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=player.id AND e.kind='attempt' AND e.round=(a->>'round')::int)`);
 s=replace(s,"player.id<>who::text AND (a->>'round')::int>=(c.state->>'round')::int",`player.id<>who::text AND NOT coalesce((a->>'nonCompetitive')::boolean,false) AND NOT EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=player.id AND e.kind='attempt' AND e.round=(a->>'round')::int)`);
 s=replace(s,"'flowVersion','delayed/sealed/1','playableDeadline'",`'flowVersion','delayed/sealed/1','bonusAvailable',private.delayed_sealed_bonus_open(c,who),'roundSubmitted',EXISTS(SELECT FROM jsonb_array_elements(c.state->'attempts') a WHERE a->>'actor'=who::text AND a->'round'=c.state->'round'),'roundEligible',coalesce((c.state->'required')?who::text,false),'playableDeadline'`);
 s=replace(s,"'playable',h->>'status'='active' AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,who)","'playable',(h->>'status'='active' OR private.delayed_sealed_bonus_open(c,who)) AND NOT (h->>'held')::boolean AND private.delayed_sealed_can_play(c,who)");
 s=replace(s,"WHERE e.child_id=c.id AND c.terminal AND e.kind='child'", "WHERE e.child_id=c.id AND (c.terminal AND e.kind='child' OR private.delayed_ordered_reviews(c) AND e.kind='attempt' AND e.actor<>who)");
 s=replace(s," item:=item||jsonb_build_object('reviewCount'",` IF private.delayed_ordered_reviews(c) THEN item:=item||jsonb_build_object('flowVersion','delayed/sealed/1');END IF;
 IF c.game_type='five-alive' AND private.delayed_ordered_reviews(c) THEN
  SELECT jsonb_object_agg(person,CASE WHEN person=who::text THEN (c.state#>>ARRAY['fiveAlive','sharedScores',idx::text])::bigint ELSE coalesce((SELECT sum((r->>'score')::bigint) FROM jsonb_array_elements(c.state#>ARRAY['fiveAlive','rounds',idx::text]) WITH ORDINALITY rr(r,n) WHERE EXISTS(SELECT FROM private.delayed_current_review_events e JOIN private.delayed_review_seen seen ON seen.event_id=e.id AND seen.viewer=who WHERE e.child_id=c.id AND e.actor::text=person AND e.kind='attempt' AND e.round=n)),0) END) INTO scores
  FROM (SELECT person,n-1 idx FROM jsonb_array_elements_text(c.state#>'{fiveAlive,players}') WITH ORDINALITY p(person,n)) players;
 END IF;
 item:=item||jsonb_build_object('reviewCount'`);
 return s;
});
add('public.delayed_reviews',s=>replace(s,"'terminal',c.terminal", "'orderedReviews',private.delayed_ordered_reviews(c),'bonusAvailable',private.delayed_sealed_bonus_open(c,who),'terminal',c.terminal"));
add('public.delayed_review_begin',s=>replace(s,"'elapsed',greatest(0,floor(extract(epoch FROM clock_timestamp()-started)*1000))", "'elapsed',CASE WHEN EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) THEN 0 ELSE greatest(0,floor(extract(epoch FROM clock_timestamp()-started)*1000)) END"));
add('public.delayed_review_ack',s=>replace(s,' INSERT INTO private.delayed_review_seen',` IF EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) AND EXISTS(
  SELECT FROM private.delayed_current_review_events pending WHERE pending.child_id=e.child_id AND pending.kind='attempt' AND pending.actor<>who
  AND (e.kind='child' OR pending.round<e.round) AND private.delayed_take_two_review_allowed(ROW(pending.*)::private.delayed_review_events,who)
  AND NOT EXISTS(SELECT FROM private.delayed_review_seen seen WHERE seen.event_id=pending.id AND seen.viewer=who)) THEN RAISE EXCEPTION 'delayed:pending_round_reviews';END IF;
 INSERT INTO private.delayed_review_seen`));
add('private.delayed_reviews_complete',s=>replace(s,"  AND e.kind='child'", "  AND (e.kind='child' OR e.kind='attempt' AND e.actor<>who AND EXISTS(SELECT FROM private.delayed_children c WHERE c.id=e.child_id AND private.delayed_ordered_reviews(c)) AND private.delayed_take_two_review_allowed(ROW(e.*)::private.delayed_review_events,who))"));
add('public.delayed_five_alive_review_load',s=>replace(s,"'reviewRevision'", "'orderedReviews',private.delayed_ordered_reviews(c),'reviewRevision'"));
const recovery="((NOT c.terminal AND m.status='active') OR (private.delayed_sealed(c) AND m.status IN('active','settled') AND private.delayed_sealed_bonus_open(c,(c.state#>>'{competitiveResult,winner}')::uuid)))";
add('public.delayed_recovery_claim',s=>replace(s,"NOT c.terminal AND m.status='active'",recovery));
add('private.delayed_words_recover',s=>replace(s,"m.status='active' AND NOT private.delayed_held(m.id) AND NOT c.terminal",recovery+" AND NOT private.delayed_held(m.id)"));
const guards=[...changed].map(key=>{const [schema,name]=key.split('.');const hash=createHash('md5').update(base[key]).digest('hex');return `IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='${schema}' AND p.proname='${name}') IS DISTINCT FROM '${hash}' THEN RAISE EXCEPTION 'sealed_review:preimage_changed ${key}';END IF;`;}).join('\n');
writeFileSync('supabase/delayed/sealed-review-recovery.sql',`-- New-flow correction only. No historical row mutations.\nDO $$ BEGIN\n${guards}\nEND $$;\n\n`+statements.map(s=>s.trimEnd().endsWith(';')?s:s+';').join('\n\n'));
console.log('Built guarded sealed review/bonus candidate');
