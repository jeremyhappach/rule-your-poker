import {applyIntent,projectRun,type Intent,type MegaView,type MegaRun} from './engine.js';
import type {FastEnvelope} from '../triTowers/fastCrypto.js';

export type HoleEnvelope=FastEnvelope|{roundId:string;segment:number;cached:true};
export type MegaSteps={type:'mega_steps';hole:number;from:number;actions:Intent[]};
export const holeKey=(s:Pick<MegaView,'id'|'hole'>,viewer:string)=>'mega/1:'+viewer+':'+s.id+':'+s.hole;

export async function openHole(value:FastEnvelope,view:MegaView,user:string){
 if(value.roundId!==holeKey(view,user)||value.segment!==view.hole)throw Error('Wrong hole');
 const bytes=(v:string)=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('raw',bytes(value.key),'AES-GCM',false,['decrypt']);
 const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(value.iv),additionalData:new TextEncoder().encode(value.roundId)},key,bytes(value.ciphertext));
 const deck:number[]=JSON.parse(new TextDecoder().decode(data)).board.deck;
 if(!Array.isArray(deck)||deck.length!==52||new Set(deck).size!==52||
  deck.some(c=>!Number.isInteger(c)||c<0||c>51))throw Error('Invalid hole deck');
 return deck;
}

// Reconstruct hidden slots from this hole's original tableau. Replacements
// always expose their slot. Future decks are deliberately absent.
export function predictStep(view:MegaView,deck:number[],intent:Intent,at:number){
 const {serverAt,dueAt,stockRemaining,discardsRemaining,...state}=view;
 const decks:number[][]=[];decks[view.hole-1]=deck;
 const run:MegaRun={...state,owner:view.id,decks,cards:view.cards.map((card,i)=>card??deck[i])};
 return projectRun(applyIntent(run,intent,at),at);
}
