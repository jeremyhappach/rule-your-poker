import {LinksScorecard} from '@/components/hillCountry/LinksScorecard';
import {stickStake} from '@/lib/stick/stake';
import {AsyncScorecard} from '@/components/frolf/AsyncScorecard';
import {BRADLEY} from '@/lib/frolf/identity.mjs';
import {holeNumber} from '@/lib/hillCountry/rounds.mjs';
import {lazy,Suspense} from 'react';
const StickReview=lazy(()=>import('../stick/Stick'));
import {AsyncTurnPause} from './AsyncTurnPause';
import {prepareReview,prepareFinaleArt,prepareAsyncTransition,prepareLobbyReturn,preparedTransition,type PreparedReviews} from '@/lib/delayed/preparedTransition';
import {usePresentedScoreAudio} from '@/hooks/usePresentedScoreAudio';
import {isLinksRound,SEALED_POLICY,finalReviewAvailable,bonusRoundAvailable,postRoundPath,returnToLobbyPath} from '@/lib/delayed/sealedRounds';
import {Drop357Replay} from './Drop357Replay';
import {AsyncScorePills} from './AsyncScorePills';
import {gameplayOpponent} from '@/lib/delayed/gameplayOpponent';
import {DelayedTurn} from './DelayedTurn';
import {WordsEndSequence} from '@/components/ptownWords/WordsEndSequence';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {nonWordTurn,turnLabel} from '@/lib/ptownWords/turnPresentation';
import {backgammonOutcome} from '@/components/backgammon/result';
import {ChessFinalReview} from '@/components/chess/ChessFinalReview';
import {FiveAliveSession} from '@/components/fiveAlive/FiveAliveSession';
import {ChessHistoryButton} from '@/components/chess/ChessHistory';
import type {ChessSnapshot} from '@/lib/chess/client';
import {useVisible,usePlayback} from '@/lib/delayed/usePlayback';
import {OriginalsBoard} from '@/components/originals/OriginalsBoard';
import {ChuckyRoundResult} from './ChuckyRoundResult';
import ChuckyShowdownRules from '@/components/rules/ChuckyShowdownRules';
import {AsyncSessionName} from './AsyncSessionName';
import {MegaHoleReplay} from '@/components/megaCardGolf/MegaHoleReplay';
import {RunbackLink} from './RunbackLink';
import boxingWinner from '@/assets/async-finale/boxing-winner-cash-v1.jpg';
import {AsyncTurnStage} from './AsyncTurnStage';
import {ReviewActions,useReviewReceipts} from './ReviewActions';
import boxingDraw from '@/assets/async-finale/boxing-draw-v1.jpg';
import {reviewSchedule,rebaseReviewBoard,reviewScoreContext,ASYNC_SCORE_HOLD_MS} from '@/lib/delayed/reviewPresentation';
import {roundResultPresentation} from '@/lib/triTowers/stagePresentation';
import {Run21ScoreCelebration} from '@/components/run21/Run21ScoreCelebration';
import {celebrateCanonicalWinner} from '@/lib/canonicalShell/winnerCelebration';
import {Component,useCallback,useEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import {Navigate,Link,useLocation,useNavigate,useSearchParams} from 'react-router-dom';
import {delayedRpc,type Home} from '@/lib/delayed/client';
import {money,mayViewFinale,latestTurnReview,pendingTurnReviews,type ReviewEvent,type Reviews} from '@/lib/delayed/reviews';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {Run21Felt} from '@/components/run21/Run21Felt';
import {TriScorePill} from '@/components/triTowers/TriTowersPresentation';
import {displayedScore} from '@/lib/run21/presentation';
import {TriTowersBoard} from '@/components/triTowers/TriTowersView';
import {QuintzeeView} from '@/components/quintzee/QuintzeeView';
import {TakeTwoView} from '@/components/takeTwo/TakeTwoView';
import {BoxdropView} from '@/components/boxdrop/BoxdropView';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import {supabase} from '@/integrations/supabase/client';
import {PtownWordsView} from '@/components/ptownWords/PtownWordsView';
import type {WordsSnapshot} from '@/lib/ptownWords/model';
import {wordsFinalReview} from '@/lib/delayed/wordsFinalReview';

type Identity={childId:string;matchId:string;userId:string};
const noop=()=>{};
function useReduced(){return useMemo(()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false,[]);}
class SnapshotBoundary extends Component<{children:ReactNode;onFailure?:()=>void},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(){this.props.onFailure?.();}
 render(){return this.state.failed?<p role="status">Board preview unavailable. The saved score is shown above.</p>:this.props.children;}
}

export function ReviewGate({childId,matchId,userId,home,children,expectedRound}:Identity&{home:Home;children:(reviews:Reviews,confirmed:boolean)=>ReactNode;expectedRound?:number}){
 const child=home.lineup.find(c=>c.id===childId),homeRound=child?.round;
 const finalAvailable=!!child&&finalReviewAvailable(child);
 const throughRound=Math.min((expectedRound??homeRound??1)-1,child?.completedRounds?.[userId]??Infinity);
 const location=useLocation(),prepared=preparedTransition(location.state,matchId,childId,userId);
 const entryReview=prepared?.reviews,entryReady=!!entryReview&&!latestTurnReview(entryReview,entryReview.orderedReviews?throughRound:Infinity)&&!finalAvailable&&!entryReview.terminal&&entryReview.actor===userId&&Date.parse(entryReview.expiresAt)>entryReview.serverAt;
 const [state,setState]=useState<PreparedReviews|null>(entryReview??null),[error,setError]=useState(''),[ready,setReady]=useState(entryReady),navigate=useNavigate();
 const active=useVisible(),generation=useRef(0),released=useRef(entryReady),interrupting=useRef(false),reviewed=useRef(false),handoffConfirmed=useRef(false),[handoff,setHandoff]=useState(false);
 const load=useCallback(async(release=false,requireSuccess=false)=>{if(released.current||interrupting.current&&!requireSuccess)return;const g=++generation.current;try{const value=await delayedRpc<Reviews>('delayed_reviews',{p_child:childId});if(g!==generation.current)return;
  if(value.orderedReviews&&(value.terminal||finalAvailable)){navigate('/delayed/'+matchId,{replace:true});return;}
  if(value.orderedReviews&&expectedRound!==undefined&&homeRound!==expectedRound){navigate('/delayed/'+matchId,{replace:true});return;}
  if(value.terminal&&!value.bonusAvailable||value.actor!==userId||Date.parse(value.expiresAt)<=value.serverAt){navigate('/delayed/'+matchId,{replace:true});return;}
  // A play visit drains only earlier paired rounds. Once gameplay is admitted,
  // realtime updates and submission cannot mount another result or ACK it.
  const prepared=await prepareReview(value,value.orderedReviews?throughRound:Infinity);if(g!==generation.current)return;setState(prepared);setError('');const pending=!!latestTurnReview(value,value.orderedReviews?throughRound:Infinity);
  released.current=!pending&&(value.orderedReviews||value.started||!reviewed.current||release);interrupting.current=false;setReady(released.current);setHandoff(!released.current&&!pending);
 }catch{if(g!==generation.current)return;if(requireSuccess)throw Error('Unable to verify this turn.');setError('Unable to verify this turn.');}},[childId,matchId,userId,navigate,expectedRound,homeRound,finalAvailable,throughRound]);
 useEffect(()=>{if(active)void load();return()=>{generation.current++;};},[active,load]);
 useEffect(()=>{const channel=supabase.channel('review-gate:'+childId).on('postgres_changes',{event:'*',schema:'public',table:'delayed_match_updates',filter:'user_id=eq.'+userId},()=>void load()).subscribe();return()=>{void supabase.removeChannel(channel);};},[childId,userId,load]);
 useEffect(()=>{if(ready&&location.state?.asyncEntry)navigate(location.pathname+location.search,{replace:true,state:{...location.state,asyncEntry:undefined}});},[ready,location.state,location.pathname,location.search,navigate]);
 const pending=state?pendingTurnReviews(state,state.orderedReviews?throughRound:Infinity):[],event=pending[0];
 // A direct play entry already expresses intent to play. Only a result viewed
 // during this visit needs the separate Your Turn confirmation.
 if(ready&&state)return <>{children(state,handoffConfirmed.current||!reviewed.current)}</>;
 if(error)return <AsyncTurnStage matchId={matchId} title={error}><button onClick={()=>void load()}>Retry</button></AsyncTurnStage>;
 if(handoff)return <AsyncTurnStage matchId={matchId} title="Your turn!"><button className="async-result-ok" onClick={()=>{handoffConfirmed.current=true;void load(true);}}>OK</button></AsyncTurnStage>;
 if(!event||!home)return <AsyncTurnStage matchId={matchId}/>;
 return <AttemptReview activeTurn key={[userId,matchId,childId,event.id].join(':')} {...{childId,matchId,userId,event,home}}
  events={state!.events} remaining={pending.map(e=>e.id)} initialPrior={state?.playbackStart?.id===event.id?state.playbackStart.elapsed:undefined}
  onInterrupt={()=>{interrupting.current=true;generation.current++;}}
  onDone={skip=>{reviewed.current=true;if(skip)handoffConfirmed.current=true;return load(skip,true);}}/>;
}

