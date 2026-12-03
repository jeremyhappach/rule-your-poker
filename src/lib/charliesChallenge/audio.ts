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
 const swish=event==='dodge'||event==='jump'||event==='duck';
 const notes=event==='victory'?[261.63,329.63,392,523.25,659.25,783.99,1046.5]:event==='defeat'?[392,523.25,659.25,783.99]:event==='correct'?[659.25,880,1046.5]:event==='hit'?[130,90]:event==='warning'?[220,220]:event==='pizza'?[659.25,880]:[];
 const durationMs=event==='attack'?280:swish?240:(notes.length-1)*140+360;
 return {durationMs,schedule(context,destination,track){
  const start=context.currentTime;
  if(event==='attack'){
   // A dry midrange crack and short resonant knock; no swept whoosh.
   const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.055),context.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(context.sampleRate*.009));
   const crack=track(context.createBufferSource()),filter=track(context.createBiquadFilter()),gain=track(context.createGain());
   crack.buffer=buffer;filter.type='highpass';filter.frequency.value=950;gain.gain.value=.48;crack.connect(filter);filter.connect(gain);gain.connect(destination);crack.start(start);crack.stop(start+.055);
   for(const [hz,volume] of [[420,.24],[760,.09]]){const tone=track(context.createOscillator()),g=track(context.createGain());tone.type='triangle';tone.frequency.setValueAtTime(hz,start);tone.frequency.exponentialRampToValueAtTime(hz*.45,start+.13);g.gain.setValueAtTime(volume,start);g.gain.exponentialRampToValueAtTime(.001,start+.21);tone.connect(g);g.connect(destination);tone.start(start);tone.stop(start+.23);}
  }
  if(swish){
   const length=.19,buffer=context.createBuffer(1,Math.ceil(context.sampleRate*length),context.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   const source=track(context.createBufferSource()),filter=track(context.createBiquadFilter()),gain=track(context.createGain());
   source.buffer=buffer;filter.type='bandpass';filter.Q.value=.7;filter.frequency.setValueAtTime(3600,start);filter.frequency.exponentialRampToValueAtTime(700,start+length);
   gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.28,start+.025);gain.gain.exponentialRampToValueAtTime(.001,start+length);
   source.connect(filter);filter.connect(gain);gain.connect(destination);source.start(start);source.stop(start+length);
  }
  notes.forEach((hz,i)=>{const o=track(context.createOscillator()),g=track(context.createGain()),at=start+i*.14;o.type=event==='hit'?'triangle':'sine';o.frequency.setValueAtTime(hz,at);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(event==='defeat'||event==='victory'?.13:.09,at+.012);g.gain.exponentialRampToValueAtTime(.001,at+.32);o.connect(g);g.connect(destination);o.start(at);o.stop(at+.34);});return true;
 }};
}
