import {boundedAttempt,UncertainConnection} from '@/lib/connectivity/attempt';
import {connectivityCaptureActive,connectivityMark} from '@/lib/connectivity/diagnostics';
import {supabase} from '@/integrations/supabase/client';
import type {ChessIntent,ChessState} from './rules';
export type ChessSnapshot=ChessState&{adminUndoId?:string;restorePly?:number;hostUserId?:string;pauseVersion?:number;id:string;revision:number;serverAt:number;viewerId:string;canAct:boolean;paused:boolean;pausedAt:number|null;finished:boolean;settled:boolean;settlement:Record<string,number>|null;financial:any};
export interface Command {requestId:string;revision:number;intent:ChessIntent}
export interface ChessTransport {load:()=>Promise<ChessSnapshot>;send:(c:Command,signal?:AbortSignal)=>Promise<ChessSnapshot>;subscribe:(refresh:()=>void,status:(connected:boolean)=>void)=>()=>void}
export async function inspectAsyncChess(childId:string):Promise<ChessSnapshot>{
 const {data,error}=await (supabase.rpc as any)('delayed_chess_inspect',{p_child:childId});
 if(error)throw Error(error.message);
 return data;
}
export function acceptChessSnapshot(old:ChessSnapshot|null,next:ChessSnapshot,id:string){
 if(next.identity.dealerGameId!==id||!Number.isSafeInteger(next.revision)||next.players.length!==2)throw Error('chess:identity');
 if(old&&next.revision<old.revision)return old;
 if(old&&next.revision===old.revision){const stable=(v:ChessSnapshot)=>JSON.stringify([v.identity,v.rules,v.players,v.backgroundId,v.fen,v.moves,v.positions,v.turn,v.turnIndex,v.adminUndoId,v.restorePly,v.captured,v.banks,v.phase,v.deadline,v.clockDuration,v.timingPolicy,v.turnStartedAt,v.opened,v.paused,v.finished,v.settlement,v.hostUserId,v.pauseVersion,v.pauseRequest]);if(stable(old)!==stable(next))throw Error('chess:conflicting_snapshot');}
 return next;
}
export function chessTransport(id:string,userId:string,mode:'live'|'async'):ChessTransport{
 const call=async(command?:Command,parent?:AbortSignal)=>{
  const attemptId=crypto.randomUUID();connectivityMark('start','chess',command?.requestId,attemptId);
  try{return await boundedAttempt(async signal=>{
   const {data}=await supabase.auth.getSession();if(signal.aborted)throw new UncertainConnection();
   const token=data.session?.access_token;if(!token)throw Error('Sign in to continue.');
   const response=await fetch('/api/chess',{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,'x-ptown-attempt':attemptId,...(connectivityCaptureActive()?{'x-ptown-diagnostics':'1'}:{})},body:JSON.stringify({op:command?'action':'state',matchId:id,mode,...command})});
   connectivityMark('headers','chess',command?.requestId,attemptId,response.headers.get('x-ptown-request-id')??undefined);
   const value=await response.json();if(signal.aborted)throw new UncertainConnection();
   if(!response.ok)throw Error(response.status===401||response.status===429||response.status>=500||['chess:database_rejected','chess:request_failed'].includes(value.error)?'Connection uncertain. Recovering automatically…':value.error);
   connectivityMark('complete','chess',command?.requestId,attemptId);return value as ChessSnapshot;
  },10000,parent);}catch(e){connectivityMark(e instanceof UncertainConnection?'timeout':'failure','chess',command?.requestId,attemptId);throw e;}
 };
 return {load:()=>call(),send:call,subscribe:(refresh,status)=>{const channel=supabase.channel('chess:'+id+':'+crypto.randomUUID()).on('postgres_changes',{event:'*',schema:'public',table:mode==='live'?'chess_revisions':'delayed_match_updates',filter:mode==='live'?'dealer_game_id=eq.'+id:'user_id=eq.'+userId},refresh).subscribe(s=>status(s==='SUBSCRIBED'));return()=>{void supabase.removeChannel(channel);};}};
}
export async function setChessPaused(v:ChessSnapshot){
 const {data,error}=await supabase.rpc('set_game_paused',{p_game_id:v.identity.sessionId,p_paused:!v.paused,p_expected_dealer_game_id:v.identity.dealerGameId,p_expected_pause_version:v.pauseVersion});
 if(error)throw error;
 if(!['paused','resumed','already_set'].includes((data as any)?.outcome))throw Error('Pause unavailable: '+(data as any)?.outcome);
}
