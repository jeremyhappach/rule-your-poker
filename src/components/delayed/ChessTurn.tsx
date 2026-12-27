import {TimedTurn,turnLabel as pauseTurnLabel} from './AsyncTurnPause';
import {usePreparedExit} from './usePreparedExit';
import {preparedTransition} from '@/lib/delayed/preparedTransition';
import {useLocation,useNavigationType} from 'react-router-dom';
import {useRecoverableRead} from '@/hooks/useRecoverableRead';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Link,Navigate} from 'react-router-dom';
import {ChevronLeft} from 'lucide-react';
import {chessPlayTimerEnabled} from '@/lib/chess/rules';
import {useChess} from '@/hooks/useChess';
import {useChessLobbyReturn} from '@/hooks/useChessLobbyReturn';
import {acceptChessSnapshot,chessTransport,inspectAsyncChess,type ChessSnapshot,type ChessTransport} from '@/lib/chess/client';
import {ChessFinalReview} from '@/components/chess/ChessFinalReview';
import {ChessView} from '@/components/chess/ChessView';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
type Props={childRevision?:number;childId:string;matchId:string;userId:string};
// Inspect ownership before mounting subscription/command recovery, as in Words.
// Each visit admits one authoritative turn; later turns require lobby entry.
export function ChessTurn(props:Props){
 const {childId,matchId,userId}=props,location=useLocation(),prepared=useNavigationType()==='POP'?undefined:preparedTransition(location.state,matchId,childId,userId);
 const transport=useMemo(()=>chessTransport(childId,userId,'async'),[childId,userId]);
 const {value:inspected,error,retry}=useRecoverableRead(userId+':'+matchId+':'+childId,async()=>{
  const v=await inspectAsyncChess(childId);acceptChessSnapshot(null,v,childId);
  if(v.identity.sessionId!==matchId||v.viewerId!==userId)throw Error('Match identity mismatch.');return v;
 });
 const cached=prepared?.entry as ChessSnapshot|undefined;
 const original=inspected??(cached&&cached.revision>=(props.childRevision??0)?cached:undefined);
 const [restored,setRestored]=useState<ChessSnapshot|null>(null);
 const entry=restored&&restored.revision>=(original?.revision??0)?restored:original;
 // Inspection has no command subscription. Use Match Home's realtime revision
 // to detect restores without admitting an ordinary next turn on this visit.
 const passive=entry&&entry.players[entry.turnIndex].id!==userId?entry:null;
 useEffect(()=>{
  if(!passive||!props.childRevision||props.childRevision<=passive.revision)return;
  let active=true;
  void inspectAsyncChess(childId).then(next=>{
   if(active&&next.identity.sessionId===matchId&&next.viewerId===userId&&next.revision>passive.revision&&
     next.adminUndoId&&next.adminUndoId!==passive.adminUndoId)setRestored(acceptChessSnapshot(passive,next,childId));
  }).catch(()=>{if(active)void retry();});
  return ()=>{active=false;};
 },[passive,props.childRevision,childId,userId,matchId,retry]);
 if(!entry||entry.identity.dealerGameId!==childId||entry.identity.sessionId!==matchId||entry.viewerId!==userId)return <main className="delayed-page"><Link to={'/delayed/'+matchId}>Match Home</Link><p role="status">{error||'Restoring Chess…'}</p>{error&&<button onClick={()=>void retry()}>Retry</button>}</main>;
 if(entry.phase==='complete')return <FinishedChessTurn view={entry} matchId={matchId} childId={childId}/>;
 if(entry.finished)return <Navigate replace to={'/delayed/'+matchId+'?review='+childId}/>;
 if(entry.players[entry.turnIndex].id!==userId)return <ChessInspection view={entry} matchId={matchId}/>;
 return <ActiveChessTurn key={childId+':'+userId+':'+entry.adminUndoId} {...props} entry={entry} transport={transport} onRestored={setRestored}/>;
}
function ChessInspection({view,matchId}:{view:ChessSnapshot;matchId:string}){
 const [tab,setTab]=useState<ShellTabId>('cards'),[forfeit,setForfeit]=useState<number|null>(null);
 if(forfeit!==null)return <ConfirmedInspectionForfeit entry={view} matchId={matchId} revision={forfeit}/>;
 return <div className="async-words-turn"><ChessView readOnly allowForfeit view={view} now={view.serverAt} pending={false} connected error="" activeTab={tab} setActiveTab={setTab} onIntent={async(intent,revision)=>{if(intent.type!=='resign'||revision!==view.revision)return false;setForfeit(revision);return true;}} onReconnect={()=>{}} navigation={historyButton=><nav aria-label="Chess information"><Link aria-label="Match Home" title="Match Home" to={'/delayed/'+matchId}><ChevronLeft size={20} aria-hidden="true"/></Link>{historyButton}</nav>} panel={null}/></div>;
}
function ActiveChessTurn({childId,matchId,userId,entry,transport,onRestored}:Props&{onRestored:(v:ChessSnapshot)=>void;entry:ChessSnapshot;transport:ChessTransport}){
 const game=useChess(childId,userId,transport,'ptown:async-chess:1'),[tab,setTab]=useState<ShellTabId>('cards');
 // Pending-command replay can briefly deliver an older receipt before its
 // follow-up read. Keep recovery mounted, but do not present or act on that receipt.
 const current=game.snapshot&&game.snapshot.revision>=entry.revision?game.snapshot:null,v=current??entry;
 const [presented,setPresented]=useState(false),complete=useCallback(()=>setPresented(true),[]);
 const corrected=!!current?.adminUndoId&&current.adminUndoId!==entry.adminUndoId;
 useEffect(()=>{if(corrected&&current&&current.viewerId===userId&&current.identity.sessionId===matchId)onRestored(current);},[corrected,current,userId,matchId,onRestored]);
 const leftTurn=corrected||!!v&&(v.turn!==entry.turn||v.phase==='complete'||v.finished||v.players[v.turnIndex].id!==userId);
 useEffect(()=>{if(current&&presented&&tab==='cards'&&!document.hidden&&!leftTurn&&v?.identity.sessionId===matchId&&v.canAct&&!v.opened&&!v.paused&&game.connected&&!game.pending)void game.act({type:'open'});},[!!current,presented,tab,leftTurn,v?.revision,v?.opened,game.connected,game.pending,matchId]);
 if(v&&v.identity.sessionId!==matchId)return <p role="alert">Match identity mismatch.</p>;
 // Guard rendering too: never paint a later opponent move while navigation commits.
 if(corrected)return <p role="status">Restoring Chess…</p>;
 const timed=chessPlayTimerEnabled(entry);
 return <TimedTurn timed={timed} running={!leftTurn&&!!current&&presented&&tab==='cards'&&!!v?.canAct&&v.opened&&chessPlayTimerEnabled(v)&&!v.paused&&v.deadline!=null&&game.now<v.deadline}
   revision={v.revision} label={pauseTurnLabel('chess',entry.turn)} busy={game.pending||!!game.error||!game.connected}>
   {leftTurn?<SubmittedChessTurn snapshot={v} entry={entry} matchId={matchId} childId={childId}/>:
   <div className="async-words-turn"><ChessView {...game} now={game.snapshot?game.now:entry.serverAt} continuousHandoff turnEntryPending={!presented||!current} onMovePresentationComplete={complete} announceOpponentMove view={v} activeTab={tab} setActiveTab={setTab} onIntent={game.act} onReconnect={game.reconnect} navigation={historyButton=><nav aria-label="Chess information"><Link aria-label="Match Home" title="Match Home" to={'/delayed/'+matchId}><ChevronLeft size={20} aria-hidden="true"/></Link>{historyButton}</nav>} panel={null}/></div>
   }
 </TimedTurn>;
}

