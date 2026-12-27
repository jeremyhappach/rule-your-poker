import {BRADLEY} from '@/lib/frolf/identity.mjs';
import {LinksScorecard} from '@/components/hillCountry/LinksScorecard';
import {MatchScorecard} from '@/components/frolf/AsyncScorecard';
import {holeNumber} from '@/lib/hillCountry/rounds.mjs';
import {lazy,Suspense} from 'react';
import {useNavigationType} from 'react-router-dom';
import {AsyncTurnPause,turnLabel} from '@/components/delayed/AsyncTurnPause';
import {AsyncResultLink} from '@/components/delayed/AsyncResultLink';
import {preparedTransition} from '@/lib/delayed/preparedTransition';
import {isLinksRound,postRoundPath,SEALED_POLICY,simultaneousCard,newSimultaneousCard,finalReviewAvailable,finalReviewLabel,bonusRoundAvailable} from '@/lib/delayed/sealedRounds';
import {AdminBoardUndo} from '@/components/admin/AdminBoardUndo';
import {GameArtwork} from '@/components/midnight/GameArtwork';
import {AsyncHistory} from '@/components/delayed/AsyncHistory';
import {MatchActionSummary} from '@/components/delayed/MatchActionSummary';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {ChessHistoryButton} from '@/components/chess/ChessHistory';
import {CompletedMatchRecord} from '@/components/delayed/CompletedMatchRecord';
import {matchRecordPath} from '@/lib/delayed/matchRecord';
import {RunbackLink} from '@/components/delayed/RunbackLink';
import {backgammonOutcome} from '@/components/backgammon/result';
import {AsyncBackgammon} from '@/components/backgammon/AsyncBackgammon';
import {ChessTurn} from '@/components/delayed/ChessTurn';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {FiveAliveSession} from '@/components/fiveAlive/FiveAliveSession';
import {FiveAliveMatchWords} from '@/components/fiveAlive/FiveAliveMatchWords';
import {PlayingNow} from '@/components/delayed/PlayingNow';
import {AsyncSessionName} from '@/components/delayed/AsyncSessionName';
import {RealMoneyWarningDialog} from '@/components/RealMoneyWarningDialog';
import {AsyncGameHeader} from '@/components/delayed/AsyncGameHeader';
import {gameplayOpponent} from '@/lib/delayed/gameplayOpponent';
import {MatchInfo} from '@/components/delayed/MatchInfo';
import {availableBonus,isReviewedGame,orderedLobbyGames,lobbyGameGroup,matchGameMix} from '@/lib/delayed/lobbyPresentation';
import {AsyncActivityProvider,useAsyncActivity} from '@/components/delayed/AsyncActivity';
import {AsyncTurnEntry} from '@/components/delayed/AsyncTurnEntry';
import {turnEntryHint,turnDeadline,opponentTurnDeadline} from '@/lib/delayed/notifications';
import {AsyncInvite} from '@/components/delayed/AsyncInvite';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,Navigate,useLocation,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {coalescedRefresh} from '@/lib/delayed/coalescedRefresh';
import {Clock} from 'lucide-react';
import {money,turnTime,mayViewFinale,needsChildReview,hasPendingReview} from '@/lib/delayed/reviews';
import {AsyncTurnStage} from '@/components/delayed/AsyncTurnStage';
import {ReviewGate,ChildResults,MatchFinale} from '@/components/delayed/ResultReview';
import {useAuthGuard} from '@/hooks/useAuthGuard';
import {supabase} from '@/integrations/supabase/client';
import {delayedRpc,gameName,signed,type Home} from '@/lib/delayed/client';
import {NotificationBell} from '@/components/delayed/NotificationBell';
import {DelayedTurn} from '@/components/delayed/DelayedTurn';
import {WordsTurn} from '@/components/delayed/WordsTurn';
import '@/lib/delayed/delayed.css';
import '@/components/delayed/matchLobby.css';

