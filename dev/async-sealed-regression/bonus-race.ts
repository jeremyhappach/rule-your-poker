import {connect} from '../async-words/local.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {sealedOperation,recoverSealed} from '../../server/delayed/sealed';
const {database}=JSON.parse(readFileSync('qualification.local/async-sealed-regression/local-context.json','utf8'));
if(!/^async_sealed_race_\d+$/.test(database))throw Error('Disposable database required');
const db=await connect(database),peer=await connect(database),a=randomUUID(),b=randomUUID(),id=randomUUID(),child=randomUUID();
const rpc=(client:any)=>async(name:string,args:any)=>{const entries=Object.entries(args);return(await client.query('SELECT public.'+name+'('+entries.map(([key],i)=>key+'=>$'+(i+1)).join(',')+') value',entries.map(([,v])=>v))).rows[0].value;};
const ra=rpc(db),rb=rpc(peer),load=(actor:string)=>ra('delayed_sealed_load',{p_child:child,p_actor:actor});
const cfg={rounds:2,introMs:2500,readyMs:30000,version:'quintzee/3',resultMs:9000,speedMin:100,maxRounds:3,clearBonus:35,durationMs:240000,speedRange:200,upperBonus:35,baseCountMs:600,bonusThreshold:80000,upperThreshold:63,upperCelebrationMs:1500};
try{
 for(const actor of[a,b]){await db.query('INSERT INTO auth.users(id) VALUES($1)',[actor]);await db.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[actor]);await db.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Bonus race fixture',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[actor]);}
 const offer=[{game:'quintzee',stake:3,config:cfg}];
 await db.query("INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,policy_version,accepted_at) VALUES($1,$2,$3,true,'active',$4::jsonb,md5(($4::jsonb)::text),'delayed/sealed/1',clock_timestamp())",[id,a,b,JSON.stringify(offer)]);
 await db.query("INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config,starter,actor,segment,revision,available_at) VALUES($1,$2,1,'quintzee',3,$3,$4,$4,1,1,clock_timestamp()-interval '1 hour')",[child,id,cfg,a]);
 await db.query('UPDATE private.delayed_children c SET state=private.delayed_sealed_initial(c,m) FROM private.delayed_matches m WHERE c.id=$1 AND m.id=c.match_id',[child]);
 let r=await load(b),s=r.state;const at=Date.now()-1000;
 const attempts=[{actor:a,round:1,score:50000,at,board:{}},{actor:b,round:1,score:1000,at,board:{}},{actor:a,round:2,score:50000,at,board:{}}];
 await db.query("UPDATE private.delayed_children SET state=jsonb_set(state||jsonb_build_object('round',2,'attempts',$2::jsonb,'totals',$3::jsonb),ARRAY['parts',$4,'submitted'],'true') WHERE id=$1",[child,JSON.stringify(attempts),JSON.stringify({[a]:100000,[b]:1000}),a]);
 r=await load(b);s={...r.state,attempts:[...attempts,{actor:b,round:2,score:1000,at,board:{}}]};
 const fingerprint={child,revision:r.revision,segment:r.segment,intent:{type:'take_score'}};
 await ra('delayed_sealed_commit',{p_child:child,p_actor:b,p_revision:r.revision,p_state:s,p_event:'action',p_at:at,p_advanced:true,p_request:randomUUID(),p_fingerprint:fingerprint});
 r=await load(a);assert.equal(r.terminal,true);assert.equal(r.bonusAvailable,true);
 const financial=async()=>JSON.stringify((await db.query("SELECT (SELECT to_jsonb(x) FROM private.delayed_settlements x WHERE match_id=$1) receipt,(SELECT jsonb_agg(x ORDER BY id) FROM public.player_transactions x WHERE source_game_id=$1) postings,(SELECT jsonb_agg(x ORDER BY id) FROM public.gameplay_transfer_batches x WHERE game_id=$1) batches",[id])).rows[0]);
 const before=await financial(),command={op:'action',childId:child,revision:r.revision,segment:r.segment,requestId:randomUUID(),intent:{type:'bonus_play'}};
 const views=await Promise.all([sealedOperation(ra,a,command),sealedOperation(rb,a,command)]);assert(views.every(v=>v.terminal&&v.bonusAvailable));assert.equal(await financial(),before);
 r=await load(a);await sealedOperation(ra,a,{op:'action',childId:child,revision:r.revision,segment:r.segment,requestId:randomUUID(),intent:{type:'start'}});
 // Expire the persisted board in the synthetic fixture; run the actual worker adapter.
 await db.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp()-interval '1 second')*1000)::bigint)) WHERE id=$1",[child,a]);
 const record=(await db.query('SELECT private.delayed_child_record(c) r FROM private.delayed_children c WHERE id=$1',[child])).rows[0].r;
 await Promise.all([recoverSealed(ra,{...record,sealed:true}),recoverSealed(rb,{...record,sealed:true})]);
 r=await load(a);assert.equal(r.terminal,true);assert.equal(r.bonusAvailable,false);assert.equal(r.state.attempts.at(-1).nonCompetitive,true);assert.equal(await financial(),before);
 writeFileSync('qualification.local/async-sealed-regression/bonus-race.json',JSON.stringify({passed:true,checks:['immediate settlement','concurrent bonus Play duplicate','actual bonus start and concurrent worker completion','frozen financial receipt, postings and transfer batch']}));
 console.log('PASS bonus race: immediate settlement, duplicate Play, actual bonus start, concurrent recovery, unchanged financial records');
}finally{await db.end();await peer.end();}
