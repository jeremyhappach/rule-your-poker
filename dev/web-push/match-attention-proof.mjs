import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n');
const installed=process.argv.includes('--installed');
const candidate=installed?'':read('supabase/web-push/match-attention.sql');
const sealed=read('supabase/delayed/sealed-proof.sql');
const helpers=sealed.slice(sealed.indexOf('CREATE FUNCTION pg_temp.sealed_assert'),sealed.indexOf('CREATE FUNCTION pg_temp.sealed_finance'))
 .replace(/CREATE FUNCTION pg_temp.sealed_fixture[\s\S]*?(?=CREATE FUNCTION pg_temp.sealed_empty)/,'');
// No production fixture mutation or global queue claim/sender.
const sql='BEGIN;\n'+candidate+'\n'+candidate+'\n'+helpers+'\n'
 +'UPDATE private.delayed_sealed_release SET enabled=false WHERE singleton;\n'
 +read('supabase/web-push/app-badge-proof.sql')+'\n'
 +read('supabase/web-push/match-attention-proof.sql')+'\nROLLBACK;';
mkdirSync('qualification.local/match-attention',{recursive:true});
writeFileSync('qualification.local/match-attention/'+(installed?'installed':'candidate')+'.sql',sql);
