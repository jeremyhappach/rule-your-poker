// @vitest-environment node
import {expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {initial,transition,project,type Child,type Intent} from './adapter';
import {hydrateBoard} from '../hillCountry/async.mjs';
import {order,configuration} from '../../src/lib/hillCountry/rounds.mjs';
import {hawley} from '../hillCountry/import.mjs';
import {swing} from '../../dev/hill-country/mount-hawley/strokes.mjs';
import {discConfig} from '../../src/lib/frolf/identity.mjs';
import {MOUNT_HAWLEY} from '../../src/lib/hillCountry/front';
import {reviewConfiguration} from '../../src/lib/delayed/runback';

it.each(['front','back'].flatMap(side=>[3,6,9,18].map(length=>configuration(2,length,side))))(
 'restores only paired, unseen Links holes and excludes ahead or partial scores for %j',async config=>{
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

it('offers a new draw for Run It Back without forwarding the saved wind seed',()=>{
 const rules=configuration(2,6,'back');
 const game='hill-country';
 const config={...rules,flight:{version:'terrain/2',seed:randomUUID()}};
 const result=reviewConfiguration({key:'test',game,config,stake:'5'},
  {games:[{id:game,rules}],enabled:true,fake_money_only:true,max_children:1},false);
 expect(result).toEqual({issue:null,rules});
});

it('offers a new Frolf round without forwarding server-owned flight settings',()=>{
 const rules=discConfig(3,'back'),game='hill-country';
 const result=reviewConfiguration({key:'test',game,config:{...rules,putt:'fixed/2',woods:'park/2',loft:'angle/1'},stake:'5'},
  {games:[{id:game,rules}],enabled:true,fake_money_only:true,max_children:1},false);
 expect(result).toEqual({issue:null,rules});
});

const variants=[{...discConfig(18,'front'),putt:'fixed/2',woods:'park/2',loft:'angle/1'},discConfig(18,'front'),discConfig(3,'back'),{course:MOUNT_HAWLEY,pin:0,tee:1,rounds:9,version:hawley.rules},
 {...configuration(1,18,'back'),flight:{version:'terrain/2',seed:'83fb1da3-32ce-44be-b863-f9ac29269fff'}},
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
