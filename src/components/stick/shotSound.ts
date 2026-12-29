import {platformAudio} from '@/lib/audio/platformAudio';

// Short impacts triggered by the frame that crosses the actual contact.
// No scheduled tail of events can run ahead of Pause, Skip or a background tab.
export function shotSound(userId:string,shot:string,event:number,kind:string){
 const pocket=kind==='pot',frequency=pocket?190:kind==='hit'?1150:740;
 platformAudio.present({userId,id:'stick-impact:'+shot+':'+event,cue:{
  durationMs:pocket?190:85,policy:{group:'stick-impact',priority:15,intervalMs:45},
  schedule(ctx,destination,track){
   const at=ctx.currentTime,end=at+(pocket?.17:.07);
   const osc=track(ctx.createOscillator()),gain=track(ctx.createGain());
   osc.type='triangle';osc.frequency.setValueAtTime(frequency,at);
   osc.frequency.exponentialRampToValueAtTime(frequency*.47,end);
   gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(pocket?.18:.105,at+.001);
   gain.gain.exponentialRampToValueAtTime(.0001,end);
   osc.connect(gain);gain.connect(destination);osc.start(at);osc.stop(end);
   return true;
  }
 }});
}
