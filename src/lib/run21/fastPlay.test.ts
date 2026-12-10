// @vitest-environment jsdom
import {beforeEach,expect,it,vi} from 'vitest';
import {Run21Fast,type FastContext,type FastStore,type FastQueue} from './fastPlay';
import {emptyBoard,startBoardClock,presentBoardCard,moveBoardCard} from './board';
import {RUN21_RULES} from './rulesets';
import {fixtureDeck} from './fixtures';
import {run21Batch} from '../../../server/run21/batch';
const tick=()=>new Promise(r=>setTimeout(r,0));
function fixture(){
 let record:FastQueue|null=null,now=4000;const board=emptyBoard('user',RUN21_RULES);startBoardClock(board,RUN21_RULES,0);
 const deck=fixtureDeck([{rank:'2',suit:'clubs'},{rank:'3',suit:'clubs'},{rank:'4',suit:'clubs'}]).cards;presentBoardCard(board,deck);
 let server:FastContext={roundKey:'round',board,config:RUN21_RULES,deck,allowed:true,wire:{revision:0}};
 const receipts=new Map<string,any>();
 const store:FastStore={read:async()=>structuredClone(record),change:async(scope,version,fn)=>{
  if((record?.version??0)!==version)throw Error('concurrent tab');
  record=fn(structuredClone(record??{requestId:scope,version:0,queue:[]}));record.version++;return structuredClone(record);
 }};
 const send=vi.fn(async(body:any)=>{
  if(!receipts.has(body.requestId)){
   if(body.revision!==server.board.revision)throw Error('stale');
   const next=structuredClone(server);moveBoardCard(next.board,RUN21_RULES,body.intent,now);presentBoardCard(next.board,deck);next.board.revision++;next.wire.revision=next.board.revision;server=next;receipts.set(body.requestId,true);
  }
  return {context:structuredClone(server),requestId:body.requestId,accept:vi.fn()};
 });
 const refresh=vi.fn(async()=>({context:structuredClone(server),accept:vi.fn()}));
 const make=()=>new Run21Fast('scope',store,{send,refresh,now:()=>now,uncertain:e=>(e as Error).message==='lost'},()=>{});
 return {make,store,send,refresh,receipts,get server(){return server;},set server(s){server=s;},get record(){return record;},set record(r){record=r;},expire(){now=200000;}};
}
beforeEach(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:true});Object.defineProperty(document,'hidden',{configurable:true,value:false});});
it.each(['async','arcade','live'])('%s: paints only after commit and queues more plays while the response is delayed',async()=>{
 const f=fixture(),c=f.make();await c.restore(f.server);
 let release!:(value:any)=>void;const actual=f.send.getMockImplementation()!;
 f.send.mockImplementationOnce(body=>new Promise(resolve=>{release=()=>actual(body).then(resolve);}));
 await c.enqueue({type:'place',column:0});await tick();const first=c.saved.queue[0].requestId;
 expect(c.board?.columns[0]).toHaveLength(1);expect(c.board?.current?.rank).toBe('3');expect(f.server.board.revision).toBe(0);
 await c.enqueue({type:'place',column:1});expect(c.board?.current?.rank).toBe('4');expect(c.saved.queue).toHaveLength(2);
 release(null);for(let n=0;n<10&&c.pending;n++)await tick();
 expect(c.pending).toBe(false);expect(f.server.board.revision).toBe(2);expect(f.send.mock.calls[0][0].requestId).toBe(first);expect(f.receipts.size).toBe(2);
});
it('retains the original wire body and ID after a lost response and reloads an accepted prefix before the next action',async()=>{
 const f=fixture(),c=f.make();await c.restore(f.server);const actual=f.send.getMockImplementation()!;
 f.send.mockImplementationOnce(async body=>{await actual(body);throw Error('lost');});
 await c.enqueue({type:'place',column:0});await tick();expect(c.pending).toBe(true);
 await c.enqueue({type:'place',column:1});await tick();c.dispose();
 const restored=f.make();await restored.restore(f.server);for(let n=0;n<15&&restored.pending;n++)await tick();
 expect(restored.pending).toBe(false);expect(f.server.board.revision).toBe(2);expect(f.receipts.size).toBe(2);
 expect(f.send.mock.calls[0][0]).toEqual(f.send.mock.calls[1][0]);
});
it('storage failure keeps the board, sends nothing, and recovery restores the durable queue',async()=>{
 const f=fixture(),c=f.make();await c.restore(f.server);
 vi.spyOn(f.store,'change').mockRejectedValueOnce(Error('abort'));
 await c.enqueue({type:'place',column:0});expect(c.board?.columns[0]).toHaveLength(0);expect(f.send).not.toHaveBeenCalled();expect(c.blocked).toBe(true);
 await c.recover();await c.enqueue({type:'place',column:0});await tick();expect(f.server.board.revision).toBe(1);
});
it('a failed acknowledgment commit retries its original ID and does not repeat accepted gameplay',async()=>{
 const f=fixture(),c=f.make();await c.restore(f.server);
 const change=f.store.change.bind(f.store);let writes=0;vi.spyOn(f.store,'change').mockImplementation((...args)=>++writes===3?Promise.reject(Error('abort')):change(...args));
 await c.enqueue({type:'place',column:0});await tick();expect(c.blocked).toBe(true);expect(f.receipts.size).toBe(1);
 await c.recover();for(let n=0;n<10&&c.pending;n++)await tick();expect(c.pending).toBe(false);expect(f.receipts.size).toBe(1);
});
it('concurrent tabs cannot overwrite the durable prefix; stale actions are archived rather than rebased onto a new card',async()=>{
 const f=fixture(),a=f.make(),b=f.make();await a.restore(f.server);await b.restore(f.server);
 Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
 await a.enqueue({type:'place',column:0});await b.enqueue({type:'place',column:1});
 expect(b.blocked).toBe(true);expect(f.record?.queue[0].intent).toEqual({type:'place',column:0});
 const changed=structuredClone(f.server);changed.board.revision=9;f.server=changed;
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 await b.recover();await tick();expect(b.pending).toBe(false);expect(f.record?.rejected?.entries).toHaveLength(1);expect(f.send).not.toHaveBeenCalled();
});
it('another device or cleared storage starts from the server board; expiry cannot submit or invent a local result',async()=>{
 const f=fixture(),c=f.make();await c.restore(f.server);Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
 await c.enqueue({type:'place',column:0});expect(c.board?.result).toBeNull();
 f.record=null;const fresh=f.make();await fresh.restore(f.server);expect(fresh.board?.columns[0]).toHaveLength(0);
 f.expire();await fresh.enqueue({type:'place',column:0});expect(fresh.pending).toBe(false);expect(f.send).not.toHaveBeenCalled();
});
it('a mismatched receipt never clears the queue or treats its move as accepted',async()=>{
 const f=fixture(),c=f.make();await c.restore(f.server);f.send.mockImplementation(async()=>({context:f.server,requestId:'other',accept:vi.fn()}));
 await c.enqueue({type:'place',column:0});await tick();expect(c.blocked).toBe(true);expect(c.pending).toBe(true);expect(f.receipts.size).toBe(0);
});
it.each(['async','arcade','live'])('%s batches only committed wires and retires exactly the accepted prefix',async()=>{
 const f=fixture();Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
 const batch=vi.fn(async(wires:any[])=>({context:f.server,acceptedRequestIds:[wires[0].requestId],accept:vi.fn()}));
 const c=new Run21Fast('scope',f.store,{send:f.send,sendBatch:batch,refresh:f.refresh,now:()=>4000,uncertain:()=>false},()=>{});
 await c.restore(f.server);await c.enqueue({type:'place',column:0});await c.enqueue({type:'place',column:1});
 const ids=c.saved.queue.map(e=>e.requestId);f.send.mockImplementation(async()=>{throw Error('stale');});
 Object.defineProperty(navigator,'onLine',{configurable:true,value:true});await c.flush();
 expect(batch.mock.calls[0][0].map(w=>w.requestId)).toEqual(ids);
 expect(batch.mock.calls[0][0].every(w=>w.intent&&!('at' in w)&&!('score' in w))).toBe(true);
 expect(c.saved.rejected?.entries.map(e=>e.requestId)).toEqual([ids[1]]);expect(c.pending).toBe(false);
});
it('server transport batching acknowledges only completed commits and rejects malformed batches before dispatch',async()=>{
 const send=vi.fn(async(a:any)=>{if(a.requestId==='b')throw Error('deadline');return {requestId:a.requestId,score:17};});
 const actions=[{requestId:'a'},{requestId:'b'},{requestId:'c'}];
 expect(await run21Batch(actions,()=>true,send)).toEqual({requestId:'a',score:17,acceptedRequestIds:['a'],batchError:'deadline'});
 expect(send).toHaveBeenCalledTimes(2);
 await expect(run21Batch([actions[0],actions[0]],()=>true,send)).rejects.toThrow('invalid_batch');
 expect(send).toHaveBeenCalledTimes(2);
});

