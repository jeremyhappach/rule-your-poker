import {connect} from '../quintzee/database.mjs';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const database='drop357_async_race_'+Date.now(),root=await connect('postgres');
await root.query('CREATE DATABASE '+database+' TEMPLATE async_sealed_race_1795896523617');await root.end();
const db=await connect(database),peer=await connect(database);
const rpc=c=>async(name,args)=>{const fields=Object.entries(args);return (await c.query('SELECT public.'+name+'('+fields.map(([key],i)=>key+'=>$'+(i+1)).join(',')+') value',fields.map(([,v])=>v))).rows[0].value;};
const aRpc=rpc(db),bRpc=rpc(peer),checks=[];
try{
 for(const f of JSON.parse(read('dev/async-combined/round-flow-race-preimages.json','utf8')))await db.query(f.definition);
 await db.query(read('supabase/migrations/20261202221343_kid_account_access.sql','utf8').split('CREATE FUNCTION private.require_kid_arcade')[0]);
 for(const f of JSON.parse(read('dev/drop357/async-lock-preimages.json','utf8')))await db.query(f.definition);
 const defs=JSON.parse(read('dev/drop357/async-preimages.json','utf8'));
 for(const name of ['private.delayed_sealed_board','private.delayed_sealed_board_transition','public.delayed_sealed_board_step','private.delayed_record_outcome'])await db.query(defs.find(f=>f.name===name).definition);
 const candidate=read('supabase/drop357/async.sql','utf8');
 await db.query(read('supabase/drop357/async-core.sql','utf8'));
 await db.query("ALTER TABLE private.delayed_children DROP CONSTRAINT delayed_children_game_type_check;ALTER TABLE private.delayed_children ADD CONSTRAINT delayed_children_game_type_check CHECK(game_type IN('357-drop','run21','tri-towers','boxdrop','quintzee','take-two','crib-lab','chucky-showdown','mega-card-golf','ptown-words','five-alive','chess'))");
 for(const name of ['private.delayed_sealed_board','private.delayed_sealed_board_transition','public.delayed_sealed_board_step']){
  const start=candidate.indexOf('CREATE OR REPLACE FUNCTION '+name+'('),end=candidate.indexOf('$function$',candidate.indexOf('$function$',start)+10);
  await db.query(candidate.slice(start,end+10));
 }
 // The disposable template predates the unrelated Originals view helpers.
 // Preserve that template's other-game reader; the new Drop projection is exact.
 const reader=(await db.query("SELECT pg_get_functiondef('private.delayed_review_board(text,jsonb)'::regprocedure) definition")).rows[0].definition;
 await db.query(reader.replace("SELECT CASE game WHEN 'run21'","SELECT CASE game WHEN '357-drop' THEN private.delayed_drop357_visible(b) WHEN 'run21'"));
 const setup=read('supabase/delayed/sealed-proof.sql','utf8').split('\nDO $$')[0];await db.query(setup);
 let helpers=read('supabase/drop357/async-proof.sql','utf8');helpers=helpers.slice(helpers.indexOf('CREATE FUNCTION pg_temp.drop_command'),helpers.indexOf('\nDO $$'));
 helpers=helpers.replace('reply:=public.delayed_sealed_board_step(child,who,request,',`IF current_setting('drop357.prepare',true)='true' AND (private.delayed_sealed_board_transition(r,intent)->>'advanced')::boolean THEN
   INSERT INTO prepared VALUES(jsonb_build_object('p_child',child,'p_actor',who,'p_request',request,'p_revision',r->'revision','p_segment',r->'segment','p_intent',intent));
   RETURN NULL;
  END IF;
  reply:=public.delayed_sealed_board_step(child,who,request,`);
 helpers=helpers.replace('FOR n IN 1..20 LOOP','FOR n IN 1..20 LOOP\n   EXIT WHEN EXISTS(SELECT FROM prepared);');
 helpers=helpers.replace("PERFORM pg_temp.sealed_assert((SELECT EXISTS(SELECT FROM jsonb_array_elements(state->'attempts')", "PERFORM pg_temp.sealed_assert(EXISTS(SELECT FROM prepared) OR (SELECT EXISTS(SELECT FROM jsonb_array_elements(state->'attempts')");
 await db.query('CREATE TEMP TABLE prepared(args jsonb)');await db.query(helpers);
 for(const real of [false,true]){
  const actors=(await db.query('SELECT a,b FROM sealed_actors')).rows[0],a=actors.a,b=actors.b,id=randomUUID(),child=randomUUID();
  const cfg=(await db.query('SELECT private.drop357_v7_rules() rules')).rows[0].rules;
  await db.query("INSERT INTO private.delayed_matches(id,organizer,opponent,real_money,status,offer,offer_hash,policy_version,accepted_at) VALUES($1,$2,$3,$4,'active',$5::jsonb,md5(($5::jsonb)::text),'delayed/sealed/1',clock_timestamp())",[id,a,b,real,JSON.stringify([{game:'357-drop',stake:3,config:cfg}])]);
  await db.query("INSERT INTO private.delayed_children(id,match_id,ordinal,game_type,stake,config,starter,actor,segment,revision,available_at) VALUES($1,$2,1,'357-drop',3,$3,$4,$4,1,1,clock_timestamp())",[child,id,cfg,a]);
  await db.query('UPDATE private.delayed_children c SET state=private.delayed_sealed_initial(c,m) FROM private.delayed_matches m WHERE c.id=$1 AND m.id=c.match_id',[child]);
  for(let round=1;round<=2;round++)for(const actor of [a,b])await db.query('SELECT pg_temp.drop_round($1,$2,true)',[child,actor]);
  await db.query("SELECT set_config('drop357.prepare','true',false)");
  const commands=[];
  for(const actor of [a,b]){await db.query('TRUNCATE prepared');await db.query('SELECT pg_temp.drop_round($1,$2,true)',[child,actor]);commands.push((await db.query('SELECT args FROM prepared')).rows[0].args);}
  await db.query("SELECT set_config('drop357.prepare','false',false)");await db.query('TRUNCATE prepared');
  const results=await Promise.all([aRpc('delayed_sealed_board_step',commands[0]),bRpc('delayed_sealed_board_step',commands[1])]);
  assert(results.every(r=>!r.error));
  const state=(await db.query('SELECT state,terminal FROM private.delayed_children WHERE id=$1',[child])).rows[0];assert(state.terminal);assert.equal(state.state.attempts.length,6);
  await db.query('SELECT pg_temp.sealed_finance($1,$2)',[id,real]);
  const finance=async()=>JSON.stringify((await db.query("SELECT (SELECT to_jsonb(s) FROM private.delayed_settlements s WHERE match_id=$1) receipt,(SELECT jsonb_agg(p ORDER BY id) FROM public.players p WHERE game_id=$1) chips,(SELECT jsonb_agg(p ORDER BY id) FROM public.player_transactions p WHERE source_game_id=$1) postings,(SELECT jsonb_agg(p ORDER BY id) FROM public.gameplay_transfer_batches p WHERE game_id=$1) batches",[id])).rows[0]);
  const before=await finance();await Promise.all([aRpc('delayed_sealed_board_step',commands[0]),bRpc('delayed_sealed_board_step',commands[0])]);
  assert.equal(await finance(),before);assert.deepEqual((await db.query('SELECT state FROM private.delayed_children WHERE id=$1',[child])).rows[0].state,state.state);
  checks.push({real,simultaneousFinalSubmissions:true,duplicateRace:true,lateReplay:true,canonicalFinancialProof:true});
 }
 write('qualification.local/drop357-async/races.json',JSON.stringify({database,checks},null,2));console.log('PASS independent-connection final submissions, duplicate race, late replay and canonical balances in both money modes');
}finally{await db.end();await peer.end();}
