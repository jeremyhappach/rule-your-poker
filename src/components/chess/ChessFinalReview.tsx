import {useCallback,useEffect,useRef,useState} from 'react';
import {usePlayback} from '@/lib/delayed/usePlayback';
import {CHESS_FORFEIT_ANNOUNCE_MS,CHESS_FORFEIT_SETTLEMENT_MS} from '@/lib/chess/forfeitPresentation';
import {chessResultText} from '@/lib/chess/result';
import {useReopenedChess} from '@/hooks/useReopenedChess';
import {Link,Navigate} from 'react-router-dom';
import {ChevronLeft} from 'lucide-react';
import type {ChessSnapshot} from '@/lib/chess/client';
import {ChessView} from './ChessView';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
export function ChessFinalReview({view,matchId,onContinue}:{view:ChessSnapshot;matchId:string;onContinue:()=>void}){
 const reopened=useReopenedChess(matchId,view.identity.dealerGameId,view.revision);
 const [tab,setTab]=useState<ShellTabId>('cards'),[skipped,setSkipped]=useState(false);
 const forfeit=view.reason==='resignation',automatic=forfeit||view.reason==='timeout',identity=view.identity.dealerGameId+':'+view.viewerId+':'+view.turn+':'+view.fen;
 const playback=usePlayback(automatic?CHESS_FORFEIT_SETTLEMENT_MS:0,identity),continued=useRef<string|null>(null);
 const [shownMove,setShownMove]=useState<string|null>(null);
 const moveDone=useCallback(()=>setShownMove(identity),[identity]);
 useEffect(()=>{if(!reopened&&automatic&&playback.done&&tab==='cards'&&continued.current!==identity){continued.current=identity;onContinue();}},[reopened,automatic,playback.done,tab,identity,onContinue]);
 const skip=useCallback(()=>{
  if(continued.current===identity||!playback.active||document.hidden||!navigator.onLine)return;
  continued.current=identity;setSkipped(true);onContinue();
 },[identity,playback.active,onContinue]);
 if(reopened)return <Navigate replace to={'/delayed/'+matchId+'/play/'+view.identity.dealerGameId}/>;
 if(skipped)return <div role="status">Continuing…</div>;
 const announcement=forfeit&&playback.elapsed>=CHESS_FORFEIT_ANNOUNCE_MS?<div className="chess-forfeit-announcement" role="status"><small>FORFEIT</small><strong>{chessResultText(view)}</strong></div>:forfeit?false:undefined;
 return <div className="async-words-turn">{tab==='cards'&&<button type="button" className="async-result-ok async-review-skip" disabled={!playback.active} onClick={skip}>Skip</button>}<ChessView
  onMovePresentationComplete={moveDone} result={view.reason==='checkmate'&&shownMove!==identity?false:undefined}
  readOnly={view.reason!=='checkmate'} view={{...view,canAct:false}} now={view.serverAt} pending={false} connected error="" activeTab={tab} setActiveTab={setTab} panel={null} onIntent={async()=>false} onReconnect={()=>{}} announceOpponentMove forfeitElapsed={forfeit?playback.elapsed:null} announcement={announcement} navigation={historyButton=><nav aria-label="Chess information"><Link aria-label="Match Home" to={'/delayed/'+matchId}><ChevronLeft size={20}/></Link>{historyButton}</nav>}/></div>;
}
