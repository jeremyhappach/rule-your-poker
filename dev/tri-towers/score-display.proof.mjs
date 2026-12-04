import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {connect} from '../async-words/local.mjs';
// Run against a disposable local clone: node dev/tri-towers/score-display.proof.mjs <database>
if(!process.argv[2])throw Error('A disposable local database name is required');
const db=await connect(process.argv[2]);
try{
 await db.query('BEGIN');
 // For an older local clone, an explicitly supplied captured preimage restores only the inspected adapter seams.
 if(process.argv[3]){
  await db.query('SET LOCAL check_function_bodies=off');
  const {dependencies,functions}=JSON.parse(readFileSync(process.argv[3],'utf8'));
  for(const f of dependencies)await db.query(f.definition);
  for(const f of functions){await db.query(f.definition);await db.query('REVOKE ALL ON FUNCTION '+f.signature+' FROM PUBLIC,anon,authenticated,service_role');if(f.signature.startsWith('delayed_tri_core'))await db.query('GRANT EXECUTE ON FUNCTION '+f.signature+' TO service_role');}
 }
 const before=(await db.query("SELECT n.nspname,p.proname,md5(pg_get_functiondef(p.oid)) hash FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('public','private')")).rows;
 await db.query(readFileSync('supabase/tri-towers/score-display.sql','utf8'));
 await db.query(readFileSync('supabase/tri-towers/score-display.sql','utf8'));
 await db.query(readFileSync('supabase/tri-towers/score-display-proof.sql','utf8'));
 const after=(await db.query("SELECT n.nspname,p.proname,md5(pg_get_functiondef(p.oid)) hash FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('public','private')")).rows;
 const changed=after.filter(a=>!before.some(b=>a.nspname===b.nspname&&a.proname===b.proname&&a.hash===b.hash)).map(a=>a.nspname+'.'+a.proname);
 const allowed=['private.delayed_tri_display_board','public.delayed_tri_core','private.delayed_sealed_board','private.delayed_tri_transition','private.delayed_tri_project','private.delayed_review_board'];
 if(changed.some(n=>!allowed.includes(n)))throw Error('Unexpected changed owner '+changed.join(','));
 console.log(JSON.stringify({metadataProof:'PASS',idempotence:'PASS',changed,rollback:true}));
 mkdirSync('qualification.local/tri-score',{recursive:true});writeFileSync('qualification.local/tri-score/database.json',JSON.stringify({metadataProof:'PASS',changed,rollback:true},null,2));
 await db.query('ROLLBACK');
}catch(error){await db.query('ROLLBACK');throw error;}finally{await db.end();}
