import {expect,it} from 'vitest';
import {newChess,playChess,chessTimeout,chessHasDeadline,chessPlayTimerEnabled,type ChessState} from './rules';
const players=['a','b'].map((id,i)=>({id,userId:id,name:id,seat:i+1,isBot:false}));
function state(mode:'live'|'async',enabled:boolean):ChessState{
 const s=newChess({mode,players,backgroundId:'',identity:{sessionId:'s',dealerGameId:'d',roundId:'r'}},1000);
 s.rules={...s.rules,version:'ptown-chess/2',timerEnabled:enabled,turnMs:120000};
 if(mode==='live'){s.deadline=enabled?121000:null;s.clockDuration=enabled?120000:0;}
 return s;
}
it.each(['live','async'] as const)('%s disabled clock allows legal moves indefinitely, preserves banks and still allows forfeit',mode=>{
 let s=state(mode,false);
 if(mode==='async'){
  expect(chessHasDeadline(s)).toBe(true);
  expect(chessTimeout(s,s.deadline!)).toMatchObject({phase:'complete',reason:'timeout'});
  s=playChess(s,'a',{type:'open'},2000);
 }
 expect(chessTimeout(s,9e12)).toEqual(s);
 expect(()=>playChess(s,'a',{type:'bank',slot:0},9e12)).toThrow('untimed');
 s=playChess(s,'a',{type:'move',from:'e2',to:'e4'},9e12);
 expect(s.moves).toHaveLength(1);expect(s.banks).toEqual({a:[],b:[]});
 if(mode==='async'){expect(s.opened).toBe(false);s=playChess(s,'b',{type:'open'},9e12+1);}
 expect(s.deadline).toBeNull();expect(chessPlayTimerEnabled(s)).toBe(false);
 s=playChess(s,'b',{type:'move',from:'e7',to:'e5'},9e12+2);
 expect(s.moves).toHaveLength(2);expect(s.rules.turnMs).toBe(120000);
 expect(playChess(s,'a',{type:'resign'},9e12+3)).toMatchObject({phase:'complete',reason:'resignation',winnerIds:['b']});
});
it('uses configured enabled seconds and existing time banks',()=>{
 let s=playChess(state('async',true),'a',{type:'open'},2000);
 expect(s.deadline).toBe(122000);
 s=playChess(s,'a',{type:'bank',slot:0},2100);expect(s.deadline).toBe(302000);
 expect(chessTimeout(s,302000)).toMatchObject({phase:'complete',reason:'timeout'});
});
it('keeps legacy games timed except the audited restored-match policy',()=>{
 let s=newChess({mode:'async',players,backgroundId:'',identity:{sessionId:'s',dealerGameId:'d',roundId:'r'}},1000);
 expect(playChess(s,'a',{type:'open'},2000).deadline).toBe(302000);
 s={...s,timingPolicy:'play-timer-off/1'};
 expect(chessHasDeadline(s)).toBe(true);
 s=playChess(s,'a',{type:'open'},2000);expect(s.deadline).toBeNull();
 expect(chessTimeout(s,9e12)).toEqual(s);
});
