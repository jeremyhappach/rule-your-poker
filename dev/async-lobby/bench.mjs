import {baseline} from './baseline.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {connect} from '../async-words/local.mjs';
const file=p=>readFileSync(p,'utf8');
const candidate='supabase/migrations/20261211010000_async_lobby_cards.sql';
const db=await connect('p1_lobby_6e72');
const q=async(sql,args)=>(await db.query(sql,args)).rows;
const one=async(sql,args)=>(await q(sql,args))[0].v;
try{
 await q('begin');await q(baseline);
 const viewers=await q('select organizer id from private.delayed_matches union select opponent from private.delayed_matches');
 const snapshot=async()=>{
  const out=[];
  for(const {id} of viewers){
   await q("select set_config('request.jwt.claim.sub',$1,true)",[id]);
   const lobby=await one('select public.delayed_lobby() v');
   out.push([lobby.badge.count,lobby.matches.map(m=>[m.id,m.status,m.revision,m.realMoney,m.held,m.completed,m.invitationExpiresAt,m.attention,m.players.sort((a,b)=>a.id.localeCompare(b.id)),
    m.lineup.map(c=>[c.id,c.game,c.ordinal,c.terminal,c.actor,!!c.untimed,!!c.bonusAvailable,c.playableDeadline,c.opponentPlayableDeadline,c.viewed,
     m.status==='active'&&!m.held&&!c.terminal&&!!c.opponentPlayable])])]);
  }
  return out;
 };
 const original=await snapshot();await q(file(candidate));assert.deepEqual(await snapshot(),original);
 console.log('Equivalent existing fixture viewers',viewers.length);
 await q('rollback');
 for(const size of process.env.PROOF_ONLY?[100]:[100,1000,10000]){
  await q('begin');
  await q(baseline);
  await q("set local fixture.size='"+size+"'");
  await q(file('dev/async-lobby/fixture.sql'));
  for(const phase of ['before','after']){
   if(phase==='after'){await q(file(candidate));await q(file(candidate));}
   if(process.env.PROOF_ONLY)continue;
   const data=await one('select public.delayed_lobby() v');
   assert.equal(data.matches.length,5);assert.equal(data.badge.count,3);
   const times=[];
   if(phase==='before')console.log('Attention alone ms',(await onePlan('select * from private.async_match_attention(auth.uid())'))['Execution Time']);
   for(let i=0;i<5;i++)times.push((await onePlan('select public.delayed_lobby()'))['Execution Time']);
   const bytes=Buffer.byteLength(JSON.stringify(data));
   console.log({size,phase,bytes,times});
   const body=await one("select prosrc v from pg_proc where oid='public.delayed_lobby()'::regprocedure");
   writeFileSync('qualification.local/plan-'+phase+size+'.json',JSON.stringify(await onePlan(body),null,2));
   writeFileSync('qualification.local/'+phase+size+'.json',JSON.stringify({data,times,bytes}));
  }
  await verify(size);
  await q('rollback');
 }
}finally{await db.query('rollback');await db.end();}
async function onePlan(sql){return (await q('explain(analyze,buffers,format json) '+sql))[0]['QUERY PLAN'][0];}
async function verify(size){
 const sql='select public.delayed_archive_page(auth.uid(),$1,$2) v';
 const expected=(await q('select m.id from sample s join private.delayed_matches m using(id) where i>0 order by m.settled_at desc,m.id desc')).map(r=>r.id);
 const ids=[];let cursor=[null,null];
 do{
  const page=await one(sql,cursor);
  assert.equal(page.rows.length,Math.min(20,size-ids.length));
  if(!ids.length)console.log('Archive bytes',Buffer.byteLength(JSON.stringify(page)),'ms',(await onePlan('select public.delayed_archive_page(auth.uid(),null,null)'))['Execution Time']);
  assert.ok(page.rows.every(r=>r.lineup[0].game==='run21'&&r.net===0));
  ids.push(...page.rows.map(r=>r.id));
  const last=page.rows.at(-1);cursor=[last.completedAt,last.id];
  assert.equal(page.more,ids.length<size);
 }while(ids.length<size);
 assert.deepEqual(ids,expected);
 assert.equal(await one("select has_function_privilege('anon','public.delayed_archive_page(uuid,timestamptz,uuid)','execute') v"),false);
 assert.deepEqual(await one("select public.delayed_archive_page(gen_random_uuid(),null,null) v"),{rows:[],more:false});
 console.log('Verified ordered archive',size);
 await q(file('dev/async-lobby/proof.sql'));
}
