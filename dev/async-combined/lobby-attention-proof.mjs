import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n');
execFileSync(process.execPath,['dev/web-push/match-attention-proof.mjs','--installed']);
const installed=process.argv.includes('--installed'),ddl=installed?'':read('supabase/delayed/lobby-attention.sql');
const base=read('qualification.local/match-attention/installed.sql').trim().replace(/^BEGIN;/,'').replace(/ROLLBACK;$/,'');
const sealed=read('supabase/delayed/sealed-proof.sql');
const helpers=sealed.slice(0,sealed.indexOf('\nDO $$')).replaceAll('CREATE FUNCTION','CREATE OR REPLACE FUNCTION');
const recovery=read('supabase/delayed/sealed-review-recovery-proof.sql');
let bonus=recovery.slice(0,recovery.indexOf(' FOREACH real_i'))+recovery.slice(recovery.indexOf(" FOREACH real_i IN ARRAY ARRAY[false,true] LOOP FOREACH g"));
bonus=bonus.replace("  IF choice='expire' THEN",`  -- Reproduce Hap: competitive results and finale ACKed while bonus stays pending.
  PERFORM set_config('request.jwt.claim.sub',winner::text,true);
  FOR e IN SELECT id FROM private.delayed_current_review_events WHERE match_id=m AND (kind='child' OR actor<>winner)
   ORDER BY child_id,CASE WHEN kind='attempt' THEN 0 ELSE 1 END,round LOOP PERFORM public.delayed_review_ack(e.id);END LOOP;
  PERFORM public.delayed_finale_ack(m);PERFORM public.delayed_finale_ack(m);
  PERFORM pg_temp.lobby_attention_check(winner,m,true);
  PERFORM pg_temp.sealed_assert(public.delayed_home(m)->>'finaleViewed'='true','finale ACK retained');
  IF choice='expire' THEN`);
bonus=bonus.replace("   r:=public.delayed_sealed_load(child,winner,NULL,true);", "   PERFORM pg_temp.lobby_attention_check(winner,m,false);\n   r:=public.delayed_sealed_load(child,winner,NULL,true);");
bonus=bonus.replace('PERFORM pg_temp.sealed_finance(m,real_i);CONTINUE;', 'PERFORM pg_temp.sealed_finance(m,real_i);PERFORM pg_temp.lobby_attention_check(winner,m,false);CONTINUE;');
bonus=bonus.replace("'bonus Play retains only optional continuation');PERFORM", "'bonus Play retains only optional continuation');PERFORM pg_temp.lobby_attention_check(winner,m,true);PERFORM");
bonus=bonus.replace('  PERFORM pg_temp.sealed_finance(m,real_i);\n END LOOP;',`  PERFORM pg_temp.sealed_finance(m,real_i);
  PERFORM pg_temp.lobby_attention_check(winner,m,false);
  PERFORM public.delayed_sealed_commit(child,winner,(r->>'revision')::bigint,r->'state','action',at_i,false,request,fp);
  PERFORM pg_temp.lobby_attention_check(winner,m,false);
 END LOOP;`);
bonus=bonus.replace('PASS: sibling continuation, worker claims, disabled-account recovery, finale ACKs, both-player bonus play/skip','PASS: 36 settled bonus cases across Tri-Towers, Quintzee and Boxdrop; both winners and money modes; Play/completion, Skip, expiry, ACK and replay; authoritative lobby/badge parity and preserved settlement');
// The push proof flushes its deferred queue constraints. Restore the ordinary
// transaction mode before creating bonus fixtures and exercising the ledger.
const sql='BEGIN;\n'+ddl+'\n'+ddl+'\n'+base+'\nSET CONSTRAINTS ALL DEFERRED;\n'+helpers+'\n'+read('supabase/delayed/lobby-attention-proof.sql')+'\n'+bonus+'\nROLLBACK;\n';
mkdirSync('qualification.local/lobby-attention',{recursive:true});
writeFileSync('qualification.local/lobby-attention/'+(installed?'installed':'candidate')+'.sql',sql);
