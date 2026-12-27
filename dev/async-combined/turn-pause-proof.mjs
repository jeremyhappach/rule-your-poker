import {readFileSync} from 'node:fs';
const sql = path => readFileSync('supabase/'+path+'.sql','utf8').replaceAll('\r','');
const installed = process.argv.includes('--installed');
const setup = sql('delayed/sealed-proof').split('\nDO $$')[0];
console.log([
  "BEGIN; SET LOCAL lock_timeout='8s'; SET LOCAL statement_timeout='45s';",
  installed ? '' : sql('migrations/20261227182521_async_turn_pause'),
  setup, sql('delayed/turn-pause-proof'), sql('delayed/sealed-atomic-proof'),
  sql('delayed/round-flow-proof'), 'ROLLBACK;'
].join('\n'));