export default function Delayed(){
 const navigate=useNavigate();
 const {user,isReady}=useAuthGuard({pageLabel:'Delayed matches'}),{matchId,childId}=useParams(),[query]=useSearchParams();
 if(!isReady||!user)return <AsyncTurnEntry/>;
 if(matchId&&matchId!=='new'&&query.has('history'))return <CompletedMatchRecord key={user.id+':'+matchId+':'+(childId??query.get('game')??'')} matchId={matchId} userId={user.id} childId={childId??query.get('game')??undefined}/>;
 if(childId&&matchId)return <ChildTurn key={user.id+':'+childId+':'+query.get('round')} childId={childId} matchId={matchId} userId={user.id}/>;
 if(matchId&&query.has('results'))return <Navigate to={'/delayed/'+matchId} replace/>;
 if(matchId&&query.has('review'))return <ChildResults key={matchId+':'+query.get('review')+':'+query.get('postRound')} childId={query.get('review')!} matchId={matchId} userId={user.id}/>;
 if(matchId&&query.has('finale'))return <MatchFinale key={user.id+':'+matchId} matchId={matchId} userId={user.id}/>;
 return <main className="delayed-page delayed-match-page"><header><button type="button" className="delayed-secondary async-round-action" onClick={()=>navigate('/delayed')}>Back to Lobby</button><h1>Async Matches</h1><GameplaySoundButton/><NotificationBell/></header>
  {matchId==='new'?<AsyncInvite key={user.id+':'+(query.get('runback')??'new')+':'+(query.get('draft')??'')} userId={user.id}/>:matchId?<MatchHome key={user.id+':'+matchId+':'+query.has('history')} id={matchId} userId={user.id}/>:<MatchList userId={user.id}/>}</main>;
}
function useUpdates(userId:string,matchId:string,refresh:()=>void|Promise<unknown>,enabled=true){
 useEffect(()=>{if(!enabled)return;let active=true;const update=coalescedRefresh(async()=>{if(active)await refresh();});
  const channel=supabase.channel('delayed-home:'+userId+':'+matchId).on('postgres_changes',{event:'*',schema:'public',table:'delayed_match_updates',filter:'user_id=eq.'+userId},payload=>{if(!payload?.new||!('match_id' in payload.new)||payload.new.match_id===matchId)void update();})
  .subscribe(status=>{if(status==='SUBSCRIBED')void update();});const focus=()=>{if(!document.hidden)void update();};
  window.addEventListener('online',focus);document.addEventListener('visibilitychange',focus);
  return()=>{active=false;void supabase.removeChannel(channel);window.removeEventListener('online',focus);document.removeEventListener('visibilitychange',focus);};
 },[userId,matchId,refresh,enabled]);
}
export function MatchList({userId}:{userId:string}){
 const activity=useAsyncActivity();
 return activity?<MatchListContent userId={userId}/>:<AsyncActivityProvider userId={userId}><MatchListContent userId={userId}/></AsyncActivityProvider>;
}
function MatchListContent({userId}:{userId:string}){
 const {matches,error,loaded,refresh}=useAsyncActivity()!;
 return <div className="space-y-4"><Link className="midnight-create" to="/delayed/new">New Match</Link><Tabs defaultValue="active"><TabsList className="grid grid-cols-2"><TabsTrigger value="active">Active ({matches.length})</TabsTrigger><TabsTrigger value="completed">Completed</TabsTrigger></TabsList><TabsContent value="active">
  {error&&<p role="alert">{error} <button onClick={refresh}>Retry</button></p>}{!loaded&&!error&&<p role="status">Loading matches…</p>}
  {loaded&&!matches.length&&<p>No active async matches.</p>}
  <ul className="delayed-lineup">{(loaded?matches:[]).map(status=>{const {home:row,opponent,own,other,invitation,accepts,actionable}=status;return <li className="midnight-match" key={row.id} data-match-id={row.id} data-turn={actionable?'own':'opponent'} data-acceptance={invitation?(accepts?'own':'opponent'):undefined}>
   <GameArtwork game={row.lineup[0]?.game??'holm-game'}/><Link className="delayed-card-link" to={'/delayed/'+row.id}><strong><AsyncSessionName realMoney={row.realMoney}>vs. {opponent}</AsyncSessionName></strong></Link>
   <p>{!invitation&&<>{row.status} · </>}{row.completed}/{row.lineup.length} complete · {row.realMoney?'Real money':'Play money'}</p>
   <p className="delayed-game-mix" aria-label="Match game mix">{matchGameMix(row.lineup)}</p>
   {invitation?<strong className="midnight-pending">Pending acceptance</strong>:
    row.status==='active'&&(row.held?<strong>On hold</strong>:<strong>Turns - You: {own}, {opponent}: {other}</strong>)}
   <MatchActionSummary status={status}/>
   </li>;})}</ul>
  <Link to="/?sessions=completed">Live session archive</Link></TabsContent><TabsContent value="completed"><AsyncHistory profileId={userId} showGameMix/></TabsContent></Tabs></div>;
}
function MatchHome({id,userId}:{id:string;userId:string}){
 const navigate=useNavigate();
 const location=useLocation(),notificationEvent=location.state?.asyncPushEventId,prepared=preparedTransition(location.state,id,undefined,userId);
 const [query]=useSearchParams(),historical=query.has('history');
 const [home,setHome]=useState<Home|null>(prepared?.home??null),[error,setError]=useState(''),[pending,setPending]=useState(false),[tick,setTick]=useState(Date.now());
 const [confirmOffer,setConfirmOffer]=useState<string|null>(null);
 const [expandedGame,setExpandedGame]=useState<string|null>(()=>prepared&&typeof location.state?.reviewedChild==='string'?location.state.reviewedChild:null);
 const offset=useRef(0),epoch=useRef(0),busy=useRef(false),request=useRef<{action:string;offerHash:string;id:string}|null>(null);
 const refresh=useCallback(()=>{const generation=++epoch.current;return delayedRpc<Home>(historical?'delayed_history_detail':'delayed_home',{p_match:id}).then(value=>{
  if(generation!==epoch.current)return;offset.current=value.serverAt-Date.now();setHome(old=>old&&old.revision>value.revision?old:value);setError('');
 }).catch(e=>{if(generation!==epoch.current)return;if(e.message==='delayed:invitation_cancelled'){navigate('/delayed',{replace:true});return;}setError(e.message);});},[id,historical,navigate]);
 useEffect(()=>{refresh();return()=>{epoch.current++;};},[refresh,notificationEvent]);useUpdates(userId,id,refresh);
 useEffect(()=>{const timer=setInterval(()=>setTick(Date.now()),1000);return()=>clearInterval(timer);},[]);
 async function respond(action:string,confirmedOffer?:string){
  if(!home||busy.current||historical||home.status!=='invited')return;
  if(action==='accept'&&home.realMoney&&confirmedOffer!==home.offerHash)return;
  busy.current=true;setPending(true);setConfirmOffer(null);setError('');
  if(request.current?.action!==action||request.current?.offerHash!==home.offerHash)request.current={action,offerHash:home.offerHash,id:crypto.randomUUID()};
  try{const response=await delayedRpc<{deleted?:boolean}>('delayed_respond',{p_match:id,p_request:request.current.id,p_offer_hash:home.offerHash,p_action:action});if(response?.deleted){navigate('/delayed',{replace:true});return;}await refresh();}
  catch(e){setError(e instanceof Error?e.message:'Unable to respond.');}finally{busy.current=false;setPending(false);}}
 if(!home)return <p role={error?'alert':'status'}>{error||'Loading match…'}</p>;
 if(home.removedAt&&!historical)return <section className="delayed-match-home"><Link to="/delayed">← All matches</Link><h2>Match deleted</h2><p>The creator removed this play-money match for both players. Its history has been retained.</p><Link to={matchRecordPath(id)}>View saved match record</Link></section>;
 const now=Math.max(home.serverAt,tick+offset.current);
 const cardPlayers=[...home.players].sort((a,b)=>Number(b.id===userId)-Number(a.id===userId));
 return <section className="delayed-match-home"><Link className="delayed-back" to="/delayed">← All matches</Link>
  <MatchInfo home={home} userId={userId} historical={historical}/>
  {mayViewFinale(home)?<AsyncResultLink userId={userId} className="delayed-primary" to={'/delayed/'+id+'?finale=1'}>{home.finaleViewed?'Replay match finale':'View match results'}</AsyncResultLink>:home.receipt&&!home.removedAt&&<p role="status">View the remaining game results below before the match finale.</p>}
  {home.held&&<p role="status">This match is on hold while a platform incident is reviewed.</p>}
  {home.correction?.reversed&&<p role="status">The previous result was reversed and the saved game was restored. Check the game’s turn and clock below. Earlier results remain in the audit history.</p>}
  {error&&<p role="alert">{error} <button onClick={refresh}>Refresh</button></p>}
  <ul className="delayed-lineup" aria-label="Match games">{orderedLobbyGames(home,userId,home.serverAt).map(c=>{const simultaneous=newSimultaneousCard(c,home),ours=simultaneousCard(c)?c.playable===true:c.actor===userId,deadline=ours?turnDeadline(c):opponentTurnDeadline(c),remaining=deadline-now;
   const unviewedFinal=!historical&&c.terminal&&c.viewed===false&&c.reviewId&&!c.bonusAvailable&&!c.playable;
   const reviewed=isReviewedGame(c,userId),expanded=expandedGame===c.id,panelId='completed-game-'+c.id;
   const timeoutLabel=c.result?.reason==='timeout_forfeit'?(c.game==='chess'?(home.players.find(p=>p.id!==c.result?.winner)?.name??'Player')+' timed out':'Forfeit'):'';
   const frolf=c.game==='hill-country'&&c.config.course===BRADLEY;
   const links=isLinksRound(c);
   const holeReview=links&&!c.terminal&&!historical&&!home.removedAt&&!home.held&&hasPendingReview(c,userId);
   const card=frolf&&home.acceptedAt&&!historical&&!home.removedAt&&<MatchScorecard home={home} child={c} userId={userId}/>;
   const scores=links&&home.acceptedAt&&c.holeResults?<LinksScorecard home={home} child={c} userId={userId}/>:c.game!=='chess'&&c.game!=='five-alive'&&home.acceptedAt&&c.scores&&<div className="delayed-scoreboard" aria-label="Game scores">{cardPlayers.map(p=><div key={p.id} data-player-id={p.id}><span>{p.name}{simultaneous&&(p.id===userId?' · You':' · Opponent')}{c.game!=='ptown-words'&&<small>{c.completedRounds?<>{c.completedRounds[p.id]??0} {frolf?'of '+c.config.rounds+' holes':(c.completedRounds[p.id]??0)===1?'round':'rounds'} completed</>:c.progress?.[p.id]??(c.terminal?'Complete':'')}</small>}</span><div className="async-score-value"><strong data-pending={c.scores?.[p.id]===null||undefined}>{c.scores?.[p.id]===null?'—':c.scores?.[p.id]?.toLocaleString()??'—'}</strong>{!!c.pendingResults?.[p.id]&&<em className="async-pending">{simultaneous?'Result sealed':'Pending'}</em>}</div></div>)}</div>;
   return <li className="delayed-game-card" data-child-id={c.id} data-group={lobbyGameGroup(c,home,userId,now)} data-completed={reviewed||undefined} data-unviewed={needsChildReview(c,userId)||undefined} data-reviewable={hasPendingReview(c,userId)||undefined} key={c.id}>
    {reviewed?<><AsyncGameHeader game={c.game} name={c.game==='hill-country'&&c.config.course===BRADLEY?'P-Town Frolf':gameName(c.game)} disclosure={{expanded,controls:panelId,onToggle:()=>setExpandedGame(old=>old===c.id?null:c.id),summary:
     <span className={'async-completed-outcome '+(c.result&&c.result.delta>0?'delayed-win':c.result&&c.result.delta<0?'delayed-loss':'')}>
      {c.result?<>{c.result.delta>0?'W':c.result.delta<0?'L':'T'} {money(Math.abs(c.result.delta)).replace('+','')}</>:'Result unavailable'}
     </span>}}/>
     <div id={panelId} hidden={!expanded} className="async-completed-details">{scores}{expanded&&card}{c.game==='backgammon'&&c.result&&<p>{backgammonOutcome(c.stake,c.result.delta,c.result.reason)}</p>}{c.game==='five-alive'&&expanded&&<FiveAliveMatchWords key={c.id} childId={c.id} revision={c.revision} opponentName={home.players.find(p=>p.id!==userId)?.name??'Opponent'}/>}{c.game==='chess'&&<ChessHistoryButton mode="async" matchId={id} id={c.id}/>} {timeoutLabel&&<p>{timeoutLabel}</p>}</div>
    </>:<><AsyncGameHeader game={c.game} name={c.game==='hill-country'&&c.config.course===BRADLEY?'P-Town Frolf':gameName(c.game)} stake={c.stake} realMoney={home.realMoney}/>
    {c.game==='shootin-stick'&&<p>8-ball · Called routes · 72 hours per turn</p>}
    {c.game==='darts'&&<p>{String(c.config.variant)} · Up to three darts per visit · 72 hours</p>}
    {c.game==='backgammon'&&!c.terminal&&<p>Maximum loss {home.realMoney?'$':''}{3*c.stake} · No doubling cube</p>}
    {scores}{card}
    {c.game==='hill-country'&&<p>{c.config.course===BRADLEY?'P-Town Frolf · Bradley Park · '+c.config.rounds+' holes · '+c.config.side+' start · Hole '+holeNumber(c.config,c.round??1):c.config.side?'Mt. Hawley · '+c.config.rounds+' holes · '+(c.config.side==='back'?'Back':'Front')+' start · '+['Black','White','Gold','Red'][c.config.tee]+' tees · Hole '+holeNumber(c.config,c.round??1):c.config.rounds===9?'Mount Hawley · Hole '+Math.min(9,c.round??1)+' of 9 · '+['Black','White','Gold','Red'][c.config.tee]+' tees':'Hill Country · '+(c.config.tee===1?'White':'Gold')+' tees · Pin '+((c.config.pin??0)+1)} · 48 hours</p>}
    {c.game==='five-alive'&&home.acceptedAt&&<FiveAliveMatchWords key={c.id} childId={c.id} revision={c.revision} opponentName={home.players.find(p=>p.id!==userId)?.name??'Opponent'}/>}
    {holeReview&&<div className="async-review-actions"><AsyncResultLink userId={userId} className="delayed-primary" to={postRoundPath(id,c.id,c.completedRounds?.[userId]??0)}>View hole results</AsyncResultLink></div>}
    {c.turnPause&&!home.removedAt&&<div className="delayed-turn-status" data-turn="own">
      <strong>Paused</strong><time><Clock size={15}/>{turnTime(c.turnPause.expiresAt,now)}</time>
      {!home.held&&remaining>0&&<Link className="delayed-primary async-round-action" to={finalReviewAvailable(c)&&simultaneousCard(c)?'/delayed/'+id+'?review='+c.id:'/delayed/'+id+'/play/'+c.id+(simultaneousCard(c)?'?round='+c.round:'')}>Resume {turnLabel(c.game,c.turnPause.round)}</Link>}
    </div>}
    {!c.turnPause&&!home.removedAt&&(simultaneousCard(c)?finalReviewAvailable(c)&&(hasPendingReview(c,userId)||c.playable||c.bonusAvailable):hasPendingReview(c,userId))&&<div className="async-review-actions"><AsyncResultLink userId={userId} className="delayed-primary" state={bonusRoundAvailable(c,userId)?{asyncBonusEntry:{childId:c.id,round:c.round,segment:c.segment}}:undefined} to={'/delayed/'+id+'?review='+c.id}>{unviewedFinal?'View Final Results':simultaneousCard(c)?finalReviewLabel(c,userId):c.terminal?'View Game Results':'View Round Results'}</AsyncResultLink></div>}
    {c.terminal||c.turnPause?null:
     home.status==='active'?<div className="delayed-turn-status" data-turn={!home.held&&remaining>0?(ours?'own':'opponent'):undefined}><p><strong>{home.held?'On hold':remaining<=0?'Deadline reached — awaiting server result':simultaneous?(ours?links?'Hole '+holeNumber(c.config,c.round??1)+' available':'Round '+(c.round??1)+' available':'Waiting for opponent.'):ours?'Your turn'+(now>=Date.parse(c.lastCallAt??'')?' · Last Call':''):c.game==='five-alive'?'Waiting on opponent.':"Opponent’s turn"}</strong>{!ours&&<PlayingNow matchId={id} childId={c.id} actor={simultaneous?home.players.find(p=>p.id!==userId)?.id??null:c.actor} deadline={Date.parse(c.expiresAt??'')} enabled={!historical&&!home.held&&!home.removedAt&&remaining>0} refresh={refresh}/>}</p>
      {c.untimed?<span>Untimed</span>:<time><Clock size={15}/>{turnTime(Number.isFinite(deadline)?new Date(deadline).toISOString():null,now)}</time>}
      {!ours&&c.game==='ptown-words'&&c.bagCount!==undefined&&<small>{c.bagCount} letters left in the bag</small>}
      {ours&&!holeReview&&!home.held&&remaining>0&&(simultaneousCard(c)?!finalReviewAvailable(c):!hasPendingReview(c,userId))&&<AsyncResultLink userId={userId} className="delayed-primary async-round-action" state={turnEntryHint(home,c.id,userId)} to={'/delayed/'+id+'/play/'+c.id+(simultaneousCard(c)?'?round='+(c.round??1):'')}>{c.game==='hill-country'?(c.startedAt?'Resume hole':'Tee Off'):simultaneousCard(c)?'Play Round '+(c.round??1):c.startedAt?'Resume Turn':'Take Turn'}</AsyncResultLink>}
      {simultaneous&&!ours&&!home.held&&remaining>0&&<small>{c.roundSubmitted?<>{links?'Hole '+holeNumber(c.config,c.round??1):'Round '+(c.round??1)} submitted. Waiting for opponent.</>:'Your submitted rounds are complete.'}</small>}
      {!ours&&(c.game==='ptown-words'||c.game==='chess'||c.game==='backgammon')&&!home.held&&<AsyncResultLink userId={userId} className="delayed-view-board" state={turnEntryHint(home,c.id,userId)} to={'/delayed/'+id+'/play/'+c.id}>View board</AsyncResultLink>}</div>:<p>Waiting for acceptance</p>}</>}
   {reviewed&&expanded&&c.flowVersion===SEALED_POLICY&&c.game!=='five-alive'&&!home.removedAt&&<AsyncResultLink userId={userId} className="delayed-secondary" to={'/delayed/'+id+'?review='+c.id+'&replay=1'}>Replay results</AsyncResultLink>}
   {reviewed&&expanded&&home.status==='settled'&&<Link className="delayed-secondary" to={matchRecordPath(id,c.id)}>View Game Results</Link>}
   {!simultaneousCard(c)&&availableBonus(c,home,now)&&<AsyncResultLink userId={userId} className="delayed-secondary" to={'/delayed/'+id+'/play/'+c.id}>Optional bonus · Play or Skip</AsyncResultLink>}
   {c.game==='ptown-words'&&home.acceptedAt&&<AdminBoardUndo userId={userId} mode="async" game={c.game} id={c.id}/>}
   </li>;})}</ul>
  {!historical&&home.status==='invited'&&<section className="delayed-accept-card" aria-label="Invitation response"><h3>{home.opponent===userId?'Ready to play?':'Invitation sent'}</h3>
   <p>{home.policyVersion===SEALED_POLICY?'Both players can begin independent games after acceptance. Chess and Words keep their existing first-player order.':'The first player in each game is selected randomly.'}</p>
   <p>{home.opponent===userId?'Accept the lineup and stakes shown above to begin.':'Waiting for your opponent to accept this lineup and its stakes.'}</p><p className="delayed-match-policy">Expires {new Date(home.invitationExpiresAt).toLocaleString()}.</p>
   {home.opponent===userId?<div className="delayed-actions"><button className="delayed-primary" disabled={pending} onClick={()=>home.realMoney?setConfirmOffer(home.offerHash):void respond('accept')}>{pending?'Working…':'Accept lineup and stakes'}</button><button className="delayed-secondary" disabled={pending} onClick={()=>void respond('decline')}>Decline</button></div>:
    <button className="delayed-secondary" disabled={pending} onClick={()=>void respond('cancel')}>Cancel invitation</button>}</section>}
  <RealMoneyWarningDialog open={!historical&&home.status==='invited'&&home.opponent===userId&&home.realMoney&&confirmOffer===home.offerHash&&!pending} onCancel={()=>setConfirmOffer(null)} onConfirm={()=>void respond('accept',confirmOffer??undefined)}>
   <p><AsyncSessionName realMoney={home.realMoney}>{home.players.map(p=>p.name).join(' vs. ')}</AsyncSessionName></p>
   <p>{home.lineup.length} {home.lineup.length===1?'game':'games'} · Maximum loss per player: <strong>${home.exposure}</strong>. Per-game stakes are shown in the invitation.</p>
   <p>No funds are reserved. One net amount is posted to both players’ actual balances after all games finish.</p>
   <p>For timed turns, Last Call is at 48 hours. Missing a 72-hour turn deadline forfeits one base stake for that game. Other games continue.</p>
  </RealMoneyWarningDialog>
  {!historical&&!home.realMoney&&home.organizer===userId&&<RemoveMatch id={id} refresh={refresh}/>}
  {home.receipt&&home.realMoney&&<p>Balances have been settled</p>}
  {home.status==='settled'&&home.finaleViewed&&<RunbackLink matchId={id} returnTo={'/delayed/'+id}/>}</section>;
}
function RemoveMatch({id,refresh}:{id:string;refresh:()=>void}){
 const [confirm,setConfirm]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');const request=useRef<string|null>(null);
 async function remove(){if(pending)return;setPending(true);setError('');request.current??=crypto.randomUUID();try{await delayedRpc('delayed_remove',{p_match:id,p_request:request.current});refresh();}catch(e){setError(e instanceof Error?e.message:'Unable to delete match.');}finally{setPending(false);}}
 return <section className="delayed-accept-card" aria-label="Delete play-money match">{confirm?<><h3>Delete this match for both players?</h3><p>This ends unfinished play and removes the match from both players’ lists. It does not create a payout or undo a completed result. History is retained.</p><div className="delayed-actions"><button className="delayed-secondary" disabled={pending} onClick={()=>setConfirm(false)}>Keep match</button><button className="delayed-danger" disabled={pending} onClick={()=>void remove()}>{pending?'Deleting…':'Delete for both players'}</button></div></>:<button className="delayed-secondary" onClick={()=>setConfirm(true)}>Delete play-money match</button>}{error&&<p role="alert">{error}</p>}</section>;
}