type Completion='watched'|'skip'|'lobby';
// The receipt outlives the saved board. A zero score alone says nothing about how play ended.
function triAttemptStatus(event:ReviewEvent){
 if(event.kind!=='attempt'||event.receipt.game!=='tri-towers')return;
 const reason=event.receipt.result?.reason??event.receipt.reason??event.board?.result?.reason;
 switch(reason){
  case 'ready_timeout':
  case 'timeout':
  case 'timeout_forfeit':return 'Opponent timed out';
  case 'forfeit':return 'Opponent forfeited';
 }
}
const LinksReplay=lazy(()=>import('@/components/hillCountry/AsyncLinks'));
function AttemptReview({initialPrior,event,events,home,onDone,childId,matchId,userId,acknowledgeEvents,remaining,skipFinalId,onInterrupt,restart=false,activeTurn=false}:Identity&{
 initialPrior?:number;event:ReviewEvent;events:ReviewEvent[];home:Home;onDone:(skipped:boolean)=>void|Promise<void>;
 acknowledgeEvents?:string[];remaining?:string[];skipFinalId?:string;onInterrupt?:()=>void;restart?:boolean;activeTurn?:boolean;
}){
 const reviewChild=home.lineup.find(c=>c.id===childId),sealedReview=reviewChild?.flowVersion===SEALED_POLICY;
 const reviewUnit=event.receipt.game==='hill-country'?'Hole '+holeNumber(home.lineup.find(c=>c.id===childId)?.config,event.round):'Round '+event.round;
 const reviewTitle='Showing '+(event.actorName??home.players.find(p=>p.id===event.actor)?.name??'Opponent')+"'s "+(sealedReview?reviewUnit+' results':'results');
 const [scores]=useState(()=>reviewScoreContext(event,events,home,childId,userId,activeTurn));
 const [boardFailed,setBoardFailed]=useState(false),[presentationActive,setPresentationActive]=useState(true);
 const [playNow,setPlayNow]=useState(false),[interrupted,setInterrupted]=useState<Completion|null>(null);
 const [prior,setPrior]=useState<number|null>(initialPrior??null),activeView=useVisible(),busy=useRef(false),[error,setError]=useState(''),[beginRetry,setBeginRetry]=useState(0);
 const {acknowledge,skipToMatch}=useReviewReceipts(userId,matchId,childId);
 const shotReplay=event.receipt.game==='hill-country',links=shotReplay&&isLinksRound(reviewChild);
 const status=triAttemptStatus(event);
 const schedule=reviewSchedule(event,true),reduced=useReduced(),intro=event.receipt.game==='ptown-words'||playNow||shotReplay&&prior>0?0:3000;
 // OK starts at the first frame even when the introduction was almost over.
 const offset=playNow||shotReplay?0:prior??0,total=shotReplay?intro:intro+(reduced||status?0:schedule.presentationEnd)+ASYNC_SCORE_HOLD_MS;
 const {elapsed,done,active}=usePlayback(Math.max(ASYNC_SCORE_HOLD_MS,total-offset),event.id+':'+prior+':'+playNow,presentationActive&&!interrupted&&prior!==null,true);
 // Allow Skip during the board fetch. A device may have acknowledged the
 // same event since the list was read. In that case refresh without playing it.
 const [shotEvent,setShotEvent]=useState<ReviewEvent>();
 const doneRef=useRef(onDone);
 doneRef.current=onDone;
 useEffect(()=>{
  if(links&&!activeView&&!busy.current){
   setShotEvent(undefined);
   setPrior(null);
   return;
  }
  if(!activeView||initialPrior!==undefined||interrupted)return;
  let alive=true;
  void delayedRpc<{elapsed:number;seen:boolean;board?:unknown}>('delayed_review_begin',{p_event:event.id}).then(async v=>{
   if(!alive||links&&busy.current)return;
   if(links&&v.seen&&!restart){await doneRef.current(false);return;}
   setError('');
   if(links){
    if(!v.board&&!event.board)throw Error('Missing hole replay');
    setShotEvent(previous=>previous??(v.board?{...event,board:v.board}:event));
    setPrior(previous=>previous??(restart||event.seen?0:v.elapsed));
   }else setPrior(restart||event.seen||event.receipt.game==='mega-card-golf'?0:v.elapsed);
  }).catch(()=>{if(alive)setError('Unable to begin saved-result review.');});
  return()=>{alive=false;};
 },[event.id,event.seen,activeView,beginRetry,restart,initialPrior,interrupted,links]);
 const [completing,setCompleting]=useState(false),acknowledged=useRef(false),generation=useRef(0);
 useEffect(()=>()=>{generation.current++;},[]);
 const finish=useCallback(async(mode:Completion)=>{
  if(busy.current||!activeView||document.hidden||!navigator.onLine)return;
  if(mode==='watched'&&(prior===null||boardFailed||restart&&!event.board&&!status||!active))return;
  busy.current=true;
  if(mode!=='watched'){onInterrupt?.();setInterrupted(mode);}
  const ticket=generation.current;
  setCompleting(true);
  setError('');
  try{
   const current=acknowledgeEvents??(event.seen?[]:[event.id]);
   const ids=mode==='watched'||links?current:remaining??current;
   if(mode==='lobby'){
    await skipToMatch(ids,skipFinalId);
    return;
   }
   await acknowledge(ids,mode==='skip'&&!links?skipFinalId:undefined);
   if(ticket!==generation.current)return;
   acknowledged.current=true;
   await onDone(mode==='skip');
  }catch{
   if(ticket!==generation.current)return;
   busy.current=false;
   setCompleting(false);
   setError(acknowledged.current?'Unable to load the next screen.':'Result saved. Unable to confirm viewing; retry safely.');
  }
 },[event.id,event.board,event.seen,restart,status,boardFailed,active,links,acknowledgeEvents,remaining,skipFinalId,onInterrupt,onDone,prior,activeView,acknowledge,skipToMatch]);
 useEffect(()=>{if(!shotReplay&&prior!==null&&done&&!error)void finish('watched');},[shotReplay,prior,done,error,finish]);
 if(interrupted)return <AsyncTurnStage matchId={matchId} title={error?undefined:'Continuing…'}>
  {error&&<p role="alert">{error} <button disabled={!activeView||completing} onClick={()=>void finish(interrupted)}>Retry</button></p>}
 </AsyncTurnStage>;
 if(links&&!activeView)return <AsyncTurnStage matchId={matchId} title="Return online to resume your replay."/>;
 if(prior===null||elapsed+offset<intro)return <AsyncTurnStage matchId={matchId} title={reviewTitle}>
  {links&&reviewChild&&<LinksScorecard home={home} child={reviewChild} userId={userId}/>}
  <ReviewActions disabled={!activeView||completing} onPlay={()=>setPlayNow(true)} onSkip={()=>void finish(links?'skip':'lobby')}/>
  {error&&<p role="alert">{error} <button onClick={()=>{setError('');setBeginRetry(n=>n+1);}}>Retry</button></p>}
 </AsyncTurnStage>;
 if(shotReplay)return error?<AsyncTurnStage matchId={matchId} title={error}><button onClick={()=>void finish('watched')}>Retry</button></AsyncTurnStage>:
  <Suspense fallback={<AsyncTurnStage matchId={matchId}>{links&&<button type="button" className="async-result-ok" disabled={!activeView||completing} onClick={()=>void finish('skip')}>Skip</button>}</AsyncTurnStage>}>
   <LinksReplay {...{childId,matchId,userId}} event={shotEvent??event} offset={prior} onDone={skipped=>finish(skipped?'skip':'watched')}/>
  </Suspense>;
 const skip=<button type="button" className={status?'async-result-ok':'async-result-ok async-review-skip'} disabled={!activeView||completing} onClick={()=>void finish('skip')}>Skip</button>;
 const feedback=<>{!active&&<p role="status">Return online to finish reviewing.</p>}{error&&<p role="alert">{error}<button type="button" disabled={!active||completing} onClick={()=>void finish('watched')}>Retry</button></p>}</>;
 if(status)return <AsyncTurnStage matchId={matchId} title={status}>
  <p>{event.actorName??'Opponent'} · Round {event.round}{event.score!=null&&` · ${event.score.toLocaleString()} ${event.score===1?'point':'points'}`}</p>
  {skip}{feedback}
 </AsyncTurnStage>;
 const shown=Math.max(0,elapsed+offset-intro);
 const modal=event.receipt.game==='ptown-words'&&event.receipt.move&&nonWordTurn(event.receipt.move);
 return <div className="async-result-review async-turn"><div className="delayed-turn-nav"><Link aria-label="Match home" to={'/delayed/'+matchId}><AsyncSessionName realMoney={home.realMoney}>{home.players.map(p=>p.name).join(' vs. ')}</AsyncSessionName></Link><span>{event.receipt.game==='ptown-words'?(event.receipt.move?`${event.actorName??'Opponent'} · ${turnLabel(event.receipt.move)} · `:'Final board'): <>{event.actorName??'Opponent'} · {event.receipt.game==='mega-card-golf'?'Hole':'Round'} {event.round} · </>}{event.receipt.game!=='357-drop'&&(event.receipt.game!=='ptown-words'||event.receipt.move?.action==='place')&&Math.round((event.score??0)*(reduced?1:Math.max(0,Math.min(1,(shown-schedule.countStart)/(schedule.countEnd-schedule.countStart))))).toLocaleString()}</span>
  </div>
  {!modal&&skip}
  {feedback}
  <SnapshotBoundary onFailure={()=>setBoardFailed(true)}><SavedBoard dialogSkip={skip} reviewAudio={sealedReview&&!event.seen} onActiveChange={sealedReview?setPresentationActive:undefined} activeTurn={activeTurn} key={event.id+':'+prior} event={event} scores={scores} holeResults={home.lineup.find(c=>c.id===childId)?.holeResults??[]} childId={childId} userId={userId} elapsed={reduced?schedule.duration:Math.min(schedule.duration,shown)}/></SnapshotBoundary>
 </div>;
}

