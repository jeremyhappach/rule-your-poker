import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {c,rpc} from './proof';
import {allModes} from './admin-proof';
const sql=readFileSync('supabase/tri-towers/start-stock.sql','utf8').replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');
async function startProof(){
 const rules=(await c.query("SELECT private.tri_towers_rules() r")).rows[0].r;
 const initial=await rpc('delayed_tri_core',{p_operation:'deal',p_config:rules,p_score:1234,p_at:1000000});
 const ready=await rpc('delayed_tri_core',{p_operation:'reduce',p_board:initial,p_action:'tick',p_at:1002500});
 const started=await rpc('delayed_tri_core',{p_operation:'reduce',p_board:ready,p_action:'draw',p_at:1003000});
 assert.equal(started.phase,'playing');assert.equal(started.deadline,1003000+rules.stageMs);
 for(const key of ['deck','cursor','waste','score','removed','run'])assert.deepEqual(started[key],ready[key],key);
 const drawn=await rpc('delayed_tri_core',{p_operation:'reduce',p_board:started,p_action:'draw',p_at:1004000});
 assert.equal(drawn.cursor,ready.cursor+1);assert.equal(drawn.waste,ready.deck[ready.cursor]);assert.equal(drawn.score,Math.max(0,1234-rules.drawPenalty));
 const expired=await rpc('delayed_tri_core',{p_operation:'reduce',p_board:ready,p_action:'draw',p_at:ready.deadline});
 assert.equal(expired.result.reason,'ready_timeout');assert.equal(expired.score,1234);assert.equal(expired.result.timeBonus,0);
 console.log('PASS first stock reveal preserves opening card, deck sequence, score and server receipt clock; late start times out');
 await allModes();
}
try{
 await c.query('BEGIN');await c.query(sql);await startProof();await c.query('ROLLBACK');
 await c.query(sql);
 await c.query('BEGIN');await startProof();await c.query('ROLLBACK');
}finally{await c.query('ROLLBACK');await c.end();}
