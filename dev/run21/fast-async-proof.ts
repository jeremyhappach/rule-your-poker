import {c,rpc,scalar,users,actor,negative,seed,database} from './fast-proof';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {delayedOperation} from '../../server/delayed/service';
import {roundDeck} from '../../server/run21/harness';
const checks:string[]=[];const pass=(s:string)=>{checks.push(s);console.log('PASS',s);};
async function fixture(mode:string,real=false){
 await c.query("UPDATE private.delayed_sealed_release SET enabled=true;UPDATE private.delayed_release SET admission_enabled=true,real_qualified=true;UPDATE private.delayed_words_health SET enabled=true,last_tick=clock_timestamp()");
 await c.query('UPDATE private.run21_play_default SET mode=$1',[mode]);await actor(users[0]);
 const match=await rpc('delayed_create',{p_request:randomUUID(),p_opponent:users[1],p_real_money:real,p_lineup:[{game:'run21',stake:7}]});
 const hash=await scalar('SELECT offer_hash v FROM private.delayed_matches WHERE id=$1',[match]);await actor(users[1]);
 await rpc('delayed_respond',{p_match:match,p_request:randomUUID(),p_offer_hash:hash,p_action:'accept'});
 const child=await scalar('SELECT id v FROM private.delayed_children WHERE match_id=$1',[match]);
 await c.query("UPDATE private.delayed_children SET available_at=clock_timestamp()-interval '12 hours' WHERE id=$1",[child]);
 return {match,child};
}
const state=(child:string,who:string)=>delayedOperation(rpc,who,{op:'state',game:'run21',flowVersion:'delayed/sealed/1',childId:child}) as Promise<any>;
const command=(s:any,intent:any)=>({op:'action',game:'run21',flowVersion:'delayed/sealed/1',childId:s.id,segment:s.segment,revision:s.revision,requestId:randomUUID(),intent});
async function ready(child:string,who:string){
 let s=await state(child,who);
 if(!s.board){s=await delayedOperation(rpc,who,command(s,{type:'start'}));}
 const deck=await roundDeck({sessionId:s.matchId,dealerGameId:child,handNumber:s.round},child+':'+s.segment,'always_105');
 const row=await scalar('SELECT state v FROM private.delayed_children WHERE id=$1',[child]),part=row.parts[who],now=Date.now();
 part.deck=deck;part.board.current=deck.cards[0];part.board.presented=[deck.cards[0]];part.board.startedAt=now-3000;part.board.deadline=now+100000;
 await c.query('UPDATE private.delayed_children SET state=$2 WHERE id=$1',[child,JSON.stringify(row)]);
 return state(child,who);
}
async function finance(mode:string,real:boolean,tie:boolean){
 const f=await fixture(mode,real);let first:any;
 await negative(()=>state(f.child,users[2]),/not_authorized/);
 for(let round=1;round<=3;round++)for(const who of users.slice(0,2)){
  let s=await ready(f.child,who);assert.equal(s.run21Mode,mode);assert.equal(!!s.fastDeck,mode==='friendly_fast');
  await negative(()=>delayedOperation(rpc,who,command(s,{type:'place',column:99})),/invalid_action|column_locked/);
  const intents=tie||who===users[0]?[0,1,2,3,0,1,2,3,4,4,4].map(column=>({type:'place',column})):[{type:'collect'}];
  for(const intent of intents){const body={...command(s,intent),...(mode==='friendly_fast'?{fast:true,revision:s.board.revision}:{})};first??={body,who};s=await delayedOperation(rpc,who,{...body,score:999999999});
   assert.equal(s.requestId,body.requestId);assert.equal((await delayedOperation(rpc,who,body)).revision,s.revision);
  }
 }
 if(tie){
  assert.equal(await scalar('SELECT count(*)::int v FROM private.delayed_settlements WHERE match_id=$1',[f.match]),0);
  pass('Async '+mode+' tied three rounds remain unsettled and continue');
 }else{
  assert.equal(await scalar('SELECT count(*)::int v FROM private.delayed_settlements WHERE match_id=$1',[f.match]),1);
  const chips=(await c.query('SELECT user_id,chips FROM public.players WHERE game_id=$1',[f.match])).rows;
  assert.equal(Number(chips.find((p:any)=>p.user_id===users[0]).chips),7);assert.equal(Number(chips.find((p:any)=>p.user_id===users[1]).chips),-7);
  const before=await scalar('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]);
  await delayedOperation(rpc,first.who,first.body);assert.equal(await scalar('SELECT revision v FROM private.delayed_children WHERE id=$1',[f.child]),before);
  pass('Async '+mode+' '+(real?'real':'play')+': legal server replay, ignored forged score, one canonical settlement and late receipt replay');
 }
}
async function defaults(){
 await actor(users[2]);await c.query('SET LOCAL ROLE authenticated');
 for(const name of ['run21_play_default','tri_towers_play_default'])await negative(()=>rpc(name,{}),/admin_required/);
 await c.query('RESET ROLE');await c.query("INSERT INTO public.user_roles(user_id,role) VALUES($1,'admin')",[users[2]]);await actor(users[2]);await c.query('SET LOCAL ROLE authenticated');
 for(const name of ['run21_play_default','tri_towers_play_default']){
  const current=await rpc(name,{});const next=await rpc(name,{p_mode:'server_enforced',p_revision:current.revision});assert.equal(next.mode,'server_enforced');
  await negative(()=>rpc(name,{p_mode:'friendly_fast',p_revision:current.revision}),/settings_changed/);
 }
 await negative(()=>c.query('SELECT * FROM private.run21_play_default'),/permission denied/);await c.query('RESET ROLE');
 const f=await fixture('friendly_fast');await c.query("UPDATE private.run21_play_default SET mode='server_enforced'");
 await actor(users[0]);await negative(()=>rpc('delayed_create',{p_request:randomUUID(),p_opponent:users[1],p_real_money:false,p_lineup:[{game:'run21',stake:7,run21Mode:'friendly_fast'}]}),/invalid_child/);
 assert.equal(await scalar('SELECT run21_mode v FROM private.delayed_children WHERE id=$1',[f.child]),'friendly_fast');
 await negative(()=>c.query("UPDATE private.delayed_children SET run21_mode='server_enforced' WHERE id=$1",[f.child]),/immutable_mode/);
 pass('Both defaults: enabled admin-only read/write, revision CAS, private storage, frozen admissions and ignored player mode override');
}
async function timeout(mode:string){
 const f=await fixture(mode);let s=await ready(f.child,users[0]);const body=command(s,{type:'place',column:0});
 await c.query("UPDATE private.delayed_children SET state=jsonb_set(state,ARRAY['parts',$2,'board','deadline'],to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint-1)) WHERE id=$1",[f.child,users[0]]);
 await negative(()=>delayedOperation(rpc,users[0],body),/stale_action/);
 s=await state(f.child,users[0]);assert.equal(s.ownResults[0].score,0);assert.equal(s.ownResults[0].result.reason,'timeout');
 assert.equal(await scalar('SELECT count(*)::int v FROM private.delayed_commands WHERE actor=$1 AND request_id=$2',[users[0],body.requestId]),0);
 pass('Async '+mode+': deadline rejects unaccepted action; canonical timeout records zero, with no false receipt');
}
if(import.meta.main)try{
 await c.query('BEGIN');await seed();await defaults();
 for(const mode of ['server_enforced','friendly_fast']){for(const real of [false,true]){await finance(mode,real,false);await finance(mode,real,true);}await timeout(mode);}
 await c.query('ROLLBACK');writeFileSync('qualification.local/run21-fast/async.json',JSON.stringify({database,checks},null,2));
}finally{await c.query('ROLLBACK');await c.end();}
export {fixture,state,command,ready};
