import {expect,it,vi} from 'vitest';
import {triLocalOperation} from '../../../server/triFast';
const session='11111111-1111-4111-8111-111111111111',actor='22222222-2222-4222-8222-222222222222',round='33333333-3333-4333-8333-333333333333';
it.each(['live','arcade'])('%s service passes only verified actor and ordered intents to authority',async kind=>{
 const rpc=vi.fn().mockResolvedValue({ack:1,snapshot:{revision:2}});
 const result=await triLocalOperation(rpc,actor,{kind,sessionId:session,op:'checkpoint',roundId:round,actions:[{type:'draw'}],actor:'forged',score:999999,deck:[0]});
 expect(result).toEqual({ack:1,snapshot:{revision:2}});
 expect(rpc).toHaveBeenCalledWith('tri_local_checkpoint',{p_kind:kind,p_session:session,p_actor:actor,p_round:round,p_actions:[{type:'draw'}]});
});
it.each(['live','arcade'])('%s server-enforced authority emits no deck or key',async kind=>{
 const rpc=vi.fn().mockResolvedValue(null);
 expect(await triLocalOperation(rpc,actor,{kind,sessionId:session,op:'open',friendly:true})).toBeNull();
});
it('rejects malformed round identities before calling the database',async()=>{
 const rpc=vi.fn();await expect(triLocalOperation(rpc,actor,{kind:'live',sessionId:session,op:'checkpoint',roundId:'bad',actions:[]})).rejects.toThrow('invalid_journal');expect(rpc).not.toHaveBeenCalled();
});