function SavedBoard({dialogSkip,reviewAudio=false,onActiveChange,activeTurn,event,scores,childId,userId,elapsed,holeResults}:{dialogSkip:ReactNode;reviewAudio?:boolean;onActiveChange?:(active:boolean)=>void;activeTurn:boolean;holeResults:{actor:string;hole:number;score:number;at:number}[];event:ReviewEvent;scores:ReturnType<typeof reviewScoreContext>;childId:string;userId:string;elapsed:number}){
 const scoreRoot=useRef<HTMLDivElement>(null);
 const [tab,setTab]=useState<ShellTabId>('cards'),[playId]=useState(()=>crypto.randomUUID()),actor=event.actor??userId,name=event.actorName??'Opponent',scope='review:'+event.id+':'+playId,schedule=reviewSchedule(event,true),active=useVisible();
 const origin=1_000_000,now=origin+elapsed;
 useEffect(()=>{onActiveChange?.(tab==='cards');},[tab,onActiveChange]);
 const audioActive=reviewAudio&&active&&tab==='cards';
 usePresentedScoreAudio(userId,audioActive&&['run21','chucky-showdown'].includes(event.receipt.game)&&elapsed>=schedule.countStart&&elapsed<schedule.countEnd?'async-review-count:'+scope:null,{from:scores.before,to:scores.after,startedAt:origin+schedule.countStart,endsAt:origin+schedule.countEnd},now);
 const board=useMemo(()=>{const saved=rebaseReviewBoard(event,origin,scores.before,scores.after);
  return saved&&event.receipt.game==='ptown-words'?{...saved,scores:{...saved.scores,[userId]:scores.players.find(p=>p.id===userId)?.score??0}}:saved;
 },[event,scores,userId]);
 const runView=event.receipt.game==='run21'&&board?{config:event.receipt.rules,roundId:scope,roundNumber:event.round,viewerId:userId,boards:{[actor]:board},players:scores.players,active_player_id:null,liveBoards:true,revealed:true,cumulative:Object.fromEntries(scores.players.map(p=>[p.id,p.score])),scorePresentation:{playerId:actor,startedAt:origin+schedule.countStart,endsAt:origin+schedule.countEnd,from:scores.before,to:scores.after},presentationKey:scope}:undefined;
 // First disclosure uses result audio; subsequent historical replay stays muted.
 if(!board)return <main className="delayed-page"><p>Historic board replay is unavailable.</p><strong>{event.score?.toLocaleString()} points</strong></main>;
 if(event.receipt.game==='357-drop')return <Drop357Replay board={board} players={scores.players} before={scores.before} after={scores.after} actor={actor} userId={userId} scope={scope} elapsed={elapsed} audio={audioActive}/>;
 if(event.receipt.game==='mega-card-golf')return <MegaHoleReplay view={event.board} elapsed={elapsed} identity={scope} userId={userId} actorName={name} players={scores.players} sound={!event.seen} results={[...holeResults.filter(r=>r.actor!==actor||r.hole!==event.round),...event.board.results.filter((r:any)=>r.hole===event.round&&elapsed>=schedule.countEnd).map((r:any)=>({actor,hole:r.hole,score:r.score,at:r.startedAt}))]}/>;
 if(event.receipt.game==='chucky-showdown')return <FullscreenGameShell gameplay={false} className="chucky-result-shell"
  title="Chucky Showdown" description={'Round '+event.round} activeTab={tab} setActiveTab={setTab}
  navigation={<nav aria-label="Saved result information"><button onClick={()=>setTab('lobby')}>Rules</button></nav>}
  panel={<ChuckyShowdownRules config={board.config}/>} panelDescription="Recorded round results." announcement={false}
  scores={<AsyncScorePills players={scores.players} userId={userId} actor={actor} score={Math.round(scores.before+(scores.after-scores.before)*Math.max(0,Math.min(1,(elapsed-schedule.countStart)/(schedule.countEnd-schedule.countStart))))}/>}>
  <ChuckyRoundResult name={name} round={event.round} lives={board.cracks} uses={board.uses}
   score={Math.round((event.score??0)*Math.max(0,Math.min(1,(elapsed-schedule.countStart)/(schedule.countEnd-schedule.countStart))))}/>
 </FullscreenGameShell>;
 if(event.receipt.game==='crib-lab')return <OriginalsBoard
  game={event.receipt.game} board={{...board,id:scope,revision:1,ruleset:event.receipt.rules.ruleset,serverAt:origin}}
  userId={userId} now={now} pending={false} canAct={false} live={active&&!event.seen} epoch={0}
  error="" reconnect={noop} onIntent={noop} activeTab={tab} setActiveTab={setTab}
  navigation={<nav><button onClick={()=>setTab('lobby')}>Rules</button></nav>}/>;
 const players=scores.players.map(p=>p.id),base={navigation:<nav aria-label="Saved result information"><button onClick={()=>setTab('lobby')}>Rules</button></nav>,activeTab:tab,setActiveTab:setTab,pending:false,error:'',onReconnect:noop,onIntent:noop};
 if(event.receipt.game==='quintzee')return <QuintzeeView replay reviewAudio={audioActive} {...base} actor={userId} userId={userId} now={now} snapshot={{id:childId,revision:1,scope,serverAt:origin,theme:'modern',pausedAt:null,status:'completed',outcome:'active',playerNames:Object.fromEntries(scores.players.map(p=>[p.id,p.name])),state:{rules:board.rules,players,scores:Object.fromEntries(scores.players.map(p=>[p.id,p.score])),round:event.round,turnIndex:players.indexOf(actor),qualified:[],results:[],finished:false,board}} as any}/>;
 if(event.receipt.game==='take-two')return <TakeTwoView replay reviewAudio={audioActive} {...base} userId={userId} now={now} epoch={0} view={{id:childId,revision:1,scope,serverAt:origin,round:event.round,board,canAct:false,paused:false,finished:false,settled:false,solo:false,players:scores.players}}/>;
 if(event.receipt.game==='boxdrop')return <BoxdropView replay reviewAudio={audioActive} {...base} userId={userId} now={now} epoch={0} view={{id:childId,revision:1,scope,serverAt:origin,round:event.round,board,canAct:false,paused:false,pausedAt:null,finished:false,settled:false,solo:false,players:scores.players} as any}/>;
 // Saved turns have their own input lock and never borrow terminal messaging.
 if(event.receipt.game==='ptown-words')return <><Dialog open={!!event.receipt.move&&!!nonWordTurn(event.receipt.move)}><DialogContent className="words-dialog words-turn-dialog" showCloseButton={false} onEscapeKeyDown={e=>e.preventDefault()} onPointerDownOutside={e=>e.preventDefault()}><DialogTitle>{name} {event.receipt.move&&nonWordTurn(event.receipt.move)?.description}</DialogTitle><DialogDescription>Recorded turn</DialogDescription>{dialogSkip}</DialogContent></Dialog><PtownWordsView allowAdminUndo={false} suppressResult={!activeTurn} replay={activeTurn} reviewScoreBefore={activeTurn?scores.before:undefined} reviewPlayerId={actor} gameplay={false} view={{...board,identity:{sessionId:board.identity?.sessionId??childId,dealerGameId:scope,roundId:scope},revision:1,viewerId:userId,serverAt:origin,canAct:false,paused:false,finished:false,phase:activeTurn?'playing':'complete',rack:[],rackCounts:{},financial:{balances:{}}} as any} now={now} pending={false} connected={true} error="" activeTab={tab} setActiveTab={setTab} panel={<p>Saved public board. Private racks are not included.</p>} sessionEnded={false} onIntent={async()=>false} onReconnect={noop}/></>;
 return <FullscreenGameShell gameplay={false} className={event.receipt.game==='tri-towers'?'tri-scene':'run21-space-theme'} title="Saved result" description={'Round '+event.round} activeTab={tab} setActiveTab={setTab} panel={<p>Saved result · controls disabled</p>} announcement={false} scores={runView&&<div ref={scoreRoot} className="async-score-pills" aria-label="Game scores">{scores.players.map(p=><TriScorePill key={p.id} root={scoreRoot} item={p} value={p.id===actor?displayedScore(runView as any,actor,now):p.score}/>)}</div>}>
  {runView?<><Run21Felt solo layout="fullscreen" playerId={actor} now={now} view={runView as any} hideScoring={elapsed<schedule.medal}/>{active&&elapsed<schedule.medal&&<Run21ScoreCelebration userId={userId} onRetire={noop} receipt={{key:scope,audioEligible:audioActive,aggregate:board.result.aggregate,playerName:name,durationMs:schedule.medal,startedAt:performance.now()-elapsed}}/>}</>:<div className="tri-game" data-tri-towers data-phase={board.phase}><TriTowersBoard replay reviewAudio={audioActive} view={board} canAct={false} onIntent={noop} now={now} roundKey={scope} userId={userId} result={roundResultPresentation({...board.result,id:scope,stage:event.round},board.deadline,board.rules.holdMs,now,board.rules.clearCelebrationMs??0)} scores={scores.players}/></div>}
 </FullscreenGameShell>;
}

