import {prepareAsyncTransition} from '@/lib/delayed/preparedTransition';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {supabase} from '@/integrations/supabase/client';
import {arcadeRequest} from '@/lib/arcade/client';
import {useAutomaticRecovery} from '@/hooks/useAutomaticRecovery';
import {delayedRequest,definitiveDelayedRejection} from '@/lib/delayed/client';
import {asyncRoundTitle,postRoundPath} from '@/lib/delayed/sealedRounds';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogTitle} from '@/components/ui/alert-dialog';
import {FiveAliveBoard,type FiveAliveGuess,type FiveAliveRoundView} from './FiveAliveBoard';
import {FiveAliveAward,type FiveAliveAwardEvent} from './FiveAliveAward';
import {FiveAliveResults,FiveAliveScoreLine,type FiveAliveWordResult,type FiveAliveRevealedWord} from './FiveAliveResults';
import {FiveAliveFailure,FiveAliveIntro} from './FiveAliveInterlude';
import {FiveAliveOpponentReview,type FiveAliveWordReview} from './FiveAliveOpponentReview';
import {fiveAlivePoof,fiveAliveBink,fiveAliveInvalid} from './fiveAliveAudio';
import {platformAudio} from '@/lib/audio/platformAudio';
import {boxingBellCue} from '@/lib/run21/boxingBell';
import '@/lib/canonicalShell/fullscreenGameShell.css';

type Reveal=FiveAliveWordResult;
type RevealedWord=FiveAliveRevealedWord;
interface Snapshot {id:string;revision:number;orderedReviews?:boolean;reviewRevision?:number;wordReviews?:FiveAliveWordReview[];segment?:number;status:string;terminal?:boolean;held?:boolean;score?:number;outcome?:{reason?:string;winner?:string|null}|null;
 view:{round:number;roundId?:string;score?:number;ownScore?:number;opponentScore?:number;ownFinished?:number;opponentFinished?:number;completed:boolean;current:FiveAliveRoundView|null;ownResult?:Reveal;revealed:RevealedWord[]}}
interface Props {mode:'arcade'|'async';id:string;userId:string;matchId?:string;opponentName?:string;reviewOnly?:boolean;skipFinalId?:string;onReviewsComplete?:()=>Promise<unknown>;expectedRound?:number}
interface Presentation {id:string;snapshot:Snapshot;row:number;phase:'reveal'|'award'|'failure';award:FiveAliveAwardEvent|null;failure?:string;helper?:{base:number;nextBase?:number}}
const ownTotal=(value:Snapshot)=>(value.view.ownScore??value.view.score??value.score??0)+(value.view.ownResult?.score??0);
function fiveAliveHeaderOpponent(value:Snapshot,name:string){
 const seen=value.orderedReviews?value.wordReviews?.filter(review=>review.seen).length??0:value.view.revealed.filter(word=>'opponent'in word).length;
 return {name,total:seen>0?value.view.opponentScore:undefined,sealed:(value.view.opponentFinished??value.view.revealed.length)>seen};
}

