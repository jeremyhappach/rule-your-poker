import type {FastAction,FastBoard} from './fastRules';
export interface FastEnvelope {roundId:string;segment:number;ack:number;key:string;iv:string;ciphertext:string}
export interface FastPayload {board:FastBoard;actions:FastAction[]}
const bytes=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
/** AES-GCM via Web Crypto. Key/plaintext live only in memory, never journal storage. */
export async function openFastEnvelope(value:FastEnvelope):Promise<FastPayload>{
 const key=await crypto.subtle.importKey('raw',bytes(value.key),'AES-GCM',false,['decrypt']);
 const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(value.iv),additionalData:new TextEncoder().encode(value.roundId)},key,bytes(value.ciphertext));
 const result=JSON.parse(new TextDecoder().decode(data)) as FastPayload;
 if(result.board.rules.version!=='tri-towers/5'||result.board.deck.length!==52||new Set(result.board.deck).size!==52||result.actions.length!==value.ack)throw Error('Invalid fast round.');
 return result;
}
