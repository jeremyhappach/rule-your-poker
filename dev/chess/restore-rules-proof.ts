// Generate rollback-only SQL for the receipt fallback on older Chess games.
// Run with bun dev/chess/restore-rules-proof.ts and execute the generated file
// on a database with the Chess History migration installed.
import {mkdirSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {newChess,playChess,type ChessIntent,type ChessState,type Promotion} from '../../src/lib/chess/rules';
import type {Square} from 'chess.js';

const cases:[string,string|undefined,string[],number,string,string?][]=[
 ['castling','r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',['e1g1','e8c8','a1a2'],1,'e8c8'],
 ['repetition',undefined,['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','a7a6'],7,'f6g8','repetition'],
 ['counter','7k/8/8/8/8/8/8/R3K3 w - - 98 56',['a1a2','h8g8'],1,'h8g8','fifty_moves'],
 ['promotion','7k/P7/8/8/8/8/8/4K3 w - - 0 1',['a7a8q','h8h7'],1,'h8h7'],
 ['en passant',undefined,['e2e4','a7a6','e4e5','d7d5','e5d6','c7d6'],4,'e5d6'],
 ['bank',undefined,['e2e4','e7e5','g1f3'],2,'b1c3'],
];
const move=(uci:string):ChessIntent=>({type:'move',from:uci.slice(0,2) as Square,to:uci.slice(2,4) as Square,
 ...(uci.length===5?{promotion:uci[4] as Promotion}:{})});
const json=(value:unknown)=>"'"+JSON.stringify(value).replaceAll("'","''")+"'::jsonb";
const sql=['BEGIN;'];
for(const [name,initial,moves,ply,continuation,reason] of cases){
 const id=randomUUID(),players=[0,1].map(i=>({id:randomUUID(),userId:randomUUID(),name:String(i),seat:i+1,isBot:false}));
 let state=newChess({mode:'live',identity:{sessionId:randomUUID(),dealerGameId:id,roundId:randomUUID()},players,backgroundId:''},1000,initial);
 let expected:ChessState|undefined,revision=0;
 const apply=(intent:ChessIntent)=>{
  const actor=state.players[state.turnIndex];
  const receipt=json({revision:revision++,intent});
  sql.push(`INSERT INTO private.chess_requests VALUES('live','${id}',gen_random_uuid(),'${actor.userId}',${receipt});`);
  state=playChess(state,actor.id,intent,1200+revision);
 };
 for(const uci of moves){
  if(name==='bank'&&(revision===0||revision===3))apply({type:'bank',slot:revision===0?0:1});
  apply(move(uci));
  if(state.moves.length===ply)expected=state;
 }
 if(!expected)throw Error(name);
 const next=playChess(expected,players[expected.turnIndex].id,move(continuation),1900);
 if(next.reason!==reason||name==='en passant'&&next.moves.at(-1)?.capture?.square!=='d5'||
    name==='castling'&&next.moves.at(-1)?.rook?.to!=='d8')throw Error('Invalid continuation for '+name);
 const request=randomUUID();
 sql.push(`DO $$ BEGIN
  IF private.chess_restore_position(${json(state)},${ply},'${request}',90000,true) IS DISTINCT FROM
     ${json({...expected,deadline:90000+expected.clockDuration,turnStartedAt:90000,adminUndoId:request,restorePly:ply})}
  THEN RAISE EXCEPTION 'Restore failed for ${name}';END IF;
 END $$;`);
}
sql.push("ROLLBACK;SELECT 'PASS: six Chess history positions' result;");
mkdirSync('qualification.local',{recursive:true});
writeFileSync('qualification.local/chess-restore-rules.sql',sql.join('\n'));
