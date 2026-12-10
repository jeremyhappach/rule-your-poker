import {Chess} from 'chess.js';
import {describe,expect,it} from 'vitest';
import {chessReplayPgn} from './replay';
import {chessTimeout,finishChess,newChess,playChess} from './rules';

function start(fen?:string) {
 return newChess({
  identity:{sessionId:'match',dealerGameId:'game',roundId:'round'},
  mode:'live',backgroundId:'',
  players:[
   {id:'white',userId:'a',name:'White player',seat:1,isBot:false},
   {id:'black',userId:'b',name:'Black player',seat:2,isBot:false},
  ],
 },0,fen);
}

describe('Chess replay PGN',()=>{
 it('round-trips a black-to-move setup with castling and underpromotion',()=>{
  const initial=start('r3k2r/1P6/8/8/8/8/8/4K3 b kq - 0 7');
  const castle=playChess(initial,'black',{type:'move',from:'e8',to:'g8'},100);
  const promoted=playChess(castle,'white',{type:'move',from:'b7',to:'b8',promotion:'n'},200);
  const pgn=chessReplayPgn(promoted)!;
  expect(pgn).toContain(`[SetUp "1"]\n[FEN "${initial.fen}"]`);
  expect(pgn).toContain('7... O-O 8. b8=N *\n');
  expect(pgn).toContain('[Result "*"]');
  const imported=new Chess();
  imported.loadPgn(pgn,{strict:true});
  expect(imported.fen()).toBe(promoted.fen);

  const longCastle=playChess(start('r3k2r/8/8/8/8/8/8/4K3 b kq - 0 7'),'black',{type:'move',from:'e8',to:'c8'},100);
  expect(chessReplayPgn(longCastle)).toContain('7... O-O-O *\n');
 });

 it('uses the recorded checkmate winner and SAN from the standard start',()=>{
  let state=start();
  state=playChess(state,'white',{type:'move',from:'f2',to:'f3'},100);
  state=playChess(state,'black',{type:'move',from:'e7',to:'e5'},200);
  state=playChess(state,'white',{type:'move',from:'g2',to:'g4'},300);
  state=playChess(state,'black',{type:'move',from:'d8',to:'h4'},400);
  const pgn=chessReplayPgn(state)!;
  expect(pgn).not.toContain('[SetUp ');
  expect(pgn).toContain('[Result "0-1"]');
  expect(pgn).toContain('1. f3 e5 2. g4 Qh4# 0-1\n');
  const imported=new Chess();
  imported.loadPgn(pgn,{strict:true});
  expect(imported.fen()).toBe(state.fen);
 });

 it('exports resignation, timeout and draw without fabricating moves',()=>{
  const initial=start();
  const resignation=playChess(initial,'black',{type:'resign'},10);
  expect(chessReplayPgn(resignation)).toMatch(/\[Result "1-0"\]\n\n1-0\n$/);
  expect(chessReplayPgn(chessTimeout(initial,initial.deadline!))).toMatch(/\[Result "0-1"\]\n\[Termination "time forfeit"\]\n\n0-1\n$/);
  expect(chessReplayPgn(finishChess(start(),null,'stalemate'))).toMatch(/\[Result "1\/2-1\/2"\]\n\n1\/2-1\/2\n$/);
 });

 it('escapes player tags and withholds inconsistent records',()=>{
  const initial=start();
  initial.players[0].name='Player "one" \\ note\nname';
  const pgn=chessReplayPgn(initial)!;
  expect(pgn).toContain(String.raw`[White "Player \"one\" \\ note name"]`);
  const state=playChess(initial,'white',{type:'move',from:'e2',to:'e4'},100);
  expect(chessReplayPgn({...state,initialFen:''})).toBeNull();
  expect(chessReplayPgn({...state,moves:[]})).toBeNull();
  expect(chessReplayPgn({...state,moves:[{...state.moves[0],fen:initial.fen}]})).toBeNull();
  expect(chessReplayPgn({...state,moves:[{...state.moves[0],ply:2}]})).toBeNull();
 });
});
