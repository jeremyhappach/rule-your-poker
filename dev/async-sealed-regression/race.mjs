import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {build} from 'esbuild';
mkdirSync('qualification.local/async-sealed',{recursive:true});
write('qualification.local/async-sealed/local-context.json',read('qualification.local/async-sealed-regression/local-context.json'));
await build({entryPoints:['dev/async-sealed/concurrency-proof.ts'],outfile:'qualification.local/async-sealed/concurrency-proof.mjs',bundle:true,platform:'node',format:'esm',packages:'external'});
await import('../../qualification.local/async-sealed/concurrency-proof.mjs');
await build({entryPoints:['dev/async-sealed-regression/bonus-race.ts'],outfile:'qualification.local/async-sealed-regression/bonus-race.mjs',bundle:true,platform:'node',format:'esm',packages:'external'});
await import('../../qualification.local/async-sealed-regression/bonus-race.mjs');
