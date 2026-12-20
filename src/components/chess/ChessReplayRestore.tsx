import {useRef,useState} from 'react';
import {isUuid} from '@/lib/run21/model';
import {useIsAdmin} from '@/hooks/useIsAdmin';
import {supabase} from '@/integrations/supabase/client';
import {AlertDialog,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogTitle,AlertDialogTrigger} from '@/components/ui/alert-dialog';
import {Button} from '@/components/ui/button';
import type {ReplayView} from './ChessReplay';

type Target={ply:number;fen:string;revision:number;request:string};

function restoreError(message:string) {
 if(/later_game|participant_left/.test(message))return 'This table has moved on or a player has left. The game cannot be reopened.';
 if(/match_changed|could not obtain lock|invalid_restore_point/.test(message))return 'The game changed. Reopen History and check the board again.';
 if(/admin_required|permission denied/.test(message))return 'Only an admin can restore Chess.';
 if(/unverified_history/.test(message))return 'The saved position could not be verified.';
 if(/board_undo:|chess:/.test(message))return 'This game cannot be restored right now.';
 return 'Could not confirm the restore. Try again to check the same request.';
}

export function ChessReplayRestore({view,ply,fen}:{view:ReplayView;ply:number;fen:string|null}) {
 const {mode,revision,identity,moves}=view;
 const viewer=view.players.find(p=>p.id===view.viewerId);
 const {isAdmin,loading}=useIsAdmin(mode&&isUuid(identity.dealerGameId)&&Number.isSafeInteger(revision)?viewer?.userId:undefined);
 const [target,setTarget]=useState<Target|null>(null);
 const [error,setError]=useState('');
 const [pending,setPending]=useState(false);
 const busy=useRef(false);
 if(!isAdmin||loading||!mode||revision===undefined||!Number.isSafeInteger(revision))return null;
 // A resignation or timeout can be undone without discarding the last move.
 const afterLast=view.phase==='complete'&&(view.reason==='timeout'||view.reason==='resignation');
 const saved=ply===0?view.initialFen:moves[ply-1]?.fen;
 const canRestore=!!fen&&fen===saved&&(ply<moves.length||afterLast);
 const changed=target&&(!canRestore||target.revision!==revision||target.ply!==ply||target.fen!==fen);
 function changeDialog(open:boolean) {
  if(busy.current)return;
  setError('');
  if(!open)setTarget(null);
  else if(canRestore&&revision!==undefined)setTarget({ply,fen,revision,request:crypto.randomUUID()});
 }
 async function restore() {
  if(!mode||!target||changed||busy.current)return;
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
 return <AlertDialog open={!!target} onOpenChange={changeDialog}>
   <AlertDialogTrigger className="chess-revert" disabled={!canRestore||pending}>Revert to this state</AlertDialogTrigger>
   <AlertDialogContent>
    <AlertDialogTitle>Revert chess game</AlertDialogTitle>
    <AlertDialogDescription>Revert this game to the board position currently displayed? All moves after this position will be permanently deleted.</AlertDialogDescription>
    {view.phase==='complete'&&<p className="text-sm">This reopens the game and reverses any settlement.</p>}
    {(changed||error)&&<p role="alert">{changed?'The game changed. Cancel and check the board again.':error}</p>}
    <AlertDialogFooter>
     <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
     <Button type="button" variant="destructive" disabled={pending||!!changed} onClick={()=>void restore()}>{pending?'Reverting…':'Revert Game'}</Button>
    </AlertDialogFooter>
   </AlertDialogContent>
 </AlertDialog>;
}