export function ChildResults({childId,matchId,userId}:Identity){
 const location=useLocation(),prepared=preparedTransition(location.state,matchId,childId,userId);
 const [bonusEntry]=useState(()=>location.state?.asyncBonusEntry as {childId:string;round:number;segment:number}|undefined);
 const [admittedBonus,setAdmittedBonus]=useState<string|null>(null);
 const [query]=useSearchParams();
 const initialChild=prepared?.home.lineup.find(c=>c.id===childId);
 const initialReviews=isLinksRound(initialChild)?undefined:prepared?.reviews,initialEvent=initialReviews&&latestTurnReview(initialReviews,initialReviews.orderedReviews?initialChild?.game==='hill-country'&&initialChild.terminal?Infinity:initialChild?.completedRounds?.[userId]??Infinity:Infinity);
 const initialOverlay=!!initialReviews&&!query.has('replay')&&!prepared?.chessFinal&&(initialReviews.orderedReviews?!initialEvent&&!!initialChild?.terminal&&!initialChild.bonusAvailable:query.has('finished')||!initialReviews.events.some(e=>e.kind==='attempt'));
 const [home,setHome]=useState<Home|null>(prepared?.home??null),[state,setState]=useState<PreparedReviews|null>(prepared?.reviews??null),[error,setError]=useState(''),[overlay,setOverlay]=useState(initialOverlay),navigate=useNavigate();
 const requestedRound=Number(query.get('postRound')),postRound=Number.isInteger(requestedRound)&&requestedRound>0?requestedRound:null;
 const generation=useRef(0);
 const [wordsAdjusted,setWordsAdjusted]=useState(false),[wordsScores,setWordsScores]=useState<Record<string,number>>({}),[wordsFinal,setWordsFinal]=useState<WordsSnapshot|null>(prepared?.reviews?.finalBoard??null),[wordsTab,setWordsTab]=useState<ShellTabId>('cards');
 const [wordsReview,setWordsReview]=useState<ReturnType<typeof wordsFinalReview>|null>(()=>prepared?.reviews?.finalBoard?wordsFinalReview(prepared.reviews.events,prepared.reviews.finalBoard,childId,matchId,userId):null);
 const [stickReviewed,setStickReviewed]=useState('');
 const [chessReview,setChessReview]=useState<ChessSnapshot|null>(prepared?.chessFinal??null),[chessContinued,setChessContinued]=useState(query.has('chess-reviewed')),[historyOpen,setHistoryOpen]=useState(false);
 const [fiveAliveReviewed,setFiveAliveReviewed]=useState(false);
 useEffect(()=>setFiveAliveReviewed(false),[childId]);
 const played=useRef(false),[playId]=useState(()=>crypto.randomUUID());
 const replayed=useRef(new Set<string>()),replayFrom=query.has('replay')?Math.max(1,Number(query.get('replay'))||1):null;
 const reviewQueue=useCallback((r:Reviews,h:Home)=>{
  const reviewChild=h.lineup.find(c=>c.id===childId);
  const through=isLinksRound(reviewChild)?reviewChild?.completedRounds?.[userId]??0:
   reviewChild?.game==='hill-country'&&reviewChild.terminal?Infinity:reviewChild?.completedRounds?.[userId]??postRound??Infinity;
  return r.orderedReviews&&replayFrom!==null?r.events.filter(e=>e.kind==='attempt'&&e.round>=replayFrom&&e.round<=through&&!replayed.current.has(e.id)).sort((a,b)=>a.round-b.round):pendingTurnReviews(r,r.orderedReviews?through:Infinity);
 },[replayFrom,childId,userId,postRound]);
 const load=useCallback(async(requireSuccess=false)=>{const ticket=++generation.current;try{const [h,r]=await Promise.all([delayedRpc<Home>('delayed_home',{p_match:matchId}),delayedRpc<Reviews>('delayed_reviews',{p_child:childId})]);if(ticket!==generation.current)return;
  const current=h.lineup.find(c=>c.id===childId);
  // Submission admits automatic playback only through the viewer's completed
  // round. The current unsubmitted opponent round remains sealed.
  // Five Alive's review RPC already returns only paired completed words; its
  // home projection does not expose the shared adapters' completedRounds map.
  const postRoundAvailable=postRound!==null&&r.orderedReviews&&(current?.game==='five-alive'||(current?.completedRounds?.[userId]??0)>=postRound);
  if(h.removedAt||!current||!(postRoundAvailable||postRound===null&&finalReviewAvailable(current))){const prepared=await prepareLobbyReturn(h,userId);if(ticket===generation.current)navigate(prepared.asyncDestination,{replace:true,state:prepared});return;}
  const next=reviewQueue(r,h)[0];
  // A lobby Start is consent only for this exact still-unstarted turn, and only
  // when its prerequisite results were already acknowledged before this visit.
  if(!next&&!played.current&&postRound===null&&bonusEntry?.childId===childId&&bonusEntry.round===current.round&&bonusEntry.segment===current.segment)
   setAdmittedBonus([matchId,childId,r.segment,current.round].join(':'));
  const childGame=h.lineup.find(c=>c.id===childId)?.game,words=childGame==='ptown-words';
   let holdChess=false;if(childGame==='chess'&&!query.has('chess-reviewed')){const saved=await delayedRpc<any[]>('chess_history',{p_mode:'async',p_match:matchId,p_id:childId});if(saved[0]?.state.phase==='complete'){const v=saved[0].state;setChessReview({...v,id:childId,serverAt:h.serverAt,canAct:false,paused:false,pausedAt:null,finished:true,settled:true,settlement:null,financial:{balances:{},resultId:null,batch:null}});holdChess=true;}}
  if(words){const snapshot=r.finalBoard??await delayedRpc<WordsSnapshot>('delayed_words_inspect',{p_child:childId});setWordsFinal(snapshot);setWordsReview(wordsFinalReview(r.events,snapshot,childId,matchId,userId));}
  if(isLinksRound(current)&&!next&&!current.terminal&&!current.playable){
   navigate('/delayed/'+matchId,{replace:true,state:{asyncPrepared:{userId,matchId,home:h}}});
   return;
  }
  if(r.orderedReviews&&!next&&!current.terminal&&!current.playable&&!current.bonusAvailable&&!r.bonusAvailable){const prepared=await prepareLobbyReturn(h,userId);if(ticket===generation.current)navigate(prepared.asyncDestination,{replace:true,state:prepared});return;}
  const ready=next&&!isLinksRound(current)?await prepareReview(r,next.round):r;if(ticket!==generation.current)return;setHome(h);setState(ready);setError('');
   if(r.orderedReviews){
    // Certain-winner settlement can precede the optional bonus. Finish the
    // opponent review, then honor the viewer's server-owned choice before ACK.
    const bonusAvailable=r.bonusAvailable===true||current.bonusAvailable===true;
    setOverlay(!next&&current.terminal&&!bonusAvailable);
   }else setOverlay(holdChess?false:words?played.current:query.has('finished')||!r.events.some(e=>e.kind==='attempt')||played.current);
 }catch{if(ticket===generation.current)setError('Unable to restore saved results.');if(requireSuccess)throw Error('Unable to restore saved results.');}},[matchId,childId,userId,navigate,query,reviewQueue,postRound,bonusEntry]);
 useEffect(()=>{setChessContinued(query.has('chess-reviewed'));setHistoryOpen(false);void load();return()=>{generation.current++;};},[load]);
 useEffect(()=>{if(home&&mayViewFinale(home))void prepareFinaleArt(home).catch(()=>{});},[home]);
 const final=state?.events.find(e=>e.kind==='child'),child=home?.lineup.find(c=>c.id===childId),winner=final?.receipt.winner??child?.result?.winner,won=winner===userId;
 const reviewingFiveAlive=child?.game==='five-alive'&&!fiveAliveReviewed;
 const finishFiveAlive=useCallback(async()=>{played.current=true;await load(true);setFiveAliveReviewed(true);},[load]);
 const finalSaved=useRef<string|null>(null),[confirmed,setConfirmed]=useState(false),[finalRetry,setFinalRetry]=useState(0);
 const automaticEnding=state?.orderedReviews===true&&replayFrom===null;
 const manualDismiss=home?.policyVersion===SEALED_POLICY&&!automaticEnding;
 const stick=child?.game==='shootin-stick'&&child.terminal;
 // Only this viewer's exact, prepared rack can arrive from a completed
 // presentation. Lobby entry must still run the unseen visit first.
 const fromTable=!!prepared&&prepared.reviews?.terminal&&prepared.reviews.revision===child?.revision&&
  location.state?.stickPresented===child?.revision&&initialChild?.reviewId===final?.id&&!!final;
 const stickPlaying=stick&&stickReviewed!==childId&&!fromTable;
 const overlayPlaying=overlay&&!stickPlaying&&!reviewingFiveAlive&&(!wordsReview||wordsAdjusted);
 const reduced=useReduced(),play=usePlayback(reduced?1200:6000,overlayPlaying?'overlay:'+childId:'waiting',overlayPlaying),busy=useRef(false);
 const [stickSaved,setStickSaved]=useState<string>();
 const saveStick=stick&&overlayPlaying&&!!final&&!final.seen&&stickSaved!==final.id;
 // A shot cursor is not a result receipt. Save only after the stake screen
 // has painted, even if the viewer exits via Match home instead of OK.
 useEffect(()=>{
  if(!saveStick||!play.active||!final)return;
  let live=true;
  const frame=requestAnimationFrame(()=>{
   if(document.hidden||!navigator.onLine)return;
   void delayedRpc('delayed_review_ack',{p_event:final.id}).then(()=>{
    if(live){finalSaved.current=final.id;setStickSaved(final.id);setError('')}
   }).catch(()=>{if(live){setConfirmed(false);setError('Unable to confirm viewing. Please try again.')}});
  });
  return ()=>{live=false;cancelAnimationFrame(frame)};
 },[saveStick,play.active,final?.id,finalRetry]);
 const completeContinuation=useCallback(async()=>{
  if(child?.terminal){await load(true);return;}
  const ticket=generation.current,path=postRoundPath(matchId,childId,child!.round!);
  const prepared=await prepareAsyncTransition(path,userId);
  if(ticket===generation.current)navigate(prepared.asyncDestination??path,{replace:true,state:prepared});
 },[child?.terminal,child?.round,load,navigate,matchId,childId,userId]);
 useEffect(()=>{if(stickPlaying||saveStick||wordsReview&&!wordsAdjusted||reviewingFiveAlive||historyOpen||!overlay||(manualDismiss?!confirmed:!confirmed&&!play.done)||busy.current||!home||document.hidden||!navigator.onLine)return;busy.current=true;const ticket=generation.current;void (final&&!final.seen&&finalSaved.current!==final.id?delayedRpc('delayed_review_ack',{p_event:final.id}).then(()=>{finalSaved.current=final.id;}):Promise.resolve())
  .then(()=>delayedRpc<Home>('delayed_home',{p_match:matchId}))
  .then(async fresh=>{if(ticket!==generation.current)return;const path='/delayed/'+matchId+(mayViewFinale(fresh)?'?finale=1'+(automaticEnding?'&auto=1':''):'');const state=await prepareAsyncTransition(path,userId);if(ticket===generation.current)navigate(state?.asyncDestination??path,{replace:true,state});})
  .catch(()=>{if(ticket!==generation.current)return;busy.current=false;setConfirmed(false);setError('Unable to confirm viewing. Please try again.');});},[stickPlaying,saveStick,play.active,wordsReview,wordsAdjusted,reviewingFiveAlive,historyOpen,overlay,play.done,manualDismiss,confirmed,final,home,matchId,navigate,automaticEnding,finalRetry]);
 if(error&&!home)return <main className="delayed-page"><p role="alert">{error}</p><Link to={'/delayed/'+matchId}>Match home</Link></main>;
 if(!home||!state||!child)return <AsyncTurnStage matchId={matchId} title={error||'Loading saved result…'}>{error&&<button onClick={()=>void load()}>Retry</button>}</AsyncTurnStage>;
 const queue=reviewQueue(state,home),pendingReview=queue[0];
 const skipFinalId=child.terminal&&!child.bonusAvailable&&!state.bonusAvailable&&!child.playable&&!final?.seen&&final?.id===child.reviewId?child.reviewId:undefined;
 if(reviewingFiveAlive)return <FiveAliveSession mode="async" id={childId} matchId={matchId} userId={userId} opponentName={home.players.find(p=>p.id!==userId)?.name??'Opponent'} reviewOnly skipFinalId={skipFinalId} onReviewsComplete={finishFiveAlive}/>;
 if(stickPlaying)return <Suspense fallback={<AsyncTurnStage matchId={matchId} title="Opening final turn…"/>}><StickReview key={childId} {...{matchId,userId,childId}} onReviewed={()=>setStickReviewed(childId)}/></Suspense>;
 if(chessReview&&!chessContinued)return <ChessFinalReview view={chessReview} matchId={matchId} onContinue={()=>{setChessContinued(true);setOverlay(true);}}/>;
 const event=wordsReview?.event??(state.orderedReviews?pendingReview:state.events.filter(e=>e.kind==='attempt').at(-1));
 if(!overlay&&event)return <AttemptReview key={[userId,matchId,childId,event.id].join(':')} {...{childId,matchId,userId,event,home,skipFinalId}}
  events={state.events} remaining={state.orderedReviews?queue.filter(e=>!e.seen).map(e=>e.id):undefined}
  initialPrior={state.playbackStart?.id===event.id?state.playbackStart.elapsed:undefined}
  restart={state.orderedReviews&&replayFrom!==null} activeTurn={state.orderedReviews} acknowledgeEvents={wordsReview?.acknowledge}
  onDone={skipped=>{
   played.current=true;
   if(skipped&&wordsReview)setWordsAdjusted(true);
   if(replayFrom!==null)for(const item of skipped&&!isLinksRound(child)?queue:[event])replayed.current.add(item.id);
   return load(true);
  }}/>;
 // An unfinished child with no review or continuation is a lobby return, never a tie.
 if(state.orderedReviews&&!child.terminal&&!event&&!child.playable&&!child.bonusAvailable&&!state.bonusAvailable)return <Navigate replace to={returnToLobbyPath(home)}/>;
 if(state.orderedReviews&&!finalReviewAvailable(child)&&child.playable)return <AsyncTurnStage matchId={matchId}>
  {isLinksRound(child)&&<LinksScorecard {...{home,child,userId}}/>}
  {child.game==='hill-country'&&child.config.course===BRADLEY&&<AsyncScorecard {...{home,child,userId}}/>}
  <div className="async-round-actions">
   <Link className="delayed-primary async-round-action" to={'/delayed/'+matchId+'/play/'+childId+'?round='+child.round}>{child.game==='hill-country'?'Play hole '+holeNumber(child.config,child.round):'Play Round '+child.round}</Link>
   <button type="button" className="delayed-secondary async-round-action" onClick={()=>navigate(returnToLobbyPath(home))}>Back to Lobby</button>
  </div>
 </AsyncTurnStage>;
 const bonusKey=[matchId,childId,state.segment,child.round].join(':');
 const requiredBonus=state.orderedReviews&&bonusRoundAvailable(child,userId)&&!child.terminal&&!child.bonusAvailable&&!state.bonusAvailable;
 if(requiredBonus&&!state.started&&admittedBonus!==bonusKey)return <AsyncTurnStage matchId={matchId} title="Bonus round">
  <button className="delayed-primary" disabled={state.held||home.held||Date.parse(state.expiresAt)<=state.serverAt} onClick={()=>setAdmittedBonus(bonusKey)}>Play Bonus Round</button>
  <Link className="delayed-secondary" to={returnToLobbyPath(home)}>Return to Lobby</Link>
 </AsyncTurnStage>;
 if(state.orderedReviews&&(child.bonusAvailable||state.bonusAvailable||!child.terminal&&child.playable))return <AsyncTurnPause child={child} home={home} onHome={next=>setHome(old=>old&&old.revision>next.revision?old:next)}>
   <DelayedTurn key={childId+':continuation:'+child.round} {...{childId,matchId,userId}} expectedRound={child.round} players={home.players} headerOpponent={gameplayOpponent(home,childId,userId)} realMoney={home.realMoney} autoStart entryConfirmed={!played.current||admittedBonus===bonusKey} onComplete={completeContinuation}/>
 </AsyncTurnPause>;
 if(wordsFinal&&!wordsAdjusted)return <div className="async-words-turn"><button type="button" className="async-result-ok async-review-skip" onClick={()=>setWordsAdjusted(true)}>Skip</button><PtownWordsView gameplay={false} view={wordsFinal} displayScores={Object.keys(wordsScores).length?wordsScores:wordsFinal.preAdjustmentScores??wordsFinal.scores} terminalContent={<WordsEndSequence view={wordsFinal} mode="async" active={wordsTab==='cards'} onScores={setWordsScores} onComplete={()=>setWordsAdjusted(true)}/>} now={wordsFinal.serverAt} pending={false} connected error="" activeTab={wordsTab} setActiveTab={setWordsTab} panel={<p>Remaining tiles and final score adjustments</p>} navigation={<Link to={'/delayed/'+matchId}>Match home</Link>} sessionEnded={false} onIntent={async()=>false} onReconnect={noop}/></div>;
 return <div className="arcade-run" data-shell-presentation-mode="fullscreen"><FullscreenGameShell gameplay={false} title="Game result" description="" activeTab="cards" setActiveTab={noop} navigation={<>{child.game==='chess'&&<ChessHistoryButton mode="async" matchId={matchId} onOpenChange={setHistoryOpen}/>}<Link aria-label="Match home" to={'/delayed/'+matchId}><AsyncSessionName realMoney={home.realMoney}>{home.players.map(p=>p.name).join(' vs. ')}</AsyncSessionName></Link></>} panel={<p>Saved game result</p>} announcement={false}><div className="async-winner-overlay" data-winner={won||undefined}>
  {!stick&&!confirmed&&won&&!reduced&&play.elapsed<3000&&<Confetti identity={'child:'+childId+(final?.seen?':replay:'+playId:'')} userId={userId} winner={winner!}/>}<strong>Game Complete</strong>{(child.game==='chess'||child.game==='tri-towers')&&(final?.receipt.reason??child.result?.reason)==='timeout_forfeit'&&<p>{home.players.find(p=>p.id!==winner)?.name??'Player'} timed out</p>}
  {isLinksRound(child)&&<LinksScorecard {...{home,child,userId}}/>}
  {child.game==='hill-country'&&<p>{home.players.map(p=>p.name+' '+(child.scores?.[p.id]||'—')).join(' · ')}{final?.receipt.reason==='timeout_forfeit'?' · Forfeit':''}</p>}
  <strong>{stick&&winner?stickStake(won,child.stake,home.realMoney):
    child.game==='tri-towers'&&(final?.receipt.reason??child.result?.reason)==='void'?'Game voided · $0':
    child.game==='hill-country'?(winner?(home.players.find(p=>p.id===winner)?.name??'Winner')+' won '+(home.realMoney?'$'+child.stake:child.stake+' play chips'):'Tie · No chips moved'):child.game==='backgammon'&&winner?
    (home.players.find(p=>p.id===winner)?.name??'Winner')+' won · '+backgammonOutcome(child.stake,
      final?.receipt.organizerDelta??child.result?.delta,final?.receipt.reason??child.result?.reason):
    winner?(home.players.find(p=>p.id===winner)?.name??'Winner')+(child.game==='five-alive'?' won the $':' banked the $')+child.stake+' stake':'Tie · $0'}</strong>
  {error&&<p role="alert">{error}{automaticEnding&&<button onClick={()=>{setError('');setFinalRetry(n=>n+1);}}>Retry</button>}</p>}
  {<button className="async-result-ok" disabled={confirmed} onClick={()=>{if(saveStick&&error)setFinalRetry(n=>n+1);setError('');setConfirmed(true);}}>{confirmed?'Working…':'OK'}</button>}
 </div></FullscreenGameShell></div>;
}

