// Comparable service transport cost; the 120ms delay is per SQL round trip.
import {connect} from '../async-words/local.mjs';
import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const out='qualification.local/async-performance';
await build({entryPoints:['server/arcade/service.ts'],outfile:out+'/arcade-service.mjs',bundle:true,platform:'node',format:'esm'});
const {arcadeOperation}=await import('../../'+out+'/arcade-service.mjs'),results=[];
for(const game of ['quintzee','chucky-showdown','run21']){
 const db=await connect('async_sealed_race_1795896523617'),actor=randomUUID();
 try{
  await db.query('BEGIN');await db.query('INSERT INTO auth.users(id) VALUES($1)',[actor]);await db.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[actor]);await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[actor]);
  await db.query('UPDATE private.arcade_rulesets SET enabled=true WHERE game=$1',[game]);
  await db.query('UPDATE private.arcade_recovery_state SET last_completed_at=clock_timestamp(),failure=NULL');
  let delay=0,calls=[];
  const rpc=async(name,args)=>{if(delay)await new Promise(r=>setTimeout(r,delay));calls.push(name);return (await db.query('SELECT public.'+name+'('+Object.keys(args).map((k,i)=>k+'=>$'+(i+1)).join(',')+') v',Object.values(args).map(v=>Array.isArray(v)?v:v&&typeof v==='object'?JSON.stringify(v):v))).rows[0].v;};
  const base={game,presentationVersion:game==='chucky-showdown'?3:1};let s=await arcadeOperation(rpc,actor,'Fixture',{...base,op:'start',requestId:randomUUID()});
  const load=()=>arcadeOperation(rpc,actor,'Fixture',{...base,op:'state',runId:s.id??s.runId});
  const act=intent=>arcadeOperation(rpc,actor,'Fixture',{...base,op:'action',runId:s.id??s.runId,revision:s.revision,roundId:s.view?.roundId??s.roundId,requestId:randomUUID(),intent});
  if(game==='quintzee'){s=await act({type:'start',items:[]});await new Promise(r=>setTimeout(r,2600));s=await load();}
  else if(game==='run21')await new Promise(r=>setTimeout(r,2600));
  async function measure(label,fn){calls=[];delay=120;const at=performance.now();s=await fn();results.push({game,action:label,ms:Math.round(performance.now()-at),calls:[...calls],rpcDelayMs:120});delay=0;}
  if(game==='quintzee'){
   await measure('roll',()=>act({type:'roll',items:[]}));const before=s.view.dice[0];
   await measure('held-die reroll',()=>act({type:'roll',items:[0]}));assert.equal(s.view.dice[0],before);
   await measure('score chance',()=>act({type:'score',items:[11]}));
  }else if(game==='chucky-showdown'){
   const due=s.due??s.dueAt??s.view?.due;assert(Number.isFinite(due),'Missing stored reveal deadline');
   await new Promise(r=>setTimeout(r,Math.max(0,due-Date.now()+2)));
   await measure('due reveal refresh',load);
  }else await measure('pass',()=>act({type:'pass'}));
 }catch(e){results.push({game,error:e.message,where:e.where});}
 finally{await db.query('ROLLBACK');await db.end();}
}
writeFileSync(out+'/arcade-timing.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results));
if(results.some(r=>r.error))process.exitCode=1;
