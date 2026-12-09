import {describe,it,expect,vi,afterEach} from 'vitest';
import {webcrypto} from 'node:crypto';
import {FastController} from './fastController';
import {predictFastMove,fastVisible,fastPendingView,type FastBoard,type FastAction} from './fastRules';
import {openFastEnvelope,type FastEnvelope} from './fastCrypto';
import rules from './rules-v4.json';
const at=100000;
const board=():FastBoard=>({rules:{...rules,version:'tri-towers/5'},deck:Array.from({length:52},(_,i)=>i),removed:[],cursor:29,waste:17,score:100,scoreBefore:0,run:0,highRun:0,phase:'playing',deadline:at+120000,event:{label:'Stock drawn',points:0}});
async function envelope(b=board(),actions:FastAction[]=[]):Promise<FastEnvelope>{
 const raw=new Uint8Array(32);raw.fill(11);const iv=new Uint8Array(12);
 const key=await webcrypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);
 const encrypted=await webcrypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('round')},key,new TextEncoder().encode(JSON.stringify({board:b,actions})));
 return {roundId:'round',segment:1,ack:actions.length,key:Buffer.from(raw).toString('base64'),iv:Buffer.from(iv).toString('base64'),ciphertext:Buffer.from(encrypted).toString('base64')};
}
function memory(){
 const rows=new Map<string,FastAction[]>();
 return {rows,merge:async(id:string,accepted:FastAction[])=>{const actions=rows.get(id)??accepted;rows.set(id,actions);return {id,actions};},
 append:async(id:string,before:FastAction[],action:FastAction)=>{if(JSON.stringify(rows.get(id))!==JSON.stringify(before))throw Error('another tab');const actions=[...before,action];rows.set(id,actions);return {id,actions};}};
}
function fixture(send=vi.fn(async()=>({ack:1,snapshot:{}}))){
 vi.stubGlobal('crypto',webcrypto);const store=memory(),accept=vi.fn();
 const c=new FastController({scope:'child:actor',store,now:()=>at,change:vi.fn(),send,accept,reject:(e:any)=>e?.definitive===true});
 return {c,store,accept,send};
}
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
describe('Tri-Towers fast play',()=>{
 it('never acknowledges an unseen remote tail just because a local tail has the same length',async()=>{
  let resolve!:(v:any)=>void;
  const f=fixture(vi.fn(()=>new Promise<any>(r=>{resolve=r;})));
  await f.c.restore(await envelope());f.c.enqueue({type:'draw'});
  await vi.waitFor(()=>expect(f.c.pending).toBe(true));
  const flight=f.c.flush();f.c.enqueue({type:'draw'});
  await vi.waitFor(()=>expect(f.c.board?.cursor).toBe(31));
  resolve({ack:2,snapshot:{revision:3}});await flight;
  expect(f.c.blocked).toBe(true);expect(f.c.ack).toBe(0);expect(f.accept).not.toHaveBeenCalled();
  expect([...f.store.rows.values()][0]).toHaveLength(2);f.c.close();
 });
 it('keeps a local result provisional until authoritative acceptance',()=>{
  const done=predictFastMove(board(),{type:'take_score'},at);const pending=fastPendingView(done,220000);
  expect(pending.phase).toBe('playing');expect(pending).not.toHaveProperty('result');expect(pending.score).toBe(100);expect(pending.deadline).toBe(220000);
 });
 it('v5 requires Take Score after exhausted stock, and checks hidden/exposed legality',()=>{
  const b=board();b.cursor=52;b.waste=8;b.removed=Array.from({length:27},(_,i)=>i);
  expect(()=>predictFastMove(b,{type:'remove',index:0},at)).toThrow();
  expect(()=>predictFastMove(b,{type:'draw'},at)).toThrow();
  expect(fastVisible(b)).not.toHaveProperty('deck');
  expect(predictFastMove(b,{type:'take_score'},at).result?.timeBonus).toBe(1200);
 });
 it('uses authenticated AES-GCM and refuses modified ciphertext and wrong round binding',async()=>{
  vi.stubGlobal('crypto',webcrypto);const v=await envelope();expect((await openFastEnvelope(v)).board.deck).toHaveLength(52);
  await expect(openFastEnvelope({...v,roundId:'other'})).rejects.toThrow();
  await expect(openFastEnvelope({...v,ciphertext:v.ciphertext.slice(0,-8)+'AAAAAAAA'})).rejects.toThrow();
 });
 it('persists before painting and moves continue during a delayed checkpoint',async()=>{
  let resolve!:(v:any)=>void;
  const response=new Promise<any>(r=>{resolve=r;});
  const f=fixture(vi.fn(()=>response));await f.c.restore(await envelope());
  f.c.enqueue({type:'draw'});await vi.waitFor(()=>expect(f.c.board?.cursor).toBe(30));
  const flight=f.c.flush();f.c.enqueue({type:'draw'});await vi.waitFor(()=>expect(f.c.board?.cursor).toBe(31));
  expect([...f.store.rows.values()][0]).toEqual([{type:'draw'},{type:'draw'}]);
  expect(JSON.stringify([...f.store.rows])).not.toMatch(/deck|key|score/);
  resolve({ack:1,snapshot:{revision:2}});await flight;expect(f.c.pending).toBe(true);f.c.close();
 });
 it('reloads the same ordered journal and resends identical actions after a lost response',async()=>{
  const f=fixture(vi.fn().mockRejectedValueOnce(new TypeError('lost')).mockResolvedValue({ack:1,snapshot:{}}));
  const v=await envelope();await f.c.restore(v);f.c.enqueue({type:'draw'});await vi.waitFor(()=>expect(f.c.board?.cursor).toBe(30));
  await f.c.flush();expect(f.c.pending).toBe(true);await f.c.flush();expect(f.send.mock.calls[0]).toEqual(f.send.mock.calls[1]);
  f.c.close();const fresh=new FastController({scope:'child:actor',store:f.store,now:()=>at,change:()=>{},send:f.send,accept:()=>{},reject:()=>false});
  await fresh.restore({...v,ack:0});expect(fresh.board?.cursor).toBe(30);fresh.close();
 });
 it('storage write failure stops without changing the board or sending a move',async()=>{
  const f=fixture();await f.c.restore(await envelope());f.store.append=async()=>{throw Error('quota');};
  f.c.enqueue({type:'draw'});await vi.waitFor(()=>expect(f.c.blocked).toBe(true));
  expect(f.c.board?.cursor).toBe(29);expect(f.send).not.toHaveBeenCalled();f.c.close();
 });
 it('a concurrent journal change stops rather than replacing another tab’s action',async()=>{
  const f=fixture();await f.c.restore(await envelope());f.store.rows.set('child:actor:round',[{type:'take_score'}]);
  f.c.enqueue({type:'draw'});await vi.waitFor(()=>expect(f.c.message).toBe('another tab'));expect(f.c.board?.cursor).toBe(29);f.c.close();
 });
 it('an acknowledgment from a different journal stops immediately',async()=>{
  const f=fixture(vi.fn(async()=>({ack:2,snapshot:{}})));await f.c.restore(await envelope());
  f.c.enqueue({type:'draw'});await vi.waitFor(()=>expect(f.c.pending).toBe(true));await f.c.flush();
  expect(f.c.blocked).toBe(true);expect([...f.store.rows.values()][0]).toHaveLength(1);f.c.close();
 });
 it('server rejection retains the saved journal and blocks further moves',async()=>{
  const f=fixture(vi.fn(async()=>{throw Object.assign(Error('deadline'),{definitive:true});}));await f.c.restore(await envelope());
  f.c.enqueue({type:'draw'});await vi.waitFor(()=>expect(f.c.pending).toBe(true));await f.c.flush();
  expect(f.c.blocked).toBe(true);expect([...f.store.rows.values()][0]).toHaveLength(1);f.c.close();
 });
});