// Freeze the accepted own move through its animation and requested lobby hold. Later
// subscription snapshots never enter this presentation or become a new turn.
function SubmittedChessTurn({snapshot,entry,matchId,childId}:{snapshot:ChessSnapshot;entry:ChessSnapshot;matchId:string;childId:string}){
 const [view]=useState(snapshot),[tab,setTab]=useState<ShellTabId>('cards'),exit=usePreparedExit(entry.viewerId);
 const home='/delayed/'+matchId+(view.finished?'?review='+childId:'');
 const goHome=useCallback(()=>exit.leave(home),[home,exit.leave]);
 const {holding,complete}=useChessLobbyReturn(goHome);
 const move=view.moves.at(-1),ownColor=entry.players[0].id===entry.viewerId?'w':'b';
 if(view.phase==='complete')return <FinishedChessTurn view={view} matchId={matchId} childId={childId}/>;
 if(view.turn!==entry.turn+1||view.moves.length!==entry.moves.length+1||move?.color!==ownColor)return <Navigate replace to={home}/>;
 return <div className="async-words-turn">{exit.error&&<p role="alert">{exit.error}<button onClick={exit.retry}>Retry</button></p>}<ChessView allowForfeit={false} view={{...view,canAct:false}} now={view.serverAt} pending={false} connected error="" activeTab={tab} setActiveTab={setTab} onIntent={async()=>false} onReconnect={()=>{}} onMovePresentationComplete={complete} returningToLobby={holding} navigation={historyButton=><nav aria-label="Chess information"><Link aria-label="Match Home" title="Match Home" to={home}><ChevronLeft size={20} aria-hidden="true"/></Link>{historyButton}</nav>} panel={null}/></div>;
}

function FinishedChessTurn({view,matchId,childId}:{view:ChessSnapshot;matchId:string;childId:string}){const exit=usePreparedExit(view.viewerId),go=useCallback(()=>exit.leave('/delayed/'+matchId+'?review='+childId+'&chess-reviewed=1'),[exit.leave,matchId,childId]);return <>{exit.error&&<p role="alert">{exit.error}<button onClick={exit.retry}>Retry</button></p>}<ChessFinalReview view={view} matchId={matchId} onContinue={go}/></>;}

// Inspection stays read-only until the player explicitly confirms forfeiting.
// Only then mount the existing durable command owner; never auto-open a turn here.
function ConfirmedInspectionForfeit({entry,matchId,revision}:{entry:ChessSnapshot;matchId:string;revision:number}){
 const transport=useMemo(()=>chessTransport(entry.id,entry.viewerId,'async'),[entry.id,entry.viewerId]);
 const game=useChess(entry.id,entry.viewerId,transport,'ptown:async-chess:1'),submitted=useRef(false);
 const [tab,setTab]=useState<ShellTabId>('cards'),[changed,setChanged]=useState('');
 const v=game.snapshot;
 useEffect(()=>{
  if(submitted.current||!v||!game.connected||game.pending)return;
  submitted.current=true;
  if(v.revision!==revision){setChanged('The game changed. Review it before confirming again.');return;}
  void game.act({type:'resign'},revision);
 },[v?.revision,game.connected,game.pending,revision]);
 if(v?.phase==='complete')return <FinishedChessTurn view={v} matchId={matchId} childId={entry.id}/>;
 return <div className="async-words-turn"><ChessView {...game} readOnly allowForfeit view={v} activeTab={tab} setActiveTab={setTab} panel={null} error={game.error||changed} onIntent={async(intent,expected)=>intent.type==='resign'?game.act(intent,expected):false} onReconnect={game.reconnect} navigation={()=> <Link to={'/delayed/'+matchId}>Match Home</Link>}/></div>;
}
