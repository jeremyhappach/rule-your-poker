import {Chess,DEFAULT_POSITION} from 'chess.js';
import type {ChessState} from './rules';

export type ChessReplayRecord=Pick<ChessState,'initialFen'|'fen'|'moves'|'players'|'phase'|'reason'|'winnerIds'>;

function pgnResult(record:ChessReplayRecord) {
 if(record.phase==='playing')return '*';
 const [white,black]=record.players;
 const [winner]=record.winnerIds;
 if(record.winnerIds.length===1){
  if(winner===white.id)return '1-0';
  if(winner===black.id)return '0-1';
 }
 if(record.winnerIds.length===2&&record.winnerIds.includes(white.id)&&record.winnerIds.includes(black.id))return '1/2-1/2';
 return '*';
}

function pgnTag(key:string,value:string) {
 const escaped=value.replace(/\s+/g,' ').trim().replace(/["\\]/g,'\\$&');
 return `[${key} "${escaped||'?'}"]`;
}

/** Serialize only the admitted record, using chess.js for SAN, and reject inconsistent histories. */
export function chessReplayPgn(record:ChessReplayRecord):string|null {
 if(!record.initialFen)return null;
 try{
  const engine=new Chess(record.initialFen);
  const initialFen=engine.fen();
  const [white,black]=record.players;
  const result=pgnResult(record);
  const tags=[
   pgnTag('Event','P-Town Chess'),pgnTag('Site','?'),pgnTag('Date','????.??.??'),pgnTag('Round','?'),
   pgnTag('White',white.name),pgnTag('Black',black.name),pgnTag('Result',result),
  ];
  if(initialFen!==DEFAULT_POSITION)tags.push(pgnTag('SetUp','1'),pgnTag('FEN',initialFen));
  if(record.reason==='timeout'&&result!=='*')tags.push(pgnTag('Termination','time forfeit'));

  const turns:string[]=[];
  for(const [index,event] of record.moves.entries()){
   const moveNumber=engine.moveNumber();
   const move=engine.move({from:event.from,to:event.to,promotion:event.promotion});
   if(event.ply!==index+1||move.color!==event.color||move.after!==event.fen)return null;
   if(move.color==='w')turns.push(`${moveNumber}. ${move.san}`);
   else if(index===0)turns.push(`${moveNumber}... ${move.san}`);
   else turns[turns.length-1]+=' '+move.san;
  }
  if(engine.fen()!==record.fen)return null;

  const lines:string[]=[];
  let line='';
  for(const token of [...turns,result]){
   if(line&&line.length+1+token.length>80){lines.push(line);line='';}
   line+=line?' '+token:token;
  }
  lines.push(line);
  return tags.join('\n')+'\n\n'+lines.join('\n')+'\n';
 }catch{
  return null;
 }
}
