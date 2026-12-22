// @vitest-environment node
import {randomUUID} from 'node:crypto';
import {it,expect} from 'vitest';
import {discConfig} from '../../src/lib/frolf/identity.mjs';
import {configuration} from '../../src/lib/hillCountry/rounds.mjs';
import {delayedOperation} from './service';
import {project,type Child} from './adapter';

it('releases only the viewing player’s acknowledged Frolf holes, even at settlement',async()=>{
 const a=randomUUID(),b=randomUUID(),id=randomUUID();
 const attempt=(actor:string,round:number,score:number)=>({actor,round,score,at:round,board:{card:{score,done:true,shots:['private trace']}}});
 const row:Child={id,match_id:randomUUID(),game_type:'hill-country',config:discConfig(3,'back'),
  starter:a,organizer:a,opponent:b,actor:b,segment:1,revision:2,terminal:false,sealed:true,
  available_at:new Date(0).toISOString(),expires_at:new Date(86400000).toISOString(),server_at:500,reviewed:[],
  state:{version:'delayed/1',game:'hill-country',players:[a,b],turn:1,child:id,round:1,totals:{[a]:4,[b]:0},
    attempts:[attempt(a,1,4)],board:{card:{done:false,score:2}},deck:null,completed:false,winner:null,segmentStartedAt:0}};
 const read=async(viewer:string)=>{
  const result=await delayedOperation(async(name,args)=>{
   expect(name).toBe('delayed_sealed_load');
   expect(args).toMatchObject({p_child:id,p_actor:viewer,p_request:null});
   return structuredClone(row);
  },viewer,{childId:id,flowVersion:'delayed/sealed/1',op:'state',game:'hill-country',scorecard:true});
  expect(result).not.toHaveProperty('ownResults');
  expect(result).not.toHaveProperty('totals');
  expect(result).not.toHaveProperty('board');
  expect(JSON.stringify(result)).not.toContain('private trace');
  return result as {holeResults:{actor:string;score:number;hole:number}[];partial:number;pendingResults:Record<string,number>};
 };
 expect(await read(b)).toMatchObject({partial:2,holeResults:[],pendingResults:{[a]:1}});
 expect(await read(a)).toMatchObject({partial:0,holeResults:[{actor:a,hole:1,score:4}]});
 row.state!.attempts.push(attempt(b,1,7));
 row.state!.board=null;
 row.state!.round=2;
 row.revision++;
 expect((await read(a)).holeResults).toHaveLength(1);
 row.reviewed=[b+':1'];
 expect((await read(a)).holeResults).toMatchObject([{actor:a,hole:1,score:4},{actor:b,hole:1,score:7}]);
 expect((await read(b)).holeResults).toMatchObject([{actor:b,hole:1,score:7}]);
 row.state!.attempts.push(attempt(a,2,3),attempt(b,2,2),attempt(a,3,3),attempt(b,3,5));
 row.state!.round=4;
 row.terminal=true;
 row.reviewed.push(b+':2');
 expect((await read(a)).holeResults.filter(h=>h.actor===b).map(h=>h.score)).toEqual([7,2]);
 row.reviewed.push(b+':3');
 expect((await read(a)).holeResults.filter(h=>h.actor===b).map(h=>h.score)).toEqual([7,2,5]);
 const links=await project({...row,config:configuration(0,3,'back')},a,async()=>{throw Error('unexpected RPC');});
 expect(links.holeResults).toEqual([]);
});
