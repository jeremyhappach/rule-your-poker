// @vitest-environment node
import {expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {initial,transition,project,type Child,type Intent} from './adapter';
import {hawley} from '../hillCountry/import.mjs';
import {swing} from '../../dev/hill-country/mount-hawley/strokes.mjs';
import {MOUNT_HAWLEY} from '../../src/lib/hillCountry/front';

it('scores each of nine boards once without subtracting previous strokes or projecting the missed swing',async()=>{
 const user=randomUUID(),opponent=randomUUID();
 const row:Child={id:randomUUID(),match_id:randomUUID(),actor:user,starter:user,organizer:user,opponent,
  game_type:'hill-country',config:{course:MOUNT_HAWLEY,pin:0,tee:1,rounds:9,version:hawley.rules},
  sealed:true,segment:1,revision:0,server_at:1000,available_at:new Date(0).toISOString(),expires_at:new Date(172800000).toISOString(),state:null,terminal:false};
 const noRpc=async()=>{throw Error('unexpected board owner');};
 let total=0;
 row.state=initial(row);
 for(let round=1;round<=9;round++){
  row.state.round=round;
  const step=async(intent:Intent)=>{
   const result=await transition(row,intent,noRpc);
   row.state=result.state;
   row.revision++;
   return result;
  };
  const current=await step({type:'start'});
  expect(current.state.board).toMatchObject({h:{number:round}});
  for(let stroke=0;stroke<8;stroke++){
   const board=row.state.board as Record<string,unknown>;
   const [start,end]=swing(board.h,board.card);
   await step(start as Intent);
   expect((await project(row,user,noRpc)).board).not.toHaveProperty('timeout');
   row.server_at+=end.accuracyTap??end.powerTap;
   const result=await step({...end,attempt:start.key} as Intent);
   row.server_at+=6000;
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
