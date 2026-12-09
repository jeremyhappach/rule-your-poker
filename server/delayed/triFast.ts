import {webcrypto} from 'node:crypto';
import type {Rpc} from './adapter.js';
import type {FastEnvelope} from '../../src/lib/triTowers/fastCrypto.js';
export async function triFastEnvelope(rpc:Rpc,child:string,actor:string):Promise<FastEnvelope|null>{
 const v=await rpc('delayed_tri_fast_open',{p_child:child,p_actor:actor});
 return sealFastRound(v);
}
export async function sealFastRound(v:any):Promise<FastEnvelope|null>{
 if(!v)return null;
 const key=await webcrypto.subtle.importKey('raw',Buffer.from(v.secret,'base64'),'AES-GCM',false,['encrypt']);
 const iv=webcrypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await webcrypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:Buffer.from(v.id)},key,Buffer.from(JSON.stringify({board:v.initial_board,actions:v.actions})));
 return {roundId:v.id,segment:v.segment,ack:v.actions.length,key:v.secret,iv:Buffer.from(iv).toString('base64'),ciphertext:Buffer.from(ciphertext).toString('base64')};
}
