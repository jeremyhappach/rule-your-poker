import type {AudioCue} from '@/lib/audio/audioManager';
import type {View} from './core';
export type CharlieSound='correct'|'dodge'|'attack'|'defeat'|'victory'|'hit'|'warning'|'pizza'|'jump'|'duck';
export function charlieSound(previous:View|null,next:View):CharlieSound|null {
 if(!previous||previous.id!==next.id||next.eventId<=previous.eventId)return null;
 if(previous.phase==='question'&&next.phase==='chase')return 'correct';
 if(next.event==='blocked')return 'dodge';
 return ['dodge','attack','defeat','victory','hit','warning','pizza','jump','duck'].includes(next.event)?next.event as CharlieSound:null;
}
export function charlieCue(event:CharlieSound):AudioCue {
 const swish=event==='dodge'||event==='attack'||event==='jump'||event==='duck';
 const notes=event==='victory'?[261.63,329.63,392,523.25,659.25,783.99,1046.5]:event==='defeat'?[392,523.25,659.25,783.99]:event==='correct'?[659.25,880,1046.5]:event==='hit'?[130,90]:event==='warning'?[220,220]:event==='pizza'?[659.25,880]:[];
 const durationMs=swish?(event==='attack'?420:240):(notes.length-1)*140+360;
 return {durationMs,schedule(context,destination,track){
  const start=context.currentTime;
  if(swish){
   const length=event==='attack'?.32:.19,buffer=context.createBuffer(1,Math.ceil(context.sampleRate*length),context.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   const source=track(context.createBufferSource()),filter=track(context.createBiquadFilter()),gain=track(context.createGain());
   source.buffer=buffer;filter.type='bandpass';filter.Q.value=.7;filter.frequency.setValueAtTime(event==='attack'?1800:2600,start);filter.frequency.exponentialRampToValueAtTime(250,start+length);
   gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.28,start+.025);gain.gain.exponentialRampToValueAtTime(.001,start+length);
   source.connect(filter);filter.connect(gain);gain.connect(destination);source.start(start);source.stop(start+length);
   if(event==='attack'){const o=track(context.createOscillator()),g=track(context.createGain());o.type='triangle';o.frequency.setValueAtTime(150,start+.09);o.frequency.exponentialRampToValueAtTime(55,start+.3);g.gain.setValueAtTime(0,start);g.gain.setValueAtTime(.2,start+.09);g.gain.exponentialRampToValueAtTime(.001,start+.36);o.connect(g);g.connect(destination);o.start(start+.09);o.stop(start+.38);}
  }
  notes.forEach((hz,i)=>{const o=track(context.createOscillator()),g=track(context.createGain()),at=start+i*.14;o.type=event==='hit'?'triangle':'sine';o.frequency.setValueAtTime(hz,at);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(event==='defeat'||event==='victory'?.13:.09,at+.012);g.gain.exponentialRampToValueAtTime(.001,at+.32);o.connect(g);g.connect(destination);o.start(at);o.stop(at+.34);});return true;
 }};
}
