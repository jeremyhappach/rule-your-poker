import {connect} from '../async-words/local.mjs';
import {readFileSync} from 'node:fs';
const {database}=JSON.parse(readFileSync('qualification.local/run21-fast/context.json','utf8')),capture=JSON.parse(readFileSync('qualification.local/run21-fast/finance.json','utf8')),c=await connect(database);
try{await c.query('BEGIN');await c.query('SET LOCAL check_function_bodies=off');
const more=JSON.parse(readFileSync('qualification.local/run21-fast/finance-columns.json','utf8'));
for(const x of more.columns)await c.query('ALTER TABLE public.'+x.table+' ADD COLUMN IF NOT EXISTS '+x.name+' '+x.type+(x.default?' DEFAULT '+x.default:''));
for(const f of more.functions)await c.query(f.definition);
for(const f of capture.functions)await c.query(f.definition);
for(const t of capture.triggers){await c.query('DROP TRIGGER IF EXISTS '+t.name+' ON '+t.table);await c.query(t.definition);}
await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{await c.end();}
