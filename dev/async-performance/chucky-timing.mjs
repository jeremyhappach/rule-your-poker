import {originalsFunctions} from './source-functions.mjs';
import {connect} from '../async-words/local.mjs';import {readFileSync as read,writeFileSync as write} from 'node:fs';import {execFileSync} from 'node:child_process';import {build} from 'esbuild';import {randomUUID} from 'node:crypto';
const out='qualification.local/async-performance',results=[];
const old=execFileSync('git',['show','413e8000d5835722f564a7659b63cb00ff312f4d:server/delayed/sealed.ts'],{encoding:'utf8'});
for(const before of [true,false]){
 await build({entryPoints:['server/delayed/service.ts'],outfile:out+'/chucky-'+before+'.mjs',bundle:true,platform:'node',format:'esm',plugins:before?[{name:'baseline',setup(b){b.onLoad({filter:/server[\\/]delayed[\\/]sealed\.ts$/},args=>({contents:old,loader:'ts',resolveDir:args.path.replace(/[\\/][^\\/]+$/,'')}));}}]:[]});
 const {delayedOperation}=await import('../../'+out+'/chucky-'+before+'.mjs');
 const db=await connect('async_sealed_race_1795896523617');
 try{await db.query('BEGIN');await db.query(read('supabase/delayed/sealed-board-step.sql','utf8'));await db.query(originalsFunctions());await db.query('ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check');
 const a=randomUUID(),b=randomUUID(),match=randomUUID(),child=randomUUID();for(const id of [a,b]){await db.query('INSERT INTO auth.users(id) VALUES($1)',[id]);await db.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[id]);await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[id]);}
 const config=(await db.query("SELECT jsonb_build_object('game',game,'ruleset',id,'gameplay',config) c FROM private.arcade_rulesets WHERE id='chucky-showdown/3'")).rows[0].c;
 await db.query("INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,policy_version,accepted_at) VALUES($1,$2,$3,false,'active',$4::jsonb,md5(($4::jsonb)::text),'delayed/sealed/1',clock_timestamp())",[match,a,b,JSON.stringify([{game:'chucky-showdown',stake:3,config}])]);
 await db.query("INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config,starter,actor,segment,revision,available_at) VALUES($1,$2,1,'chucky-showdown',3,$3,$4,$4,1,1,clock_timestamp())",[child,match,config,a]);await db.query('UPDATE private.delayed_children c SET state=private.delayed_sealed_initial(c,m) FROM private.delayed_matches m WHERE c.id=$1 AND m.id=c.match_id',[child]);
 const rpc=async(name,args)=>(await db.query('SELECT public.'+name+'('+Object.keys(args).map((k,i)=>k+'=>$'+(i+1)).join(',')+') v',Object.values(args).map(v=>Array.isArray(v)?v:v&&typeof v==='object'?JSON.stringify(v):v))).rows[0].v;
 const body={op:'state',game:'chucky-showdown',flowVersion:'delayed/sealed/1',childId:child};let s=await delayedOperation(rpc,a,body);s=await delayedOperation(rpc,a,{...body,op:'action',revision:s.revision,segment:s.segment,requestId:randomUUID(),intent:{type:'start'}});
 // Set the newly-created fixture precisely at its next persisted reveal boundary.
 for(const delay of [0,40,120]){await db.query('SAVEPOINT sample');await db.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','nextDue'],to_jsonb($3::bigint)) WHERE id=$1",[child,a,Date.now()-1]);const calls=[];const t=performance.now();s=await delayedOperation(async(name,args)=>{if(delay)await new Promise(r=>setTimeout(r,delay));calls.push(name);return rpc(name,args);},a,body);results.push({before,rpcDelay:delay,ms:Math.round(performance.now()-t),phase:s.board?.phase,calls});await db.query('ROLLBACK TO SAVEPOINT sample');}
 }finally{await db.query('ROLLBACK');await db.end();}
}
write(out+'/chucky-timing.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results));
