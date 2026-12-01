import {connect} from '../async-words/local.mjs';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const root=await connect('postgres'),database='round_flow_race_'+Date.now();
await root.query('CREATE DATABASE '+database+' TEMPLATE async_sealed_race_1795896523617');await root.end();
const db=await connect(database),peer=await connect(database);
const rpc=client=>async(name,args)=>{const entries=Object.entries(args);return(await client.query('SELECT public.'+name+'('+entries.map(([key],i)=>key+'=>$'+(i+1)).join(',')+') value',entries.map(([,v])=>v))).rows[0].value;};
const ra=rpc(db),rb=rpc(peer),checks=[];
try{
 // Install the exact current commit/lock/settlement owners in this disposable
 // database, then the same guarded candidate used by the hosted rollback proof.
 for(const f of JSON.parse(read('dev/async-combined/round-flow-race-preimages.json','utf8')))await db.query(f.definition);
 await db.query(read('dev/async-combined/round-flow-bonus-preimage.sql','utf8').replaceAll('\r\n','\n'));
 await db.query(read('supabase/delayed/round-flow.sql','utf8'));
 for(const real of [false,true])for(const winnerFirst of [false,true]){
  const a=randomUUID(),b=randomUUID(),id=randomUUID(),child=randomUUID(),winner=winnerFirst?a:b,loser=winnerFirst?b:a;
  for(const actor of [a,b]){await db.query('INSERT INTO auth.users(id) VALUES($1)',[actor]);await db.query('UPDATE public.account_access SET enabled=true,ever_enabled=true WHERE user_id=$1',[actor]);await db.query("INSERT INTO public.profiles(id,username,is_active) VALUES($1,'Round flow race',true) ON CONFLICT(id) DO UPDATE SET is_active=true",[actor]);}
  const cfg={...JSON.parse(read('src/lib/triTowers/rules-v2.json','utf8')),version:'tri-towers/5',stages:2,bonusThreshold:80000,drawPenalty:100,maxBonusStages:1},offer=[{game:'tri-towers',stake:3,config:cfg}];
  await db.query("INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,policy_version,accepted_at) VALUES($1,$2,$3,$4,'active',$5::jsonb,md5(($5::jsonb)::text),'delayed/sealed/1',clock_timestamp())",[id,a,b,real,JSON.stringify(offer)]);
  await db.query("INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config,starter,actor,segment,revision,available_at) VALUES($1,$2,1,'tri-towers',3,$3,$4,$4,1,1,clock_timestamp()-interval '1 hour')",[child,id,cfg,a]);
  await db.query('UPDATE private.delayed_children c SET state=private.delayed_sealed_initial(c,m) FROM private.delayed_matches m WHERE c.id=$1 AND m.id=c.match_id',[child]);
  const load=actor=>ra('delayed_sealed_load',{p_child:child,p_actor:actor}),at=Date.now()-1000;
  const attempts=[{actor:winner,round:1,score:40000,at,board:{}},{actor:loser,round:1,score:39950,at,board:{}},{actor:winner,round:2,score:40000,at,board:{}}];
  await db.query("UPDATE private.delayed_children SET state=jsonb_set(state||jsonb_build_object('round',2,'attempts',$2::jsonb,'totals',$3::jsonb),ARRAY['parts',$4,'submitted'],'true') WHERE id=$1",[child,JSON.stringify(attempts),JSON.stringify({[winner]:80000,[loser]:39950}),winner]);
  let r=await load(loser);const final={p_child:child,p_actor:loser,p_revision:r.revision,p_state:{...r.state,attempts:[...attempts,{actor:loser,round:2,score:39950,at,board:{}}]},p_event:'action',p_at:at,p_advanced:true,p_request:randomUUID(),p_fingerprint:{child,revision:r.revision,segment:r.segment,intent:{type:'take_score'}}};
  const results=await Promise.all([ra('delayed_sealed_commit',final),rb('delayed_sealed_commit',final)]);
  assert.deepEqual(results.map(r=>r.outcome).sort(),['committed','duplicate']);
  const finance=async()=>JSON.stringify((await db.query("SELECT (SELECT to_jsonb(x) FROM private.delayed_settlements x WHERE match_id=$1) receipt,(SELECT jsonb_agg(x ORDER BY id) FROM public.players x WHERE game_id=$1) players,(SELECT jsonb_agg(x ORDER BY id) FROM public.player_transactions x WHERE source_game_id=$1) postings,(SELECT jsonb_agg(x ORDER BY id) FROM public.gameplay_transfer_batches x WHERE game_id=$1) batches",[id])).rows[0]);
  const before=await finance(),receipt=JSON.parse(before);assert.equal(receipt.receipt.organizer_delta,winnerFirst?3:-3);assert(receipt.players.every(p=>p.chips===(p.user_id===winner?3:-3)));
  r=await load(winner);assert(r.terminal&&r.bonusAvailable);
  const choice={p_child:child,p_actor:winner,p_revision:r.revision,p_state:r.state,p_event:'action',p_at:at,p_advanced:false,p_request:randomUUID(),p_fingerprint:{child,revision:r.revision,segment:r.segment,intent:{type:'bonus_play'}}};
  assert.deepEqual((await Promise.all([ra('delayed_sealed_commit',choice),rb('delayed_sealed_commit',choice)])).map(v=>v.outcome).sort(),['committed','duplicate']);
  r=await load(winner);const bonus={...choice,p_revision:r.revision,p_state:{...r.state,attempts:[...r.state.attempts,{actor:winner,round:3,score:-2300,at,board:{}}]},p_advanced:true,p_request:randomUUID(),p_fingerprint:{child,revision:r.revision,segment:r.segment,intent:{type:'take_score'}}};
  assert.deepEqual((await Promise.all([ra('delayed_sealed_commit',bonus),rb('delayed_sealed_commit',bonus)])).map(v=>v.outcome).sort(),['committed','duplicate']);
  await ra('delayed_sealed_commit',final);assert.equal(await finance(),before);
  assert.equal((await load(winner)).state.totals[winner],77700);
  checks.push({real,winnerFirst,passed:true});
 }
 write('qualification.local/round-flow/race.json',JSON.stringify({database,passed:true,checks},null,2));console.log('PASS four independent-connection races: final submission, bonus Play, negative completion and late replay preserve one exact payout');
}finally{await db.end();await peer.end();}
