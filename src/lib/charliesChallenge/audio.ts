import type {AudioCue} from '@/lib/audio/audioManager';
export function charlieCue(event:string):AudioCue {
 const notes=event==='victory'?[261,330,392,523,659,784,1046]:event==='defeat'?[392,523,659,784]:event==='hit'?[130,90]:event==='warning'?[220,220]:event==='pizza'?[659,880]:event==='attack'?[330,165]:[440,660];
 return {durationMs:notes.length*150+350,schedule(context,destination,track){notes.forEach((hz,i)=>{const o=track(context.createOscillator()),g=track(context.createGain()),at=context.currentTime+i*.15;o.type=event==='hit'?'triangle':'sine';o.frequency.setValueAtTime(hz,at);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(.09,at+.012);g.gain.exponentialRampToValueAtTime(.001,at+.3);o.connect(g);g.connect(destination);o.start(at);o.stop(at+.32);});return true;}};
}
