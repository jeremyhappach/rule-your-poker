import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n');
const installed=process.argv.includes('--installed'),ddl=installed?'':read('supabase/web-push/attention-cycle.sql');
execFileSync(process.execPath,['dev/async-combined/lobby-attention-proof.mjs','--installed']);
let base=read('qualification.local/lobby-attention/installed.sql').trim().replace(/^BEGIN;/,'').replace(/ROLLBACK;$/,'');
// Bound each bonus-matrix statement instead of extending the database timeout.
const bonusStart=base.indexOf('DO $$\nDECLARE a uuid;b uuid;m uuid;child uuid;other_child');
const bonusEnd=base.indexOf('END $$;',bonusStart)+7;
if(bonusStart<0)throw Error('bonus matrix boundary changed');
const bonus=base.slice(bonusStart,bonusEnd);
base=base.slice(0,bonusStart)+[false,true].flatMap(real=>['tri-towers','quintzee','boxdrop'].flatMap(game=>
 [1,2].flatMap(winner=>['play','skip','expire'].map(choice=>'SAVEPOINT bonus_case;\n'+
 bonus.replace('ARRAY[false,true]','ARRAY['+real+']').replace("ARRAY['tri-towers','quintzee','boxdrop']","ARRAY['"+game+"']")
 .replace('winner_i IN 1..2','winner_i IN '+winner+'..'+winner).replace("ARRAY['play','skip','expire']","ARRAY['"+choice+"']")
 +'\nROLLBACK TO SAVEPOINT bonus_case;\nRELEASE SAVEPOINT bonus_case;'))
)).join('\n')+base.slice(bonusEnd);
// Extend the already-qualified completed-bonus matrix with latch assertions.
base=base.replace("PERFORM pg_temp.sealed_assert((h IS NOT NULL)=expected,'settled bonus lobby membership');",
 "PERFORM private.push_sync(parent); PERFORM pg_temp.sealed_assert((SELECT attention_active=expected FROM private.push_episodes WHERE match_id=parent AND user_id=who),'settled bonus latch parity');\n PERFORM pg_temp.sealed_assert((h IS NOT NULL)=expected,'settled bonus lobby membership');");
const proof=read('supabase/web-push/attention-cycle-proof.sql');
const helper=proof.slice(0,proof.indexOf('\nDO $$'));
const body=proof.slice(proof.indexOf('\nDO $$'));
const before=`CREATE TEMP TABLE attention_before AS SELECT
 (SELECT md5(string_agg(to_jsonb(c)::text,'' ORDER BY c.id)) FROM private.delayed_children c) children,
 (SELECT md5(string_agg(to_jsonb(m)::text,'' ORDER BY m.id)) FROM private.delayed_matches m) matches,
 (SELECT count(*) FROM private.push_events) events,
 (SELECT md5(string_agg(to_jsonb(d)::text,'' ORDER BY d.event_id,d.subscription_id)) FROM private.push_deliveries d JOIN private.push_events e ON e.id=d.event_id WHERE e.kind NOT IN('turn','result','last_call')) unrelated;
`;
const check=`DO $$BEGIN
 IF EXISTS(SELECT FROM attention_before WHERE children IS DISTINCT FROM (SELECT md5(string_agg(to_jsonb(c)::text,'' ORDER BY c.id)) FROM private.delayed_children c)
 OR matches IS DISTINCT FROM (SELECT md5(string_agg(to_jsonb(m)::text,'' ORDER BY m.id)) FROM private.delayed_matches m)
 OR events<>(SELECT count(*) FROM private.push_events)
 OR unrelated IS DISTINCT FROM (SELECT md5(string_agg(to_jsonb(d)::text,'' ORDER BY d.event_id,d.subscription_id)) FROM private.push_deliveries d JOIN private.push_events e ON e.id=d.event_id WHERE e.kind NOT IN('turn','result','last_call')))
 THEN RAISE EXCEPTION 'baseline modified gameplay, sent history, or unrelated deliveries';END IF;
 IF EXISTS(SELECT FROM private.push_deliveries d JOIN private.push_events e ON e.id=d.event_id WHERE e.kind IN('turn','result','last_call') AND d.state IN('pending','sending'))
 THEN RAISE EXCEPTION 'obsolete gameplay deliveries remain';END IF;
 END $$;
`;
const sql='BEGIN;\nSET LOCAL statement_timeout=\'25s\';\n'+before+ddl+'\n'+ddl+'\n'+check+helper+'\n'+base+'\nSET CONSTRAINTS ALL IMMEDIATE;\n'+body+'\nROLLBACK;\n';
mkdirSync('qualification.local/attention-cycle',{recursive:true});
writeFileSync('qualification.local/attention-cycle/'+(installed?'installed':'candidate')+'.sql',sql);

