import {connect} from '../async-words/local.mjs';
import {readFileSync} from 'node:fs';
const {database}=JSON.parse(readFileSync('qualification.local/tri-fast/context.json','utf8'));
if(!/^tri_fast_\d+$/.test(database))throw Error('Local candidate database required');
const c=await connect(database);
try{
 await c.query('BEGIN; SET LOCAL check_function_bodies=off');
 // Schema-only disabled gates for other games referenced by the production admission owner.
 await c.query("CREATE TABLE IF NOT EXISTS private.originals_release(game text PRIMARY KEY,async_enabled boolean DEFAULT false,async_real_qualified boolean DEFAULT false)");
 const metadata=readFileSync('supabase/migrations/20261204221447_tri_towers_score_display_metadata.sql','utf8');
 const chess=readFileSync('supabase/chess/timer-defaults.sql','utf8');
 for(const name of ['chess_play_timer_enabled','chess_has_deadline']){
  const start=chess.indexOf('CREATE FUNCTION private.'+name+'('),end=chess.indexOf('$$;',start)+3;
  await c.query(chess.slice(start,end).replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION'));
 }
 await c.query(metadata.slice(0,metadata.indexOf('CREATE OR REPLACE FUNCTION public.delayed_tri_core')));
 for(const f of JSON.parse(readFileSync('dev/tri-fast/preimages.json','utf8')).filter(f=>f.name!=='delayed_capabilities'))await c.query(f.definition);
 for(const f of JSON.parse(readFileSync('dev/tri-fast/baseline.json','utf8')))await c.query(f.definition);
 await c.query('COMMIT');
 console.log('Isolated baseline uses captured production definitions.');
}catch(e){await c.query('ROLLBACK');throw e;}finally{await c.end();}
