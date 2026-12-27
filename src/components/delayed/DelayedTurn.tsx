import {TimedTurn,hasRoundClock,runningRound,turnLabel} from './AsyncTurnPause';
import {journal as dropJournal,scope as dropScope,type Receipt as DropReceipt} from '@/lib/drop357/fastRound';
import {run21Journal} from '@/lib/run21/durableAction';
import {useRun21Fast} from '@/hooks/useRun21Fast';
import {asyncFastContext} from '@/lib/run21/fastAdapters';
import {prepareAsyncTransition} from '@/lib/delayed/preparedTransition';
import {useAutomaticRecovery} from '@/hooks/useAutomaticRecovery';
import {definitiveDelayedRejection} from '@/lib/delayed/client';
import {GameplayRulesLabel} from '@/components/GameplayRulesLabel';
import {Drop357TurnBoard} from './Drop357FastBoard';
import type {DropCommand} from '@/lib/drop357/model';
import {finalRankMs} from '@/lib/drop357/presentation';
import {beginRun21Placement,finishRun21Capture,observeRun21CaptureRound,run21CaptureMark,run21CaptureScope} from '@/lib/run21/localCapture';
import {Run21CaptureIndicator} from '@/components/admin/Run21Diagnostics';
import {TriCaptureIndicator} from '@/components/admin/TriTowersDiagnostics';
import {beginTriAction,bindTriCommand,triCaptureMark} from '@/lib/triTowers/localCapture';
import {cancelTriCaptureInput,triCaptureInputEvent,useTriCaptureActive,useTriCaptureLifetime} from '@/hooks/useTriLocalCapture';
import {OptionalBonusDialog} from '@/components/OptionalBonusDialog';
import {AsyncSessionName} from './AsyncSessionName';
import type {LabCommand} from '@/lib/cribLab/model';
import {OriginalsBoard} from '@/components/originals/OriginalsBoard';
import {MegaCompetitionBoard} from '@/components/megaCardGolf/MegaCompetitionBoard';
import {MegaCompetitionScorecard} from '@/components/megaCardGolf/MegaCompetitionScorecard';
import {playingTopic,roundGameplayRunning,usePlayingPresence} from '@/lib/delayed/playingPresence';
import {admitTurnSnapshot} from '@/lib/delayed/turnSnapshot';
import {localTurnPresentation} from '@/lib/delayed/turnAudio';
import {useAsyncTriInput} from '@/hooks/useAsyncTriInput';
import {useTriFast} from '@/hooks/useTriFast';
import type {FastEnvelope} from '@/lib/triTowers/fastCrypto';
import type {TriIntentBuffer} from '@/lib/triTowers/intentBuffer';
import {useRun21PlacementAudio} from '@/hooks/useRun21PlacementAudio';
import {useRun21Bell} from '@/hooks/useRun21Bell';
import {roundIntro} from '@/lib/run21/roundIntro';
import type {BoardFeedbackEvent} from '@/lib/run21/exact21Feedback';
import {ASYNC_SCORE_HOLD_MS,reviewSchedule} from '@/lib/delayed/reviewPresentation';
import {AsyncTurnStage} from './AsyncTurnStage';
import {asyncRoundTitle,postRoundPath} from '@/lib/delayed/sealedRounds';
import {TriScorePill} from '@/components/triTowers/TriTowersPresentation';
import {QuintzeeView} from '@/components/quintzee/QuintzeeView';
import type {QuintzeeSnapshot} from '@/lib/quintzee/model';
import {TakeTwoView} from '@/components/takeTwo/TakeTwoView';
import type {TakeTwoSnapshot} from '@/lib/takeTwo/model';
import {BoxdropView} from '@/components/boxdrop/BoxdropView';
import type {BoxdropSnapshot} from '@/lib/boxdrop/model';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {supabase} from '@/integrations/supabase/client';
import {delayedRequest,DelayedRequestError,gameName} from '@/lib/delayed/client';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {GameplayScore,type GameplayOpponent} from '@/lib/canonicalShell/CompactGameplayHeader';
import {ArrowLeft} from 'lucide-react';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import type {BoardProjection} from '@/lib/run21/model';
import {SCORE_PRESENTATION_MS} from '@/lib/run21/model';
import {medalDuration} from '@/lib/run21/rulesets';
import {displayedScore} from '@/lib/run21/presentation';
import type {ScoreCelebrationReceipt} from '@/lib/run21/scoreCelebration';
import {Run21ScoreCelebration} from '@/components/run21/Run21ScoreCelebration';
import {useRun21ScoreAudio} from '@/hooks/useRun21ScoreAudio';
import {useRun21FailureAudio} from '@/hooks/useRun21FailureAudio';
import {Run21Felt} from '@/components/run21/Run21Felt';
import {Run21Timer} from '@/components/run21/Run21PlayerPane';
import {Run21ScoringReference} from '@/components/run21/Run21ScoringHelp';
import {Run21SpaceScene} from '@/components/run21/Run21SpaceScene';
import {TriTowersBoard,TriTowersRules} from '@/components/triTowers/TriTowersView';
import {roundResultPresentation} from '@/lib/triTowers/stagePresentation';
import type {project} from '../../../server/delayed/adapter';
import '@/lib/arcade/arcade.css';
type Snapshot=Awaited<ReturnType<typeof project>>;

