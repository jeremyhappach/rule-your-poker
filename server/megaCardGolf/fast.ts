import {randomBytes} from 'node:crypto';
import {sealFastRound} from '../delayed/triFast.js';
import {applyIntent,type MegaRun,type Intent} from '../../src/lib/megaCardGolf/engine.js';
import {holeKey,type MegaSteps,type HoleEnvelope} from '../../src/lib/megaCardGolf/fast.js';

// Called only on the authenticated actor's own projection. Never seal an entire
// run: it contains future holes and can be shared with recovery and observers.
export async function sealHole(s:MegaRun|null,viewer:string,now:number,cachedHole?:number):Promise<HoleEnvelope|undefined>{
 if(!s||s.status!=='active'||s.phase==='scoring'||now>=s.deadline)return undefined;
 // Checkpoint responses identify the same in-memory deal without retransmitting
 // cards. Fresh state reads, including reconnect, always supply the envelope.
 if(cachedHole===s.hole)return {roundId:holeKey(s,viewer),segment:s.hole,cached:true};
 return (await sealFastRound({id:holeKey(s,viewer),secret:randomBytes(32).toString('base64'),
  segment:s.hole,initial_board:{deck:s.decks[s.hole-1]},actions:[]}))??undefined;
}

// The input is an ordered suffix, never a board, score, clock or new shuffle.
// The enclosing adapter commits once under its normal revision/receipt checks.
export function replaySteps(s:MegaRun,steps:MegaSteps,at:number,enabled?:boolean){
 if(!enabled||steps.from!==s.revision||steps.hole!==s.hole||!Array.isArray(steps.actions)||
    !steps.actions.length||steps.actions.length>100)throw Error('mega:stale_action');
 let next=s;
 for(const action of steps.actions){
  if(!action||!['open','draw','discard','replace','stand-pat'].includes(action.type)||
     next.phase==='scoring'||next.status!=='active'||next.deadline<=at)throw Error('mega:invalid_action');
  next=applyIntent(next,action as Intent,at);
 }
 return next;
}
