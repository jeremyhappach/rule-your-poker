import {readFileSync as read,writeFileSync as write} from 'node:fs';
const defs=JSON.parse(read('dev/drop357/async-preimages.json','utf8'));
const get=n=>defs.find(x=>x.name===n);
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing SQL anchor '+a);return s.replace(a,b);};
const changed=[];
const change=(name,fn)=>{const d=get(name);changed.push({name,hash:d.hash,definition:fn(d.definition)});};
for(const name of ['public.delayed_create','public.delayed_respond','public.delayed_load'])change(name,s=>{
 s=s.replaceAll("'take-two','crib-lab','chucky-showdown'","'take-two','crib-lab','chucky-showdown','357-drop'");
 if(name.endsWith('delayed_create'))s=replace(s,"  WHEN 'take-two' THEN",`  WHEN '357-drop' THEN
   IF NOT EXISTS(SELECT FROM private.delayed_drop357_release WHERE singleton AND enabled AND (NOT p_real_money OR real_qualified))
    OR NOT EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   cfg:=private.drop357_v7_rules();
  WHEN 'take-two' THEN`);
 if(name.endsWith('delayed_respond'))s=replace(s,'   dealt:=NULL;',`   IF c.game_type='357-drop' AND (m.policy_version<>'delayed/sealed/1' OR c.config IS DISTINCT FROM private.drop357_v7_rules()
    OR NOT EXISTS(SELECT FROM private.delayed_drop357_release WHERE singleton AND enabled AND (NOT m.real_money OR real_qualified))) THEN RAISE EXCEPTION 'delayed:admission_closed';END IF;
   dealt:=NULL;`);
 return s;
});
change('public.delayed_capabilities',s=>replace(replace(s,' SELECT CASE WHEN',' SELECT CASE WHEN'),' FROM (SELECT private.chess_prior_delayed_capabilities() v)t',` FROM (SELECT CASE WHEN private.delayed_multi_enabled()
 AND EXISTS(SELECT FROM private.delayed_drop357_release WHERE singleton AND enabled)
 AND EXISTS(SELECT FROM private.delayed_sealed_release WHERE singleton AND enabled)
 THEN jsonb_set(base,'{games}',(base->'games')||jsonb_build_array(jsonb_build_object('id','357-drop','stake',5,'rules',private.drop357_v7_rules())))
 ELSE base END v FROM (SELECT private.chess_prior_delayed_capabilities() base) original)t`));
change('private.delayed_sealed_board',s=>replace(s," IF r->>'game_type'='tri-towers' THEN",` IF r->>'game_type'='357-drop' THEN
  RETURN public.delayed_drop357_core((r->>'id')::uuid,(r->>'actor')::uuid,operation,(s->>'round')::int,
   (s->'totals'->>(r->>'actor'))::bigint,board,intent->>'type',items,at_i);
 ELSIF r->>'game_type'='tri-towers' THEN`));
change('private.delayed_sealed_board_transition',s=>replace(s,"IF NOT((g='tri-towers'", "IF NOT((g='357-drop' AND action_i IN('place','pass','carry')) OR (g='tri-towers'"));
change('public.delayed_sealed_board_step',s=>replace(s,"NOT IN('tri-towers','quintzee','chucky-showdown')","NOT IN('tri-towers','quintzee','chucky-showdown','357-drop')"));
change('private.delayed_review_board',s=>replace(s," SELECT CASE game WHEN 'run21'", " SELECT CASE game WHEN '357-drop' THEN private.delayed_drop357_visible(b) WHEN 'run21'"));
const guards=changed.map(d=>`IF md5(pg_get_functiondef((SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname='${d.name}' AND p.prokind='f'))) IS DISTINCT FROM '${d.hash}' THEN RAISE EXCEPTION 'drop357:owner_changed ${d.name}';END IF;`).join('\n');
const sql=`-- New 357 Drop Async admission only. No historical rows or rule changes.
DO $$ BEGIN\n${guards}\nEND $$;\n`+read('supabase/drop357/async-core.sql','utf8')+`
ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check;
ALTER TABLE private.delayed_children ADD CONSTRAINT delayed_children_game_type_check CHECK(game_type IN('chess','ptown-words','run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','five-alive','357-drop'));
`+changed.map(d=>d.definition+';').join('\n');
write('supabase/drop357/async.sql',sql);console.log('Built closed-admission Async candidate',sql.length);
