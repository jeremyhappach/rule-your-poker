import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const setup=read('supabase/delayed/sealed-proof.sql','utf8').split('\nDO $$')[0];
const installed=process.argv.includes('--installed');
const candidate=installed?'':read('supabase/drop357/async.sql','utf8');
const sql="BEGIN;\nSET LOCAL lock_timeout='2s';\nSET LOCAL statement_timeout='60s';\n"+candidate+'\n'+setup+'\n'+read('supabase/drop357/async-proof.sql','utf8')+'\n'+read('supabase/delayed/sealed-atomic-proof.sql','utf8').replaceAll("'take-two'","'357-drop'").replaceAll('pg_temp.sealed_empty(child,a)','pg_temp.drop_round(child,a,true)').replaceAll('pg_temp.sealed_empty(child,b)','pg_temp.drop_round(child,b,false)')+'\nROLLBACK;';
mkdirSync('qualification.local/drop357-async',{recursive:true});write('qualification.local/drop357-async/'+(installed?'installed':'candidate')+'.sql',sql);console.log('Prepared complete rollback proof',sql.length);