export function DelayedTurn({childId,matchId,userId,expectedRound,autoStart=false,entryConfirmed=false,players:participants=[],headerOpponent,realMoney=false,onComplete}:{childId:string;matchId:string;userId:string;expectedRound?:number;autoStart?:boolean;entryConfirmed?:boolean;players?:{id:string;name:string}[];headerOpponent?:GameplayOpponent;realMoney?:boolean;onComplete?:()=>void|Promise<void>}){
 const [turnConfirmed,setTurnConfirmed]=useState(entryConfirmed);
 const [fastEnvelope,setFastEnvelope]=useState<FastEnvelope|null>(null);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[requestError,setError]=useState(''),[pending,setPending]=useState(false),[now,setNow]=useState(Date.now()),[tab,setTab]=useState<ShellTabId>('cards');
 const [verificationError,setVerificationError]=useState('');
 const error=requestError||verificationError;
 const requestKey='ptown:async-turn:request:'+userId+':'+childId;
 const run21Loaded=useRef(false),savingRun21=useRef(false);
 const clock=useRef({at:Date.now(),received:performance.now()}),generation=useRef(0),request=useRef<Record<string,unknown>|null>(readPendingTurn(requestKey)),initialSegment=useRef<number|null>(null);
 const initialRound=useRef<number|null>(null);
 const [continuedTurn,setContinuedTurn]=useState<{segment:number;round:number}|null>(null);
 const [bonusIntro,setBonusIntro]=useState<{key:string;duration:number;done:boolean}|null>(null);
 const bonusIntroActive=!!bonusIntro&&!bonusIntro.done;
 const triController=useRef<TriIntentBuffer|null>(null);
 const freshAction=useRef<{id:unknown;before:Snapshot;startedAt:number}|null>(null);
 const captureConfirmation=useRef<{requestId:string;revision:number}|null>(null);
 const triCaptureActive=useTriCaptureActive(snapshot?.game==='tri-towers');
 useTriCaptureLifetime(snapshot?.game==='tri-towers',childId);
 useLayoutEffect(()=>{
  if(!triCaptureActive||snapshot?.game!=='tri-towers')return;
  if(pending)triCaptureMark(request.current?.requestId,'feedbackDOM');
  if(captureConfirmation.current?.revision===snapshot.revision)triCaptureMark(captureConfirmation.current.requestId,'confirmedDOM');
 },[snapshot,pending,triCaptureActive]);
 const [labCue,setLabCue]=useState<LabCommand|null>(null);
 const [dropCue,setDropCue]=useState<DropCommand|null>(null);
 const [audio,setAudio]=useState({liveEntry:false,epoch:0,events:[] as BoardFeedbackEvent[]});
 const interruptAudio=useCallback(()=>{freshAction.current=null;setLabCue(null);setDropCue(null);setAudio(p=>({liveEntry:false,epoch:p.epoch+1,events:[]}));},[]);
 useEffect(()=>{if(tab!=='cards')interruptAudio();},[tab,interruptAudio]);
 const scoreRoot=useRef<HTMLDivElement>(null);
 const [medal,setMedal]=useState<ScoreCelebrationReceipt|null>(null),seenMedal=useRef<string|null>(null);
 const retireMedal=useCallback(()=>setMedal(null),[]);
 const navigate=useNavigate(),latest=useRef<Snapshot|null>(null);
 const returned=useRef(false);
 // Completion is a route destination, not a transport identity. Parent render
 // callbacks must not replace the subscription or invalidate an in-flight read.
 const completion=useRef(onComplete);completion.current=onComplete;
 const hasCompletion=!!onComplete;
 const failedExit=useRef<Snapshot|null>(null);
 const finish=useCallback((value:Snapshot,finished=true)=>{
  if(returned.current)return;returned.current=true;
  if(completion.current){
   void Promise.resolve().then(()=>completion.current?.()).catch(()=>{failedExit.current=value;setError('Unable to prepare saved results. Retry safely.');});return;
  }
  const completed=finished&&initialRound.current!==null&&value.ownResults.some(r=>r.round===initialRound.current);
  const path=value.flowVersion&&completed?postRoundPath(matchId,childId,initialRound.current!):'/delayed/'+matchId+(!value.flowVersion&&value.terminal&&!value.bonusAvailable?'?review='+childId+(finished?'&finished=1':''):'');
  void prepareAsyncTransition(path,userId).then(state=>navigate(state?.asyncDestination??path,{replace:true,state})).catch(()=>{failedExit.current=value;setError('Unable to prepare saved results. Retry safely.');});
 },[matchId,childId,userId,navigate]);
 const accept=useCallback((value:Snapshot,command?:Record<string,unknown>|null,diagnosticRequestId?:string)=>{
  // Ciphertext/nonce vary across deliveries; they are transport, not canonical progress.
  const envelope=value.fast,mega=value.megaFast;value={...value,megaFast:undefined,fast:undefined,requestId:undefined,acceptedRequestIds:undefined,batchError:undefined};
  const triRequestId=value.game==='tri-towers'?command?.requestId??diagnosticRequestId:undefined;
  if(triRequestId)triCaptureMark(triRequestId,'admissionStart');
  if(value.game==='run21')run21CaptureMark(command?.requestId,'admissionStart');
  if(value.id!==childId||value.matchId!==matchId)throw Error('Turn identity changed. Return to the match.');
  if(returned.current)return;
  if(initialRound.current===null&&value.flowVersion&&expectedRound!==undefined&&value.round!==expectedRound){finish(value);return;}
  const old=latest.current;if(!admitTurnSnapshot(old,value)){if(old&&(value.reviewRevision??0)<(old.reviewRevision??0))throw Error('delayed:review_stale');return;}
  const fresh=freshAction.current;
  if(command&&fresh?.id===command.requestId){
   freshAction.current=null;
   if(!document.hidden&&navigator.onLine){
    const admitted=localTurnPresentation(fresh.before,value,command,userId);
    if(value.game==='357-drop'&&value.revision===fresh.before.revision+1&&fresh.before.board){
     const previous=fresh.before.board as {roundId:string};
     setDropCue({requestId:String(command.requestId),revision:fresh.before.revision,roundId:previous.roundId,intent:command.intent as DropCommand['intent']});
    }
    if(value.game==='crib-lab'&&value.revision===fresh.before.revision+1&&fresh.before.board&&value.board&&(fresh.before.board as {roundId:string}).roundId===(value.board as {roundId:string}).roundId){
     setLabCue({requestId:String(command.requestId),revision:fresh.before.revision,roundId:(value.board as {roundId:string}).roundId,intent:command.intent as LabCommand['intent']});
    }
    if(admitted.start)setAudio({liveEntry:true,epoch:0,events:[]});
    else if(admitted.event)setAudio(p=>({...p,events:[admitted.event!]}));
   }
  }
  if(value.game==='357-drop'){
   for(const r of (value as {verifiedRounds?:DropReceipt[]}).verifiedRounds??[])
    void dropJournal.acknowledge(dropScope(childId,userId,r.roundId),r).catch(()=>{});
  }
  latest.current=value;
  // Skipping closes the decision segment without creating an attempt. The
  // server can already have advanced its round counter past the bonus.
  // Retain the disabled choice until the existing review owner is ready.
  if(old?.optionalBonus?.actor===userId&&old.optionalBonus.choice==='pending'&&
     value.terminal&&!value.bonusAvailable&&!value.ownResults.some(r=>r.round===old.round)){
   finish(value);
   return;
  }
  // A Fast checkpoint or buffered play can verify the turn before a separate
  // read returns. Only an admitted snapshot can retire a verification failure.
  if(navigator.onLine)setVerificationError('');
  if(envelope)setFastEnvelope(envelope);
  else if(value.game!=='tri-towers'||!value.board||(value.board as {phase?:string}).phase!=='playing')setFastEnvelope(null);
  // A duplicate/recovery response cannot rewind an already-running result window.
  const at=old?Math.max(value.serverAt,clock.current.at+performance.now()-clock.current.received):value.serverAt;
  clock.current={at,received:performance.now()};setNow(at);
  setSnapshot(old=>old&&old.revision>value.revision?old:mega?{...value,megaFast:mega}:value);
  if(typeof triRequestId==='string'){
   triCaptureMark(triRequestId,'accepted');captureConfirmation.current={requestId:triRequestId,revision:value.revision};
  }
  if(value.game==='run21'){
   run21CaptureMark(command?.requestId,'admitted');
   if(typeof command?.requestId==='string')captureConfirmation.current={requestId:command.requestId,revision:value.revision};
   const round=initialRound.current??value.round;
   if(value.actor===userId&&value.board)observeRun21CaptureRound(run21CaptureScope(childId,value.round));
   if(value.ownResults.some(r=>r.round===round))finishRun21Capture(run21CaptureScope(childId,round));
  }
  if(initialSegment.current===null){
   initialSegment.current=value.segment;initialRound.current=value.round;
   // Review has released this continuation. Announce an unstarted competitive
   // bonus before issuing Start, so neither network speed nor a running clock
   // can consume the readable transition. Optional choices retain their owner.
   if(hasCompletion&&autoStart&&!entryConfirmed&&value.flowVersion&&value.game==='tri-towers'&&!value.terminal&&value.actor===userId&&!value.board&&!request.current&&
    !value.optionalBonus&&'stages' in value.config&&value.round===Number(value.config.stages)+1&&Number(value.config.roundIntroMs)>0)
    setBonusIntro({key:[matchId,childId,value.segment,value.round].join(':'),duration:Number(value.config.roundIntroMs),done:false});
   if(value.terminal&&!value.bonusAvailable||value.actor!==userId)finish(value,false);
  }else if(value.board)setBonusIntro(current=>current&&!current.done?null:current);
 },[childId,matchId,userId,expectedRound,finish,hasCompletion,autoStart,entryConfirmed]);
 const fast=useTriFast({childId,userId,envelope:fastEnvelope,now:()=>clock.current.at+performance.now()-clock.current.received,accept});
 const runFastEnabled=snapshot?.run21Mode==='friendly_fast';
 const runFast=useRun21Fast('async:'+childId+':'+userId,runFastEnabled,asyncFastContext(snapshot,userId),{
  now:()=>clock.current.at+performance.now()-clock.current.received,uncertain:e=>!definitiveDelayedRejection(e),
  send:async command=>{const value=await delayedRequest<Snapshot>(command);return {context:asyncFastContext(value,userId),requestId:value.requestId,accept:()=>accept(value,command)};},
  refresh:async()=>{const value=await delayedRequest<Snapshot>({op:'state',game:'run21',flowVersion:snapshot?.flowVersion,childId});return {context:asyncFastContext(value,userId),accept:()=>accept(value)};},
  sendBatch:async actions=>{const value=await delayedRequest<Snapshot>({op:'fast_actions',game:'run21',childId,actions});return {context:asyncFastContext(value,userId),acceptedRequestIds:value.acceptedRequestIds,accept:()=>accept(value)};},
 });
 const fastRef=useRef(fast);fastRef.current=fast;
 const isFast=snapshot?.triMode==='friendly_fast'&&!!fastEnvelope;
 const triInput=useAsyncTriInput({childId,userId,read:()=>latest.current,accept,
  available:!pending&&!request.current&&!error&&tab==='cards',now:()=>clock.current.at+performance.now()-clock.current.received,
  enabled:snapshot?.game==='tri-towers'&&snapshot.triMode!=='friendly_fast',interruptAudio});
 triController.current=snapshot?.game==='tri-towers'?triInput:null;
 const refreshCommand=useRef<Record<string,unknown>|null>(null);
 const refreshFlight=useRef<Promise<boolean|void>|null>(null),refreshQueued=useRef(false),refreshLatest=useRef<()=>Promise<boolean|void>>();
 const refresh=useCallback(()=>{
  if(savingRun21.current)return Promise.resolve();
  if(failedExit.current){const value=failedExit.current;failedExit.current=null;returned.current=false;finish(value);return Promise.resolve();}
  // A user action overtakes a background read; it never waits for another request.
  if(refreshFlight.current&&request.current&&!refreshCommand.current){generation.current++;refreshFlight.current=null;refreshQueued.current=false;}
  if(refreshFlight.current){if(!request.current)refreshQueued.current=true;return refreshFlight.current;}
  refreshCommand.current=request.current;
  const task=(async()=>{
  if(fastRef.current.controller.pending&&!fastRef.current.controller.blocked){await fastRef.current.controller.flush();return;}
  if(triController.current?.sent){await triController.current.recover();return;}
  const epoch=generation.current,readFrom=latest.current;let command=request.current;try{
  if(command&&!command.game){
   const probe=await delayedRequest<Snapshot>({op:'state',childId});
   if(epoch!==generation.current)return;
   if(probe.game==='run21'){command=await run21Journal.read(requestKey)??await run21Journal.save(requestKey,command as any);if(epoch!==generation.current)return;request.current=command;run21Loaded.current=true;}
  }
  if(!run21Loaded.current&&(latest.current?.game==='run21'||command?.game==='run21')){
   const saved=await run21Journal.read(requestKey)??(command?.game==='run21'?await run21Journal.save(requestKey,command as any):null);
   if(epoch!==generation.current)return;run21Loaded.current=true;
   if(saved){request.current=saved;command=saved;setPending(true);}
  }
  const value=await delayedRequest<Snapshot>(command??{op:'state',childId,...(latest.current?.flowVersion?{flowVersion:latest.current.flowVersion}:{}),...(latest.current&&['run21','tri-towers','quintzee','chucky-showdown'].includes(latest.current.game)?{game:latest.current.game}:{})});
  if(epoch!==generation.current)return;
  if(value.game==='run21'&&!run21Loaded.current){const saved=await run21Journal.read(requestKey);if(epoch!==generation.current)return;run21Loaded.current=true;if(saved&&!command){request.current=saved;setPending(true);refreshQueued.current=true;}}
  if(command&&value.game==='run21')await run21Journal.remove(requestKey,String(command.requestId));
  if(epoch!==generation.current)return;accept(value,command);if(request.current===command){request.current=null;try{sessionStorage.removeItem(requestKey);}catch{}setPending(false);}else refreshQueued.current=true;setError('');return true;
 }catch(e){if(epoch===generation.current){
  if(!command&&latest.current!==readFrom)return;
  interruptAudio();
  const message=e instanceof Error?e.message:'Unable to reconnect.';
  if(message==='delayed:stale_action'||message==='delayed:review_stale'||definitiveDelayedRejection(e)){
   if(command&&(command.game==='run21'||run21Loaded.current)){try{await run21Journal.remove(requestKey,String(command.requestId));}catch{setError('Unable to update saved play. Retry safely to verify its result.');return;}}
   request.current=null;try{sessionStorage.removeItem(requestKey);}catch{}setPending(false);
   try{const restored=await delayedRequest<Snapshot>({op:'state',childId});if(epoch!==generation.current)return;accept(restored);setError('');}catch{if(epoch===generation.current&&latest.current===readFrom)setVerificationError('Unable to restore the latest turn.');}
  }else if(command)setError(message);
  else setVerificationError(message);
 }}})().finally(()=>{
   if(refreshFlight.current!==task)return;refreshFlight.current=null;
   if(refreshQueued.current){refreshQueued.current=false;void refreshLatest.current?.();}
  });refreshFlight.current=task;return task;
 },[childId,accept,interruptAudio]);
 refreshLatest.current=refresh;
 useAutomaticRecovery(requestKey,!!error,refresh);
 useEffect(()=>{
  let retired=false,interrupted=false;
  const offline=()=>{
   interruptAudio();
   if(!navigator.onLine)setVerificationError('Connection interrupted. Recovering automatically…');
  };
  const focus=()=>{if(!navigator.onLine)offline();else if(document.hidden)interruptAudio();else void refresh();};
  focus();
  const channel=supabase.channel('delayed-turn:'+childId).on('postgres_changes',{event:'*',schema:'public',table:'delayed_match_updates',filter:'user_id=eq.'+userId},payload=>{
   if(retired||document.hidden||!navigator.onLine)return;
   if((payload.new as any).match_id===matchId&&!request.current&&!triController.current?.busy)void refresh();
  }).subscribe(status=>{
   if(retired)return;
   if(status==='SUBSCRIBED'){
    interrupted=false;
    if(!document.hidden&&navigator.onLine&&(!request.current||!refreshFlight.current))void refresh();
   }else if(!interrupted&&(status==='CHANNEL_ERROR'||status==='TIMED_OUT')){
    // Realtime carries invalidations. The SDK rejoins it. Check authority once
    // without interrupting a usable turn or duplicating an in-flight save.
    interrupted=true;
    if(!navigator.onLine){offline();return;}
    if(!document.hidden&&latest.current&&!refreshFlight.current&&!request.current&&!triController.current?.busy&&!fastRef.current.controller.pending&&!failedExit.current)void refresh();
   }
  });
  document.addEventListener('visibilitychange',focus);window.addEventListener('online',focus);
  window.addEventListener('offline',offline);window.addEventListener('pagehide',interruptAudio);window.addEventListener('pageshow',focus);
  return()=>{
   retired=true;
   generation.current++;refreshQueued.current=false;refreshFlight.current=null;void supabase.removeChannel(channel);
   document.removeEventListener('visibilitychange',focus);window.removeEventListener('online',focus);window.removeEventListener('offline',offline);window.removeEventListener('pagehide',interruptAudio);window.removeEventListener('pageshow',focus);
  };
 },[childId,userId,matchId,refresh,interruptAudio]);
 useEffect(()=>{const timer=setInterval(()=>setNow(clock.current.at+performance.now()-clock.current.received),100);return()=>clearInterval(timer);},[]);
 const presentationSegment=continuedTurn?.segment??initialSegment.current;
 const presentationRound=continuedTurn?.round??initialRound.current;
 const ended=!!snapshot&&(snapshot.terminal&&!snapshot.bonusAvailable||snapshot.actor!==userId||snapshot.segment!==presentationSegment);
 // Keep this route's attempt even if later turns arrive while its result plays.
 const result=snapshot?.ownResults.find(r=>r.round===presentationRound);
 const awaitingStart=!!snapshot&&snapshot.game==='quintzee'&&!snapshot.board&&!ended;
 // Empty presentation only. The existing server Start owns dealing, rolls and clocks.
 const board=(ended?result?.board:runFastEnabled&&runFast.board?runFast.board:isFast&&fast.board?fast.board:snapshot?.board) as any ?? (awaitingStart?{rules:snapshot!.config,phase:'ready',deadline:Date.parse(snapshot!.expiresAt),dice:[],held:[],rollsRemaining:3,rollSerial:0,scores:{},potentials:{},scoreBefore:snapshot!.totals[userId]??0,score:snapshot!.totals[userId]??0,result:null}:null);
 usePlayingPresence(snapshot&&roundGameplayRunning(snapshot.game,snapshot.board,now)&&tab==='cards'&&!ended&&!snapshot.held&&now<Date.parse(snapshot.expiresAt)&&!error?playingTopic(matchId,childId,userId,Date.parse(snapshot.expiresAt)):null,true,refresh);
 const scores=Object.keys(snapshot?.totals??{}).map(id=>({id,name:participants.find(p=>p.id===id)?.name??(id===userId?'You':'Opponent'),score:snapshot!.totals[id],active:id===userId}));
 const displayRound=ended&&result?result.round:snapshot?.round;
 const announcedBonus=bonusIntro?.done&&bonusIntro.key===[matchId,childId,presentationSegment,displayRound].join(':');
 const triResult=snapshot?.game==='tri-towers'&&ended&&result&&board?.result?roundResultPresentation({
  ...board.result,id:[childId,userId,result.round,result.at].join(':'),stage:result.round,
 },board.deadline,board.rules.holdMs,now,board.rules.clearCelebrationMs??0):null;
 const attemptKey=result?[childId,userId,result.round,result.at].join(':'):null;
 const runResult=snapshot?.game==='run21'&&ended?board?.result:null;
 const medalMs=runResult?.score>0&&(runResult.aggregate===104||runResult.aggregate===105)?medalDuration(snapshot!.config as BoardProjection['config'],runResult.aggregate):0;
 const runTotal=runResult?snapshot!.ownResults.filter(r=>r.round<=result!.round).reduce((total,r)=>total+r.score,0):0;
 const runPresentation=runResult?{playerId:userId,startedAt:runResult.at+medalMs,endsAt:runResult.at+medalMs+SCORE_PRESENTATION_MS,from:runTotal-result!.score,to:runTotal}:null;
 const [reduced]=useState(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false),firstPresented=useRef<{key:string;at:number}|null>(null);
 if(attemptKey&&firstPresented.current?.key!==attemptKey)firstPresented.current={key:attemptKey,at:now};
 const [quintEnd,setQuintEnd]=useState<{key:string;at:number}|null>(null);
 const resultTimelineEnd=useCallback((at:number)=>{if(attemptKey)setQuintEnd(previous=>previous?.key===attemptKey&&previous.at===at?previous:{key:attemptKey,at});},[attemptKey]);
 const schedule=ended&&result&&board?reviewSchedule({board,receipt:{game:snapshot!.game,rules:snapshot!.config}} as any):null;
 const originalsEnd=snapshot?.game==='crib-lab'?board?.phaseUntil:snapshot?.game==='chucky-showdown'?board?.since+4650:null;
 const animationEnd=runPresentation?.endsAt??originalsEnd??(snapshot?.game==='quintzee'?(quintEnd?.key===attemptKey?quintEnd.at:null):schedule?board.deadline-schedule.duration+schedule.presentationEnd:null);
 const rankReadingMs=snapshot?.game==='357-drop'&&ended&&board?finalRankMs(board):0;
 const resultUntil=snapshot?.game!=='mega-card-golf'&&ended&&result&&firstPresented.current&&(reduced||animationEnd!==null)?Math.max(reduced?0:animationEnd!,firstPresented.current.at)+rankReadingMs+ASYNC_SCORE_HOLD_MS:null;
 const boardDue=snapshot?.game==='crib-lab'?board?.phaseUntil??board?.deadline:snapshot?.game==='chucky-showdown'?board?.due:board?.deadline;
 const due=snapshot&&(!snapshot.terminal||snapshot.bonusAvailable)&&!ended?Math.min(boardDue??Infinity,Date.parse(snapshot.expiresAt)):null;
 useEffect(()=>{if(due===null||!Number.isFinite(due)||request.current)return;
  const timer=setTimeout(()=>void refresh(),Math.max(0,due-clock.current.at));return()=>clearTimeout(timer);
 },[due,snapshot?.revision,refresh]);
 async function act(intent:Record<string,unknown>){if(!snapshot||returned.current||pending||request.current||savingRun21.current)return;
  if(runFastEnabled&&['place','pass','collect'].includes(String(intent.type))){await runFast.enqueue(intent as import('@/lib/run21/board').BoardAction);return;}
  if(isFast&&['remove','draw','take_score'].includes(String(intent.type))){
   fast.enqueue(intent as import('@/lib/triTowers/fastRules').FastAction);return;
  }
  if(snapshot.game==='tri-towers'&&snapshot.triMode!=='friendly_fast'&&!['start','bonus_play','bonus_skip'].includes(String(intent.type))){
   if(intent.type==='remove'){const queued={type:'remove' as const,index:Number(intent.index)};beginTriAction(queued,'card-play');triInput.enqueue(queued);}
   else if(intent.type==='draw'||intent.type==='take_score'){const queued:{type:'draw'|'take_score'}={type:intent.type};beginTriAction(queued,intent.type==='draw'?'stock-draw':'take-score');triInput.enqueue(queued);}
   return;
  }
  const nextCommand={op:'action',game:snapshot.game,...(snapshot.flowVersion?{flowVersion:snapshot.flowVersion}:{}),childId,revision:snapshot.revision,segment:snapshot.segment,requestId:crypto.randomUUID(),intent};
  if(snapshot.game==='run21'){
   if(!run21Loaded.current){setError('Recover saved plays before continuing. Retry safely.');return;}
   savingRun21.current=true;const epoch=generation.current;
   try{await run21Journal.save(requestKey,nextCommand);if(epoch!==generation.current)return;}
   catch{run21Loaded.current=false;setPending(false);setError('Your play was not saved or sent. Allow browser storage, close other game tabs, then Retry safely before choosing your play again.');return;}
   finally{savingRun21.current=false;}
  }
  request.current=nextCommand;
  if(snapshot.game==='tri-towers'){beginTriAction(intent,intent.type==='start'?'round-start':'bonus-action');bindTriCommand(intent,request.current.requestId);}
  if(snapshot.game==='run21'&&intent.type==='place')beginRun21Placement(run21CaptureScope(childId,snapshot.round),request.current.requestId);
  freshAction.current={id:request.current.requestId,before:snapshot,startedAt:performance.now()};try{sessionStorage.setItem(requestKey,JSON.stringify(request.current));}catch{}setPending(true);setError('');
  if(snapshot.game==='run21')run21CaptureMark(request.current.requestId,'clientPending');
  return await refresh();}
 // Completion returns to the shared review owner, which reveals a paired
 // result or returns to the lobby. A skip never invents an attempt.
 useEffect(()=>{if(snapshot&&ended&&!result)finish(snapshot);},[snapshot,ended,result,finish]);
 // Shared presentation completion starts the final readable hold. This only
 // finishes local presentation; authority already handed off the turn.
 useEffect(()=>{
  if(resultUntil===null||now<resultUntil||!snapshot)return;
  if(!snapshot.flowVersion&&!snapshot.terminal&&snapshot.actor===userId&&snapshot.optionalBonus?.actor===userId&&snapshot.optionalBonus.choice==='pending'){
   // Only presentation advances here. The server already owns this decision
   // segment, including when the opponent submitted round two first.
   interruptAudio();setContinuedTurn({segment:snapshot.segment,round:snapshot.round});return;
  }
  finish(snapshot);
 },[resultUntil,now,snapshot,userId,finish,interruptAudio]);
 useEffect(()=>{
  // Entering a Quintzee round only opens the board. Its Start button owns the first roll.
  if(!autoStart||!turnConfirmed||bonusIntroActive||!snapshot||snapshot.optionalBonus?.choice==='pending'||snapshot.game==='quintzee'||snapshot.board||ended||pending||request.current||error||snapshot.held||snapshot.actor!==userId||now>=Date.parse(snapshot.expiresAt))return;
  if(document.hidden||!navigator.onLine)return;
  void act({type:'start'});
 },[turnConfirmed,hasCompletion,autoStart,bonusIntroActive,snapshot,ended,pending,error,now,userId]);
 const view:BoardProjection|undefined=snapshot?.game==='run21'&&board?{config:snapshot.config as BoardProjection['config'],
  roundId:childId+':'+presentationSegment,roundNumber:displayRound!,viewerId:userId,boards:{[userId]:board},players:[{id:userId,name:'You'}],
  active_player_id:ended?null:userId,liveBoards:true,revealed:false,cumulative:runResult?{...snapshot.totals,[userId]:runTotal}:snapshot.totals,scorePresentation:runPresentation,presentationKey:childId,
  pausedAt:snapshot.held?now:null}:undefined;
 const presentationActive=!error&&!snapshot?.held&&tab==='cards';
 const intro=view?roundIntro(view,now):null;
 useRun21Bell(userId,audio.liveEntry&&presentationActive?intro?.key??null:null,intro?.remaining??0);
 useRun21PlacementAudio(userId,childId+':'+presentationSegment,audio.events,audio.epoch,presentationActive,null,runFastEnabled?{playerId:userId,placement:runFast.placement}:null);
 useRun21ScoreAudio(userId,childId,view,now,presentationActive&&!medal);
 useRun21FailureAudio(userId,childId,view,now,audio.epoch,presentationActive&&!medal);
 useEffect(()=>{
  if(!runResult||!attemptKey)return;
  if(seenMedal.current!==attemptKey){seenMedal.current=attemptKey;
   if(medalMs&&now-runResult.at<1500&&presentationActive&&!document.hidden&&navigator.onLine)
    setMedal({key:attemptKey,aggregate:runResult.aggregate,playerName:'You',durationMs:medalMs,startedAt:performance.now()-(now-runResult.at)});
  }
  if(!presentationActive||now>=runResult.at+medalMs)setMedal(null);
 },[attemptKey,runResult,medalMs,now,presentationActive]);
 useEffect(()=>{const hidden=()=>{if(document.hidden)retireMedal();};window.addEventListener('offline',retireMedal);document.addEventListener('visibilitychange',hidden);
  return()=>{window.removeEventListener('offline',retireMedal);document.removeEventListener('visibilitychange',hidden);};},[retireMedal]);
 const turnAvailable=!!snapshot&&!snapshot.held&&!ended&&!error&&!(snapshot.game==='tri-towers'&&triInput.uncertain)&&now<Date.parse(snapshot.expiresAt)&&!!board&&now<(snapshot.game==='chucky-showdown'?board.due:board.deadline);
 const canAct=turnAvailable&&!pending&&!runFast.pending&&(!isFast||!fast.controller.blocked&&!fast.controller.finishedLocally);
 const submitted=request.current?.intent as {type:string;column?:number}|undefined;
 const placement=pending&&!error&&freshAction.current&&snapshot?.game==='run21'&&view&&submitted?.type==='place'&&typeof submitted.column==='number' ? {
  playerId:userId,roundId:view.roundId,requestId:String(request.current?.requestId),revision:(freshAction.current.before.board as typeof board).revision,intent:{type:'place' as const,column:submitted.column}
 } : null;
 const home=<Link aria-label="Match home" to={'/delayed/'+matchId}><AsyncSessionName realMoney={realMoney}>{participants.map(p=>p.name).join(' vs. ')||'Match home'}</AsyncSessionName></Link>;
 const headerHome=<Link aria-label={realMoney?'Match home, real money':'Match home'} to={'/delayed/'+matchId}><AsyncSessionName realMoney={realMoney}><ArrowLeft size={18} aria-hidden="true"/></AsyncSessionName></Link>;
 const ownName=participants.find(player=>player.id===userId)?.name??'You';
 const header={leading:headerHome,opponent:headerOpponent??{name:participants.find(player=>player.id!==userId)?.name??'Opponent'},
  status:snapshot?.held?'On hold':error?'Connection needs attention':undefined};
 if(bonusIntroActive&&!ended)return <AsyncTurnStage matchId={matchId} title={asyncRoundTitle(snapshot?.round)}><span>Bonus Round</span><button className="async-result-ok" disabled={pending||!!error||snapshot?.held} onClick={()=>{setTurnConfirmed(true);setBonusIntro(value=>value?{...value,done:true}:value);}}>OK</button>{error&&<p role="alert">{error} <button onClick={()=>void refresh()}>Retry safely</button></p>}</AsyncTurnStage>;
 if(snapshot?.optionalBonus?.choice==='pending'&&snapshot.optionalBonus.actor===userId&&!ended)return <AsyncTurnStage matchId={matchId} title="Bonus round"><div style={{display:'contents'}} onPointerCancelCapture={triCaptureActive?cancelTriCaptureInput:undefined} onPointerDownCapture={triCaptureActive?e=>triCaptureInputEvent(e,'pointer',true):undefined} onClickCapture={triCaptureActive?e=>triCaptureInputEvent(e,'click',true):undefined}><OptionalBonusDialog decision={snapshot.optionalBonus} actor={userId} playLabel="Play Bonus Round" skipLabel="Skip" disabled={returned.current||pending||snapshot.held||now>=Date.parse(snapshot.expiresAt)} error={error} onReconnect={()=>void refresh()} onChoice={choice=>void act({type:choice==='play'?'bonus_play':'bonus_skip'})}/></div></AsyncTurnStage>;
 if(!snapshot||!board)return <AsyncTurnStage matchId={matchId} title={entryConfirmed||!snapshot&&onComplete?undefined:asyncRoundTitle(snapshot?.flowVersion?snapshot.round:expectedRound)}>
  {autoStart&&!ended&&!error&&!snapshot?.held&&(!snapshot||now<Date.parse(snapshot.expiresAt))?(!turnConfirmed&&<button className="async-result-ok" disabled={!snapshot||pending} onClick={()=>setTurnConfirmed(true)}>OK</button>):<>
  {error&&<p role="alert">{error} <button onClick={()=>void refresh()}>Retry safely</button></p>}
  {!snapshot?null:ended?<><h2>{snapshot.terminal?'Game complete':'Turn complete'}</h2>{result&&<p>Your round {result.round} score: {result.score.toLocaleString()}.</p>}
   <p>The result is provisional until every game in the match finishes.</p>{home}</>:<><p>Availability deadline: {new Date(snapshot.expiresAt).toLocaleString()}. Starting now also starts the normal gameplay clock.</p>
    {snapshot.held&&<p role="status">This match is on hold during a platform incident.</p>}
    <button disabled={snapshot.held||pending||!!error||snapshot.actor!==userId||now>=Date.parse(snapshot.expiresAt)} onClick={()=>void act({type:'start'})}>Begin {snapshot.game==='mega-card-golf'?'hole':'round'} {snapshot.round}</button></>}
 </>}
 </AsyncTurnStage>;
 const running=turnAvailable&&snapshot.actor===userId&&tab==='cards'&&runningRound(snapshot.game,board,now);
 return <TimedTurn timed={hasRoundClock(snapshot.game)} running={running} revision={snapshot.revision} label={turnLabel(snapshot.game,displayRound??undefined)}
   busy={!canAct||!!request.current||!!runFast.controller?.pending||!!triController.current?.busy||(isFast&&(fast.controller.pending||fast.controller.syncing))}>
   {renderBoard(snapshot)}
 </TimedTurn>;
 function renderBoard(snapshot:Snapshot){
 if(snapshot.game==='crib-lab'||snapshot.game==='chucky-showdown'){
  const visible={...board,id:childId,revision:snapshot.revision,ruleset:(snapshot.config as {ruleset:string}).ruleset,serverAt:snapshot.serverAt};
  return <div className="arcade-run async-turn" data-shell-presentation-mode="fullscreen"><OriginalsBoard
   game={snapshot.game} board={visible} cue={labCue} userId={userId} now={now} pending={pending} canAct={canAct}
   live={audio.liveEntry&&presentationActive} epoch={audio.epoch} error={error} reconnect={()=>void refresh()}
   onIntent={intent=>void act(intent)} activeTab={tab} setActiveTab={setTab}
   compactHeader={snapshot.game==='chucky-showdown'?header:undefined} ownName={ownName}
   navigation={<nav>{snapshot.game==='crib-lab'&&home}<button onClick={()=>setTab('lobby')}>{snapshot.game==='chucky-showdown'?<GameplayRulesLabel/>:'Rules'}</button></nav>}
   scores={<div ref={scoreRoot} className="async-score-pills">{scores.map(item=><TriScorePill key={item.id} root={scoreRoot} item={item} value={item.score}/>)}</div>}/></div>;
 }
 if(snapshot.game==='quintzee'){
  const players=Object.keys(snapshot.totals),value:QuintzeeSnapshot={id:childId,revision:snapshot.revision,scope:childId+':'+presentationSegment,serverAt:snapshot.serverAt,theme:'modern',pausedAt:snapshot.held?snapshot.serverAt:null,status:snapshot.terminal&&!snapshot.bonusAvailable?'completed':'active',outcome:'active',playerNames:Object.fromEntries(scores.map(p=>[p.id,p.name])),state:{rules:board.rules,players,scores:snapshot.totals,round:displayRound!,turnIndex:players.indexOf(ended?userId:snapshot.actor),qualified:[],results:[],finished:snapshot.terminal&&!snapshot.bonusAvailable,board}};
  return <div className="arcade-run async-turn quintzee-async-turn" data-shell-presentation-mode="fullscreen"><QuintzeeView compactHeader={{...header,status:header.status??`${realMoney?'Real money':'Play money'} · 72-hour turns`}} onResultTimelineEnd={resultTimelineEnd} awaitingStart={awaitingStart} navigation={<nav><button onClick={()=>setTab('lobby')}><GameplayRulesLabel/></button><Link to={'/delayed/'+matchId}>History</Link></nav>} snapshot={value} actor={userId} userId={userId} now={now} pending={pending||(!ended&&!canAct)} error={error} onIntent={i=>void act({...i})} onReconnect={()=>void refresh()} activeTab={tab} setActiveTab={setTab}/></div>;
 }
 if(snapshot.game==='mega-card-golf')return <div className="arcade-run async-turn" data-shell-presentation-mode="fullscreen"><div className="delayed-turn-nav">{home}<span>{realMoney?'Real money':'Play money'} · Hole {displayRound}</span></div>
  {error&&<p role="alert">{error}<button onClick={()=>void refresh()}>Reconnect</button></p>}
  <MegaCompetitionBoard envelope={ended?undefined:snapshot.megaFast} view={board} userId={userId} now={now} pending={pending} canAct={canAct} fastEnabled={turnAvailable} onIntent={i=>act(i)} activeTab={tab} setActiveTab={setTab} navigation={<nav>{home}<button onClick={()=>setTab('lobby')}>Rules</button></nav>}
   onPresentationDone={()=>{if(ended)finish(snapshot);}}
   scorecard={frame=><MegaCompetitionScorecard course={board.config.name} holes={board.config.holes} hole={displayRound!} players={participants} results={(snapshot.holeResults??[]).filter(r=>r.actor!==userId||r.hole<frame.view.hole||frame.scoring?.finished)} write={frame.scoring?.finished?{actor:userId,hole:frame.view.hole}:undefined}/>}/></div>;
 if(snapshot.game==='357-drop')return <Drop357TurnBoard id={childId} revision={snapshot.revision} board={board} userId={userId} now={now} pending={pending} error={error} epoch={audio.epoch} liveEntry={audio.liveEntry} canAct={canAct} cue={dropCue} onIntent={act} reconnect={()=>void refresh()} controls={headerHome} ownName={ownName} opponent={header.opponent}/>;
 if(snapshot.game==='take-two'){
  const value:TakeTwoSnapshot={id:childId,revision:snapshot.revision,scope:childId+':'+presentationSegment,serverAt:snapshot.serverAt,round:displayRound!,board,canAct:turnAvailable,paused:snapshot.held,pausedAt:snapshot.held?snapshot.serverAt:null,finished:snapshot.terminal&&!snapshot.bonusAvailable,settled:false,solo:false,players:scores};
  return <div className="arcade-run async-turn" data-shell-presentation-mode="fullscreen"><div className="delayed-turn-nav">{home}<span>{realMoney?'Real money':'Play money'} · 72-hour turns</span></div><TakeTwoView navigation={<nav><button onClick={()=>setTab('lobby')}>Rules</button><Link to={'/delayed/'+matchId}>History</Link></nav>} view={value} userId={userId} now={now} pending={pending||(!ended&&!canAct)} error={error} epoch={audio.epoch} liveEntry={audio.liveEntry} onIntent={i=>act(i)} onReconnect={()=>void refresh()} activeTab={tab} setActiveTab={setTab}/></div>;
 }
 if(snapshot.game==='boxdrop'){
  const value:BoxdropSnapshot={id:childId,revision:snapshot.revision,scope:childId+':'+presentationSegment,serverAt:snapshot.serverAt,round:displayRound!,board,canAct,paused:snapshot.held,pausedAt:snapshot.held?snapshot.serverAt:null,finished:snapshot.terminal&&!snapshot.bonusAvailable,settled:false,solo:false,players:Object.keys(snapshot.totals).map(id=>({id,name:participants.find(p=>p.id===id)?.name??(id===userId?'You':'Opponent'),score:snapshot.totals[id],active:id===(ended?userId:snapshot.actor)}))};
  return <div className="arcade-run async-turn" data-shell-presentation-mode="fullscreen"><div className="delayed-turn-nav">{home}<span>{realMoney?'Real money':'Play money'} · 72-hour turns</span></div><BoxdropView navigation={<nav><button onClick={()=>setTab('lobby')}>Rules</button><Link to={'/delayed/'+matchId}>History</Link></nav>} view={value} userId={userId} now={now} pending={pending||(!ended&&!canAct)} error={error} epoch={audio.epoch} liveEntry={audio.liveEntry} onIntent={async i=>{await act(i);}} onReconnect={()=>void refresh()} activeTab={tab} setActiveTab={setTab}/></div>;
 }
 return <div className="arcade-run async-turn" data-shell-presentation-mode="fullscreen"><FullscreenGameShell className={view?'run21-space-theme':'tri-scene'} title={gameName(snapshot.game)} description={'Round '+displayRound}
  activeTab={tab} setActiveTab={setTab} panel={view?<Run21ScoringReference config={view.config}/>:<TriTowersRules rules={board.rules}/>}
  announcement={false} navigation={<nav><button onClick={()=>setTab('lobby')}><GameplayRulesLabel/></button>{view?<Run21CaptureIndicator/>:<TriCaptureIndicator/>}</nav>}
  compactHeader={{...header,status:error||runFast.error?'Connection needs attention':header.status,
    own:view&&<GameplayScore name={ownName} total={reduced&&runResult?runTotal:displayedScore(view,userId,now)}/>,
    clock:view&&<Run21Timer compact view={view} now={now}/>}}>
   {(error||runFast.error)&&<div role="alert" className="arcade-error">{error||runFast.error}<button onClick={()=>{void runFast.recover();void refresh();}}>Reconnect</button></div>}
   {view?<><Run21SpaceScene/><Run21Felt pressFeedback solo layout="fullscreen" view={view} now={now} onIntent={i=>void act(i)} pending={!canAct} placement={placement} showPendingStatus={!freshAction.current||performance.now()-freshAction.current.startedAt>=1000} hideScoring={!!medal}
    captureScope={run21CaptureScope(childId,snapshot.round)} captureRequestId={captureConfirmation.current?.revision===snapshot.revision?captureConfirmation.current.requestId:undefined}/></>:
    <div className="tri-game" data-tri-towers data-phase={board.phase}>
     {isFast&&fast.controller.message&&<p className="tri-fast-status" role="status">{fast.controller.message}{' '}{fast.controller.blocked?<button onClick={()=>window.location.reload()}>Reload saved moves</button>:fast.controller.pending&&<button onClick={()=>void fast.controller.flush()}>Retry saved moves</button>}</p>}
     <TriTowersBoard asyncCapture captureRequestId={captureConfirmation.current?.requestId} pendingStockFeedback input={isFast?undefined:triInput} view={board} now={now} canAct={canAct} roundKey={childId+':'+presentationSegment} result={triResult} showRoundIntro={!announcedBonus}
     userId={userId} liveEntry={audio.liveEntry} recoveryEpoch={audio.epoch} connected={!error} presentationActive={tab==='cards'} paused={snapshot.held} roundLabel={'ROUND '+displayRound} scores={scores.map(item=>item.active?{...item,score:board.score}:item)}
     takeScore={board.phase==='playing'?<button className="tri-take-score" disabled={!canAct} onClick={()=>void act({type:'take_score'})}>Take Score</button>:null}
     onIntent={i=>void act(i)}/></div>}
  </FullscreenGameShell>{medal&&<Run21ScoreCelebration userId={userId} receipt={medal} onRetire={retireMedal}/>}</div>;
 }
}

function readPendingTurn(key:string):Record<string,unknown>|null{try{const value=JSON.parse(sessionStorage.getItem(key)??'null');return value?.op==='action'&&typeof value.requestId==='string'?value:null;}catch{return null;}}
