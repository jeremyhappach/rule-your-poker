// @vitest-environment node
import {expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {initial,transition,project,type Child,type Intent,type Rpc} from './adapter';
import {sealedOperation} from './sealed';
import {delayedOperation} from './service';
import {hydrateBoard} from '../hillCountry/async.mjs';
import {order,configuration} from '../../src/lib/hillCountry/rounds.mjs';
import {hawley} from '../hillCountry/import.mjs';
import {swing} from '../../dev/hill-country/mount-hawley/strokes.mjs';
import {discConfig} from '../../src/lib/frolf/identity.mjs';
import {MOUNT_HAWLEY} from '../../src/lib/hillCountry/front';
import {reviewConfiguration} from '../../src/lib/delayed/runback';

it('posts a final putt in one action, retaining its sealed receipt through a peer race and late replay',async()=>{
 const user=randomUUID(),other=randomUUID(),id=randomUUID(),key=randomUUID()
 const row:Child={id,match_id:randomUUID(),actor:user,starter:user,organizer:user,opponent:other,
  game_type:'hill-country',config:configuration(1,18),sealed:true,segment:35,revision:89,partRevision:89,
  terminal:false,server_at:1000,available_at:new Date(0).toISOString(),expires_at:new Date(86400000).toISOString(),state:null}
 row.state=initial(row)
 row.state.round=18
 row.state.attempts.push({actor:user,round:17,at:500,score:4,board:{card:{done:true,shots:['old flight']}}})
 const unexpected=async()=>{throw Error('unexpected RPC')}
 row.state=(await transition(row,{type:'start'},unexpected)).state
 const {h,card}=hydrateBoard(row.state.board)
 card.ball={p:[h.pin[0],h.pin[1]-.25],id:'green',ground:'green',range:[100,100]}
 const [b,f]=swing(h,card)
 row.server_at=92000
 const shot={flowVersion:'delayed/sealed/1',game:'hill-country',childId:id,op:'action',requestId:key,linksCard:true,
  revision:89,segment:35,intent:{type:'stroke',key,hole:18,seq:0,aim:b.aim,club:b.club,powerTap:f.powerTap}}
 const peer=structuredClone(row)
 peer.revision++
 peer.state!.attempts.push({actor:other,round:18,score:3,at:91999,board:{card:{done:true,shots:['secret shot']}}})
 let receipt,committed
 const commits:any[]=[]
 const rpc:Rpc=async(name,args)=>{
  if(name==='delayed_sealed_load')return committed?{...committed,receipt}:row
  expect(name).toBe('delayed_sealed_commit')
  commits.push(args)
  if(commits.length===1)return {outcome:'conflict',record:peer}
  receipt={child_id:id,fingerprint:args.p_fingerprint}
  committed={...peer,state:args.p_state,terminal:true,revision:91}
  return {outcome:'committed',record:committed}
 }
 const result=await delayedOperation(rpc,user,shot)
 expect(result.ownResults).toMatchObject([{score:4},{round:18,score:1,board:{card:{done:true,lastAttempt:key,ball:null}}}])
 expect(JSON.stringify(result)).not.toMatch(/old flight|secret shot/)
 expect(commits[1].p_state.attempts.at(-1)).toEqual(commits[0].p_state.attempts.at(-1))
 expect(await delayedOperation(rpc,user,shot)).toEqual(result)
 await expect(delayedOperation(rpc,user,{...shot,intent:{...shot.intent,powerTap:1}})).rejects.toThrow('request_conflict')
 expect(commits.length).toBe(2)
})

it.each(['front','back'].flatMap(side=>[3,6,9,18].flatMap(length=>[configuration(2,length,side),discConfig(length,side)])))(
 'restores only paired, unseen course holes and excludes ahead or partial scores for %j',async config=>{
 const viewer=randomUUID(),peer=randomUUID(),id=randomUUID();
 const row:Child={id,match_id:randomUUID(),game_type:'hill-country',config,starter:viewer,organizer:viewer,
  actor:viewer,opponent:peer,segment:1,revision:1,terminal:false,sealed:true,server_at:1,
  available_at:new Date(0).toISOString(),expires_at:new Date(86400000).toISOString(),reviewed:[],state:null};
 const state=initial(row);row.state=state;
 const card=(actor:string,round:number,score:number,done=true)=>({actor,round,score,at:round,board:{card:{done,score,shots:[actor===viewer?'my shot':'peer shot']}}});
 const read=()=>project(row,viewer,async()=>{throw Error('unexpected RPC');});
 state.attempts.push(card(peer,1,4));
 expect(await read()).toMatchObject({hasHoleReview:false,totals:{[peer]:0}});
 state.attempts.push(card(viewer,1,5),card(peer,2,3));state.round=2;
 const paired=await read();
 expect(paired).toMatchObject({hasHoleReview:true,totals:{[viewer]:5,[peer]:0}});
 expect(JSON.stringify(paired)).not.toContain('peer shot');
 row.reviewed=[peer+':1'];
 expect(await read()).toMatchObject({hasHoleReview:false,totals:{[peer]:4}});
 state.round=3;row.terminal=true;
 state.attempts.push(card(viewer,2,1,false));
 row.reviewed.push(peer+':2');
 expect(await read()).toMatchObject({hasHoleReview:false,totals:{[peer]:4}});
});

it.each(['terrain/2','terrain/3','terrain/4','terrain/5'])('offers a new draw for Run It Back without forwarding the %s wind seed',version=>{
 const rules=configuration(2,6,'back');
 const game='hill-country';
 const config={...rules,flight:{version,seed:randomUUID()}};
 const result=reviewConfiguration({key:'test',game,config,stake:'5'},
  {games:[{id:game,rules}],enabled:true,fake_money_only:true,max_children:1},false);
 expect(result).toEqual({issue:null,rules});
});

it('retains an edited Frolf rematch stake without changing Links or forwarding frozen flight settings',()=>{
 const caps={enabled:true,fake_money_only:false,max_children:10,games:[{id:'hill-country',stake:5,fixedStake:true,realQualified:true,frolfAsync:true,rules:{version:'ptown-golf/1'}}]};
 const rules=discConfig(6,'front');
 const entry={key:'test',game:'hill-country',stake:'13',config:{...rules,discFlight:'bag/7',difficulty:'medium',woods:'park/lower-910'}};
 expect(reviewConfiguration(entry,caps,true)).toEqual({issue:null,rules});
 expect(reviewConfiguration({...entry,config:configuration(1,3)},caps,true).issue).toContain('$5');
 expect(reviewConfiguration(entry,{...caps,games:[{...caps.games[0],frolfAsync:false}]},true).issue).toBeTruthy();
});

it('offers a new Frolf round without forwarding server-owned flight settings',()=>{
 const rules=discConfig(3,'back'),game='hill-country';
 const result=reviewConfiguration({key:'test',game,config:{...rules,putt:'fixed/2',woods:'park/2',loft:'angle/1'},stake:'5'},
  {games:[{id:game,rules}],enabled:true,fake_money_only:true,max_children:1},false);
 expect(result).toEqual({issue:null,rules});
});

it.each([
 {config:configuration(1,3),putt:false},
 {config:configuration(1,3),putt:true},
 {config:configuration(1,3),putt:true,delay:2357},
 {config:configuration(1,3),putt:true,delay:5500},
 {config:discConfig(3),putt:false},
])('preserves one validated finish across peer progress and start latency %j',async ({config,putt,delay})=>{
 const actor=randomUUID(),peer=randomUUID(),childId=randomUUID()
 const row:Child={id:childId,match_id:randomUUID(),actor,starter:actor,organizer:actor,opponent:peer,
  game_type:'hill-country',config,sealed:true,segment:1,revision:2,partRevision:2,server_at:1000,
  available_at:new Date(0).toISOString(),expires_at:new Date(172800000).toISOString(),state:null,terminal:false}
 const noRpc=async()=>{throw Error('unexpected RPC')}
 row.state=(await transition(row,{type:'start'},noRpc)).state
 const {h,card}=hydrateBoard(row.state.board)
 if(putt)card.ball={p:[h.pin[0],h.pin[1]-.25],id:'green',ground:'green',range:[100,100]}
 const [begin,end]=swing(h,card)
 row.state=(await transition(row,begin as Intent,noRpc)).state
 const {inputDue,at}=hydrateBoard(row.state.board).card.attempt
 const arrival=delay?at+delay:inputDue-1
 row.server_at=arrival
 const peerRow=structuredClone(row)
 peerRow.server_at=arrival+101
 peerRow.revision++
 const peerResult={actor:peer,round:1,at:arrival+1,score:2,board:{card:{done:true,shots:[]}}}
 peerRow.state!.attempts.push(peerResult)
 peerRow.state!.totals[peer]=2
 const body={op:'action',childId,requestId:end.key,revision:row.revision,segment:1,intent:{...end,attempt:begin.key}}
 const commits:any[]=[]
 const rpc:Rpc=async(name,args)=>{
  expect(name).toBe('delayed_sealed_commit')
  commits.push(args)
  if(commits.length===1)return {outcome:'conflict',record:peerRow}
  return {outcome:'committed',record:{...peerRow,state:args.p_state,revision:4}}
 }
 const result=await sealedOperation(rpc,actor,body,row)
 expect(commits).toHaveLength(2)
 expect(commits[1].p_state.board).toEqual(commits[0].p_state.board)
 expect(commits[1].p_at).toBe(arrival)
 expect(commits[1].p_state.attempts[0]).toEqual(peerResult)
 expect(commits[1].p_state.totals[peer]).toBe(2)
 if(putt){
  expect(result.board).toBeNull()
  expect(result.ownResults).toMatchObject([{round:1,score:1,board:{card:{lastAttempt:begin.key,done:true,ball:null,shots:[{seq:1,holed:true}]}}}])
  expect(commits[1].p_state.attempts).toHaveLength(2)
  expect(commits[1].p_state.totals[actor]).toBe(1)
  expect(result.totals[peer]).toBe(0)
 }else expect(result.board).toMatchObject({card:{lastAttempt:begin.key,shots:[{seq:1}]}})
 const receipt={child_id:childId,fingerprint:commits[1].p_fingerprint}
 const duplicate=await sealedOperation(noRpc,actor,body,{...peerRow,state:commits[1].p_state,revision:4,receipt})
 expect(duplicate.board).toEqual(result.board)
 expect(duplicate.ownResults).toEqual(result.ownResults)
 await expect(sealedOperation(noRpc,actor,{...body,intent:{...body.intent,powerTap:0}},{...peerRow,receipt})).rejects.toThrow('request_conflict')
})

const variants=[{...discConfig(18,'front'),putt:'fixed/2',woods:'park/2',loft:'angle/1'},discConfig(18,'front'),discConfig(3,'back'),{course:MOUNT_HAWLEY,pin:0,tee:1,rounds:9,version:hawley.rules},
 {...configuration(1,18,'back'),flight:{version:'terrain/2',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}},
 {...configuration(1,18,'back'),flight:{version:'terrain/3',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}},
 {...configuration(1,18,'back'),flight:{version:'terrain/4',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}},
 {...configuration(1,18,'back'),flight:{version:'terrain/5',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}},
 ...['front','back'].flatMap(side=>[3,6,9,18].map(length=>configuration(2,length,side)))];
it.each(variants)('scores each sealed attempt once, hiding the missed swing for %j',{timeout:30000},async config=>{
 const sequence=config.course===MOUNT_HAWLEY?[1,2,3,4,5,6,7,8,9]:order(config);
 const user=randomUUID(),opponent=randomUUID();
 const row:Child={id:randomUUID(),match_id:randomUUID(),actor:user,starter:user,organizer:user,opponent,
  game_type:'hill-country',config,
  sealed:true,segment:1,revision:0,server_at:1000,available_at:new Date(0).toISOString(),expires_at:new Date(172800000).toISOString(),state:null,terminal:false};
 const noRpc=async()=>{throw Error('unexpected board owner');};
 let total=0;
 row.state=initial(row);
 for(let round=1;round<=config.rounds;round++){
  row.state.round=round;
  const step=async(intent:Intent)=>{
   const result=await transition(row,intent,noRpc);
   row.state=result.state;
   row.revision++;
   return result;
  };
  const current=await step({type:'start'});
  expect(current.state.board).toMatchObject({h:{number:sequence[round-1]}});
  for(let stroke=0;stroke<8;stroke++){
   const board=hydrateBoard(row.state.board);
   if('putt' in config)expect(board.h.round.putt).toBe(config.putt);
   if('loft' in config)expect(board.h.round.loft).toBe(config.loft);
   if(config.course!==MOUNT_HAWLEY)expect(row.state.board).not.toHaveProperty('h.terrain');
   const [start,end]=swing(board.h,board.card);
   await step(start as Intent);
   expect((await project(row,user,noRpc)).board).not.toHaveProperty('timeout');
   row.server_at+=end.accuracyTap??end.powerTap;
   const result=await step({...end,attempt:start.key} as Intent);
   row.server_at+=21000;
   if(result.advanced)break;
  }
  const completed=row.state.attempts.at(-1)!;
  expect(completed.round).toBe(round);
  expect(completed.board).toMatchObject({card:{score:completed.score}});
  total+=completed.score;
  expect(row.state.totals[user]).toBe(total);
  expect((await project(row,user,noRpc)).ownResults).toHaveLength(round);
 }
});
