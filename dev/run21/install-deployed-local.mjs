import {connect} from '../async-words/local.mjs';
import {readFileSync} from 'node:fs';
const {database}=JSON.parse(readFileSync('qualification.local/run21-fast/context.json','utf8'));
const capture=JSON.parse(readFileSync('qualification.local/run21-fast/deployed.json','utf8')),c=await connect(database);
const ident=s=>'"'+s.replaceAll('"','""')+'"';
try{
 await c.query('BEGIN');await c.query('SET LOCAL check_function_bodies=off');
 for(const table of [...new Set(capture.columns.map(x=>x.table))]){
  const columns=capture.columns.filter(x=>x.table===table).sort((a,b)=>a.position-b.position);
  const exists=(await c.query("SELECT to_regclass($1) v",['private.'+table])).rows[0].v;
  if(!exists)await c.query('CREATE TABLE private.'+ident(table)+' ('+columns.map(x=>ident(x.name)+' '+x.type+(x.default?' DEFAULT '+x.default:'')+(x.notnull?' NOT NULL':'')).join(',')+')');
  else for(const col of columns){
   await c.query('ALTER TABLE private.'+ident(table)+' ADD COLUMN IF NOT EXISTS '+ident(col.name)+' '+col.type+(col.default?' DEFAULT '+col.default:''));
   if(col.default)await c.query('ALTER TABLE private.'+ident(table)+' ALTER COLUMN '+ident(col.name)+' SET DEFAULT '+col.default);
  }
 }
 for(const constraint of [...capture.constraints].sort((a,b)=>Number(a.definition.startsWith('FOREIGN'))-Number(b.definition.startsWith('FOREIGN')))){
  const exists=(await c.query("SELECT 1 FROM pg_constraint WHERE conrelid=$1::regclass AND conname=$2",['private.'+constraint.table,constraint.name])).rowCount;
  if(!exists)await c.query('ALTER TABLE private.'+ident(constraint.table)+' ADD CONSTRAINT '+ident(constraint.name)+' '+constraint.definition);
 }
 for(const f of capture.functions){
  await c.query(f.definition);
  const signature=f.name+'('+f.identity+')';
  await c.query('REVOKE ALL ON FUNCTION '+signature+' FROM PUBLIC,anon,authenticated,service_role');
  for(const role of ['authenticated','service_role'])if(f.acl?.some(x=>x.startsWith(role+'=X/')))await c.query('GRANT EXECUTE ON FUNCTION '+signature+' TO '+role);
 }
 for(const trigger of capture.triggers){await c.query('DROP TRIGGER IF EXISTS '+ident(trigger.name)+' ON '+trigger.table);await c.query(trigger.definition);}
 await c.query('COMMIT');console.log('Current deployed Run21 tables, functions and triggers installed in isolated clone only.');
}catch(e){await c.query('ROLLBACK');throw e;}finally{await c.end();}
