import {isUuid} from '../src/lib/run21/model.js';
import {sealFastRound} from './delayed/triFast.js';
type Rpc=(name:string,args:Record<string,unknown>)=>Promise<any>;
export async function triLocalOperation(rpc:Rpc,actor:string,body:Record<string,any>){
 if(!['live','arcade'].includes(body.kind)||!isUuid(body.sessionId)||!['open','checkpoint'].includes(body.op))throw Error('tri_towers:invalid_request');
 const args={p_kind:body.kind,p_session:body.sessionId,p_actor:actor};
 if(body.op==='open')return sealFastRound(await rpc('tri_local_open',args));
 if(!isUuid(body.roundId)||!Array.isArray(body.actions)||body.actions.length>52)throw Error('tri_towers:invalid_journal');
 return rpc('tri_local_checkpoint',{...args,p_round:body.roundId,p_actions:body.actions});
}
