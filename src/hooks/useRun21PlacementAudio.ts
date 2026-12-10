import {useEffect,useRef,useState} from 'react';
import {platformAudio} from '@/lib/audio/platformAudio';
import {approvedSound} from '@/lib/audio/approvedSounds';
import {PlacementAudio} from '@/lib/run21/placementAudio';
import type {BoardFeedbackEvent} from '@/lib/run21/exact21Feedback';
import type {FastPlacement} from '@/lib/run21/fastPlay';

export function useRun21PlacementAudio(userId:string,scope:string,events:BoardFeedbackEvent[]|undefined,epoch:number,enabled:boolean,passReceipt:string|null=null,local:{playerId:string;placement:FastPlacement|null}|null=null){
  const [interruption,setInterruption]=useState(0);
  const lastPass=useRef(passReceipt);
  const localPlayer=local?.playerId,placement=local?.placement;
  const lastPlacement=useRef(placement?.requestId);
  const receipts=useRef(new PlacementAudio()),stops=useRef(new Set<()=>void>());
  useEffect(()=>{
    // Fast owns this viewer's fresh placement cue. Authority still owns opponent
    // sounds; neither an acknowledgment nor a recovered local tail replays it.
    const confirmed=(events??[]).filter(e=>!(localPlayer&&e.actorId===localPlayer&&e.type==='card_placed'));
    let action=receipts.current.accept(scope+':'+interruption,epoch,confirmed,enabled&&!document.hidden&&navigator.onLine),localPlay=false;
    if(placement?.requestId!==lastPlacement.current){
      lastPlacement.current=placement?.requestId;
      if(placement&&placement.playerId===localPlayer&&enabled&&!document.hidden&&navigator.onLine){action={key:'local:'+scope+':'+placement.requestId,kind:'play'};localPlay=true;}
    }
    if(passReceipt!==lastPass.current){
      lastPass.current=passReceipt;
      if(passReceipt&&enabled&&!document.hidden&&navigator.onLine){action={key:passReceipt,kind:'pass'};localPlay=false;}
    }
    if(!action)return;
    const approved=approvedSound(action.kind==='play'?'slide':'flip');
    // Fresh durable actions each own a cue, including rapid successive placements.
    const cue=approved&&(action.kind==='pass'||localPlay)?{...approved,policy:{priority:action.kind==='pass'?50:10,group:localPlay?'run21-placement':'run21-pass',intervalMs:0}}:approved;
    if(!cue){platformAudio.present({userId,id:'run21-swoosh:'+action.key});return;}
    const startedAt=performance.now();
    // A fresh action may be the first gesture after reload; bound native resume to 150 ms.
    const lifetime=cue.durationMs+(action.kind==='pass'||localPlay?150:25);
    const stop=platformAudio.follow({userId,id:'run21-swoosh:'+action.key,startedAt,expiresAt:startedAt+lifetime,cueAt:()=>cue});
    stops.current.add(stop);
    setTimeout(()=>stops.current.delete(stop),lifetime+20);
    // A newer action must not truncate the preceding cue.

  },[scope,events,epoch,enabled,userId,interruption,passReceipt,localPlayer,placement]);
  useEffect(()=>{
    const cancel=()=>{stops.current.forEach(stop=>stop());stops.current.clear();};
    const hidden=()=>{cancel();setInterruption(n=>n+1);};
    window.addEventListener('offline',hidden);document.addEventListener('visibilitychange',hidden);
    return()=>{cancel();window.removeEventListener('offline',hidden);document.removeEventListener('visibilitychange',hidden);};
  },[scope,epoch,userId,enabled]);
}
