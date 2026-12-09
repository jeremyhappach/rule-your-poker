import {connect} from '../async-words/local.mjs';
import {writeFileSync} from 'node:fs';
const root=await connect('postgres');
const names=(await root.query("SELECT datname FROM pg_database WHERE datname LIKE 'async_sealed_race_%' OR datname LIKE 'round_flow_%' OR datname LIKE 'drop357_async_race_%' ORDER BY oid DESC")).rows;
let found;
for(const {datname} of names){
 const c=await connect(datname);
 const checks=(await c.query("SELECT proname FROM pg_proc WHERE proname IN('delayed_sealed','delayed_sealed_commit','delayed_create','delayed_sealed_bonus_open')")).rows;
 await c.end();
 if(checks.length===4){found=datname;break;}
}
if(!found)throw Error('No qualified sealed clone');
const database='tri_fast_'+Date.now();
await root.query('CREATE DATABASE '+database+' TEMPLATE '+found);await root.end();
writeFileSync('qualification.local/tri-fast/context.json',JSON.stringify({database,template:found}));
console.log({database,template:found});
