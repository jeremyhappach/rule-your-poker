import {describe,it,expect} from 'vitest';
import {sealHole,replaySteps} from '../../../server/megaCardGolf/fast';
import {megaOperation} from '../../../server/megaCardGolf/service';
import {megaLiveOperation} from '../../../server/megaCardGolf/multiplayer';
import {project,transition} from '../../../server/delayed/adapter';
import {openHole,predictStep,type MegaSteps} from './fast';
import {INITIAL_COURSES,MEGA_ANYTIME_STAND_PAT_RULESET} from './config';
import {receivePresentation,reconcilePrediction} from './presentation';
import {applyIntent,createRun,projectRun,recoverRun,type Intent} from './engine';

const id=crypto.randomUUID(),user=crypto.randomUUID(),other=crypto.randomUUID();
const decks=Array.from({length:3},(_,hole)=>Array.from({length:52},(_,i)=>(i+hole)%52));
const make=(index=0)=>createRun(id,user,{...INITIAL_COURSES[index],holes:3},decks,100,MEGA_ANYTIME_STAND_PAT_RULESET);
const actions:Intent[]=[{type:'open',indices:[0]},{type:'open',indices:[1]},{type:'draw'},
 {type:'replace',index:4},{type:'draw'},{type:'discard'},{type:'draw'},{type:'stand-pat'}];
const steps:MegaSteps={type:'mega_steps',from:0,hole:1,actions};
describe('one-hole encrypted Fast transport',()=>{
 it.each([1,3])('uses the verified timeout over %i unconfirmed moves',count=>{
  const run=make(),base=projectRun(run,100);
  const predicted=actions.slice(0,count).reduce((v,i)=>predictStep(v,decks[0],i,110),base);
  const timeout=projectRun(recoverRun(run,run.deadline),run.deadline);
  const next=receivePresentation(reconcilePrediction({latest:predicted,events:[]},base,timeout),timeout,120);
  expect(next.latest).toBe(timeout);
  expect(next.events.map(e=>e.kind)).toEqual(['scoring']);
  expect(next.latest?.results[0].reason).toBe('timeout');
 });
 it.each([0,1,2])('replays exactly the frozen rules and signed scores on course %i',async index=>{
  const run=make(index),view=projectRun(run,100),sealed=(await sealHole(run,user,100))!;
  if('cached' in sealed)throw Error('Missing initial encrypted deal');
  expect(JSON.stringify(sealed)).not.toContain(JSON.stringify(decks[0]));
  expect(view).not.toHaveProperty('decks');
  const deck=await openHole(sealed,view,user);
  expect(deck).toEqual(decks[0]);
  await expect(openHole(sealed,view,other)).rejects.toThrow();
  await expect(openHole(sealed,{...view,hole:2},user)).rejects.toThrow();
  await expect(openHole({...sealed,ciphertext:'AAAA'},view,user)).rejects.toThrow();
  const local=actions.reduce((v,i)=>predictStep(v,deck,i,110),view);
  const server=replaySteps(run,steps,110,true);
  expect(local).toEqual(projectRun(server,110));
  expect(server).toEqual(actions.reduce((v,i)=>applyIntent(v,i,110),run));
  expect(await sealHole(server,user,111)).toBeUndefined();
 });
 it('rejects old games, mixed holes, illegal or late moves and repeated suffixes',()=>{
  const run=make();
  for(const invalid of [{...steps,from:1},{...steps,hole:2},{...steps,actions:[{type:'tick'}]},
   {...steps,actions:[...actions,{type:'draw'}]},{...steps,actions:[{type:'abandon'}]},
   {...steps,actions:[{type:'open',indices:[0]},{type:'open',indices:[0]}]}])
   expect(()=>replaySteps(run,invalid as MegaSteps,101,true)).toThrow();
  expect(()=>replaySteps(run,steps,101,false)).toThrow();
  expect(()=>replaySteps(run,steps,run.deadline,true)).toThrow();
  const moved=replaySteps(run,{...steps,actions:actions.slice(0,2)},101,true);
  expect(()=>replaySteps(moved,steps,102,true)).toThrow();
  expect(run.revision).toBe(0);
 });
 it('scope limits Live disclosure and verifies one batch in the existing commit',async()=>{
  const row:any={dealer_game_id:id,round_id:'r',viewer:user,mega_fast:true,server_at:101,revision:7,paused_at:null,financial:{},
   state:{identity:{roundId:'r'},phase:'playing',hole:1,turnIndex:0,players:[{id:user,userId:user},{id:other,userId:other}],board:make(),deadline:300100,results:[],scores:{}}};
  let commits=0;
  const rpc=async(name:string,p:any)=>{
   if(name==='mega_live_load')return row;
   expect(name).toBe('mega_live_commit');commits++;return {outcome:'committed',record:{...row,state:p.p_state,revision:8}};
  };
  const read={op:'state',matchId:id};
  expect((await megaLiveOperation(rpc,user,read)).megaFast).toBeDefined();
  row.viewer=other;expect((await megaLiveOperation(rpc,other,read)).megaFast).toBeUndefined();
  row.viewer=user;row.mega_fast=false;expect((await megaLiveOperation(rpc,user,read)).megaFast).toBeUndefined();
  row.mega_fast=true;row.paused_at=99;expect((await megaLiveOperation(rpc,user,read)).megaFast).toBeUndefined();
  row.paused_at=null;
  const v=await megaLiveOperation(rpc,user,{...read,op:'action',requestId:crypto.randomUUID(),revision:7,scope:'r:1:0',intent:{...steps,actions:actions.slice(0,4)}});
  expect(v.board?.cards[4]).toBe(6);expect(commits).toBe(1);
 });
 it('Arcade checks the DB revision separately from the move counter',async()=>{
  const state=make(),row={id,user_id:user,state,game:'mega-card-golf',ruleset:state.ruleset,revision:1,status:'active',server_at:101,mega_fast:true};
  const response=await megaOperation(async(name,p)=>name==='arcade_load'?row:{outcome:'committed',record:{...row,state:p.p_state,revision:2}},user,
   {op:'action',requestId:crypto.randomUUID(),runId:id,revision:1,hole:1,intent:{...steps,actions:actions.slice(0,4)}});
  expect(response).toMatchObject({revision:2,engineRevision:4,cards:[0,1,null,null,6,null]});
  expect(response.megaFast).toEqual({cached:true,roundId:'mega/1:'+user+':'+id+':1',segment:1});
 });
 it('Async verifies the actor, hides the deal from peers and records exactly one attempt',async()=>{
  const run=make(),row:any={game_type:'mega-card-golf',id,actor:user,terminal:false,sealed:true,mega_fast:true,
   config:{course:run.config,version:run.ruleset},server_at:111,expires_at:new Date(999999).toISOString(),state:{
    version:'delayed/1',game:'mega-card-golf',players:[user,other],turn:0,round:1,child:id,board:run,totals:{[user]:0,[other]:0},attempts:[]}};
  const rpc=async()=>{throw Error('unexpected database call');};
  expect((await project(row,user,rpc)).megaFast).toBeDefined();
  expect((await project(row,other,rpc)).megaFast).toBeUndefined();
  expect((await project({...row,held:true},user,rpc)).megaFast).toBeUndefined();
  const v=await transition(row,steps,rpc);
  expect(v.advanced).toBe(true);expect(v.state.attempts).toHaveLength(1);
  expect(v.state.attempts[0].score).toBe(replaySteps(run,steps,111,true).score);
 });
});
