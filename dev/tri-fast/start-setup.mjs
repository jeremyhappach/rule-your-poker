import {connect} from '../async-words/local.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const c=await connect('postgres'),database='tri_fast_'+Date.now();
await c.query('CREATE DATABASE '+database+' TEMPLATE tri_fast_1796839820406');await c.end();
mkdirSync('qualification.local/tri-fast',{recursive:true});
writeFileSync('qualification.local/tri-fast/context.json',JSON.stringify({database}));
console.log(database);
