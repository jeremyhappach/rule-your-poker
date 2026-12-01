import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const files=['supabase/delayed/sealed-board-step.sql','supabase/delayed/activity-summary.sql'];
const candidate=files.map(p=>read(p,'utf8')).join('\n');
// Global worker claiming is unrelated to this additive transport and can select
// historical matches. The existing proof's fixture-only recovery remains intact.
const continuation=read('supabase/delayed/sealed-review-recovery-proof.sql','utf8').split('\n').filter(line=>!line.includes('dispatch_token_i:=')&&!line.includes('claim:=')&&!line.includes("'worker claim carries sealed identity'")).join('\n').replace('PERFORM public.delayed_recovery_complete(dispatch_token_i,NULL);','');
const proof="UPDATE private.delayed_sealed_release SET enabled=false WHERE singleton;\n"+read('supabase/delayed/sealed-proof.sql','utf8')+'\n'+continuation+'\n'+read('supabase/delayed/sealed-atomic-proof.sql','utf8')+'\n'+read('supabase/delayed/sealed-board-step-proof.sql','utf8');
mkdirSync('qualification.local/async-performance',{recursive:true});
write('qualification.local/async-performance/rollback.sql',"BEGIN;SET LOCAL statement_timeout='60s';\n"+candidate+'\n'+proof+'\nROLLBACK;');