function Confetti({identity,userId,winner}:{identity:string;userId:string;winner:string}){const active=useVisible();useEffect(()=>{celebrateCanonicalWinner(identity,userId,[winner],active,false);},[identity,userId,winner,active]);return <div className="async-confetti" aria-hidden="true"/>;}
export function MatchFinale({matchId,userId}:{matchId:string;userId:string}){
 const [query]=useSearchParams(),location=useLocation(),prepared=preparedTransition(location.state,matchId,undefined,userId);
 const [confirmed,setConfirmed]=useState(false);
 const [home,setHome]=useState<Home|null>(prepared?.home??null),[error,setError]=useState(''),[imageReady,setImageReady]=useState(prepared?.artReady??false),[ackError,setAckError]=useState(''),[runbackEligible,setRunbackEligible]=useState(false),ackGeneration=useRef(0),navigate=useNavigate(),[playId]=useState(()=>crypto.randomUUID()),reduced=useReduced(),play=usePlayback(7500,home&&imageReady?matchId:'loading'),busy=useRef(false);
 useEffect(()=>{let alive=true;ackGeneration.current++;setRunbackEligible(false);if(!prepared){setHome(null);setImageReady(false);}setError('');setAckError('');busy.current=false;void delayedRpc<Home>('delayed_history_detail',{p_match:matchId}).then(h=>{if(!alive)return;if(!mayViewFinale(h)){navigate('/delayed/'+matchId+(h.removedAt?'?history=1':''),{replace:true});return;}setHome(h);}).catch(()=>{if(alive)setError('Unable to load match result.');});return()=>{alive=false;ackGeneration.current++;};},[matchId,navigate]);
 const acknowledgeFinale=useCallback(()=>{if(!home||busy.current||document.hidden||!navigator.onLine)return;busy.current=true;setAckError('');const generation=ackGeneration.current;void (home.removedAt?Promise.resolve():delayedRpc('delayed_finale_ack',{p_match:matchId})).then(()=>delayedRpc<Home>('delayed_history_detail',{p_match:matchId})).then(fresh=>{if(generation===ackGeneration.current)setRunbackEligible(fresh.runbackEligible===true&&!fresh.removedAt);}).catch(()=>{if(generation!==ackGeneration.current)return;busy.current=false;setAckError('Unable to confirm viewing. Your saved results remain available.');});},[home,matchId]);
 const manualDismiss=home?.policyVersion===SEALED_POLICY&&!query.has('auto');
 const showBreakdown=confirmed||!manualDismiss&&imageReady&&play.elapsed>=7500;
 useEffect(()=>{setConfirmed(false);},[matchId]);
 useEffect(()=>{if(confirmed||!manualDismiss&&imageReady&&play.done)acknowledgeFinale();},[confirmed,manualDismiss,imageReady,play.done,acknowledgeFinale]);
 if(error)return <main className="delayed-page"><p role="alert">{error}</p><Link to={'/delayed/'+matchId}>Match home</Link></main>;
 if(!home)return <AsyncTurnStage matchId={matchId} title="Loading match finale…"/>;
 const winner=home.net===0?null:home.net>0?userId:home.players.find(p=>p.id!==userId)!.id;
 return <div className="arcade-run" data-shell-presentation-mode="fullscreen"><FullscreenGameShell gameplay={false} title="Match complete" description="" activeTab="cards" setActiveTab={noop} navigation={<>{home.lineup.some(c=>c.game==='chess')&&<ChessHistoryButton mode="async" matchId={matchId}/>}<Link aria-label="Match home" to={'/delayed/'+matchId}><AsyncSessionName realMoney={home.realMoney}>{home.players.map(p=>p.name).join(' vs. ')}</AsyncSessionName></Link></>} panel={<p>Match results</p>} announcement={false}><div className="async-finale" data-phase={showBreakdown?'breakdown':!manualDismiss&&imageReady&&play.elapsed>=7000?'fade':'ring'}>
  {!showBreakdown&&home.net>0&&!reduced&&<Confetti identity={'match:'+matchId+(home.finaleViewed?':replay:'+playId:'')} userId={userId} winner={winner!}/>}<figure className="async-boxing" data-outcome={winner?'decisive':'draw'}>
   <div className="async-boxing-scene"><img src={winner?boxingWinner:boxingDraw} onLoad={()=>setImageReady(true)} onError={()=>setError('Unable to load the match artwork. The saved results remain available.')} alt={winner?home.players.find(p=>p.id===winner)?.name+' wins the match':'Match drawn'} decoding="async"/>
    {winner&&<span className="async-cash-label" aria-label={'Net winnings $'+Math.abs(home.net).toLocaleString()} style={{'--cash-chars':Math.max(4,('$'+Math.abs(home.net).toLocaleString()).length)} as CSSProperties}>{'$'+Math.abs(home.net).toLocaleString()}</span>}
    <figcaption className="async-boxer-names">{(winner?[home.players.find(p=>p.id===winner)!,home.players.find(p=>p.id!==winner)!]:home.players).map(p=><span key={p.id} data-player-id={p.id} className={!winner?'boxer-neutral':p.id===winner?'boxer-winner':'boxer-loser'}>{p.name}</span>)}</figcaption>
   </div>
  </figure><strong>{winner?home.players.find(p=>p.id===winner)?.name+' wins '+money(Math.abs(home.net)):'Draw · $0'}</strong>
  {home.realMoney&&home.receipt&&<p>Balances have been settled</p>}
  {!showBreakdown&&<button className="async-result-ok" onClick={()=>setConfirmed(true)}>OK</button>}
  <ol className="async-finale-breakdown">{home.lineup.map(c=><li key={c.id}>{c.ordinal}. {c.game==='shootin-stick'?'Shootin’ Stick':c.game==='hill-country'?(c.config.version==='ptown-frolf/1'?'P-Town Frolf':'P-Town Links'):c.game}{c.game==='chess'&&c.result?.reason==='timeout_forfeit'?' · '+(home.players.find(p=>p.id!==c.result?.winner)?.name??'Player')+' timed out':''} · {c.result?.delta?c.result.delta>0?'W':'L':'T'} {money(c.result?.delta??0)}</li>)}</ol>
  {showBreakdown&&<div className="async-finale-exit">{ackError&&<p role="alert">{ackError} <button onClick={acknowledgeFinale}>Retry acknowledgement</button></p>}<div className="delayed-actions">{runbackEligible&&<RunbackLink matchId={matchId} returnTo={'/delayed/'+matchId+'?finale=1'} primary/>}<Link className={runbackEligible?'delayed-secondary':'delayed-primary'} to={returnToLobbyPath(home)}>Return to Lobby</Link></div></div>}
 </div></FullscreenGameShell></div>;
}
