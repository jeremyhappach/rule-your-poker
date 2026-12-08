import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {GameDefaultsConfig} from '@/components/GameDefaultsConfig';
import {ChessView} from '@/components/chess/ChessView';
import {ResponsiveGeometryProvider} from '@/lib/canonicalShell/ResponsiveGeometryProvider';
import {newChess,playChess,type ChessState} from '@/lib/chess/rules';
import {reset} from '../lobby-catalog/mockSupabase';
import fixture from '../lobby-catalog/production-fixture.json';
import '@/index.css';
import '@/components/chess/chess.css';
reset([{...fixture.defaults[0],game_type:'chess',chess_timer_enabled:false,chess_turn_seconds:300,chess_bot_difficulty:'medium'} as typeof fixture.defaults[number]]);
const players=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'].map((id,i)=>({id,userId:id,name:i?'Opponent':'Viewer',seat:i+1,isBot:false}));
function initial(enabled=false):ChessState{const s=newChess({mode:'async',players,backgroundId:'',identity:{sessionId:'33333333-3333-4333-8333-333333333333',dealerGameId:'44444444-4444-4444-8444-444444444444',roundId:'44444444-4444-4444-8444-444444444444'}},Date.now());s.rules={...s.rules,version:'ptown-chess/2',timerEnabled:enabled,turnMs:120000};return s;}
function App(){
 const [open,setOpen]=useState(true),[s,setS]=useState(initial),[tab,setTab]=useState<'cards'|'history'|'chat'|'results'>('cards');
 (window as any).chessTimerState=s;(window as any).setChessTimerFixture=(enabled:boolean)=>setS(initial(enabled));
 const viewerId=s.players[s.turnIndex].id;
 return <><GameDefaultsConfig open={open} onOpenChange={setOpen}/><ChessView view={{...s,id:s.identity.dealerGameId,revision:s.moves.length,viewerId,canAct:true,serverAt:Date.now(),paused:false,pausedAt:null,finished:false,settled:false,settlement:null,financial:{balances:{}}}} now={Date.now()} pending={false} connected error="" activeTab={tab} setActiveTab={setTab as any} panel={null} onReconnect={()=>{}} onIntent={async intent=>{setS(playChess(s,viewerId,intent,Date.now()));return true;}}/></>;
}
createRoot(document.getElementById('root')!).render(<ResponsiveGeometryProvider><div style={{height:'100%',display:'flex'}}><App/></div></ResponsiveGeometryProvider>);
