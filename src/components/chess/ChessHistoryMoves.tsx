import {useRef,useState} from 'react';
import {Chess} from 'chess.js';
import {isUuid} from '@/lib/run21/model';
import {useIsAdmin} from '@/hooks/useIsAdmin';
import {supabase} from '@/integrations/supabase/client';
import {AlertDialog,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogTitle} from '@/components/ui/alert-dialog';
import {Button} from '@/components/ui/button';
import type {ChessMove,ChessState} from '@/lib/chess/rules';
import type {ChessReplayRecord} from '@/lib/chess/replay';
import {pieceNames} from './ChessPiece';

export type ReplayView=ChessReplayRecord & Pick<ChessState,'identity'> & {
 viewerId:string;adminUndoId?:string;mode?:ChessState['mode'];revision?:number;
};
type Target={ply:number;notation:string;revision:number;request:string};

function notation(view:ReplayView,move:ChessMove) {
 try {
  const engine=new Chess(move.ply===1?view.initialFen:view.moves[move.ply-2].fen);
  const number=engine.moveNumber();
  const played=engine.move(move);
  if(played.after!==move.fen||played.color!==move.color)return null;
  return `${number}${played.color==='w'?'.':'...'} ${played.san}`;
 }catch{return null;}
}

function restoreError(message:string) {
 if(/later_game|participant_left/.test(message))return 'This table has moved on or a player has left. The game cannot be reopened.';
 if(/match_changed|could not obtain lock|invalid_restore_point/.test(message))return 'The game changed. Reopen History and choose the move again.';
 if(/admin_required|permission denied/.test(message))return 'Only an admin can restore Chess.';
 if(/unverified_history/.test(message))return 'The saved position could not be verified.';
 if(/board_undo:|chess:/.test(message))return 'This game cannot be restored right now.';
 return 'Could not confirm the restore. Try again to check the same request.';
}

export function ChessHistoryMoves({view}:{view:ReplayView}) {
 const {mode,revision,identity,moves}=view;
 const viewer=view.players.find(p=>p.id===view.viewerId);
 const {isAdmin,loading}=useIsAdmin(mode&&isUuid(identity.dealerGameId)&&Number.isSafeInteger(revision)?viewer?.userId:undefined);
 const [target,setTarget]=useState<Target|null>(null);
 const [error,setError]=useState('');
 const [pending,setPending]=useState(false);
 const busy=useRef(false);
 const canRestore=isAdmin&&!loading&&!!mode&&Number.isSafeInteger(revision);
 const afterLast=view.phase==='complete'&&(view.reason==='timeout'||view.reason==='resignation');
 const changed=target&&target.revision!==revision;
 function choose(move?:ChessMove) {
  if(!canRestore||busy.current)return;
  const label=move?notation(view,move):'';
  setError(label===null?'The saved position could not be verified.':'');
  if(label!==null)setTarget({ply:move?.ply??0,notation:label,revision:revision!,request:crypto.randomUUID()});
 }
 async function restore() {
  if(!canRestore||!target||changed||busy.current)return;
  busy.current=true;setPending(true);setError('');
  try{
   const {data,error}=await supabase.rpc('admin_restore_chess',{
    p_request:target.request,p_mode:mode,p_id:identity.dealerGameId,p_revision:target.revision,p_ply:target.ply,
   });
   if(error)throw Error(error.message);
   if(!data||typeof data!=='object'||Array.isArray(data)||data.sessionId!==identity.sessionId)throw Error('Missing receipt');
   window.location.assign(mode==='live'?'/game/'+identity.sessionId:'/delayed/'+identity.sessionId+'/play/'+identity.dealerGameId);
  }catch(e){
   setError(restoreError(e instanceof Error?e.message:''));busy.current=false;setPending(false);
  }
 }
 if(!moves.length&&!(canRestore&&afterLast))return null;
 return <details>
  <summary>Moves</summary>
  {canRestore&&<button type="button" className="chess-restore" onClick={()=>choose()}>Restore to starting position</button>}
  <ol>{moves.map(move=><li key={move.ply}>
   <span className="chess-history-move">
    <span>{move.from} → {move.to}{move.promotion?` = ${pieceNames[move.promotion]}`:''}{move.rook?' · castling':''}{move.capture?' · capture':''}</span>
    {canRestore&&(move.ply<moves.length||afterLast)&&<button type="button" className="chess-restore"
     aria-label={`Restore to this move, ${move.from} to ${move.to}, move ${move.ply}`} onClick={()=>choose(move)}>Restore to this move</button>}
   </span>
  </li>)}</ol>
  {!target&&error&&<p role="alert">{error}</p>}
  {canRestore&&target&&<AlertDialog open onOpenChange={open=>{if(!open&&!pending){setTarget(null);setError('');}}}>
   <AlertDialogContent>
    <AlertDialogTitle>Restore chess game</AlertDialogTitle>
    <AlertDialogDescription>Restore this chess game to the {target.ply?'position after '+target.notation:'starting position'}? All subsequent moves will be permanently deleted.</AlertDialogDescription>
    {view.phase==='complete'&&<p className="text-sm">This reopens the game and reverses any settlement.</p>}
    {(changed||error)&&<p role="alert">{changed?'The game changed. Choose the move again.':error}</p>}
    <AlertDialogFooter>
     <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
     <Button type="button" variant="destructive" disabled={pending||!!changed} onClick={()=>void restore()}>{pending?'Restoring…':'Restore Game'}</Button>
    </AlertDialogFooter>
   </AlertDialogContent>
  </AlertDialog>}
 </details>;
}