const StickTurn=lazy(()=>import('@/components/stick/Stick'));
const DartsTurn=lazy(()=>import('@/components/darts/DartsMatch'));
const LinksTurn=lazy(()=>import('@/components/hillCountry/AsyncLinks'));
function ChildTurn({childId,matchId,userId}:{childId:string;matchId:string;userId:string}){
 const [query]=useSearchParams(),requestedRound=Number(query.get('round')),location=useLocation(),prepared=preparedTransition(location.state,matchId,childId,userId);
 const expectedRound=Number.isSafeInteger(requestedRound)&&requestedRound>0?requestedRound:undefined;
 const fromHistory=useNavigationType()==='POP';
 const [home,setHome]=useState<Home|null>(fromHistory?null:prepared?.home??null),[error,setError]=useState('');const navigate=useNavigate();
 const epoch=useRef(0);
 const refresh=useCallback(()=>{const generation=++epoch.current;return delayedRpc<Home>('delayed_home',{p_match:matchId}).then(v=>{if(generation!==epoch.current)return;if(v.removedAt){navigate('/delayed/'+matchId,{replace:true});return;}setHome(old=>old&&old.revision>v.revision?old:v);}).catch(e=>{if(generation===epoch.current)setError(e.message);});},[matchId,navigate]);
 useEffect(()=>{refresh();return()=>{epoch.current++;};},[refresh]);
 const child=home?.lineup.find(c=>c.id===childId);
 useUpdates(userId,matchId,refresh,child?.game!=='ptown-words'||!!child.turnPause);
 if(!child)return error?<AsyncTurnStage matchId={matchId} title={error}/>:<AsyncTurnEntry/>;
 if(child.game==='shootin-stick')return <Suspense fallback={<AsyncTurnEntry/>}><StickTurn key={userId+':'+childId} {...{childId,matchId,userId}}/></Suspense>;
 if(child.game==='darts')return <Suspense fallback={<AsyncTurnEntry/>}><DartsTurn key={userId+':'+childId} {...{childId,matchId,userId}}/></Suspense>;
 if(child.game==='hill-country')return <Suspense fallback={<AsyncTurnEntry/>}><LinksTurn expectedRound={expectedRound} home={home!} disc={child.config.course===BRADLEY} key={userId+':'+childId} {...{childId,matchId,userId}}/></Suspense>;
 if(child.game==='five-alive')return <FiveAliveSession key={userId+':'+childId} mode="async" id={childId} userId={userId} matchId={matchId} expectedRound={expectedRound} opponentName={home!.players.find(p=>p.id!==userId)?.name??'Opponent'}/>;
 if(child.game==='backgammon')return <AsyncBackgammon key={userId+':'+childId} id={childId} userId={userId} matchId={matchId}/>;
 return <AsyncTurnPause child={child} home={home!} onHome={next=>setHome(old=>old&&old.revision>next.revision?old:next)}>
   {child.game==='chess'?<ChessTurn childRevision={child.revision} childId={childId} matchId={matchId} userId={userId}/>:child.game==='ptown-words'?<WordsTurn key={userId+':'+childId} onPaused={setHome} reviewHome={home!} childId={childId} matchId={matchId} userId={userId} sessionName={home!.players.map(p=>p.name).join(' vs. ')} realMoney={home!.realMoney}/>:<ReviewGate key={userId+':'+childId} home={home!} expectedRound={expectedRound} childId={childId} matchId={matchId} userId={userId}>{(_reviews,confirmed)=> <DelayedTurn entryConfirmed={confirmed} childId={childId} matchId={matchId} expectedRound={expectedRound??(child.flowVersion===SEALED_POLICY?child.round:undefined)} userId={userId} players={home!.players} headerOpponent={gameplayOpponent(home!,childId,userId)} realMoney={home!.realMoney} autoStart/>}</ReviewGate>}
 </AsyncTurnPause>;
}
