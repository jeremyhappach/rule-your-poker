export type TriMode='friendly_fast'|'server_enforced';
export const modeLabel=(mode?:TriMode)=>mode==='friendly_fast'?'Friendly / Fast':'Server-Enforced';
export const FAST_DISCLOSURE='Friendly / Fast makes the deck available on your device for instant play. Use it with trusted players. Device encryption only discourages casual snooping; a determined device owner can inspect the cards. Scores and results are verified by the server. Stay connected: moves received after the server deadline cannot count.';
export const ENFORCED_DISCLOSURE='Server-Enforced keeps unrevealed cards on the server and confirms each move before continuing.';
const key='ptown:tri-towers:default-mode:v1';
export function readTriMode(storage?:Pick<Storage,'getItem'>):TriMode{
 try{return (storage??localStorage).getItem(key)==='server_enforced'?'server_enforced':'friendly_fast';}catch{return 'friendly_fast';}
}
export function saveTriMode(mode:TriMode,storage:Pick<Storage,'setItem'>=localStorage){storage.setItem(key,mode);}
