import {connect} from '../async-words/local.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const root=await connect('postgres'),database='tri_fast_'+Date.now(),template='tri_fast_1796852347417';
await root.query('CREATE DATABASE '+database+' TEMPLATE '+template);await root.end();
mkdirSync('qualification.local/run21-fast',{recursive:true});mkdirSync('qualification.local/tri-fast',{recursive:true});
writeFileSync('qualification.local/run21-fast/context.json',JSON.stringify({database,template}));
writeFileSync('qualification.local/tri-fast/context.json',JSON.stringify({database,template}));
console.log('Isolated qualification database',database);
