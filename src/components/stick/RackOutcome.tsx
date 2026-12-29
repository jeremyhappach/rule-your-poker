import {useCallback,useEffect,useRef,useState} from 'react';
import {Trophy} from 'lucide-react';
import type {AudioCue} from '@/lib/audio/audioManager';
import {platformAudio} from '@/lib/audio/platformAudio';
import {celebrationCueAt} from '@/lib/audio/celebrationCue';
import {celebrateCanonicalWinner} from '@/lib/canonicalShell/winnerCelebration';
import {usePlayback} from '@/lib/delayed/usePlayback';

// A low, falling two-voice sigh on the shared, mute-aware gameplay graph.
const defeat:AudioCue={
 durationMs:1900,
 schedule(ctx,destination,track){
  const start=ctx.currentTime;
  for(const ratio of [1,1.495]){
   const tone=track(ctx.createOscillator()),volume=track(ctx.createGain());
   tone.type='triangle';
   tone.frequency.setValueAtTime(329.6*ratio,start);
   tone.frequency.exponentialRampToValueAtTime(246.9*ratio,start+.48);
   tone.frequency.exponentialRampToValueAtTime(146.8*ratio,start+1.28);
   tone.frequency.exponentialRampToValueAtTime(138*ratio,start+1.85);
   volume.gain.setValueAtTime(.0001,start);
   volume.gain.exponentialRampToValueAtTime(.16/ratio,start+.035);
   volume.gain.linearRampToValueAtTime(.10/ratio,start+1.15);
   volume.gain.exponentialRampToValueAtTime(.0001,start+1.85);
   tone.connect(volume);volume.connect(destination);tone.start(start);tone.stop(start+1.86);
  }
  return true;
 }
};

type Props={identity:string;userId:string;won:boolean;timeout:boolean;detail?:string;onDone:()=>Promise<void>};
export function RackOutcome({identity,userId,won,timeout,detail,onDone}:Props){
 const {elapsed,active,done}=usePlayback(5000,identity,true,true);
 const [failed,setFailed]=useState(false),[pending,setPending]=useState(false);
 const sent=useRef(false),finish=useRef(onDone);
 finish.current=onDone;
 const advance=useCallback(()=>{
  if(sent.current||document.hidden||!navigator.onLine)return;
  sent.current=true;setFailed(false);setPending(true);
  void finish.current().catch(()=>{sent.current=false;setFailed(true);setPending(false)});
 },[]);
 useEffect(()=>{
  if(!active)return;
  if(won)celebrateCanonicalWinner('stick:'+identity,userId,[userId],true,false);
  platformAudio.present({userId,id:'stick:'+identity,cue:won?celebrationCueAt():defeat});
 },[active,identity,userId,won]);
 useEffect(()=>{if(done&&!failed)advance()},[advance,done,failed]);
 useEffect(()=>{
  if(!failed)return;
  window.addEventListener('online',advance);
  document.addEventListener('visibilitychange',advance);
  return ()=>{window.removeEventListener('online',advance);document.removeEventListener('visibilitychange',advance)};
 },[advance,failed]);
 return <div className="stick-ending" data-win={won} role="dialog" aria-labelledby="stick-outcome" aria-describedby={detail?'stick-reason':undefined}>
  <div className="stick-verdict">
   <div className="stick-emblem" aria-hidden="true">{won?<Trophy/>:<b>8</b>}</div>
   <h2 id="stick-outcome">{won?'YOU WIN!':'YOU LOST'}</h2>
   {detail&&<span id="stick-reason" className="stick-reason">{detail}</span>}
   {timeout&&<span>Time expired</span>}
   {failed&&<span role="alert">Result saved. Try again to open it.</span>}
   {!active&&<span role="status">Waiting for connection…</span>}
   <button autoFocus className="stick-gold" disabled={pending||!active} onClick={advance}>
    {pending?'Opening…':failed?'Retry':'OK'}
    <i aria-hidden="true" style={{transform:'scaleX('+(1-elapsed/5000)+')'}}/>
   </button>
  </div>
 </div>;
}
