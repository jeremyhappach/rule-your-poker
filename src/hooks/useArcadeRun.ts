import {useTriLocal} from './useTriLocal';
import {useRun21Fast} from './useRun21Fast';
import {arcadeFastContext} from '@/lib/run21/fastAdapters';
import {confirmedArcadePass} from '@/lib/arcade/passPresentation';
import {useRun21Action} from './useRun21Action';
import {UncertainRun21Action} from '@/lib/run21/actionPresentation';
import {roundIntro} from '@/lib/run21/roundIntro';
import {legalColumns} from '@/lib/run21/rules';
import {run21SnapshotTiming,run21RoundTiming,run21Timing} from '@/lib/run21/diagnostics';
import {useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {arcadeRequest} from '@/lib/arcade/client';
import type {ArcadeRunIntent,ArcadeSnapshot,ArcadeRunSnapshot} from '@/lib/arcade/model';
import type {TriArcadeSnapshot} from '@/lib/arcade/model';
import {useTriIntentBuffer} from './useTriIntentBuffer';
import {triTiming} from '@/lib/triTowers/diagnostics';
export function useArcadeRun<T extends ArcadeRunSnapshot=ArcadeSnapshot>(runId:string,trackRoundPresentation=false){
 const [snapshot,setSnapshot]=useState<T|null>(null),[error,setError]=useState(''),[pending,setPending]=useState(false);
 const [now,setNow]=useState(0),state=useRef<T|null>(null),generation=useRef(0),busy=useRef(false);
 const anchor=useRef({server:0,local:0}),initial=useRef(true),[completedOnEntry,setCompletedOnEntry]=useState(false);
 const [completionLive,setCompletionLive]=useState(false),epoch=useRef(0),finishedSeen=useRef(false);
 const [presentationEpoch,setPresentationEpoch]=useState(0),[audioEpoch,setAudioEpoch]=useState(0);
 const interruptInput=useRef(()=>{});
 const freshPass=useRef<{id:string;before:ArcadeSnapshot}|null>(null),[passReceipt,setPassReceipt]=useState<string|null>(null);
 const interrupt=useCallback(()=>{freshPass.current=null;epoch.current++;if(trackRoundPresentation){setPresentationEpoch(n=>n+1);interruptInput.current();}else setAudioEpoch(n=>n+1);setCompletionLive(false);},[trackRoundPresentation]);
 const accept=useCallback((value:T,recovery=false,requestEpoch=epoch.current)=>{
  if(value.id!==runId)return;
  const previous=state.current;
  if(previous&&value.revision<previous.revision)return;
  if(previous&&value.revision===previous.revision&&JSON.stringify(value.view)!==JSON.stringify(previous.view)){
   setError('State changed unexpectedly. Reconnect to verify your run.');return;
  }
  if(value.game==='run21')run21RoundTiming((value as unknown as ArcadeSnapshot).view.roundNumber);
  // Tag the recovered response as well as the interruption. An old playing frame
  // may remain mounted while the recovery fetch is in flight.
  if(trackRoundPresentation&&previous&&value.revision>previous.revision&&(recovery||requestEpoch!==epoch.current))setPresentationEpoch(n=>n+1);
  if(!trackRoundPresentation&&(recovery||requestEpoch!==epoch.current))setAudioEpoch(n=>n+1);
  if(initial.current){setCompletedOnEntry(value.status!=='active');initial.current=false;}
  if(value.status==='completed'&&!finishedSeen.current){
   finishedSeen.current=true;
   const key='arcade-completion:'+value.id;
   let seen=false;try{seen=sessionStorage.getItem(key)==='1';sessionStorage.setItem(key,'1');}catch{/* Initial-load suppression remains. */}
   setCompletionLive(!seen&&!recovery&&requestEpoch===epoch.current&&!document.hidden&&previous?.status==='active'&&
    !!value.view.scorePresentation&&value.serverAt<value.view.scorePresentation.endsAt);
  }else if(recovery&&value.status!=='active')setCompletionLive(false);
  anchor.current={server:value.serverAt,local:performance.now()};state.current=value;setSnapshot(value);setNow(value.serverAt);setError('');
 },[runId,trackRoundPresentation]);
 const refresh=useCallback(async(recovery=false)=>{
  const current=generation.current,requestEpoch=epoch.current;
  try{const value=await arcadeRequest<T>({op:'state',runId,...(trackRoundPresentation?{game:'tri-towers'}:state.current?.game==='run21'?{game:'run21'}:{})});if(current===generation.current)accept(value,recovery,requestEpoch);}
  catch(e){if(current===generation.current){interrupt();setError(e instanceof Error?e.message:'Connection lost.');}}
 },[runId,accept,interrupt,trackRoundPresentation]);
 const triSnapshot=trackRoundPresentation?snapshot as unknown as TriArcadeSnapshot:null;
 const fastPlaying=triSnapshot?.triMode==='friendly_fast'&&triSnapshot.view.phase==='playing'&&triSnapshot.status==='active';
 const local=useTriLocal({kind:'arcade',sessionId:runId,roundKey:triSnapshot?.view.roundId??'',enabled:!!fastPlaying,now:()=>anchor.current.server+performance.now()-anchor.current.local,accept});
 const intentView=(value:T|null)=>{if(!trackRoundPresentation||!value)return null;const s=value as unknown as TriArcadeSnapshot,v=s.view;if(!['tri-towers/3','tri-towers/4','tri-towers/5'].includes(v.rules?.version))return null;return {scope:runId+':'+v.roundId,actor:runId,roundId:v.roundId,revision:s.revision,phase:v.phase,waste:v.waste,cards:v.cards,removed:v.removed,allowed:!(s.triMode==='friendly_fast'&&v.phase==='playing')&&s.status==='active'&&!error&&!document.hidden&&navigator.onLine&&anchor.current.server+performance.now()-anchor.current.local<v.deadline};};
 const buffer=useTriIntentBuffer('arcade:'+runId,()=>intentView(state.current),async command=>{
  const scope=generation.current,requestEpoch=epoch.current;
  try{const value=await arcadeRequest<T>({op:'action',game:'tri-towers',runId,requestId:command.requestId,revision:command.revision,roundId:command.roundId,intent:command.intent});
   if(scope===generation.current){accept(value,false,requestEpoch);triTiming('snapshot-accepted',command.requestId,undefined,value.view.roundId+':'+value.revision);}
   return intentView(value)!;
  }catch(e){if(scope===generation.current)await refresh(true);throw e;}
 },trackRoundPresentation);
 const run21Action=useRun21Action('arcade:'+runId,snapshot?.game==='run21',async command=>{
  const scope=generation.current,requestEpoch=epoch.current;
  try{
   const value=await arcadeRequest<T>({op:'action',game:'run21',runId,requestId:command.requestId,revision:command.runRevision,roundId:command.roundId,intent:command.intent});
   if(scope===generation.current){
    const fresh=freshPass.current;freshPass.current=null;
    if(fresh?.id===command.requestId&&(!state.current||state.current.revision<value.revision||state.current.revision===value.revision&&JSON.stringify(state.current.view)===JSON.stringify(value.view))&&requestEpoch===epoch.current&&!document.hidden&&navigator.onLine&&confirmedArcadePass(fresh.before,value as unknown as ArcadeSnapshot,command))setPassReceipt(runId+':'+command.roundId+':'+command.requestId);
    run21SnapshotTiming(command.requestId,(value as unknown as ArcadeSnapshot).view);accept(value,false,requestEpoch);
   }
  }catch(e){
   freshPass.current=null;
   if(e instanceof UncertainRun21Action)throw e;
   // Restore confirmed state before releasing a rejected tentative card.
   try{const value=await arcadeRequest<T>({op:'state',game:'run21',runId});if(scope===generation.current)accept(value,true);}
   catch{throw new UncertainRun21Action('Recovery unavailable.');}
   throw e;
  }
 });
 const bufferRef=useRef(buffer);bufferRef.current=buffer;
 const runFastEnabled=snapshot?.game==='run21'&&snapshot.run21Mode==='friendly_fast';
 const runFast=useRun21Fast('arcade:'+runId,runFastEnabled,arcadeFastContext(snapshot?.game==='run21'?snapshot as unknown as ArcadeSnapshot:null),{
  now:()=>anchor.current.server+performance.now()-anchor.current.local,uncertain:e=>e instanceof UncertainRun21Action,
  send:async body=>{const value=await arcadeRequest<T>(body);return {context:arcadeFastContext(value as unknown as ArcadeSnapshot),requestId:value.requestId,accept:()=>accept(value)};},
  refresh:async()=>{const value=await arcadeRequest<T>({op:'state',game:'run21',runId});return {context:arcadeFastContext(value as unknown as ArcadeSnapshot),accept:()=>accept(value,true)};},
  sendBatch:async actions=>{const value=await arcadeRequest<T>({op:'fast_actions',game:'run21',runId,actions});return {context:arcadeFastContext(value as unknown as ArcadeSnapshot),acceptedRequestIds:value.acceptedRequestIds,accept:()=>accept(value)};},
 });
 interruptInput.current=()=>buffer.interrupt();
 useEffect(()=>{
  generation.current++;const currentGeneration=generation.current;state.current=null;initial.current=true;finishedSeen.current=false;busy.current=false;setSnapshot(null);setPending(false);setCompletedOnEntry(false);setCompletionLive(false);setPresentationEpoch(0);
  void refresh(true);
  const channel=supabase.channel('arcade:'+runId+':'+crypto.randomUUID()).on('postgres_changes',
   {event:'UPDATE',schema:'public',table:'arcade_revisions',filter:'run_id=eq.'+runId},()=>{if(!trackRoundPresentation||currentGeneration===generation.current)void refresh();}).subscribe(status=>{if(state.current?.game==='run21')run21Timing(status==='SUBSCRIBED'?'subscription-open':status==='CLOSED'?'subscription-closed':status==='TIMED_OUT'?'subscription-timeout':'subscription-error');if(trackRoundPresentation&&currentGeneration!==generation.current)return;if(status==='SUBSCRIBED')void refresh(true);else interrupt();});
  const recover=()=>{interrupt();if(trackRoundPresentation){bufferRef.current.interrupt();void bufferRef.current.recover().then(()=>refresh(true));}else void refresh(true);};
  const visible=()=>{interrupt();if(trackRoundPresentation)bufferRef.current.interrupt();if(document.visibilityState==='visible'){if(trackRoundPresentation)void bufferRef.current.recover().then(()=>refresh(true));else void refresh(true);}};
  window.addEventListener('focus',recover);window.addEventListener('online',recover);window.addEventListener('offline',interrupt);document.addEventListener('visibilitychange',visible);
  let frame=0,last=0;const tick=(time:number)=>{if(time-last>=80){last=time;setNow(anchor.current.server+performance.now()-anchor.current.local);}frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);
  return()=>{generation.current++;cancelAnimationFrame(frame);void supabase.removeChannel(channel);window.removeEventListener('focus',recover);window.removeEventListener('online',recover);window.removeEventListener('offline',interrupt);document.removeEventListener('visibilitychange',visible);};
 },[runId,refresh,interrupt,trackRoundPresentation]);
 // A single fetch at the persisted boundary keeps connected intros timely.
 // This never advances local state; the independent worker owns zero-client recovery.
 useEffect(()=>{
  if(snapshot?.dueAt==null)return;
  const remaining=snapshot.dueAt-(anchor.current.server+performance.now()-anchor.current.local);
  const timer=setTimeout(()=>void refresh(),Math.max(0,remaining)+25);
  return()=>clearTimeout(timer);
 },[snapshot?.revision,snapshot?.dueAt,refresh]);
 const act=useCallback(async(intent:ArcadeRunIntent)=>{
  if(fastPlaying&&['remove','draw','take_score'].includes(intent.type)){local.enqueue(intent as import('@/lib/triTowers/fastRules').FastAction);return;}
  if(fastPlaying){await local.controller.flush();if(local.controller.pending||local.controller.blocked)return;}
  if(trackRoundPresentation&&!fastPlaying&&intentView(state.current)){buffer.enqueue(intent as import('@/lib/triTowers/intentBuffer').BufferedIntent);return;}
  const current=state.current;if(!current||busy.current)return;
  if(current.game==='run21'){
   if(runFastEnabled&&['place','pass','collect'].includes(intent.type)&&!run21Action.pending){await runFast.enqueue(intent as import('@/lib/run21/board').BoardAction);return;}
   if(runFastEnabled&&runFast.controller?.pending)return;
   const view=(current as unknown as ArcadeSnapshot).view,id=view.viewerId,board=id?view.boards[id]:null;
   const at=anchor.current.server+performance.now()-anchor.current.local;
   if(!id||!board||current.status!=='active'||document.hidden||!navigator.onLine)return;
   if(intent.type!=='abandon'&&(roundIntro(view,at)||view.scorePresentation||board.result||!board.current||view.active_player_id!==id||(board.deadline!==null&&at>=board.deadline)))return;
   if(intent.type==='place'&&!legalColumns(board,view.config).includes(intent.column))return;
   if(!['place','pass','collect','abandon'].includes(intent.type))return;
   const requestId=crypto.randomUUID();
   if(intent.type==='pass')freshPass.current={id:requestId,before:current as unknown as ArcadeSnapshot};
   await run21Action.submit({requestId,roundId:view.roundId!,playerId:id,revision:board.revision,runRevision:current.revision,intent:intent as import('@/lib/arcade/model').ArcadeIntent});return;
  }
  busy.current=true;setPending(true);const scope=generation.current,requestEpoch=epoch.current;
  try{const value=await arcadeRequest<T>({op:'action',runId,requestId:crypto.randomUUID(),revision:current.revision,roundId:current.view.roundId,intent});if(scope===generation.current)accept(value,false,requestEpoch);}
  catch(e){if(scope===generation.current){interrupt();await refresh(true);setError(e instanceof Error?e.message:'Action failed.');}}
  finally{if(scope===generation.current){busy.current=false;setPending(false);}}
 },[runId,accept,refresh,interrupt,trackRoundPresentation,buffer,run21Action.submit,fastPlaying,local,runFastEnabled,runFast,run21Action.pending]);
 const input=!fastPlaying&&intentView(snapshot)?buffer:undefined;
 const canonical=fastPlaying&&local.board&&snapshot?{...snapshot,view:{...snapshot.view,...local.board}} as T:snapshot;
 const runView=canonical?.game==='run21'?(canonical as unknown as ArcadeSnapshot).view:null;
 const displayed=runFastEnabled&&runFast.board&&canonical&&runView?.viewerId&&!runView.scorePresentation&&!runView.boards[runView.viewerId]?.result?{...canonical,view:{...runView,boards:{...runView.boards,[runView.viewerId]:runFast.board}}} as T:canonical;
 return {snapshot:displayed,fastPlacement:runFast.placement,passReceipt,error:error||run21Action.error||runFast.error||(fastPlaying&&local.controller.blocked?local.error:''),pending:pending||!!input?.busy||run21Action.pending||runFast.pending||!!fastPlaying&&(local.controller.blocked||local.controller.finishedLocally),placement:run21Action.placement,now,act,refresh:async()=>{await run21Action.recover();await runFast.recover();await refresh();},completedOnEntry,completionLive,presentationEpoch,audioEpoch,interruptPresentation:interrupt,input,recoverInput:async()=>{local.recover();buffer.interrupt();await buffer.recover();await refresh(true);}};
}