/** Adapter to the existing Arcade / Async API, revision and realtime owners. */
export function FiveAliveSession({mode,id,userId,matchId,opponentName='Opponent',reviewOnly,skipFinalId,onReviewsComplete,expectedRound}:Props){
 const navigate=useNavigate(),location=useLocation();
 const carried=location.state?.fiveAliveResult as {userId:string;childId:string;snapshot:Snapshot}|undefined;
 const entrySnapshot=useRef(mode==='async'&&reviewOnly&&carried?.userId===userId&&carried.childId===id&&carried.snapshot?.id===id?carried.snapshot:null);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(entrySnapshot.current),[error,setError]=useState('');
 const [pending,setPending]=useState(false),[connectionBlocked,setConnectionBlocked]=useState(false),[rules,setRules]=useState(false),[abandon,setAbandon]=useState(false),[history,setHistory]=useState(false);
 const [award,setAward]=useState<FiveAliveAwardEvent|null>(null),[animatedScore,setAnimatedScore]=useState<number|null>(null);
 const [submission,setSubmission]=useState<Snapshot|null>(null),[presentation,setPresentation]=useState<Presentation|null>(null);
 const [invalidAttempt,setInvalidAttempt]=useState<string>();
 const [introduced,setIntroduced]=useState(0);
 const entryRound=useRef<number|null>(null),returnedToLobby=useRef(false),enteredPlayable=useRef(false);
 const reviewedDuringVisit=useRef(false),reviewExit=useRef(false);
 const retainedReview=useRef<{snapshot:Snapshot;event:FiveAliveWordReview;userId:string}|null>(null);
 const presenting=useRef<Presentation|null>(null),presentationEpoch=useRef(0);
 const scoreRef=useRef<HTMLDivElement>(null);
 const latest=useRef<Snapshot|null>(null),generation=useRef(0),busy=useRef(false);
 const commandKey='ptown:five-alive:pending:'+mode+':'+id+':'+userId;
 const savedCommand=useRef<Record<string,unknown>|null>(null),readFlight=useRef<Promise<boolean>|null>(null);

 const retireCommand=()=>{savedCommand.current=null;sessionStorage.removeItem(commandKey);setPending(false);};
 useEffect(()=>platformAudio.acquireGameplay(),[]);
 const showPresentation=useCallback((value:Presentation|null)=>{presenting.current=value;setPresentation(value);},[]);
 const clearPresentation=useCallback(()=>{presentationEpoch.current++;showPresentation(null);setSubmission(null);setAward(null);setAnimatedScore(null);setInvalidAttempt(undefined);},[showPresentation]);
 const finishAward=useCallback(()=>clearPresentation(),[clearPresentation]);
 const finishReveal=useCallback((receipt:string)=>{
  const value=presenting.current;if(!value||value.id!==receipt||value.phase!=='reveal')return;
  if(value.award){showPresentation({...value,phase:'award'});setAward(value.award);}
  else if(value.failure)showPresentation({...value,phase:'failure'});
  else clearPresentation();
 },[showPresentation,clearPresentation]);
 const wrongGuess=useCallback(()=>{const receipt=presenting.current?.id;if(receipt&&!document.hidden)platformAudio.request({userId,id:`five-alive-poof:${id}:${receipt}`,expiresAt:performance.now()+600,cue:fiveAlivePoof});},[userId,id]);
 const helperDrop=useCallback(()=>{const receipt=presenting.current?.id;if(receipt&&!document.hidden)platformAudio.request({userId,id:`five-alive-bink:${id}:${receipt}`,expiresAt:performance.now()+500,cue:fiveAliveBink});},[userId,id]);
 const request=useCallback((body:Record<string,unknown>)=>mode==='arcade'
  ?arcadeRequest<Snapshot>({...body,game:'five-alive',runId:id})
  :delayedRequest<Snapshot>({...body,game:'five-alive',childId:id}),[mode,id]);
 const accept=useCallback((value:Snapshot)=>{
  if(value.id!==id)return false;
  const previous=latest.current;
  if(previous&&(value.revision<previous.revision||(value.reviewRevision??0)<(previous.reviewRevision??0)))return false;
  if(previous?.orderedReviews&&value.orderedReviews&&previous.wordReviews?.some(r=>r.seen&&!value.wordReviews?.some(next=>next.id===r.id&&next.round===r.round&&next.seen)))return false;
  if(previous&&value.revision===previous.revision&&JSON.stringify(value.view)!==JSON.stringify(previous.view)){
   // ACKs advance reviewRevision, not the gameplay revision. Only the newly
   // disclosed opponent total may change; the committed words stay identical.
   const disclosed=value.view.revealed.reduce((total,word,index)=>total+('opponent'in word&&value.wordReviews?.some(r=>r.round===index+1&&r.seen)?word.opponent.score??0:0),0);
   const reviewAdvanced=mode==='async'&&value.orderedReviews&&previous.orderedReviews
    &&(value.reviewRevision??0)>(previous.reviewRevision??0)
    &&previous.wordReviews?.every(r=>value.wordReviews?.some(next=>next.id===r.id&&next.round===r.round&&(!r.seen||next.seen)));
   const sameWords=JSON.stringify({...value.view,opponentScore:undefined})===JSON.stringify({...previous.view,opponentScore:undefined});
   if(!reviewAdvanced||!sameWords||value.view.opponentScore!==disclosed){
    setError('State changed unexpectedly. Reconnect to restore your game.');return false;
   }
  }
  if(entryRound.current===null)enteredPlayable.current=!value.terminal&&!value.view.completed&&!value.view.ownResult&&!!value.view.current&&!value.view.current.completed&&!value.view.current.waiting&&(expectedRound===undefined||expectedRound===value.view.round);
  entryRound.current??=expectedRound??value.view.round;
  latest.current=value;setSnapshot(value);setError('');setConnectionBlocked(false);return true;
 },[id,mode,expectedRound]);
 const refresh=useCallback(()=>{
  if(busy.current)return Promise.resolve(false);
  if(readFlight.current)return readFlight.current;
  const ticket=generation.current,command=savedCommand.current;
  if(command)setPending(true);
  const task=(async()=>{
   try{
    let value:Snapshot;
    try{value=await request(command??{op:'state'});
     // A receipt proves the command; recovery then reads current authority.
     // Duplicate receipts may predate a newer word or review on another device.
     if(command)value=await request({op:'state'});
    }
    catch(e){if(!command||!definitiveDelayedRejection(e))throw e;
     value=await request({op:'state'});
    }
    if(ticket!==generation.current)return false;
    if(!accept(value))throw Error('Unable to admit the latest game.');
    if(command===savedCommand.current&&command)retireCommand();
    return true;
   }catch(e){if(ticket===generation.current){setConnectionBlocked(true);setError(e instanceof Error?e.message:'Unable to restore the game.');}return false;}
  })().finally(()=>{if(readFlight.current===task)readFlight.current=null;});
  readFlight.current=task;return task;
 },[request,accept,commandKey]);
 useAutomaticRecovery(commandKey,mode==='async'&&connectionBlocked,refresh);
 useEffect(()=>{
  savedCommand.current=null;if(mode==='async'&&!reviewOnly){try{const saved=JSON.parse(sessionStorage.getItem(commandKey)??'null');if(saved?.op==='action'&&typeof saved.requestId==='string'&&Number.isSafeInteger(saved.revision))savedCommand.current=saved;}catch{}}
  generation.current++;const ticket=generation.current;latest.current=null;entryRound.current=null;returnedToLobby.current=false;reviewedDuringVisit.current=false;reviewExit.current=false;retainedReview.current=null;
  const entry=entrySnapshot.current;entrySnapshot.current=null;if(entry)accept(entry);else setSnapshot(null);
  clearPresentation();void refresh();
  const channel=supabase.channel('five-alive:'+mode+':'+id+':'+crypto.randomUUID())
   .on('postgres_changes',{event:'*',schema:'public',table:mode==='arcade'?'arcade_revisions':'delayed_match_updates',filter:mode==='arcade'?'run_id=eq.'+id:'user_id=eq.'+userId},()=>{if(generation.current===ticket)void refresh();})
   .subscribe(status=>{if(status==='SUBSCRIBED'&&generation.current===ticket)void refresh();});
  const recover=()=>{if(!['award','failure'].includes(presenting.current?.phase??''))clearPresentation();if(!document.hidden)void refresh();};
  window.addEventListener('online',recover);document.addEventListener('visibilitychange',recover);
  return()=>{if(generation.current===ticket)generation.current=ticket+1;readFlight.current=null;void supabase.removeChannel(channel);window.removeEventListener('online',recover);document.removeEventListener('visibilitychange',recover);};
 },[mode,id,userId,reviewOnly,commandKey,refresh,clearPresentation]);
 const act=useCallback(async(intent:{type:'guess';word:string}|{type:'abandon'})=>{
  const current=latest.current;if(!current||reviewOnly||busy.current||savedCommand.current||presenting.current||connectionBlocked||current.held||current.terminal||current.status!=='active')return false;
  if(mode==='async'&&current.orderedReviews&&current.wordReviews?.some(r=>!r.seen&&r.round<(entryRound.current??current.view.round)))return false;
  busy.current=true;setInvalidAttempt(undefined);setPending(true);setSubmission(current);const ticket=generation.current,epoch=presentationEpoch.current;
  const command=mode==='arcade'?{op:'action',requestId:crypto.randomUUID(),revision:current.revision,roundId:current.view.roundId,intent}
   :{op:'action',requestId:crypto.randomUUID(),revision:current.revision,segment:current.segment,intent};
  if(mode==='async'){try{sessionStorage.setItem(commandKey,JSON.stringify(command));savedCommand.current=command;}catch{busy.current=false;setPending(false);setError('Site storage is unavailable. Enable it to recover guesses safely.');return false;}}
  try{const value=await request(command);if(ticket===generation.current){
   const admitted=accept(value);
   if(!admitted)throw Error('Unable to admit the latest game.');
   if(admitted&&mode==='async')retireCommand();
   if(admitted&&intent.type==='guess'&&epoch===presentationEpoch.current&&!document.hidden){
    // The server may already have advanced the word. Retain only this player's
    // committed row for presentation; latest.current remains the action authority.
    const item=value.view.revealed[current.view.round-1];
    const result=(value.view.round===current.view.round&&!value.view.completed
     ?value.view.ownResult??value.view.current
     :item&&'own'in item?item.own:item) as (Reveal&FiveAliveRoundView)|undefined;
    const prior=current.view.current?.guesses??[],guesses=result?.guesses;
    if(result&&guesses?.length===prior.length+1&&guesses.at(-1)?.word===intent.word&&JSON.stringify(guesses.slice(0,-1))===JSON.stringify(prior)){
     const award=result.solved&&result.answer&&result.difficulty&&result.score&&current.view.current?.nextBase!=null
      ?{id:`five-alive:${id}:${command.requestId}`,word:result.answer,difficulty:result.difficulty,base:current.view.current.nextBase,points:result.score,guessCount:guesses.length,from:current.view.ownScore??current.view.score??current.score??0}:null;
     showPresentation({id:command.requestId,row:guesses.length-1,phase:'reveal',award,
      failure:mode==='async'&&result.solved===false&&result.answer&&guesses.length===6?result.answer:undefined,
      helper:current.view.current?.nextBase!=null?{base:current.view.current.nextBase,nextBase:result.nextBase}:undefined,
      snapshot:{...current,view:{...current.view,current:{...result,waiting:false},ownResult:undefined}}});
    }
   }
   return admitted;
  }return false;}
  catch(e){
   if(ticket===generation.current){
    const message=e instanceof Error?e.message:'Unable to submit.';
    if(mode==='async'&&!definitiveDelayedRejection(e)){setConnectionBlocked(true);setError('Connection uncertain. Recovering your guess automatically…');return false;}
    if(mode==='async')retireCommand();
    busy.current=false;
    const recovered=await refresh();if(ticket===generation.current){
     // Arcade's existing transport translates this rejection; Async preserves its code.
     const invalid=recovered&&latest.current?.revision===current.revision&&(message==='That word is not in the guess dictionary.'||/^(arcade|delayed|five_alive):invalid_guess$/.test(message));
     setError(invalid?'Not in the word list. Try another word.':recovered?message:'Connection uncertain. Reconnect before playing.');
     if(invalid){setInvalidAttempt(command.requestId);platformAudio.request({userId,id:`five-alive-invalid:${id}:${command.requestId}`,expiresAt:performance.now()+450,cue:fiveAliveInvalid});}
    }
   }return false;
  }finally{if(ticket===generation.current){busy.current=false;setPending(!!savedCommand.current);setSubmission(null);}}
 },[mode,id,userId,reviewOnly,request,accept,refresh,connectionBlocked,showPresentation]);
 const back=()=>navigate(mode==='arcade'?'/arcade/five-alive'+(snapshot?.status==='completed'?'?result='+id:''):'/delayed/'+matchId);
 const lastPresented=useRef<typeof snapshot>(null);if(presentation)lastPresented.current=presentation.snapshot;
 const pendingWords=mode!=='async'?[]:snapshot?.orderedReviews
  ?snapshot.wordReviews?.filter(r=>!r.seen&&(reviewOnly||r.round<(entryRound.current??snapshot.view.round)))??[]
  :reviewOnly&&snapshot?.wordReviews?.at(-1)?.seen===false?[snapshot.wordReviews.at(-1)!]:[];
 const pendingReview=pendingWords[0];
 if(pendingReview&&snapshot?.id===id)retainedReview.current={snapshot,event:pendingReview,userId};
 // Keep the acknowledged board mounted while its destination reads complete.
 const retained=retainedReview.current;
 const reviewSource=(pendingReview||reviewOnly)&&retained?.snapshot.id===id&&retained.userId===userId?retained:null;
 const review=reviewSource?.event,reviewSnapshot=reviewSource?.snapshot;
 const reviewWord=review?reviewSnapshot?.view.revealed[review.round-1]:undefined;
 const finishReviews=useCallback(async()=>{if(reviewExit.current)return;reviewExit.current=true;try{await onReviewsComplete?.();}catch(e){reviewExit.current=false;throw e;}},[onReviewsComplete]);
 const reviewDone=useCallback(async()=>{
  reviewedDuringVisit.current=true;
  if(!await refresh())throw Error('Unable to restore the acknowledged word result.');
  if(reviewOnly&&!latest.current?.wordReviews?.some(r=>!r.seen))await finishReviews();
 },[refresh,reviewOnly,finishReviews]);
 const failureDone=useCallback(()=>{clearPresentation();},[clearPresentation]);
 // One visit owns one playable word. A later paired reveal cannot extend it.
 const submitted=mode==='async'&&!reviewOnly&&snapshot&&entryRound.current!==null
  &&(snapshot.terminal||snapshot.view.completed||snapshot.view.round!==entryRound.current||!!snapshot.view.ownResult||snapshot.view.current?.waiting===true);
 const leavingAfterRound=!!submitted&&!presentation&&!submission;
 const display=leavingAfterRound?lastPresented.current:presentation?.snapshot??submission??snapshot;
 useEffect(()=>{if(leavingAfterRound&&!returnedToLobby.current){returnedToLobby.current=true;const path=snapshot?.orderedReviews&&enteredPlayable.current?postRoundPath(matchId!,id,entryRound.current!):'/delayed/'+matchId;void prepareAsyncTransition(path,userId).then(state=>navigate(state?.asyncDestination??path,{replace:true,state:{...state,fiveAliveResult:{userId,childId:id,snapshot:latest.current}}})).catch(()=>{setError('Unable to prepare results. Return to the match to retry.');});}},[leavingAfterRound,snapshot?.orderedReviews,matchId,id,navigate]);
 const finishIntro=useCallback(()=>setIntroduced(snapshot?.view.round??0),[snapshot?.view.round]);
 useEffect(()=>{if(reviewOnly&&snapshot&&!pendingReview&&!retainedReview.current&&!presentation&&!submission)void finishReviews().catch(()=>setError('Unable to prepare results. Reconnect to retry.'));},[reviewOnly,snapshot,pendingReview,presentation,submission,finishReviews]);
 const prior:[number,number]=[0,0];
 if(reviewSnapshot)prior[0]=ownTotal(reviewSnapshot);
 if(review)for(const word of reviewSnapshot?.view.revealed.slice(0,review.round-1)??[]){if('opponent'in word)prior[1]+=word.opponent.score??0;}
 const scoreAfter:[number,number]=[prior[0],prior[1]+(reviewWord&&'own'in reviewWord?reviewWord.opponent.score??0:0)];
 if(review){const through=Math.max(0,...(reviewSnapshot?.wordReviews??[]).filter(r=>r.seen).map(r=>r.round));prior[1]=reviewSnapshot?.view.revealed.slice(0,through).reduce((n,word)=>n+('opponent'in word?word.opponent.score??0:0),0)??0;}
 const current=display?.view.current?.waiting?{...display.view.current,guesses:display.view.ownResult?.guesses}:display?.view.current;
 const lastWord=display?.view.ownResult??display?.view.revealed.at(-1);
 const lastResult=lastWord&&('own'in lastWord?lastWord.own:lastWord);
 const directEntry=mode==='async'&&!reviewOnly&&!reviewedDuringVisit.current&&!submitted&&!review&&snapshot?.view.current&&!snapshot.view.current.completed;
 useEffect(()=>{if(directEntry&&!document.hidden)return platformAudio.request({userId,id:'five-alive-intro:'+id+':word:'+snapshot!.view.round,expiresAt:performance.now()+1800,cue:boxingBellCue});},[!!directEntry,id,userId,snapshot?.view.round]);
 const needsIntro=mode==='async'&&reviewedDuringVisit.current&&!reviewOnly&&!leavingAfterRound&&!review&&!presentation&&!submission&&!history&&!rules&&snapshot?.view.current&&!snapshot.view.current.completed&&snapshot.view.round>introduced;
 if(needsIntro)return <FiveAliveIntro identity={id+':word:'+snapshot.view.round} title={asyncRoundTitle(snapshot.view.round)} matchId={matchId} userId={userId} bell required onDone={finishIntro}/>;
 return <div className="arcade-run" data-shell-presentation-mode="fullscreen">
  {!leavingAfterRound&&review&&reviewWord&&'own'in reviewWord&&!presentation&&!submission&&!history&&!rules?<FiveAliveOpponentReview key={review.id} childId={id} skipFinalId={skipFinalId}
   remaining={pendingWords.map(r=>r.id)} event={review} own={reviewWord.own} opponent={reviewWord.opponent} prior={prior} scoreAfter={scoreAfter} userId={userId} matchId={matchId} opponentName={opponentName} onDone={reviewDone} onBack={back} onRules={()=>setRules(true)}/>:display?<><FiveAliveBoard key={`${mode}:${id}:${userId}:${display.view.round}`} mode={mode} round={display.view.round} opponentName={opponentName} score={leavingAfterRound&&snapshot?ownTotal(snapshot):animatedScore??ownTotal(display)}
   compactHeader={!reviewOnly} headerOpponent={mode==='async'?fiveAliveHeaderOpponent(display,opponentName):undefined}
   scoreRef={scoreRef} opponentScore={display.view.opponentScore} current={current??null} pending={leavingAfterRound||pending||connectionBlocked||!!display.held||!!presentation||!!award||!!review||reviewOnly||rules||history||abandon} error={error}
   reveal={presentation?.phase==='reveal'?{id:presentation.id,row:presentation.row,helper:presentation.helper}:undefined} onRevealComplete={finishReveal} invalidAttempt={invalidAttempt} onHelperDrop={helperDrop}
   notice={<>{mode==='async'&&<p className="five-alive-progress">You: {display.view.ownFinished??display.view.revealed.length+Number(!!display.view.ownResult)} of 3 finished · {opponentName}: {display.view.opponentFinished??display.view.revealed.length} of 3 finished</p>}
    {lastResult&&!presentation&&(current?.completed||display.view.completed)&&<div className="five-alive-last-result"><strong>Word {display.view.ownResult?display.view.round:display.view.revealed.length} — {lastResult.answer}</strong><FiveAliveScoreLine label="You" result={lastResult}/></div>}
    {(display.view.ownResult||display.view.revealed.length>0)&&<button type="button" className="five-alive-word-results" onClick={()=>setHistory(true)}>View Words</button>}</>}
   summary={(display.view.completed||display.terminal)&&<div className="five-alive-summary" role="status"><h2>{mode==='arcade'?'Game Over':'Match complete'}</h2>
    {mode==='async'&&display.outcome&&<p>{display.outcome.reason==='draw'?'Draw':display.outcome.winner===userId?'You won':'Opponent won'}{display.outcome.reason==='timeout_forfeit'?' · Deadline missed':''}</p>}
    <button type="button" onClick={back}>{mode==='arcade'?'View Leaderboard':'Back to Match'}</button></div>}
   award={presentation?.phase==='failure'&&presentation.failure?<FiveAliveFailure identity={id+':'+presentation.id} answer={presentation.failure} userId={userId} onDone={failureDone}/>:award?<FiveAliveAward key={award.id} event={award} userId={userId} target={scoreRef} onDone={finishAward} onScore={setAnimatedScore}/>:undefined}
   onReconnect={connectionBlocked?()=>{clearPresentation();void refresh();}:undefined} onWrongGuess={wrongGuess} onSubmit={word=>void act({type:'guess',word})} onBack={back} onRules={()=>setRules(true)} onAbandon={mode==='arcade'?()=>setAbandon(true):undefined}/>
  </>:<p role={error?'alert':'status'}>{error||'Restoring your game…'} {error&&<button onClick={()=>void refresh()}>Retry</button>}</p>}
  <Dialog open={rules} onOpenChange={setRules}><DialogContent><DialogTitle>Five Alive · Rules</DialogTitle><DialogDescription>Scoring and play for Five Alive.</DialogDescription>
   <p>Guess each five-letter word in six valid tries. Green marks the right letter and place; yellow marks a letter in another place; gray means that copy is absent.</p>
   <p>Base scores are 1,000, 700, 490, 343, 240 and 168. A hidden difficulty multiplier is revealed after each completed word. Three word scores make your total.</p>
  </DialogContent></Dialog>
  <Dialog open={history} onOpenChange={setHistory}><DialogContent className="five-alive-history-dialog"><DialogTitle>Word Results</DialogTitle><DialogDescription>Completed words and scores. Opponent results remain sealed until both finish.</DialogDescription><FiveAliveResults reviewedRounds={mode==='async'?snapshot?.wordReviews?.filter(r=>r.seen).map(r=>r.round)??[]:undefined} rounds={snapshot?.view.revealed??[]} waiting={snapshot?.view.ownResult} opponentName={opponentName}/></DialogContent></Dialog>
  <AlertDialog open={abandon} onOpenChange={setAbandon}><AlertDialogContent><AlertDialogTitle>Abandon this game?</AlertDialogTitle><AlertDialogDescription>Your score will not enter the leaderboard.</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel>Keep Playing</AlertDialogCancel><AlertDialogAction disabled={pending} onClick={()=>{setAbandon(false);void act({type:'abandon'}).then(ok=>{if(ok)navigate('/arcade/five-alive');});}}>Abandon Game</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 </div>;
}
