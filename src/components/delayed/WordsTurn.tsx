import {TimedTurn,turnLabel as pauseTurnLabel} from './AsyncTurnPause';
import {usePreparedExit} from './usePreparedExit';
import {preparedTransition} from '@/lib/delayed/preparedTransition';
import {useLocation} from 'react-router-dom';
import {useRecoverableRead} from '@/hooks/useRecoverableRead';
import {useWordsHandoff} from './useWordsHandoff';
import type {Home} from '@/lib/delayed/client';
import {turnLabel} from '@/lib/ptownWords/turnPresentation';
import {AsyncSessionName} from './AsyncSessionName';
import {playingTopic,usePlayingPresence} from '@/lib/delayed/playingPresence';
import {useEffect,useMemo,useState,useRef} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {supabase} from '@/integrations/supabase/client';
import {PtownWordsView} from '@/components/ptownWords/PtownWordsView';
import {usePtownWords} from '@/hooks/usePtownWords';
import type {WordsTransport} from '@/lib/ptownWords/client';
import type {WordsSnapshot} from '@/lib/ptownWords/model';
import {acceptWordsSnapshot} from '@/lib/ptownWords/model';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import {delayedRpc,signed} from '@/lib/delayed/client';
import {ASYNC_SCORE_HOLD_MS} from '@/lib/delayed/reviewPresentation';
import {wordsRpc} from '@/lib/ptownWords/client';
import type {Reviews} from '@/lib/delayed/reviews';
type View=WordsSnapshot&{outcome?:{reason:string;winner:string|null;delta:number};error?:string};
type WordsTurnProps={reviewHome?:Home;onPaused?:(value:Home)=>void;childId:string;matchId:string;userId:string;realMoney?:boolean;sessionName?:string};
// Entry must not mount command recovery until a fresh, side-effect-free read
// establishes ownership. A saved command from another visit is not viewing.
export function WordsTurn(props:WordsTurnProps){
 const {childId,matchId,userId}=props,location=useLocation(),prepared=preparedTransition(location.state,matchId,childId,userId);
 const {value:inspected,error,retry}=useRecoverableRead(userId+':'+matchId+':'+childId,async()=>{
  const value=await wordsRpc<View>('delayed_words_inspect',{p_child:childId});
  acceptWordsSnapshot(null,value,childId);
  if(value.identity.sessionId!==matchId||value.viewerId!==userId)throw Error('Match identity mismatch.');
  return value;
 });
 const cached=prepared?.entry as View|undefined;
 const entry=inspected??(cached&&cached.revision>=(props.reviewHome?.lineup.find(c=>c.id===childId)?.revision??0)?cached:undefined);
 if(!entry)return <main className="delayed-page"><Link to={'/delayed/'+matchId}>Match Home</Link><p role="status">{error||'Restoring Words…'}</p>{error&&<button onClick={()=>void retry()}>Retry</button>}</main>;
 return entry.phase==='playing'&&!entry.finished&&entry.activePlayerId!==entry.viewerId
  ?<WordsInspection {...props} snapshot={entry}/>:<ActiveWordsTurn key={userId+':'+childId+':'+entry.turn} {...props} entry={entry}/>;
}
function WordsInformation({view:v,matchId}:{view:View;matchId:string}){
 return <><Link to={'/delayed/'+matchId}>Match Home</Link><p>72 hours per turn. Last Call after 48 hours. Deadline expiry passes the turn. {v.rules.timeBankUses ? `On entry you have ${v.rules.turnMs/60000} minutes and two +3-minute banks per player per game. Running out of playable time passes the turn.` : "This match retains its earlier rules without an active-turn clock or time banks. New matches use the five-minute clock and two banks."}</p><p>ENABLE2K dictionary. Blanks score zero. Exchange needs seven tiles in the bag. Four consecutive passes end the game; final rack deductions and the standard tie comparison apply.</p>{v.moves.map(m=><p key={m.turn}>{v.players.find(p=>p.id===m.playerId)?.name}: {turnLabel(m)} · {m.points}</p>)}</>;
}
function WordsInspection({snapshot,matchId,userId,realMoney=false,sessionName='Match Home'}:WordsTurnProps&{snapshot:View}){
 const [tab,setTab]=useState<ShellTabId>('cards');
 const panel=<WordsInformation view={snapshot} matchId={matchId}/>;
 return <div className="async-words-turn"><div className="delayed-turn-nav"><Link aria-label="Match Home" to={'/delayed/'+matchId}><AsyncSessionName realMoney={realMoney}>{sessionName}</AsyncSessionName></Link><span>{realMoney?'Real money':'Play money'} · 72-hour turns</span></div>
  <PtownWordsView readOnly asyncDraftUserId={userId} view={snapshot} now={snapshot.serverAt} pending={false} connected error="" activeTab={tab} setActiveTab={setTab} panel={panel} sessionEnded={false} onReconnect={()=>{}} onIntent={async()=>false} navigation={<nav aria-label="Words information"><button onClick={()=>setTab('lobby')}>Rules</button><button onClick={()=>setTab('history')}>History</button></nav>}/>
 </div>;
}
function ActiveWordsTurn({childId,matchId,userId,onPaused,realMoney=false,sessionName='Match Home',entry}:WordsTurnProps&{entry:View}){
 const exit=usePreparedExit(userId);
 const [unconfirmed,setUnconfirmed]=useState<number|null>(null);
 const confirmViewed=async(turn:number)=>{
  try{
   const reviews=await delayedRpc<Reviews>('delayed_reviews',{p_child:childId});
   for(const event of reviews.events.filter(e=>e.kind==='attempt'&&e.actor!==userId&&e.round===turn&&!e.seen))
    await delayedRpc('delayed_review_ack',{p_event:event.id});
   setUnconfirmed(null);
  }catch{setUnconfirmed(turn);}
 };
 const navigate=useNavigate(),[tab,setTab]=useState<ShellTabId>('cards'),returnAfterWord=useRef(false),[returnAt,setReturnAt]=useState<number|null>(null);
 const transport=useMemo<WordsTransport>(()=>({
  load:async()=>{try{return await wordsRpc<View>('delayed_words_snapshot',{p_child:childId});}catch(error){const home=await delayedRpc<Home>('delayed_home',{p_match:matchId});if(home.lineup?.find(c=>c.id===childId)?.turnPause)onPaused?.(home);if(home.removedAt)navigate('/delayed/'+matchId,{replace:true});throw error;}},
  send:async c=>{try{return await wordsRpc<View>('delayed_words_action',{p_child:childId,p_request:c.requestId,p_revision:c.revision,p_action:c.intent.type,p_items:'items'in c.intent?c.intent.items:null});}catch(e){if(e instanceof Error&&e.message.startsWith('delayed:'))throw Error('ptown_words:'+e.message);throw e;}},
  subscribe:(changed,connected)=>{const channel=supabase.channel('async-words:'+childId).on('postgres_changes',{event:'*',schema:'public',table:'delayed_match_updates',filter:'user_id=eq.'+userId},p=>{if((p.new as {match_id:string}).match_id===matchId)changed();}).subscribe((s,error)=>connected(s==='SUBSCRIBED',error??(s==='SUBSCRIBED'?undefined:new Error(`Words subscription: ${s}`))));return()=>{void supabase.removeChannel(channel);};}
 }),[childId,matchId,userId,navigate,onPaused]);
 const handoff=useWordsHandoff(entry,tab==='cards');
 const game=usePtownWords(childId,userId,transport,'ptown:async-words:request',handoff.acknowledged),v=game.snapshot as View|null;
 const started=useRef(false);
 useEffect(()=>{if(handoff.ready&&v?.canAct&&v.playDeadline===null&&game.connected&&!game.pending&&!game.error&&!started.current){started.current=true;void game.act({type:'begin_turn'}).then(ok=>{if(!ok)started.current=false;});}},[handoff.ready,v?.revision,v?.playDeadline,game.connected,game.pending,game.error]);
 const live=handoff.ready&&!!v&&(v.playDeadline!==null||!v.canAct);
 const shown=(live?v:handoff.board) as View,statusView=live?v!:entry,statusNow=live?game.now:entry.serverAt;
 const reviewedOpponentTurn=handoff.reviewedThrough;
 useEffect(()=>{if(v?.finished&&!returnAfterWord.current)exit.leave('/delayed/'+matchId+'?review='+childId);},[v?.finished,matchId,childId,exit.leave]);
 useEffect(()=>{if(!v||v.phase==='complete'||v.paused||v.deadline===null)return;const timer=setTimeout(()=>void game.reconnect(),Math.max(0,Math.min(2147483647,v.deadline-v.serverAt+50)));return()=>clearTimeout(timer);},[v?.revision,v?.deadline,v?.paused]);
 useEffect(()=>{if(returnAt!==null&&game.now>=returnAt)exit.leave('/delayed/'+matchId+(v?.finished?'?review='+childId+'&finished=1':''));},[returnAt,game.now,v?.finished,matchId,childId,exit.leave]);
 usePlayingPresence(tab==='cards'&&v&&v.identity.sessionId===matchId&&v.canAct&&!v.paused&&!v.finished&&v.phase==='playing'&&game.connected&&game.now>=(v.movePresentation?.readyAt??0)&&v.deadline!==null&&game.now<v.deadline?playingTopic(matchId,childId,userId,v.availabilityDeadline??v.deadline):null,true);
 if(v&&v.identity.sessionId!==matchId)return <p role="alert">Match identity mismatch.</p>;
 const panel=<WordsInformation view={shown} matchId={matchId}/>;
 return <div className="async-words-turn"><div className="delayed-turn-nav"><Link aria-label="Match Home" to={'/delayed/'+matchId}><AsyncSessionName realMoney={realMoney}>{sessionName}</AsyncSessionName></Link><span>{realMoney?'Real money':'Play money'} · {statusView.playDeadline!=null?'Timed turn':statusView.deadline!==null&&statusNow>=statusView.deadline?'Deadline reached':statusView.deadline!==null&&statusNow>=statusView.deadline-24*3600000?'Last Call':statusView.playDeadline===undefined?'72-hour turns':'72-hour availability'}</span></div>
 {v?.outcome&&<div className="delayed-terminal" role="status"><strong>{v.outcome.delta>0?'You won':v.outcome.delta<0?'You lost':'Draw'}{v.outcome.reason==='timeout_forfeit'?' by forfeit':''} · {signed(v.outcome.delta)}</strong><p>{v.settlement?'One parent settlement recorded.':'Provisional child result. The parent settles when every game is complete.'}</p><Link to={'/delayed/'+matchId}>View result and receipt</Link></div>}
 {unconfirmed!==null&&<p role="status">Unable to save viewed score. <button onClick={()=>void confirmViewed(unconfirmed)}>Retry</button></p>}
 {exit.error&&<p role="alert">{exit.error} <button onClick={exit.retry}>Retry</button></p>}
 {handoff.skip&&<button type="button" className="async-result-ok async-review-skip" onClick={handoff.skip}>Skip</button>}
 {handoff.error&&<p role="alert">{handoff.error} <button onClick={handoff.retry}>Retry</button></p>}
 {/* Timed Words includes a null playDeadline before entry. Untimed rules omit it. */}
 <TimedTurn timed={entry.playDeadline!==undefined} running={live&&!!v?.canAct&&!v.paused&&v.playDeadline!=null&&game.now<v.playDeadline&&tab==='cards'}
   revision={shown.revision} label={pauseTurnLabel('ptown-words',shown.turn)} busy={game.pending||!!game.error||!game.connected}>
 <PtownWordsView reviewPlayerId={live?undefined:handoff.actor} controlledTurnEntry replay={!live} gameplay={live} boardCamera={live?undefined:handoff.camera} boardAnnouncement={live?undefined:handoff.announcement} reviewedOpponentTurn={reviewedOpponentTurn} onMovePresentationComplete={(player,turn)=>{if(player!==v.viewerId){void confirmViewed(turn);return;}if(player===v.viewerId&&(returnAfterWord.current||!v.canAct)){returnAfterWord.current=true;setReturnAt(prior=>prior??game.now+ASYNC_SCORE_HOLD_MS);}}} navigation={<nav aria-label="Words information"><button onClick={()=>setTab('lobby')}>Rules</button><button onClick={()=>setTab('history')}>History</button></nav>} asyncDraftUserId={userId} view={shown} now={live?game.now:handoff.now} pending={game.pending} connected={!handoff.acknowledged||game.connected} connection={handoff.acknowledged?game.connection:undefined} error={game.error} errorVersion={game.errorVersion} activeTab={tab} setActiveTab={setTab} panel={panel} sessionEnded={false} onReconnect={game.reconnect} onIntent={async intent=>{returnAfterWord.current=intent.type==='place';const ok=await game.act(intent);if(!ok)returnAfterWord.current=false;if(ok&&['exchange','pass'].includes(intent.type))exit.leave('/delayed/'+matchId);return ok;}}/>
 </TimedTurn></div>;
}
