import {expect,it,vi} from 'vitest';
import {delayedOperation} from './service';
import {initial,type Child} from './adapter';
const actor='00000000-0000-4000-8000-000000000001',child='00000000-0000-4000-8000-000000000002',request='00000000-0000-4000-8000-000000000003';
it('dispatches an Async TriTowers command through one operation with verified identity',async()=>{
 const value={id:child,revision:2},rpc=vi.fn(async()=>value);
 expect(await delayedOperation(rpc,actor,{op:'action',game:'tri-towers',childId:child,requestId:request,revision:1,segment:3,intent:{type:'remove',index:18},actor:'forged'})).toBe(value);
 expect(rpc).toHaveBeenCalledExactlyOnceWith('delayed_tri_bonus_step',{p_child:child,p_actor:actor,p_request:request,p_revision:1,p_segment:3,p_intent:{type:'remove',index:18}});
});
it('keeps state reads separate from command identity',async()=>{
 const rpc=vi.fn(async()=>({id:child}));await delayedOperation(rpc,actor,{op:'state',game:'tri-towers',childId:child});
 expect(rpc).toHaveBeenCalledExactlyOnceWith('delayed_tri_bonus_step',{p_child:child,p_actor:actor});
});

const sealedRow=():Child=>({id:child,match_id:'00000000-0000-4000-8000-000000000004',game_type:'tri-towers',config:{},starter:actor,actor,organizer:actor,opponent:'00000000-0000-4000-8000-000000000005',revision:8,partRevision:7,segment:3,sealed:true,terminal:false,available_at:new Date(0).toISOString(),expires_at:new Date(100000).toISOString(),server_at:1000,state:null});
it.each(['start','remove','draw','take_score','bonus_play','bonus_skip'])('keeps sealed %s on one authoritative board-step operation',async type=>{
 const record=sealedRow();record.state={...initial(record),board:{privateFixture:true}};
 const visible={phase:'playing',stockCount:7},rpc=vi.fn(async()=>({record,visible,ownBoards:[]}));
 const intent={type,...(type==='remove'?{index:18}:{})};
 const body={op:'action',game:'tri-towers',flowVersion:'delayed/sealed/1',childId:child,requestId:request,revision:7,segment:3,intent,actor:'forged'};
 const result=await delayedOperation(rpc,actor,body);
 expect(rpc).toHaveBeenCalledExactlyOnceWith('delayed_sealed_board_step',{p_child:child,p_actor:actor,p_request:request,p_revision:7,p_segment:3,p_intent:intent});
 expect(result).toMatchObject({revision:8,segment:3,flowVersion:'delayed/sealed/1',board:visible});expect(JSON.stringify(result)).not.toContain('privateFixture');
});
it('keeps sealed state/timeout recovery in its one operation without inventing a command',async()=>{
 const rpc=vi.fn(async()=>({record:sealedRow(),visible:null,ownBoards:[]}));
 await delayedOperation(rpc,actor,{op:'state',game:'tri-towers',flowVersion:'delayed/sealed/1',childId:child});
 expect(rpc).toHaveBeenCalledExactlyOnceWith('delayed_sealed_board_step',{p_child:child,p_actor:actor});
});
it('propagates sealed stale-action rejection without issuing a fresh command',async()=>{
 const rpc=vi.fn(async()=>({error:'delayed:stale_action'}));
 await expect(delayedOperation(rpc,actor,{op:'action',game:'tri-towers',flowVersion:'delayed/sealed/1',childId:child,requestId:request,revision:7,segment:3,intent:{type:'draw'}})).rejects.toThrow('delayed:stale_action');
 expect(rpc).toHaveBeenCalledTimes(1);
});
it('propagates a committed deadline-recovery rejection without a second RPC',async()=>{
 const rpc=vi.fn(async()=>({error:'delayed:stale_action'}));
 await expect(delayedOperation(rpc,actor,{op:'action',game:'tri-towers',childId:child,requestId:request,revision:1,segment:3,intent:{type:'draw'}})).rejects.toThrow('delayed:stale_action');expect(rpc).toHaveBeenCalledTimes(1);
});
