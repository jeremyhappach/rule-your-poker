import {memo,useMemo,useState} from 'react';
import {Chess,type Square} from 'chess.js';
import {chessReplayPgn,type ChessReplayRecord} from '@/lib/chess/replay';
import {chessResultText} from '@/lib/chess/result';
import type {ChessMove,ChessState} from '@/lib/chess/rules';
import {ChessPiece,pieceNames} from './ChessPiece';
import {ChessReplayRestore} from './ChessReplayRestore';
import './chess.css';

export type ReplayView=ChessReplayRecord & Pick<ChessState,'identity'> & {
 viewerId:string;adminUndoId?:string;mode?:ChessState['mode'];revision?:number;
};
type Cursor='start'|'latest'|Pick<ChessMove,'ply'|'at'|'fen'>;

function replaySquares(white:boolean) {
 const files=white?'abcdefgh':'hgfedcba';
 const ranks=white?'87654321':'12345678';
 return [...ranks].flatMap(rank=>[...files].map(file=>(file+rank) as Square));
}
const whiteSquares=replaySquares(true),blackSquares=replaySquares(false);

export const ChessReplay=memo(function ChessReplay({view}:{view:ReplayView}) {
 const {sessionId,dealerGameId,roundId}=view.identity;
 return <ReplayPosition key={JSON.stringify([sessionId,dealerGameId,roundId,view.viewerId,view.adminUndoId,view.initialFen])} view={view}/>;
});

function ReplayPosition({view}:{view:ReplayView}) {
 const [cursor,setCursor]=useState<Cursor>('latest');
 const [showPgn,setShowPgn]=useState(false);
 const last=view.moves.length;
 const selected=typeof cursor==='object'?view.moves[cursor.ply-1]:null;
 const selectedPly=selected&&typeof cursor==='object'&&selected.ply===cursor.ply&&
  selected.at===cursor.at&&selected.fen===cursor.fen?cursor.ply:null;
 const ply=cursor==='start'?0:selectedPly??last;
 const latest=ply===last;
 const fen=latest?view.fen:ply===0?view.initialFen:view.moves[ply-1].fen;
 const engine=useMemo(()=>{
  if(!fen)return null;
  try{return new Chess(fen);}catch{return null;}
 },[fen]);
 const white=view.players[0]?.id===view.viewerId||view.players[1]?.id!==view.viewerId;
 const complete=view.phase==='complete';
 const boardLabel=latest&&complete?'Saved final Chess board':'Chess replay board';
 const positionLabel=latest&&complete?'Final position':ply===0?'Starting position':latest?'Latest position':'Earlier position';
 const goTo=(next:number)=>setCursor(next===last?'latest':next===0?'start':view.moves[next-1]);

 // A newer authoritative record can remove or replace the selected move.
 if(typeof cursor==='object'&&selectedPly===null)setCursor('latest');

 return <section className="chess-history">
  <h3>Replay</h3>
  {complete&&<p>{chessResultText(view)}</p>}
  <p role="status">{positionLabel} · Move {ply} of {last}</p>
  {engine?<div className="chess-board chess-history-board" role="img" aria-label={boardLabel}>
   {(white?whiteSquares:blackSquares).map(square=>{
    const piece=engine.get(square);
    const light=('abcdefgh'.indexOf(square[0])+Number(square[1]))%2!==0;
    const label=piece?`${square} ${piece.color==='w'?'White':'Black'} ${pieceNames[piece.type]}`:square;
    return <div key={square} data-history-square={square} className={'chess-square '+(light?'light':'dark')} aria-label={label}>{piece&&<ChessPiece {...piece}/>}</div>;
   })}
  </div>:<p role="alert">This position is unavailable.</p>}
  <div className="chess-replay-controls" role="group" aria-label="Replay controls">
   <button type="button" disabled={ply===0} onClick={()=>goTo(ply-1)}>Previous</button>
   <button type="button" disabled={latest} onClick={()=>goTo(ply+1)}>Next</button>
   <button type="button" disabled={latest} onClick={()=>goTo(last)}>{complete?'Final':'Latest'}</button>
   <button type="button" aria-expanded={showPgn} onClick={()=>setShowPgn(!showPgn)}>Export PGN</button>
   <ChessReplayRestore view={view} ply={ply} fen={engine?fen:null}/>
  </div>
  {showPgn&&<ChessPgnExport view={view}/>}
  {last>0&&<details>
   <summary>Moves</summary>
   <ol>{view.moves.map(move=><li key={move.ply}>
    {move.from} → {move.to}{move.promotion?` = ${pieceNames[move.promotion]}`:''}{move.rook?' · castling':''}{move.capture?' · capture':''}
   </li>)}</ol>
  </details>}
 </section>;
}

function ChessPgnExport({view}: {view:ReplayView}) {
 const {initialFen,fen,moves,players,phase,reason,winnerIds}=view;
 const pgn=useMemo(()=>chessReplayPgn({initialFen,fen,moves,players,phase,reason,winnerIds}),[initialFen,fen,moves,players,phase,reason,winnerIds]);
 const [feedback,setFeedback]=useState<{pgn:string;message:string}|null>(null);
 if(!pgn)return <p role="alert">PGN is unavailable for this move record.</p>;
 async function copy(text:string) {
  try{
   await navigator.clipboard.writeText(text);
   setFeedback({pgn:text,message:'PGN copied.'});
  }catch{
   setFeedback({pgn:text,message:'Select and copy the PGN text below.'});
  }
 }
 return <div className="chess-pgn">
  <div className="chess-replay-controls" role="group" aria-label="PGN export">
   <button type="button" onClick={()=>void copy(pgn)}>Copy PGN</button>
   <a href={`data:application/x-chess-pgn;charset=utf-8,${encodeURIComponent(pgn)}`} download="ptown-chess.pgn">Download PGN</a>
  </div>
  {feedback?.pgn===pgn&&<p role="status">{feedback.message}</p>}
  <textarea aria-label="PGN text" readOnly value={pgn} rows={5} onFocus={event=>event.currentTarget.select()}/>
 </div>;
}
