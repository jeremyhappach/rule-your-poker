import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const parts=['core','authority','admin-preservation','service-guards'];
const candidate=parts.map(name=>read('supabase/kid-access/'+name+'.sql','utf8')).join('\n');
const proof=read('supabase/kid-access/proof.sql','utf8');
mkdirSync('dev/kid-access/evidence',{recursive:true});
write('dev/kid-access/evidence/migration.sql',candidate);
write('dev/kid-access/evidence/candidate-proof.sql',"BEGIN;\nSET LOCAL lock_timeout='3s';\nSET LOCAL statement_timeout='25s';\n"+candidate+'\n'+proof+'\nROLLBACK;');
write('dev/kid-access/evidence/installed-proof.sql','BEGIN;\n'+proof+'\nROLLBACK;');
console.log('Generated the migration and rollback-contained candidate/installed proofs.');
