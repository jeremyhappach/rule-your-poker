import type {AudioCue} from '@/lib/audio/audioManager';
import {scoreCountCue} from '@/lib/run21/scoreCountCue';
import {TRI_TOWER_SLOT,TRI_TOWER_FLIGHT,TRI_TOWER_COUNT,TRI_STOCK_COUNT,type TriScorePlan} from './scoreSequence';

/** One canonical audio timeline seeks without replaying already-presented card dings. */
export function triScoreCue(plan:TriScorePlan,elapsed:number,remaining:number):AudioCue{
 return {durationMs:Math.max(0,remaining-5),schedule(ctx,destination,track){
  if(ctx.state!=='running')return false;
  let scheduled=false,before=plan.base;
  const count=(from:number,to:number,start:number,end:number)=>{
   if(to<=from||elapsed>=end)return;
   const cursor=Math.max(elapsed,start),delay=Math.max(0,start-elapsed);
   scheduled=scoreCountCue(from,to,cursor-start,end-cursor,delay,true).schedule(ctx,destination,track)||scheduled;
  };
  plan.towers.forEach((tower,i)=>{const start=plan.offset+250+i*TRI_TOWER_SLOT;count(before,before+tower.amount,start+TRI_TOWER_FLIGHT,start+TRI_TOWER_FLIGHT+TRI_TOWER_COUNT);before+=tower.amount;});
  for(let i=0;i<plan.cards;i++){
   const at=plan.stockStart+(i+1)*TRI_STOCK_COUNT/plan.cards;
   if(at<elapsed||at>=elapsed+remaining)continue;
   const pitch=[784,880,988,1046.5,1174.7,1318.5,1568][i%7],time=ctx.currentTime+(at-elapsed)/1000;
   for(const [multiple,level,duration] of [[1,.055,.18],[2,.014,.12]]){
    const osc=track(ctx.createOscillator()),gain=track(ctx.createGain());osc.type='sine';osc.frequency.setValueAtTime(pitch*multiple,time);
    gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(level,time+.006);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(gain);gain.connect(destination);osc.start(time);osc.stop(time+duration);scheduled=true;
   }
  }
  count(plan.final-plan.timeBonus,plan.final,plan.timerStart,plan.countEnd);
  return scheduled;
 }};
}