it('emits a fresh placement receipt only after durable commit, never from restore or retry',async()=>{
 const f=fixture(),c=f.make();await c.restore(f.server);
 const change=f.store.change.bind(f.store);let commit!:()=>void;
 vi.spyOn(f.store,'change').mockImplementationOnce((...args)=>new Promise(resolve=>{commit=()=>{void change(...args).then(resolve);};}));
 const queued=c.enqueue({type:'place',column:0});
 await tick();expect(c.placement).toBeNull();expect(c.board?.columns[0]).toHaveLength(0);expect(f.send).not.toHaveBeenCalled();
 f.send.mockRejectedValueOnce(Error('lost'));commit();await queued;await tick();
 const receipt=c.placement!;expect(receipt).toEqual({requestId:c.saved.queue[0].requestId,playerId:'user'});
 expect(f.record).not.toHaveProperty('placement');
 c.dispose();const recovered=f.make();await recovered.restore(f.server);
 for(let n=0;n<10&&recovered.pending;n++)await tick();
 expect(recovered.placement).toBeNull();expect(f.send.mock.calls[1][0].requestId).toBe(receipt.requestId);
 await recovered.enqueue({type:'place',column:1});expect(recovered.placement?.requestId).not.toBe(receipt.requestId);
});

it.each(['abort','quota exceeded'])('does not emit a sound receipt after journal %s',async error=>{
 const f=fixture(),c=f.make();await c.restore(f.server);
 vi.spyOn(f.store,'change').mockRejectedValueOnce(Error(error));
 await c.enqueue({type:'place',column:0});expect(c.placement).toBeNull();expect(f.send).not.toHaveBeenCalled();
 expect(c.board?.columns[0]).toHaveLength(0);
});
