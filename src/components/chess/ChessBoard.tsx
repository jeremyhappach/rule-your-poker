import {BoardTurnOverlay} from '@/components/delayed/BoardTurnOverlay';
import {BOARD_TURN_NOTICE_MS,BOARD_ZOOM_MS} from '@/lib/delayed/boardHandoff';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react';
import {Chess,type Color,type Square,type PieceSymbol} from 'chess.js';
import {promotionOptions,type ChessIntent,type ChessMove} from '@/lib/chess/rules';
import type {ChessSnapshot} from '@/lib/chess/client';
import {ChessPiece,pieceNames} from './ChessPiece';
import {chessSound} from '@/lib/chess/sound';
import {chessMotion,type ChessSound} from '@/lib/chess/presentation';
import {useChessMoveDraft,type ChessMoveIntent} from '@/hooks/useChessMoveDraft';
import './chess.css';
import {ChessForfeitEffect} from './ChessForfeitEffect';
import {platformAudio} from '@/lib/audio/platformAudio';
import {chessStatus,CHESS_CHECK_HOLD_MS,CHESS_CHECKMATE_HOLD_MS} from '@/lib/chess/status';
import {preloadChessStatusSound,chessStatusSound,chessHeartbeat} from '@/lib/chess/statusSound';
export const CHESS_OPPONENT_HOLD_MS=3000,CHESS_MESSAGE_FADE_MS=200,CHESS_YOUR_TURN_HOLD_MS=2000;
type TurnMessage='opponent'|'fading'|'your-turn'|null;
type Drag={from:Square;x:number;y:number;startX:number;startY:number;moved:boolean};
export function ChessBoard({view:v,now=v.serverAt,pending,onIntent,players,onMovePresentationComplete,onUndoAvailableChange,returningToLobby=false,announceOpponentMove=false,continuousHandoff=false,presentationActive=true,readOnly=false,forfeitElapsed=null}:{view:ChessSnapshot;now?:number;pending:boolean;onIntent:(i:ChessIntent,expectedRevision?:number)=>Promise<boolean>;players?:ReactNode;onMovePresentationComplete?:()=>void;onUndoAvailableChange?:(available:boolean)=>void;returningToLobby?:boolean;announceOpponentMove?:boolean;continuousHandoff?:boolean;presentationActive?:boolean;readOnly?:boolean;forfeitElapsed?:number|null}){
 const ref=useRef<HTMLDivElement>(null),dragRef=useRef<Drag|null>(null),suppressClick=useRef(false);
 const [selected,select]=useState<Square|null>(null),[drag,setDrag]=useState<Drag|null>(null),[rejected,reject]=useState<Square|null>(null),[promotion,setPromotion]=useState<{from:Square;to:Square}|null>(null),[motion,setMotion]=useState<ChessMove|null>(null),[arrived,setArrived]=useState(false),[displayFen,setDisplayFen]=useState(v.fen);
 const [focused,setFocused]=useState(false);
 const [turnMessage,setTurnMessage]=useState<TurnMessage>(null),finishPresentation=useRef<()=>void>(()=>{}),startMotion=useRef<()=>void>(()=>{});
 const white=v.players[0].id===v.viewerId,viewer:Color=white?'w':'b';
 const engine=useMemo(()=>new Chess(v.fen),[v.fen]),display=useMemo(()=>new Chess(displayFen),[displayFen]);
 const status=useMemo(()=>chessStatus(v),[v.fen,v.phase,v.reason]),[cue,setCue]=useState<{mate:boolean;positive:boolean}|null>(null),[presented,setPresented]=useState(!v.moves.length),[visible,setVisible]=useState(!document.hidden),nowRef=useRef(now);nowRef.current=now;
 const audio=useSyncExternalStore(platformAudio.subscribe,platformAudio.getSnapshot),heartEpoch=useRef(0);
 useEffect(()=>{void preloadChessStatusSound();const changed=()=>setVisible(!document.hidden);document.addEventListener('visibilitychange',changed);return()=>document.removeEventListener('visibilitychange',changed);},[]);
 const underCheck=!readOnly&&presented&&visible&&displayFen===v.fen&&v.canAct&&v.opened&&!v.paused&&v.phase==='playing'&&status.check&&status.color===viewer&&!motion&&!turnMessage&&!cue;
 useEffect(()=>{if(!underCheck||audio.enabled!==true)return;return chessHeartbeat(v.identity.dealerGameId+':'+v.viewerId+':'+v.turn+':'+(++heartEpoch.current),ref.current);},[underCheck,audio.enabled,v.identity.dealerGameId,v.viewerId,v.turn]);
 const available=!readOnly&&!cue&&v.canAct&&v.opened&&!v.paused&&!v.finished&&!pending&&!motion&&!returningToLobby&&!turnMessage&&v.phase==='playing';
 const scope=[v.adminUndoId,v.identity.sessionId,v.identity.dealerGameId,v.identity.roundId,v.viewerId,v.turn,v.fen].join(':');
 const submit=async(intent:ChessMoveIntent,revision:number)=>{try{const ok=await onIntent(intent,revision);if(!ok&&ref.current)rejectMove(intent.to);return ok;}catch{if(ref.current)rejectMove(intent.to);return false;}};
 const draft=useChessMoveDraft(scope,v.revision,available,submit),active=available&&!draft.draft&&!draft.submitting;
 const undoAvailable=!!draft.draft;
 useLayoutEffect(()=>{
  if(!undoAvailable||!onUndoAvailableChange)return;
  onUndoAvailableChange(true);
  return ()=>onUndoAvailableChange(false);
 },[undoAvailable,onUndoAvailableChange]);
 useLayoutEffect(()=>{setPromotion(null);},[scope,v.revision]);
 const squares=useMemo(()=>Array.from({length:64},(_,i)=>`${'abcdefgh'[white?i%8:7-i%8]}${white?8-Math.floor(i/8):1+Math.floor(i/8)}` as Square),[white]);
 const index=(s:Square)=>squares.indexOf(s),position=(s:Square)=>({left:(index(s)%8)*12.5+'%',top:Math.floor(index(s)/8)*12.5+'%'});
 const forfeitingColor:Color=v.winnerIds.includes(v.players[0].id)?'b':'w';
 const forfeitingKing=forfeitElapsed!==null?squares.find(s=>engine.get(s)?.type==='k'&&engine.get(s)?.color===forfeitingColor):undefined;
 const previous=useRef({key:'',ply:-1}),soundStops=useRef<(()=>void)[]>([]);
 // Commit the pre-move position and announcement before the first visible frame.
 useLayoutEffect(()=>{
  setFocused(false);setCue(null);setPresented(false);select(null);setPromotion(null);setDrag(null);dragRef.current=null;setArrived(false);setTurnMessage(null);
  // Inspection does not consume or replay move presentation.
  if(readOnly){setMotion(null);setDisplayFen(v.fen);setPresented(true);return;}
  if(continuousHandoff&&(!presentationActive||!visible))return;
  const move=v.moves.at(-1),key=`ptown:chess:seen:${v.viewerId}:${v.identity.dealerGameId}`+(v.adminUndoId?':'+v.adminUndoId:'');
  let seen=previous.current.key===key?previous.current.ply:-1;try{seen=Math.max(seen,Number(localStorage.getItem(key)??-1));}catch{/* Memory fallback. */}
  const remember=()=>{previous.current={key,ply:v.moves.length};try{localStorage.setItem(key,String(v.moves.length));}catch{/* Storage may be unavailable. */}};
  if(!continuousHandoff)remember();
  if(!move||move.ply===v.restorePly||move.ply<=seen||document.hidden){
   setMotion(null);setDisplayFen(v.fen);setPresented(true);
   if(continuousHandoff&&!v.opened){setTurnMessage('your-turn');const timer=setTimeout(()=>{remember();setTurnMessage(null);onMovePresentationComplete?.();},BOARD_TURN_NOTICE_MS);return()=>clearTimeout(timer);}
   onMovePresentationComplete?.();return;
  }
  const announce=announceOpponentMove&&move.color!==viewer&&(v.phase==='playing'||status.checkmate);
  const media=matchMedia('(prefers-reduced-motion: reduce)'),timers:ReturnType<typeof setTimeout>[]=[];
  const later=(run:()=>void,ms:number)=>timers.push(setTimeout(run,ms));
  const clear=()=>{timers.forEach(clearTimeout);soundStops.current.forEach(s=>s());soundStops.current=[];};
  let completed=false;
  const finish=()=>{
   if(completed)return;completed=true;setDisplayFen(v.fen);setMotion(null);
   const done=()=>{setCue(null);setPresented(true);const complete=()=>{if(continuousHandoff)remember();setTurnMessage(null);onMovePresentationComplete?.();};
    if(announce&&v.phase==='playing'){const yourTurn=()=>{setTurnMessage('your-turn');later(complete,continuousHandoff?BOARD_TURN_NOTICE_MS:CHESS_YOUR_TURN_HOLD_MS);};if(continuousHandoff){setFocused(false);later(yourTurn,media.matches?0:BOARD_ZOOM_MS);}else yourTurn();}else complete();};
   if(status.check&&(v.phase==='playing'||status.checkmate)){
    const duration=status.checkmate?(v.mode==='live'&&v.terminal?Math.max(0,Math.min(CHESS_CHECKMATE_HOLD_MS,v.terminal.startedAt-nowRef.current)):CHESS_CHECKMATE_HOLD_MS):CHESS_CHECK_HOLD_MS;
    if(duration>0){const positive=status.color!==viewer;setCue({mate:status.checkmate,positive});soundStops.current.push(chessStatusSound(key+':'+move.ply,status.checkmate?positive?'win':'loss':'check',ref.current));later(done,duration);}else done();
   }else done();
  };
  finishPresentation.current=finish;
  const start=()=>{setTurnMessage(null);if(media.matches)finish();else setMotion(move);};
  startMotion.current=start;
  setDisplayFen(v.moves.at(-2)?.fen??v.initialFen);setMotion(null);
  if(announce){setTurnMessage('opponent');later(()=>{if(continuousHandoff){setTurnMessage(null);setFocused(true);later(start,media.matches?0:BOARD_ZOOM_MS);}else if(media.matches)start();else setTurnMessage('fading');},CHESS_OPPONENT_HOLD_MS);}
  else start();
  const settle=()=>{
   if(document.hidden){clear();if(continuousHandoff)return;completed=true;setCue(null);setPresented(true);setTurnMessage(null);setDisplayFen(v.fen);setMotion(null);onMovePresentationComplete?.();}
   else if(media.matches&&!completed){clear();finish();}
  };
  document.addEventListener('visibilitychange',settle);media.addEventListener('change',settle);
  return()=>{clear();document.removeEventListener('visibilitychange',settle);media.removeEventListener('change',settle);};
 },[v.identity.dealerGameId,v.viewerId,v.moves.length,v.fen,onMovePresentationComplete,announceOpponentMove,readOnly,continuousHandoff,continuousHandoff&&visible,continuousHandoff&&presentationActive]);
 useEffect(()=>{if(!rejected)return;const id=setTimeout(()=>reject(null),220);return()=>clearTimeout(id);},[rejected]);
 const rejectMove=(square:Square)=>{reject(square);soundStops.current.push(chessSound(`${v.viewerId}:${v.identity.dealerGameId}:invalid:${crypto.randomUUID()}`,'invalid',ref.current));};
 const attempt=async(from:Square,to:Square)=>{
  if(!active)return false;const moves=engine.moves({square:from,verbose:true}).filter(m=>m.to===to);
  if(!moves.length){rejectMove(to);return false;}
  if(moves.some(m=>m.promotion)){setPromotion({from,to});return true;}
  select(null);return draft.stage({type:'move',from,to});
 };
 const release=(e:React.PointerEvent,cancel=false)=>{const d=dragRef.current;if(!d)return;dragRef.current=null;if(!d.moved){setDrag(null);return;}suppressClick.current=true;setDrag(null);select(null);if(cancel)return;
  const rect=ref.current!.getBoundingClientRect(),col=Math.floor((e.clientX-rect.left)/rect.width*8),row=Math.floor((e.clientY-rect.top)/rect.height*8),target=col>=0&&col<8&&row>=0&&row<8?squares[row*8+col]:undefined;
  if(target&&engine.moves({square:d.from,verbose:true}).some(m=>m.to===target)&&active){void attempt(d.from,target);}else if(active){rejectMove(target??d.from);}
 };
 const moveStyle=(m:ChessMove,from=m.from,to=m.to)=>({...position(from),'--dx':(index(to)%8-index(from)%8)*100+'%','--dy':(Math.floor(index(to)/8)-Math.floor(index(from)/8))*100+'%','--delay':'0ms','--move-duration':`${chessMotion[m.piece==='n'?'hop':'slide']}ms`} as CSSProperties);
 const soundStart=(e:React.AnimationEvent,type:ChessSound)=>{
  if(e.target!==e.currentTarget||!motion)return;
  soundStops.current.push(chessSound(`${v.viewerId}:${v.identity.dealerGameId}:${v.adminUndoId??''}:${motion.ply}`,type,ref.current));
 };
 const last=v.moves.at(-1),focusSquares=last?[last.from,last.to]:[],cx=focusSquares.length?focusSquares.reduce((n,s)=>n+(index(s)%8+.5)*12.5,0)/2:50,cy=focusSquares.length?focusSquares.reduce((n,s)=>n+(Math.floor(index(s)/8)+.5)*12.5,0)/2:50;
 const scale=focused?1.65:1,tx=focused?Math.max(-65,Math.min(0,50-cx*scale)):0,ty=focused?Math.max(-65,Math.min(0,50-cy*scale)):0;
 return <div className="chess-artifacts" data-canonical-felt-interaction-layer>{players}<div className="chess-board" data-in-check={underCheck||undefined} ref={ref} role="group" aria-label="Chess board" onPointerMove={e=>{const d=dragRef.current;if(!d)return;const rect=ref.current!.getBoundingClientRect();d.x=(e.clientX-rect.left)/rect.width*100;d.y=(e.clientY-rect.top)/rect.height*100;d.moved||=Math.hypot(e.clientX-d.startX,e.clientY-d.startY)>5;if(d.moved)setDrag({...d});}} onPointerUp={e=>release(e)} onPointerCancel={e=>release(e,true)}>
  <div className="chess-board-camera" data-focused={focused||undefined} style={{transform:`translate(${tx}%,${ty}%) scale(${scale})`}}>
  {squares.map(square=>{const p=display.get(square),hide=square===forfeitingKing||motion&&(motion.from===square||motion.rook?.from===square||motion.capture?.square===square);return <button type="button" disabled={readOnly} key={square} data-square={square} className={'chess-square '+(('abcdefgh'.indexOf(square[0])+Number(square[1]))%2?'light':'dark')} data-drafting={draft.draft?.intent.from===square||undefined} data-dragging={drag?.from===square||undefined} data-selected={selected===square||undefined} data-rejected={rejected===square||undefined} aria-label={square+(p?' '+(p.color==='w'?'White ':'Black ')+pieceNames[p.type]:'')} aria-pressed={selected===square} onPointerDown={e=>{suppressClick.current=false;if(!active||e.button!==0||engine.get(square)?.color!==viewer)return;select(square);e.currentTarget.setPointerCapture(e.pointerId);const d={from:square,x:0,y:0,startX:e.clientX,startY:e.clientY,moved:false};dragRef.current=d;}} onClick={()=>{if(suppressClick.current){suppressClick.current=false;return;}if(!active)return;if(selected&&selected!==square){void attempt(selected,square);return;}if(engine.get(square)?.color===viewer)select(square);}}>{p&&!hide&&<ChessPiece {...p}/>}</button>;})}
  {forfeitingKing&&forfeitElapsed!==null&&<ChessForfeitEffect key={v.identity.dealerGameId+":"+v.viewerId+":"+v.turn} id={v.identity.dealerGameId+":"+v.viewerId+":"+v.turn+":"+v.fen} color={forfeitingColor} elapsed={forfeitElapsed} position={position(forfeitingKing)}/>}
  {drag&&<div className="chess-floating chess-drag-ghost" aria-hidden="true" style={{left:`calc(${drag.x}% - 6.25%)`,top:`calc(${drag.y}% - 6.25%)`}}><ChessPiece color={viewer} type={engine.get(drag.from)?.type??'p'}/></div>}
  {draft.draft&&<button type="button" className="chess-floating chess-drag-ghost chess-pending-ghost chess-undo" style={position(draft.draft.intent.to)} onPointerUp={e=>{if(e.button===0){e.stopPropagation();draft.cancel();}}} onClick={draft.cancel} aria-label="Undo pending move"><ChessPiece color={viewer} type={draft.draft.intent.promotion??engine.get(draft.draft.intent.from)?.type??'p'}/><span className="chess-undo-label" aria-hidden="true"><span>Undo</span><span className="chess-undo-count">{draft.seconds}s</span></span></button>}
  {motion&&<div key={`${v.identity.dealerGameId}:${motion.ply}`} className="chess-motion" aria-hidden="true"><div className={'chess-floating chess-slide '+(motion.piece==='n'?'chess-hop':'')} style={moveStyle(motion)} onAnimationStart={e=>soundStart(e,motion.piece==='n'?'hop':'slide')} onAnimationEnd={e=>{if(e.target===e.currentTarget){if(motion.capture)setArrived(true);else{finishPresentation.current();}}}}><ChessPiece color={motion.color} type={motion.piece}/></div>{motion.rook&&<div className="chess-floating chess-slide" style={moveStyle(motion,motion.rook.from,motion.rook.to)}><ChessPiece color={motion.color} type="r"/></div>}{motion.capture&&!arrived&&<div className="chess-floating chess-capture-target" style={position(motion.capture.square)}><ChessPiece color={motion.capture.color} type={motion.capture.piece}/></div>}{motion.capture&&arrived&&<div className="chess-floating chess-poof" data-color={motion.capture.color} style={{...position(motion.capture.square),'--capture-duration':`${chessMotion.poof}ms`} as CSSProperties} onAnimationStart={e=>soundStart(e,'poof')} onAnimationEnd={e=>{if(e.target===e.currentTarget){finishPresentation.current();}}}>
   {Array.from({length:9},(_,i)=>{const col=i%3,row=Math.floor(i/3);return <span className="chess-fragment" key={i} style={{clipPath:`polygon(${col*33.333}% ${row*33.333}%,${(col+1)*33.333}% ${row*33.333}%,${(col+1)*33.333}% ${(row+1)*33.333}%,${col*33.333}% ${(row+1)*33.333}%)`,'--fragment-x':`${(col-1)*24+(i%2?5:-5)}%`,'--fragment-y':`${row*13-8}%`,'--fragment-turn':`${(i%2?1:-1)*(7+i*3)}deg`} as CSSProperties}><ChessPiece color={motion.capture!.color} type={motion.capture!.piece}/></span>;})}
   {Array.from({length:24},(_,i)=><i key={i} style={{'--dust-x':`${Math.cos(i*2.4)*(35+i*1.4)}%`,'--dust-y':`${Math.sin(i*2.4)*32+18}%`,'--dust-delay':`${35+i%5*22}ms`,'--dust-size':`${3+i%3}%`} as CSSProperties}/>)}
  </div>}</div>}
 </div>
 {cue&&<div className="chess-lobby-return chess-check-cue" data-positive={cue.positive} role="status" aria-live="assertive"><div><strong>{cue.mate?'Checkmate':'Check'}</strong></div></div>}
 {turnMessage&&continuousHandoff&&<BoardTurnOverlay>{turnMessage==='your-turn'?'Your Turn':"Opponent's Turn"}</BoardTurnOverlay>}
 {turnMessage&&!continuousHandoff&&<div className="chess-lobby-return chess-turn-message" data-stage={turnMessage} onAnimationEnd={e=>{if(e.target===e.currentTarget&&turnMessage==='fading')startMotion.current();}} style={{'--message-fade-duration':`${CHESS_MESSAGE_FADE_MS}ms`} as CSSProperties} role="status" aria-live="polite"><div>{turnMessage==='your-turn'?'Your Turn':"Opponent's Move..."}</div></div>}
 {returningToLobby&&<div className="chess-lobby-return" role="status" aria-live="polite"><div>Returning to lobby</div></div>}
 </div>

 {promotion&&<div className="chess-tray" role="dialog" aria-label="Choose revival or promotion">{promotionOptions(v,viewer).map((p,i)=><button key={p.reviveId??i} aria-label={(p.reviveId?'Revive ':'Promote to ')+pieceNames[p.piece]} disabled={!active} onClick={()=>{if(draft.stage({type:'move',...promotion,promotion:p.piece,reviveId:p.reviveId})){setPromotion(null);select(null);}}}><ChessPiece color={viewer} type={p.piece}/></button>)}<button aria-label="Close promotion choices" onClick={()=>setPromotion(null)}>×</button></div>}

 </div>;
}
